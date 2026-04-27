import json
import asyncio
import pandas as pd
import io
import re
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth import get_user_model
from .models import Chat, Message, TableDataSnapshot, Language
from litellm import completion
from django.conf import settings
from .utils import get_vanna_data
from vanna_adapter.core import init_vanna_adapter
from uploader.models import ExtractedTableMapping
import plotly.express as px
import plotly.graph_objects as go

User = get_user_model()

class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or user.is_anonymous:
            await self.close()
            return

        # Store the authenticated user as an instance variable
        self.user = user

        self.chat = await self.get_or_create_chat(self.scope['url_route']['kwargs'].get('chat_id'))
        print("Connected to chat:", self.scope['url_route']['kwargs'].get('chat_id'))
        self.room_group_name = self.chat.get_room_group_name()

        # Join room group
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )

        await self.accept()

        await self.channel_layer.group_send(
            self.room_group_name,
            {
                'type': 'chat_message',
                'message': {
                    'id': self.chat.id,
                    'title': self.chat.title,
                    'user': self.user.username
                }
            }
        )

        if self.chat:
            last_message = await self.get_last_message(self.chat)
            if last_message and last_message.role == 'user':
                # Send loading message if last message was from user (indicating incomplete conversation)
                await self.send_loading_message(self.chat, True)
                
    async def disconnect(self, close_code):
        # Leave room group
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )


    async def receive(self, text_data):
        try:
            text_data_json = json.loads(text_data)

            # Support control messages (e.g. set preferred language on this WS connection)
            if text_data_json.get('type') == 'set_language':
                self.selected_language_id = text_data_json.get('language_id')
                logger.info(f"WebSocket set_language received: {self.selected_language_id}")
                return

            message_content = text_data_json['message']
            mode = text_data_json.get('mode', 'normal')
            chat_id = text_data_json.get('chat_id')
            language_id = text_data_json.get('language_id', None)

            # If no language_id supplied with this message, prefer the WS-level selection
            if not language_id and hasattr(self, 'selected_language_id') and self.selected_language_id:
                language_id = self.selected_language_id

            # Create or get chat
            chat = await self.get_or_create_chat(chat_id, message_content)

            # Save user message
            user_message = await self.save_message(chat, 'user', message_content)

            # Send user message to group (include selected language if present)
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'chat_message',
                    'message': {
                        'id': user_message.id,
                        'role': 'user',
                        'content': message_content,
                        'timestamp': user_message.created_at.isoformat(),
                        'chat_id': chat.id,
                        'language_id': str(language_id) if language_id else None
                    }
                }
            )

            # Send loading message
            await self.send_loading_message(chat, True)

            # Check if chat has snapshots
            if await self.has_snapshots(chat):
                # Handle table-specific chat with snapshots
                response = await self.get_table_specific_response(chat, user_message.content, mode, language_id=language_id)
                
                if mode == 'chart':
                    # For chart mode - Use structured output (Ollama supports JSON schema)
                    assistant_message = None
                    try:
                        if response and response.strip():
                            
                            try:
                                response_data = json.loads(response)
                                code = response_data.get('plotly_code', '')
                                explanation = response_data.get('explanation', '')
                            except json.JSONDecodeError:
                                json_match = re.search(r'```(?:json)?\s*\n?(\{[\s\S]*?\})\s*\n?```', response)
                                if json_match:
                                    try:
                                        response_data = json.loads(json_match.group(1))
                                        code = response_data.get('plotly_code', '')
                                        explanation = response_data.get('explanation', '')
                                    except json.JSONDecodeError:
                                        # Still not valid, try extracting code manually
                                        code = self.extract_python_code(response)
                                        explanation = "Chart generated from provided data."
                                else:
                                    code = self.extract_python_code(response)
                                    explanation = "Chart generated from provided data."
                            

                            # Get snapshot data as DataFrame
                            snapshots = await self.get_snapshots(chat)
                            if snapshots:
                                df = pd.DataFrame(snapshots[0]['data_json'], columns=snapshots[0]['columns'])
                                
                                # Execute the code and generate Plotly figure
                                fig = await asyncio.to_thread(self.execute_plotly_code, code, df)
                                
                                if fig:
                                    # Convert to JSON for frontend
                                    fig_json = fig.to_json()
                                    chart_data = {
                                        "text": explanation,  # Use LLM's explanation
                                        "plotly_json": fig_json
                                    }
                                else:
                                    chart_data = {
                                        "error": "Chart generation failed",
                                        "message": "Could not generate chart from code"
                                    }
                                
                                complete_response = chart_data
                            else:
                                complete_response = {
                                    "error": "No data available",
                                    "message": "No snapshot data found"
                                }
                            
                            response_to_send = complete_response
                            assistant_message = await self.save_message(chat, 'assistant', json.dumps(complete_response))
                        else:
                            # Empty response, send error message
                            error_response = {
                                "error": "Could not generate chart",
                                "message": "The AI model did not generate a valid chart response."
                            }
                            complete_response = error_response
                            response_to_send = error_response
                            assistant_message = await self.save_message(chat, 'assistant', json.dumps(error_response))
                    except Exception as e:
                        import traceback
                        traceback.print_exc()
                        # Any other error, send error response
                        error_response = {
                            "error": "Chart generation error",
                            "message": f"An error occurred: {str(e)}"
                        }
                        complete_response = error_response
                        response_to_send = error_response
                        assistant_message = await self.save_message(chat, 'assistant', json.dumps(error_response))
                else:
                    # For normal table-specific mode, save plain text response
                    complete_response = response
                    response_to_send = response
                    assistant_message = await self.save_message(chat, 'assistant', response)
                
                vanna_response = None
            else:
                # Handle general chat using Vanna
                vanna_response = await asyncio.to_thread(get_vanna_data, user_message.content)
                response = await self.get_llm_response(chat, vanna_response, language_id=language_id)
                
                # Create complete response structure for database storage
                complete_response = {
                    'content': response,
                    'data_response': vanna_response,
                    'language_id': str(language_id) if language_id else None
                }
                response_to_send = response
                # Save assistant message with complete JSON structure
                assistant_message = await self.save_message(chat, 'assistant', json.dumps(complete_response))

            # Send loading stop
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'loading_message',
                    'loading': False
                }
            )

            # Send assistant message to group
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'chat_message',
                    'message': {
                        'id': assistant_message.id,
                        'role': 'assistant',
                        'content': response_to_send,
                        'mode': mode,
                        'data_response': vanna_response,
                        'timestamp': assistant_message.created_at.isoformat(),
                        'chat_id': chat.id,
                        'language_id': str(language_id) if language_id else None
                    }
                }
            )

        except Exception as e:
            import traceback
            error_msg = f'Error processing message: {str(e)}'
            traceback.print_exc()
            print(f"ERROR in receive: {error_msg}")
            await self.send(text_data=json.dumps({
                'error': error_msg
            }))

    @database_sync_to_async
    def get_or_create_chat(self, chat_id=None, message_content=None):
        # self.user is guaranteed to exist because we check it in connect()
        if chat_id:
            try:
                chat = Chat.objects.get(id=chat_id, user=self.user)
                # If chat title is still "New Chat" and we have message content, update it
                if chat.title == "New Chat" and message_content:
                    title = message_content[:50] + "..." if len(message_content) > 50 else message_content
                    chat.title = title
                    chat.save()
                return chat
            except Chat.DoesNotExist:
                pass

        # Create new chat with title from first few characters
        if message_content:
            title = message_content[:50] + "..." if len(message_content) > 50 else message_content
        else:
            title = "New Chat"
        chat = Chat.objects.create(user=self.user, title=title)
        return chat

    @database_sync_to_async
    def save_message(self, chat, role, content):
        return Message.objects.create(
            chat=chat,
            role=role,
            content=content
        )

    async def send_loading_message(self, chat, loading):
        await self.channel_layer.group_send(
            chat.get_room_group_name(),
            {
                'type': 'loading_message',
                'loading': loading
            }
        )

    async def chat_message(self, event):
        message = event['message']

        # Send message to WebSocket
        await self.send(text_data=json.dumps({
            'type': 'message',
            'message': message
        }))
    async def loading_message(self, event):
        # Send loading status to WebSocket
        await self.send(text_data=json.dumps({
            'type': 'loading',
            'loading': event['loading']
        }))

    async def get_llm_response(self, chat, vanna_response, language_id=None):
        try:
            # Get chat history
            messages = await self.get_chat_messages(chat)

            # Prepare messages for LLM
            with open(settings.LLM_PROMPT_FOLDER + "/user_chat_prompt.json", "r") as prompt_file:
                prompt = json.loads(prompt_file.read())
            llm_messages = [
                {
                    "role": "system",
                    "content": prompt.get("system_message", "")
                }
            ]
            for msg in messages:
                llm_messages.append({
                    "role": msg.role,
                    "content": msg.content
                })

            # Prepare format data from vanna_response and ensure language is present
            format_data = {**vanna_response} if isinstance(vanna_response, dict) else {}

            if language_id:
                try:
                    language = await asyncio.to_thread(Language.objects.get, id=language_id, is_active=True)
                    format_data['language'] = language.name
                    print(f"Using language: {language.name}")
                except Exception as e:
                    print(f"Language lookup failed ({language_id}): {e}; defaulting to English")
                    format_data['language'] = 'English'
            else:
                format_data['language'] = 'English'

            # Format the last user message with context + language
            llm_messages[-1]["content"] += prompt.get("user_message", "\n\nData from database: {dataframe}").format(**format_data)
            
            # Use your LiteLLM endpoint
            response = await asyncio.to_thread(
                completion,
                model=settings.LLM_NAME,
                api_key=settings.LLM_API_KEY,
                base_url=settings.LLM_API_URL,
                api_version=settings.LLM_API_VERSION,
                messages=llm_messages,
            )

            return response.choices[0].message.content

        except Exception as e:
            return f"Sorry, I encountered an error while processing your request: {str(e)}"

    @database_sync_to_async
    def get_last_message(self, chat):
        """Get the last message from the chat"""
        try:
            return chat.messages.latest('created_at')
        except Message.DoesNotExist:
            return None
    
    @database_sync_to_async
    def get_chat_messages(self, chat):
        return list(chat.messages.all())

    def extract_python_code(self, llm_response):
        """Extract Python code from LLM response (Vanna approach)"""
        llm_response = llm_response.strip()
        
        # Regex pattern to match Python code blocks
        pattern = r"```[\w\s]*python\n([\s\S]*?)```|```([\s\S]*?)```"
        matches = re.findall(pattern, llm_response, re.IGNORECASE)
        
        if matches:
            # Extract code from first match
            code = matches[0][0] if matches[0][0] else matches[0][1]
            return code.strip()
        
        # If no code blocks found, return as is
        return llm_response
    
    def execute_plotly_code(self, code, df):
        """Execute Python Plotly code and return figure (Vanna approach)"""
        try:
            # Create namespace with df, px, and go
            local_namespace = {
                "df": df,
                "px": px,
                "go": go,
                "pd": pd
            }
            
            # Execute the code
            exec(code, globals(), local_namespace)
            
            # Get the figure from namespace
            fig = local_namespace.get("fig", None)
            
            if fig is None:
                print("WARNING: Code did not create 'fig' variable, trying fallback")
                # Fallback: create simple chart based on data
                return self.create_fallback_chart(df)
            
            return fig
            
        except Exception as e:
            print(f"ERROR executing code: {e}")
            import traceback
            traceback.print_exc()
            # Return fallback chart on error
            return self.create_fallback_chart(df)
    
    def create_fallback_chart(self, df):
        """Create a simple fallback chart when code execution fails"""
        try:
            numeric_cols = df.select_dtypes(include=['number']).columns.tolist()
            categorical_cols = df.select_dtypes(include=['object', 'category']).columns.tolist()
            
            if len(numeric_cols) >= 2:
                # Scatter plot
                return px.scatter(df, x=numeric_cols[0], y=numeric_cols[1], 
                                title=f"{numeric_cols[1]} vs {numeric_cols[0]}")
            elif len(numeric_cols) == 1 and len(categorical_cols) >= 1:
                # Bar chart
                return px.bar(df, x=categorical_cols[0], y=numeric_cols[0],
                            title=f"{numeric_cols[0]} by {categorical_cols[0]}")
            elif len(numeric_cols) == 1:
                # Histogram
                return px.histogram(df, x=numeric_cols[0], 
                                  title=f"Distribution of {numeric_cols[0]}")
            else:
                # Default line chart
                return px.line(df, title="Data Visualization")
        except Exception as e:
            print(f"ERROR in fallback chart: {e}")
            return None

    @database_sync_to_async
    def update_chat_title(self, chat, title):
        """Update chat title"""
        chat.title = title
        chat.save()
    
    @database_sync_to_async
    def get_snapshots(self, chat):
        """Get all table data snapshots for this chat"""
        snapshots = chat.data_snapshots.all()
        return [
            {
                'table_name': snap.table_name,
                'columns': snap.columns,
                'data_json': snap.data_json
            }
            for snap in snapshots
        ]
    
    async def get_table_specific_response(self, chat, user_question, mode='normal', language_id=None):
        """Handle table-specific chat using conversation history"""
        try:
            print(f"DEBUG: get_table_specific_response called with mode={mode}, question={user_question[:50]}")
            # Load prompt based on mode
            if mode == 'chart':
                prompt_file = settings.LLM_PROMPT_FOLDER + "/chart_prompt.json"
            else:
                prompt_file = settings.LLM_PROMPT_FOLDER + "/table_chat_prompt.json"
            
            print(f"DEBUG: Loading prompt from {prompt_file}")
            with open(prompt_file, "r") as f:
                prompt_config = json.loads(f.read())
            
            # Get all messages
            messages = await self.get_chat_messages(chat)
            
            snapshots = await self.get_snapshots(chat)
            
            if len(messages) == 1:  # Only the user message we just saved
                # Get system instruction from prompt file
                system_instruction = prompt_config.get('system_message', 'You are a data analyst.')
                
                # Build user content with data
                user_content = "Dataset Information:\n"
                
                for snap in snapshots:
                    df = pd.DataFrame(snap['data_json'], columns=snap['columns'])
                    if mode == 'chart':
                        # For Python code generation, provide data description
                        user_content += f"""
Table: {snap['table_name']}
Columns: {', '.join(snap['columns'])}
Data types: {df.dtypes.to_dict()}
Shape: {df.shape[0]} rows × {df.shape[1]} columns

Data:
{df.to_markdown(index=False)}

"""
                    else:
                        user_content += f"""
Table: {snap['table_name']}
Columns: {snap['columns']}
Rows: {len(df)}

Data:
{df.to_markdown(index=False)}

"""
                
                if mode == 'chart':
                    user_content += f"""
Question: {user_question}

IMPORTANT: Respond with ONLY a valid JSON object (no other text). Format:
{{"plotly_code": "...", "explanation": "..."}}"""
                else:
                    user_content += f"""
Question: {user_question}

Please analyze these datasets and answer the question. Remember this data for all follow-up questions."""

                # If a language was requested, instruct the model explicitly
                if language_id:
                    try:
                        lang = await asyncio.to_thread(Language.objects.get, id=language_id, is_active=True)
                        user_content += f"\n\nAll responses must be in {lang.name}. The user has specifically requested responses in this language." 
                    except Exception:
                        user_content += "\n\nAll responses must be in English." 
                
                # Use proper system + user message structure
                llm_messages = [
                    {"role": "system", "content": system_instruction},
                    {"role": "user", "content": user_content}
                ]
            else:
                # Subsequent messages
                # ALWAYS include system message first
                system_instruction = prompt_config.get('system_message', 'You are a data analyst.')
                llm_messages = [
                    {"role": "system", "content": system_instruction}
                ]
                
                if mode == 'chart':
                    # CHART MODE: Send only table data + current question (no conversation history)
                    user_content = """Dataset Information:

"""
                    for snap in snapshots:
                        df = pd.DataFrame(snap['data_json'], columns=snap['columns'])
                        user_content += f"""
Table: {snap['table_name']}
Columns: {', '.join(snap['columns'])}
Data types: {df.dtypes.to_dict()}
Shape: {df.shape[0]} rows × {df.shape[1]} columns

Data:
{df.to_markdown(index=False)}

"""
                    
                    user_content += f"""
Question: {user_question}

IMPORTANT: Respond with ONLY a valid JSON object (no other text). Format:
{{"plotly_code": "...", "explanation": "..."}}"""
                    
                    # If a language was requested, add language instruction
                    if language_id:
                        try:
                            lang = await asyncio.to_thread(Language.objects.get, id=language_id, is_active=True)
                            user_content += f"\n\nThe explanation must be in {lang.name}."
                        except Exception:
                            pass
                    
                    llm_messages.append({
                        "role": "user",
                        "content": user_content
                    })
                else:
                    # NORMAL MODE: Include full conversation history
                    # Add first message with full table data
                    first_user_msg = """Here are the datasets for analysis:

"""
                    for snap in snapshots:
                        df = pd.DataFrame(snap['data_json'], columns=snap['columns'])
                        first_user_msg += f"""
Table: {snap['table_name']}
Data:
{df.to_markdown(index=False)}

"""
                    
                    # Add the original first question from conversation
                    first_user_msg += f"""
{messages[0].content}"""
                    
                    llm_messages.append({
                        "role": "user",
                        "content": first_user_msg
                    })
                    
                    # Add all previous messages for context
                    for msg in messages[1:-1]:  # Skip first (rebuilt above) and last (current)
                        content = msg.content
                        # Parse JSON content if needed
                        try:
                            parsed = json.loads(content)
                            content = parsed.get('content', content)
                        except:
                            pass
                        
                        llm_messages.append({
                            "role": msg.role,
                            "content": content
                        })
                    
                    # Add current question
                    llm_messages.append({
                        "role": "user",
                        "content": user_question
                    })
                
                if language_id:
                    try:
                        lang = await asyncio.to_thread(Language.objects.get, id=language_id, is_active=True)
                        llm_messages[-1]['content'] += f"\n\nIMPORTANT: Respond in {lang.name}. All responses must be in this language."
                    except Exception:
                        pass
            
            # Update chat title if it's still the default
            if chat.title == "Table Analysis Chat" and len(messages) == 1:
                # Use first question as title
                title = user_question[:50] + "..." if len(user_question) > 50 else user_question
                await self.update_chat_title(chat, title)
            
            # Call LLM
            kwargs = {
                'model': settings.LLM_NAME,
                'api_key': settings.LLM_API_KEY,
                'base_url': settings.LLM_API_URL,
                'api_version': settings.LLM_API_VERSION,
                'messages': llm_messages,
            }
            
            # For chart mode, use low temperature for consistent JSON output while allowing chart variety
            if mode == 'chart':
                kwargs['temperature'] = 0.3
            
            print(f"DEBUG: Calling LLM with mode={mode}")
            print(f"DEBUG: Number of messages being sent: {len(llm_messages)}")
            print(f"DEBUG: System message: {llm_messages[0]['content'][:200] if llm_messages and llm_messages[0]['role'] == 'system' else 'No system message'}...")
            response = await asyncio.to_thread(completion, **kwargs)
            print(f"DEBUG: LLM Response received: {response}")
            
            content = response.choices[0].message.content
            print(f"DEBUG: Extracted content: {content[:100] if isinstance(content, str) else content}")
            return content
            
        except Exception as e:
            import traceback
            traceback.print_exc()
            error_msg = f"Sorry, I encountered an error: {str(e)}"
            print(f"ERROR in get_table_specific_response: {error_msg}")
            return error_msg
    
    def get_vanna_data_for_selected_tables(self, selected_tables, prompt):
        """Get Vanna data for fixed selected tables"""
        table_names = selected_tables  # Already list of table names
        table_summaries = []
        
        # Fetch table summaries from database
        try:
            mappings = ExtractedTableMapping.objects.filter(
                table_name__in=table_names
            ).values('table_name', 'caption_text', 'summary_text')
            
            table_summaries = [
                {
                    'table_name': m['table_name'],
                    'caption': m.get('caption_text', ''),
                    'summary': m.get('summary_text', '')
                }
                for m in mappings
            ]
        except Exception as e:
            print(f"Error fetching table summaries: {e}")
        
        vn = init_vanna_adapter(table_names=table_names, table_summaries=table_summaries)
        vn_response = vn.ask(prompt, allow_llm_to_see_data=True)
        
        if not vn_response:
            return {"text": "No response from Vanna", "dataframe": None, "figure": None, "table_names_identified": table_names, "documents_relevance": []}
        
        text, df, fig = vn_response
        if df is not None:
            df = df.to_json(orient="records")
        if fig is not None:
            buf = io.StringIO()
            fig.write_html(buf)
            buf.seek(0)
            figure = buf.getvalue()
        else:
            figure = None
        
        return {
            "text": text,
            "dataframe": df,
            "figure": figure,
            "table_names_identified": table_names,
            "documents_relevance": [],  # No search done
        }
    
    @database_sync_to_async
    def has_snapshots(self, chat):
        """Check if chat has any data snapshots"""
        return chat.data_snapshots.exists()


# Synchronous helper function for use in views
def get_table_specific_response_sync(chat, user_question):
    """Synchronous version for generating initial table-specific response"""
    try:
        # Load prompt
        with open(settings.LLM_PROMPT_FOLDER + "/table_chat_prompt.json", "r") as prompt_file:
            prompt_config = json.loads(prompt_file.read())
        
        # Get snapshot
        snapshot = chat.data_snapshot
        df = pd.DataFrame(snapshot.data_json, columns=snapshot.columns)
        
        # Build first message with system prompt + data
        system_instruction = prompt_config.get('system_message', 'You are a data analyst.')
        initial_content = f"""{system_instruction}

        Dataset Information:
        Columns: {snapshot.columns}
        Rows: {len(df)}

        Full Dataset:
        {df.to_markdown(index=False)}

        Question: {user_question}

        Please analyze this dataset and answer the question. Remember this data for all follow-up questions."""
        
        llm_messages = [
            {"role": "user", "content": initial_content}
        ]
        
        # Call LLM
        if settings.LLM_TYPE == "ollama":
            response = completion(
                model=settings.LLM_LITELLM_MODEL_NAME,
                base_url=settings.LLM_API_URL,
                messages=llm_messages,
            )
        elif settings.LLM_TYPE == "openai":
            response = completion(
                model=settings.LLM_LITELLM_MODEL_NAME,
                base_url=settings.LLM_API_URL,
                messages=llm_messages,
                api_key=settings.LLM_API_KEY,
                api_version=settings.LLM_API_VERSION,
            )
        
        return response.choices[0].message.content
        
    except Exception as e:
        raise Exception(f"Failed to generate table-specific response: {str(e)}")