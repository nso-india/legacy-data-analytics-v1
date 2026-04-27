import uuid
import requests
import json
from celery import shared_task
from litellm import completion

from django.conf import settings

from docling_core.transforms.chunker.tokenizer.huggingface import HuggingFaceTokenizer
from transformers import AutoTokenizer
from docling_core.types.doc.document import DoclingDocument
from docling.chunking import HybridChunker

from qdrant_adapter.qdrant_adapter import init_connection

from .models import UploadedFile, ExtractedTableMapping, Comment
from .constants import (
    FAILED,
    COMPLETED,
    IN_PROGRESS,
    UNDER_REVIEW,
    POST_REVIEW_PROCESSING,
)

from vanna_adapter.tasks import train_vanna, finalize_file_processing
from .utils import validate_target_ref, export_to_dataframe
import traceback
from uploader.utils import generate_table_metadata_with_llm
from celery import chord

# This file contains the Celery tasks for the uploader app.
@shared_task(soft_time_limit=3600, time_limit=3900)  # 60 min soft, 65 min hard
def process_uploaded_file(file_id):
    """
    Process the uploaded file.
    """
    from celery.exceptions import SoftTimeLimitExceeded
    file = None
    try:
        file = UploadedFile.objects.get(id=file_id)
        file.status = IN_PROGRESS
        file.save()
        _do_upload_processing(file, file_id)
    except SoftTimeLimitExceeded:
        print(f"❌ TIMEOUT: process_uploaded_file timed out for file {file_id}")
        if file:
            file.refresh_from_db()
            file.status = FAILED
            file.save()
    except Exception as e:
        traceback.print_exc()
        print(f"❌ FATAL: process_uploaded_file failed for file {file_id}: {e}")
        try:
            if file is None:
                file = UploadedFile.objects.get(id=file_id)
            file.refresh_from_db()
            file.status = FAILED
            file.save()
        except Exception:
            pass


def _do_upload_processing(file, file_id):
    file_process_url = settings.DOCLING_URL + "/v1/convert/file"
    headers = {}
    # Create JSON data for the file processing API
    json_data = {
        "to_formats": ["md", "json"],
        "image_export_mode": "embedded",
        "do_ocr": True,
        "force_ocr": True,
        "ocr_engine": settings.OCR_ENGINE,
        "ocr_lang": settings.OCR_LANG,
        "pdf_backend": "dlparse_v4",
        "table_mode": "accurate",
        "pipeline": "standard",
        "document_timeout": 604800,
        "abort_on_error": False,
        "return_as_file": False,
        "do_table_structure": True,
        "include_images": True,
    }

    # Send the request
    response = requests.post(
        url=file_process_url,
        headers=headers,
        data=json_data,
        files={"files": file.file},
    )
    # Check the response
    if response.status_code == 200:

        with open("processed_file.json", "wb") as f:
            f.write(response.content)

        response_json = response.json()
        docling_json = response_json["document"]["json_content"]
        try:
            DoclingDocument.model_validate(docling_json)
        except Exception as e:
            print(f"Error validating DoclingDocument: {e}")
            file.status = FAILED
            file.save()
            return

        # Process the Docling JSON data
        file.docling_json = docling_json
        file.save()

        # Extract tables and create mappings during initial processing
        # so users can see and edit captions during review
        docling_obj = DoclingDocument.model_validate(docling_json)
        tables = docling_obj.tables
        
        if tables:
            for index, table in enumerate(tables):
                table_name = f"table_{file.id}_{index}_{uuid.uuid4().hex[:8]}"
                
                # Get caption from Docling if available
                caption_text = table.caption_text(doc=docling_obj)
                if not caption_text:
                    caption_text = ""  # Empty - user can add during review
                
                
                # Create table mapping for user to see/edit during review
                ExtractedTableMapping.objects.create(
                    file=file,
                    table_name=table_name,
                    caption_text=caption_text,
                )
      
        file.status = UNDER_REVIEW
        file.save()

        # Always generate AI comments
        process_ai_comments.delay(file_id)

        # Auto-approve spreadsheets (Excel/CSV) to skip manual review and trigger
        # post-review processing immediately. This is limited to spreadsheet file
        # extensions only to avoid changing behavior for PDFs and other types.
        try:
            filename = (file.file.name or "").lower()
            if filename.endswith((".csv", ".xlsx", ".xls")):
                file.reviewed = True
                # Immediately mark as post-review processing so the frontend shows the
                # 'Post Review Processing' status instead of 'Under Review'. This prevents
                # users from opening edit UI while backend is finalizing processing.
                file.status = POST_REVIEW_PROCESSING
                file.save()
                print(f"Auto-approving spreadsheet file and setting status to POST_REVIEW_PROCESSING: {file.file_name}")
                # Trigger the same post-review processing that the UI 'Approve' button does
                process_reviewed_file.delay(file_id)
        except Exception as e:
            # Log and continue without failing the whole processing
            print(f"Error during auto-approve check: {e}")

    else:
        print(f"Error processing file: {response.status_code} - {response.text}")
    print("File processing complete.")


@shared_task(soft_time_limit=1800, time_limit=2100)  # 30 min soft, 35 min hard
def process_reviewed_file(file_id):
    """
    Process the reviewed file.
    Handles chunking, Qdrant indexing, table extraction, and Vanna training.
    On any unrecoverable error, marks the file as FAILED so it doesn't stay stuck.
    """
    from celery.exceptions import SoftTimeLimitExceeded
    file = UploadedFile.objects.get(id=file_id)
    print(f"Processing reviewed file: {file.file_name}")
    file.status = POST_REVIEW_PROCESSING
    file.save()

    try:
        docling_obj: DoclingDocument = DoclingDocument.model_validate(file.docling_json)
        _do_post_review_processing(file, docling_obj)
    except SoftTimeLimitExceeded:
        print(f"❌ TIMEOUT: process_reviewed_file timed out for file {file_id}")
        file.refresh_from_db()
        file.status = FAILED
        file.save()
    except Exception as e:
        traceback.print_exc()
        print(f"❌ FATAL: process_reviewed_file failed for file {file_id}: {e}")
        file.refresh_from_db()
        file.status = FAILED
        file.save()


def _do_post_review_processing(file, docling_obj):
    """Inner processing logic, separated so errors bubble up to the caller."""
    
    # Use the original BAAI model for tokenization (not the ONNX version)
    # The ONNX model is for embeddings only, tokenizer needs the original model
    tokenizer_model = "BAAI/bge-large-en-v1.5"

    
    tokenizer = HuggingFaceTokenizer(
        tokenizer=AutoTokenizer.from_pretrained(tokenizer_model),
        max_tokens=512,  # Set explicit max_tokens for BGE large model
    )
    chunker = HybridChunker(
        tokenizer=tokenizer,
    )
    chunk_iter = chunker.chunk(docling_obj)

    qdrant_client = init_connection()
    chunks_list = []
    metadata_list = []
    ids_list = []
    
    for index, chunk in enumerate(chunk_iter):
        contextualized_chunk = chunker.contextualize(chunk=chunk)

        if index > 0 and len(chunks_list) > 0:
            prev_chunk_tail = chunks_list[index - 1][-(int(settings.CHUNK_OVERLAP_TOKENS)):]
            new_chunk_head = contextualized_chunk[:int(settings.CHUNK_OVERLAP_TOKENS)]
            chunks_list[index - 1] = chunks_list[index - 1] + " " + new_chunk_head
            contextualized_chunk = prev_chunk_tail + " " + contextualized_chunk
        
        chunks_list.append(contextualized_chunk)
        # Prepare metadata for the chunk
        metadata = {
            "file_id": file.id,
            "file_name": file.file_name,
        }
        metadata_list.append(metadata)
        ids_list.append(uuid.uuid4().hex)

    # Here you would add logic to process the chunks
    qdrant_client.add(
        collection_name=settings.QDRANT_COLLECTION_NAME,
        documents=chunks_list,
        metadata=metadata_list,
        ids=ids_list,
    )

    # Table processing - get existing mappings created during initial upload
    tables = docling_obj.tables
    vanna_training_tasks = []
    
    if tables:
        
        # Get existing table mappings (created during upload, possibly edited by user during review)
        existing_mappings = list(ExtractedTableMapping.objects.filter(file=file).order_by('created_at'))
        
        if len(existing_mappings) != len(tables):
            print(f"⚠️ WARNING: Expected {len(tables)} table mappings, found {len(existing_mappings)}")
            print(f"Mismatch: {len(existing_mappings)} mappings vs {len(tables)} tables for file {file.id}")
        
        for index, table in enumerate(tables):
            # Use existing mapping if available, otherwise create new one
            if index < len(existing_mappings):
                table_mapping = existing_mappings[index]
                table_name = table_mapping.table_name
                caption_text = table_mapping.caption_text or ""
            else:
                # Fallback: create new mapping if somehow missing
                table_name = f"table_{file.id}_{index}_{uuid.uuid4().hex[:8]}"
                caption_text = table.caption_text(doc=docling_obj) or ""
                table_mapping = ExtractedTableMapping.objects.create(
                    file=file,
                    table_name=table_name,
                    caption_text=caption_text,
                )

            # Extract DataFrame for processing
            df = export_to_dataframe(file.docling_json["tables"][index])
            
            # Store original column names before any processing
            original_columns = list(df.columns)
            
            # Import metadata generation function at function level
            from uploader.utils import generate_table_metadata_with_llm
            
            # Generate comprehensive metadata (caption, column names, summary) using LLM
            generate_metadata = not caption_text or not caption_text.strip()
            
            if generate_metadata:
                try:                    
                    metadata = generate_table_metadata_with_llm(df, original_columns, "")
                    
                    # Extract components
                    caption_text = metadata['caption']
                    column_mappings = metadata['column_names']
                    summary_text = metadata['summary']
                    
                    # Create a mapping from original to postgres names
                    col_name_map = {item['original']: item['postgres_name'] for item in column_mappings}
                    
                    # Apply PostgreSQL-compliant column names to DataFrame
                    new_columns = [col_name_map.get(col, col[-62:]) for col in original_columns]
                    
                    # Update the table mapping with generated metadata
                    table_mapping.caption_text = caption_text
                    table_mapping.summary_text = summary_text
                    table_mapping.save()                    
                except Exception as e:
                    traceback.print_exc()
                    caption_text = ""
                    summary_text = ""
                    new_columns = [col[-62:] for col in original_columns]
            else:        
                try:                    
                    metadata = generate_table_metadata_with_llm(df, original_columns, caption_text)
                    
                    # Use generated column names and summary, keep existing caption
                    column_mappings = metadata['column_names']
                    summary_text = metadata['summary']
                    
                    # Create a mapping from original to postgres names
                    col_name_map = {item['original']: item['postgres_name'] for item in column_mappings}
                    
                    # Apply PostgreSQL-compliant column names to DataFrame
                    new_columns = [col_name_map.get(col, col[-62:]) for col in original_columns]
                    
                    # Update summary in table mapping
                    table_mapping.summary_text = summary_text
                    table_mapping.save()
                    
                except Exception as e:
                    traceback.print_exc()
                    
                    # Fallback - truncate from left to keep unique suffixes
                    summary_text = ""
                    new_columns = [col[-62:] for col in original_columns]
            
            # Handle duplicate and empty column names
            seen_columns = {}
            final_columns = []
            unnamed_counter = 1
            
            for idx, col in enumerate(new_columns):
                # Handle empty or whitespace-only column names
                if not col or col.strip() == '':
                    new_col = f"unnamed_col_{unnamed_counter}_{uuid.uuid4().hex[:8]}"
                    unnamed_counter += 1
                    final_columns.append(new_col)
                # Handle duplicate column names
                elif col in seen_columns:
                    seen_columns[col] += 1
                    new_col = f"{col[:50]}_{uuid.uuid4().hex[:8]}"
                    final_columns.append(new_col)
                else:
                    seen_columns[col] = 0
                    final_columns.append(col)
            
            df.columns = final_columns

            # Save to SQL database for Vanna querying
            df.to_sql(name=table_name, con=settings.SQLALCHEMY_ENGINE, index=False)
            
            # Index table in Qdrant table_catalog collection (with summary included)
            try:
                # Truncate dataframe to first 20 columns and 3 rows for markdown display
                df_sample = df.head(3).iloc[:, :20]
                
                # Include summary in the document if available
                summary_section = ""
                if summary_text and summary_text.strip():
                    summary_section = f"SUMMARY: {summary_text}"
                
                table_profile_text = f"""
                    FILE: {file.file_name}
                    TABLE: {table_name}
                    CAPTION: {caption_text}
                    COLUMNS: {', '.join(list(df.columns)[:50])}
                    {summary_section}
                    SAMPLE (first 3 rows):
                    {df_sample.to_markdown(index=False)}
                """.strip()

                qdrant_client.add(
                    collection_name=settings.QDRANT_TABLE_COLLECTION_NAME,
                    documents=[table_profile_text],
                    metadata=[{
                        "file_id": file.id,
                        "file_name": file.file_name,
                        "table_name": table_name,
                        "table_index": index,
                        "caption_text": caption_text or "",
                        "summary_text": summary_text or "",
                    }],
                    ids=[uuid.uuid4().hex],
                )
            except Exception as e:
                traceback.print_exc()
                # Continue processing even if Qdrant indexing fails
            
            # Caption is already in table_mapping (from initial upload, possibly edited by user)

            # Collect training tasks instead of executing immediately
            vanna_training_tasks.append(train_vanna.s(table_name=table_name))
            
        # Verify all table mappings exist
        saved_mappings = ExtractedTableMapping.objects.filter(file=file).count()

        if vanna_training_tasks:
            chord(vanna_training_tasks)(finalize_file_processing.s(file.id))
    else:
        # No tables to process, directly finalize
        finalize_file_processing.delay(file.id)


@shared_task
def process_ai_comments(file_id):
    """
    Process AI comments for the file.
    This is a placeholder function that simulates processing AI comments.
    """
    # Simulate some processing
    file = UploadedFile.objects.get(id=file_id)
    print(f"Processing AI comments for file: {file.file_name}")

    response_format = {
        "type": "json_schema",
        "json_schema": {
            "name": "comments",
            "description": "List of comments to be applied to the document",
            "schema": {
                "type": "object",
                "properties": {
                    "comments": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "target_ref": {
                                    "type": "string",
                                    "description": "Reference to the target element in the document",
                                },
                                "source_ref": {
                                    "type": "string",
                                    "description": "Reference to the source element in the document if TABLE_MERGE type",
                                },
                                "suggested_content": {
                                    "type": "string",
                                    "description": "Suggested content to replace or add",
                                },
                                "comment_type": {
                                    "type": "string",
                                    "description": "Type of comment (e.g., EDIT, REMOVE, TABLE_MERGE)",
                                    "enum": ["EDIT", "REMOVE", "TABLE_MERGE"],
                                },
                            },
                            "required": [
                                "target_ref",
                                "suggested_content",
                                "comment_type",
                            ],
                        },
                    }
                },
                "required": ["comments"],
            },
        },
    }
    with open(settings.LLM_PROMPT_FOLDER + "/ai_comments_prompt.json", "r") as prompt_file:
        prompt = json.loads(prompt_file.read())
        messages = prompt.get("messages", [])

    json_data = file.docling_json.copy()
    if not json_data:
        print("No docling JSON data found in the file.")
        return
    json_data.pop("pages", None)
    json_data.pop("origin", None)
    json_data.pop("images", None)
    json_data.pop("pictures", None)
    if "tables" in json_data:
        docling_obj = DoclingDocument.model_validate(file.docling_json)
        tables_markdown = [
            table.export_to_markdown(docling_obj) for table in docling_obj.tables
        ]
        json_data["tables"] = tables_markdown
    if "texts" in json_data:
        docling_obj = DoclingDocument.model_validate(file.docling_json)
        texts_markdown = []
        for text in docling_obj.texts:
            updated_text = {
                "label": text.label,
                "text": text.text,
                "hyperlink": text.hyperlink,
            }
            if getattr(text, "level", None) is not None:
                updated_text["level"] = text.level

            texts_markdown.append(updated_text)

        json_data["texts"] = texts_markdown

    # Add the docling JSON content to the messages
    if messages:
        if messages[-1]["role"] == "user":
            messages[-1]["content"] = messages[-1]["content"].format(
                docling_json=json.dumps(json_data, indent=2)
            )
        else:
            messages.append({
                "role": "user",
                "content": f"Here is the document content to analyze:\n\n{json.dumps(json_data, indent=2)}"
            })
    else:
        messages.append({
            "role": "user",
            "content": f"Here is the document content to analyze:\n\n{json.dumps(json_data, indent=2)}"
        })

    # Send parts of docling JSON to AI for comments
    if settings.AI_COMMENTS_LLM_TYPE == "ollama":
        failure_count = 0
        while failure_count < settings.LLM_MAX_RETRIES:
            try:
                response = completion(
                    model=settings.AI_COMMENTS_LLM_MODEL_NAME,
                    base_url=settings.LLM_API_URL,
                    format="json",
                    response_format=response_format,
                    messages=messages,
                )
                response_json = response.choices[0].message.content
                response_json = json.loads(response_json)
                comments = response_json.get("comments", [])
                if not isinstance(comments, list):
                    print("Invalid response format for comments.")
                    failure_count += 1
                    continue
                if isinstance(comments, str):
                    comments = eval(comments)
                for comment in comments:
                    target_ref = comment.get("target_ref", "")
                    suggested_content = comment.get("suggested_content", "")
                    source_ref = comment.get("source_ref", "")
                    comment_type = comment.get("comment_type", "EDIT")
                    if not target_ref:
                        if validate_target_ref(file.docling_json, target_ref):
                            failure_count += 1
                            continue
                    if not source_ref:
                        if validate_target_ref(file.docling_json, source_ref):
                            failure_count += 1
                            continue
                    if target_ref and suggested_content:
                        Comment.objects.create(
                            file=file,
                            comment=suggested_content,
                            target_ref=target_ref,
                            source_ref=source_ref,
                            comment_type=comment_type,
                        )
                    break
            except Exception as e:
                print(f"Error in AI completion: {e}")
                failure_count += 1

    elif settings.AI_COMMENTS_LLM_TYPE == "openai":
        failure_count = 0
        while failure_count < settings.LLM_MAX_RETRIES:
            try:
                response = completion(
                    model=settings.AI_COMMENTS_LLM_MODEL_NAME,
                    api_key=settings.AI_COMMENTS_LLM_API_KEY,
                    base_url=settings.AI_COMMENTS_LLM_API_URL,
                    api_version=settings.AI_COMMENTS_LLM_API_VERSION,
                    format="json",
                    response_format=response_format,
                    messages=messages,
                )
                response_json = response.choices[0].message.content
                response_json = json.loads(response_json)
                comments = response_json.get("comments", [])
                if not isinstance(comments, list):
                    print("Invalid response format for comments.")
                    failure_count += 1
                    continue
                if isinstance(comments, str):
                    comments = eval(comments)
                for comment in comments:
                    target_ref = comment.get("target_ref", "")
                    suggested_content = comment.get("suggested_content", "")
                    source_ref = comment.get("source_ref", "")
                    comment_type = comment.get("comment_type", "EDIT")
                    if target_ref and suggested_content:
                        Comment.objects.create(
                            file=file,
                            comment=suggested_content,
                            target_ref=target_ref,
                            source_ref=source_ref,
                            comment_type=comment_type,
                        )
                break
            except Exception as e:
                print(f"Error in AI completion: {e}")
                failure_count += 1

    print("AI comments processing complete.")