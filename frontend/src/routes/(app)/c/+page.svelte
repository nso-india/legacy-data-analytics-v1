<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
    import { browser } from '$app/environment';
    import { writable, get } from 'svelte/store';
    import { newChatApi } from '$lib/api/newchat.ts';
    import { WEBSOCKET_BASE_URL } from '$lib/constants.js';
    import { goto } from '$app/navigation';
    import { page } from '$app/stores';
    import { authToken } from '$lib/stores';
    import ArrowUp from '@lucide/svelte/icons/arrow-up';
    import Mic from '@lucide/svelte/icons/mic';
    import VoiceRecording from '$lib/components/VoiceRecording.svelte';
    import MarkdownRenderer from '$lib/components/rag/MarkdownRenderer.svelte';
    import PlotlyChart from '$lib/components/charts/PlotlyChart.svelte';
    import DisclaimerDialog from '$lib/components/DisclaimerDialog.svelte';
    
    // Simple toast function - replace with your app's notification system
    const toast = {
        error: (message: string) => {
            console.error(message);
            // You can replace this with your app's notification system
            alert(message);
        }
    };

    // State for centered input (similar to /chat)
    let inputValue = '';
    let isInputEmpty = true;
    let isCreating = false;
    let ws: WebSocket | null = null;
    let isConnected = false;
    let recording = false;
    let isRedirecting = false; // Flag to prevent UI updates during redirect

    // Show conversation interface after first message
    let showConversation = false;
    let messages: any[] = [];
    let currentChatId: number | null = null;
    let isLoading = false;
    let recordingLoading = false;
    // Disclaimer dialog (shared component)
    let disclaimerOpen = false;
    // Reactive stores
    const connectionStatus = writable<'connecting' | 'connected' | 'disconnected'>('disconnected');
    const chatIdStore = writable<number | null>(null);

    // Get chat ID from URL if present
    let urlChatId: string | undefined;
    $: urlChatId = $page.url.pathname.match(/\/c\/(\d+)$/)?.[1];
    
    // Update isInputEmpty reactively
    $: isInputEmpty = inputValue.trim() === '';
    
    // Track if we came from WebSocket (smooth transition) vs page refresh/direct URL
    let isFromWebSocketTransition = false;
    
    // Subscribe to chat ID store changes
    $: $chatIdStore, handleChatIdChange($chatIdStore);
    
    // Theme support for markdown
    let theme: 'light' | 'dark' | 'auto' = 'auto';
    
    // Handle chat ID changes from store
    function handleChatIdChange(chatId: number | null) {
        if (chatId && chatId !== currentChatId) {
            currentChatId = chatId;
            console.log('Chat ID updated from store:', chatId);
        }
    }
    
    // React to URL changes
    $: if (urlChatId && browser) {
        const chatId = parseInt(urlChatId);
        if (chatId !== currentChatId) {
            currentChatId = chatId;
            chatIdStore.set(chatId); // Also update the store
            showConversation = true;
            
            // Only load chat history if:
            // 1. We don't have any messages AND
            // 2. This is NOT from a WebSocket transition (page refresh/direct URL access)
            if (!isFromWebSocketTransition && (messages.length === 0 || !messages.some(m => m.chat_id === chatId))) {
                console.log('Loading chat history from API (page refresh/direct URL)');
                loadChatHistory(chatId);
            } else if (isFromWebSocketTransition) {
                console.log('Skipping API call - came from WebSocket transition');
                isFromWebSocketTransition = false; // Reset flag
            }
        }
    }

    // Initialize chat from URL (only for page refresh/direct access)
    function initializeChatFromUrl() {
        if (urlChatId) {
            const chatId = parseInt(urlChatId);
            currentChatId = chatId;
            chatIdStore.set(chatId); // Also update the store
            showConversation = true;
            // This will be handled by the reactive statement
            console.log('Initialized from URL, reactive statement will handle loading');
        }
    }

    onMount(() => {
        if (browser) {
            console.log('[Main Chat Page] Mounting, URL path:', $page.url.pathname);
            
            // Reset redirecting flag
            isRedirecting = false;
            
            // Check for pending chat message from table mappings
            const pendingMessage = localStorage.getItem('pendingChatMessage');
            if (pendingMessage) {
                inputValue = pendingMessage;
                localStorage.removeItem('pendingChatMessage');
            }
            
            // Connect WebSocket for both main chat page and specific chat pages
            if ($page.url.pathname === '/c' || $page.url.pathname === '/c/') {
                console.log('[Main Chat Page] On main chat page, ready for user input');
                // Don't connect WebSocket immediately for new chats - wait for user to send message
            } else if (urlChatId) {
                console.log('[Main Chat Page] On specific chat page, connecting WebSocket');
                // Initialize from URL and connect WebSocket
                initializeChatFromUrl();
            }
        }
    });

    onDestroy(() => {
        console.log('/c page destroying, cleaning up WebSocket');
        if (ws) {
            if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                ws.close(1000, 'Component destroyed');
            }
            ws = null;
        }
        isRedirecting = false;
        isCreating = false;
        isLoading = false;
    });

    // Load chat history from API
    async function loadChatHistory(chatId: number) {
        try {
            console.log('Loading chat history for chat ID:', chatId);
            const chatMessages = await newChatApi.getMessages(chatId);
            
            // Process API messages to match WebSocket message format
            const processedMessages = chatMessages.map((apiMessage: any) => {
                console.log('Raw API message:', apiMessage);
                
                // For user messages, use as-is
                if (apiMessage.role === 'user') {
                    return {
                        ...apiMessage,
                        timestamp: apiMessage.created_at
                    };
                }
                
                // For assistant messages, parse the JSON content properly
                if (apiMessage.role === 'assistant') {
                    try {
                        let parsedContent;
                        
                        // Check if content is already an object
                        if (typeof apiMessage.content === 'object' && apiMessage.content !== null) {
                            parsedContent = apiMessage.content;
                        } else if (typeof apiMessage.content === 'string') {
                            // Try to parse the content as JSON
                            parsedContent = JSON.parse(apiMessage.content);
                        } else {
                            // Handle null or undefined content
                            parsedContent = { content: null, data_response: null };
                        }
                        
                        console.log('Parsed assistant message content:', parsedContent);
                        
                        // Structure the message to match WebSocket format
                        return {
                            id: apiMessage.id,
                            role: 'assistant',
                            content: parsedContent.content || '',
                            data_response: parsedContent.data_response || null,
                            timestamp: apiMessage.created_at,
                            chat_id: chatId
                        };
                    } catch (parseError) {
                        // If parsing fails, treat as plain text content
                        console.log('Could not parse assistant message as JSON, using as plain text:', parseError);
                        return {
                            id: apiMessage.id,
                            role: 'assistant',
                            content: apiMessage.content || '',
                            data_response: null,
                            timestamp: apiMessage.created_at,
                            chat_id: chatId
                        };
                    }
                }
                
                // Fallback for any other cases
                return {
                    ...apiMessage,
                    timestamp: apiMessage.created_at
                };
            });
            
            console.log('Processed API messages:', processedMessages);
            messages = processedMessages;
        } catch (error) {
            console.error('Error loading chat history:', error);
            // Don't throw error for 404 - this might be a new chat that doesn't exist yet
            if (error.message?.includes('404') || error.message?.includes('No Chat matches')) {
                console.log('Chat not found, probably a new chat - continuing with empty messages');
                messages = [];
            }
        }
    }

    function connectWebSocket() {
        // Don't create a new connection if one already exists and is connected
        if (ws && ws.readyState === WebSocket.OPEN) {
            console.log('WebSocket already connected, reusing existing connection');
            return;
        }

        // Close existing connection if it exists
        if (ws) {
            if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                console.log('Closing existing WebSocket connection, state:', ws.readyState);
                ws.close(1000, 'Creating new connection');
            }
            ws = null;
        }
        
        const token = get(authToken);
        if (!token) {
            console.error('No auth token available for WebSocket connection');
            connectionStatus.set('disconnected');
            return;
        }

        // Use the /ws/chat/ endpoint without chat_id for new conversations
        const wsUrl = `${WEBSOCKET_BASE_URL}/ws/chat/?token=${encodeURIComponent(token as string)}`;
        
        console.log('Connecting to WebSocket:', wsUrl);
        connectionStatus.set('connecting');
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            isConnected = true;
            connectionStatus.set('connected');
            console.log('WebSocket connected successfully');
        };

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            handleWebSocketMessage(data);
        };

        ws.onclose = (event) => {
            isConnected = false;
            connectionStatus.set('disconnected');
            console.log('WebSocket disconnected:', event.code, event.reason);
            // Don't auto-reconnect - let user manually retry by sending a message
        };

        ws.onerror = (error) => {
            console.error('WebSocket error:', error);
            console.log('Failed to connect to:', wsUrl);
            connectionStatus.set('disconnected');
        };
    }

    function connectToChat(chatId: number) {
        // Close existing connection if it exists
        if (ws) {
            console.log('Closing existing WebSocket connection');
            ws.close();
            ws = null;
        }
        
        const token = get(authToken);
        if (!token) {
            console.error('No auth token available for WebSocket connection');
            connectionStatus.set('disconnected');
            return;
        }

        // Connect to the specific chat endpoint
        const wsUrl = `${WEBSOCKET_BASE_URL}/ws/chat/${chatId}/?token=${encodeURIComponent(token as string)}`;
        
        console.log('Connecting to WebSocket for chat:', wsUrl);
        connectionStatus.set('connecting');
        ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            isConnected = true;
            connectionStatus.set('connected');
            console.log('WebSocket connected successfully to chat:', chatId);
        };

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            handleWebSocketMessage(data);
        };

        ws.onclose = (event) => {
            isConnected = false;
            connectionStatus.set('disconnected');
            console.log('WebSocket disconnected:', event.code, event.reason);
        };

        ws.onerror = (error) => {
            console.error('WebSocket error:', error);
            connectionStatus.set('disconnected');
        };
    }

    function handleWebSocketMessage(data: any) {
        console.log('Received WebSocket message:', data);
        
        if (data.type === 'message') {
            const message = data.message;
            
            // Handle initial chat info message from backend connection
            if (message.id && message.title && message.user && !message.role && !message.content) {
                console.log('Received initial chat info from backend:', message);
                // This is the initial chat info sent by backend on connection
                if (!$chatIdStore && !showConversation && !isRedirecting) {
                    const chatId = message.id;
                    chatIdStore.set(chatId);
                    currentChatId = chatId;
                    showConversation = true;
                    isFromWebSocketTransition = true;
                    isRedirecting = true; // Set redirecting flag
                    
                    console.log('Set chatId in store from backend connection:', chatId);
                    console.log('Redirecting to chat page:', `/c/${chatId}`);
                    
                    // Close current WebSocket before navigation
                    if (ws) {
                        console.log('Closing WebSocket before redirect');
                        ws.close(1000, 'Switching to specific chat');
                        ws = null;
                    }
                    
                    // Dispatch custom event to refresh sidebar BEFORE navigation
                    if (browser) {
                        window.dispatchEvent(new CustomEvent('chatCreated', { 
                            detail: { chatId: chatId } 
                        }));
                    }
                    
                    // Navigate to the chat URL (the [id] page will handle WebSocket connection)
                    goto(`/c/${chatId}`);
                }
                return; // Don't add this to messages array as it's not a chat message
            }
            
            // Only add message if it's not already in the array (prevent duplicates)
            const messageExists = messages.some(m => m.id === message.id);
            if (!messageExists) {
                messages = [...messages, message];
                console.log('Added message to chat, total messages:', messages.length);
            } else {
                console.log('Message already exists, skipping duplicate');
            }
            
            // Update URL and show conversation interface when we get a chat_id from actual chat messages
            if (message.chat_id && !showConversation) {
                console.log('Setting up new chat with ID:', message.chat_id);
                currentChatId = message.chat_id;
                chatIdStore.set(message.chat_id); // Update the store
                showConversation = true;
                // Mark this as a WebSocket transition to prevent API call
                isFromWebSocketTransition = true;
                
                // Close current WebSocket and reconnect to the specific chat
                if (ws && ws.readyState === WebSocket.OPEN) {
                    ws.close(1000, 'Switching to specific chat');
                    ws = null;
                }
                
                // Navigate to the new chat URL
                goto(`/c/${message.chat_id}`);
                
                // Reconnect WebSocket to the specific chat
                connectToChat(message.chat_id);
                
                // Dispatch custom event to refresh sidebar
                if (browser) {
                    window.dispatchEvent(new CustomEvent('chatCreated', { 
                        detail: { chatId: message.chat_id } 
                    }));
                }
            } else if (message.chat_id && currentChatId && message.chat_id !== currentChatId) {
                // If we receive a message for a different chat, update the URL
                console.log('Switching to different chat:', message.chat_id);
                currentChatId = message.chat_id;
                chatIdStore.set(message.chat_id); // Update the store
                isFromWebSocketTransition = true;
                goto(`/c/${message.chat_id}`);
                
                // Dispatch custom event to refresh sidebar
                if (browser) {
                    window.dispatchEvent(new CustomEvent('chatCreated', { 
                        detail: { chatId: message.chat_id } 
                    }));
                }
            }
        } else if (data.type === 'loading') {
            isLoading = data.loading;
            console.log('Loading state changed:', isLoading);
        }
    }

    function handleInput(event: Event) {
        const textarea = event.target as HTMLTextAreaElement;
        inputValue = textarea.value;
        // isInputEmpty will be updated reactively
        
        // Auto-resize textarea
        textarea.style.height = 'auto';
        const scrollHeight = textarea.scrollHeight;
        const minHeight = 30;
        const maxHeight = 320;
        
        if (scrollHeight <= maxHeight) {
            textarea.style.height = Math.max(scrollHeight, minHeight) + 'px';
            textarea.style.overflowY = 'hidden';
        } else {
            textarea.style.height = maxHeight + 'px';
            textarea.style.overflowY = 'auto';
        }
    }

    // Switch to a different chat without recreating WebSocket connection
    function switchToChat(chatId: number) {
        if (chatId === currentChatId) return;
        
        currentChatId = chatId;
        chatIdStore.set(chatId); // Update the store
        showConversation = true;
        
        // Clear current messages and load history for the new chat
        messages = [];
        loadChatHistory(chatId);
        
        // Update URL
        goto(`/c/${chatId}`);
    }

    async function startNewConversation(event?: Event) {
        if (event) {
            event.preventDefault();
        }
        
        if (isInputEmpty || isCreating || isRedirecting) return;

        const firstMessage = inputValue.trim();
        if (!firstMessage) return;

        isCreating = true;
        isRedirecting = true; // Set redirecting flag to prevent re-connection
        
        // Clear input immediately
        const messageToSend = inputValue;
        inputValue = '';
        // isInputEmpty will be updated reactively

        try {
            // Connect WebSocket if not already connected
            if (!ws || ws.readyState !== WebSocket.OPEN) {
                connectWebSocket();
                // Wait for connection to establish
                await new Promise(resolve => setTimeout(resolve, 2000));
                
                // Check if connection was successful
                if (!ws || ws.readyState !== WebSocket.OPEN) {
                    toast.error('Unable to connect to chat service. Please try again.');
                    isRedirecting = false;
                    isCreating = false;
                    inputValue = messageToSend; // Restore input
                    return;
                }
            }
            
            // Set loading immediately when starting conversation
            isLoading = true;
            
            // Send via WebSocket - use the chat ID from store (will be null for new conversations)
            const messageData = {
                message: messageToSend.trim(),
                chat_id: $chatIdStore // Use the chat ID from store, null if not set yet
            };

            ws?.send(JSON.stringify(messageData));
            
        } catch (error) {
            console.error('Error starting conversation:', error);
            // Reset input on error
            inputValue = messageToSend;
            // Reset loading state on error
            isLoading = false;
            isRedirecting = false;
        } finally {
            isCreating = false;
        }
    }

    async function sendMessage(content: string) {
        if (!content.trim() || isRedirecting) return;

        try {
            // Connect WebSocket if not already connected
            if (!ws || ws.readyState !== WebSocket.OPEN) {
                connectWebSocket();
                // Wait for connection to establish
                await new Promise(resolve => setTimeout(resolve, 2000));
                
                // Check if connection was successful
                if (!ws || ws.readyState !== WebSocket.OPEN) {
                    toast.error('Unable to connect to chat service. Please try again.');
                    return;
                }
            }

            // Set loading immediately when sending message
            isLoading = true;

            // Clear input immediately
            inputValue = '';
            // isInputEmpty will be updated reactively

            const messageData = {
                message: content.trim(),
                chat_id: $chatIdStore
            };

            ws.send(JSON.stringify(messageData));
        } catch (error) {
            console.error('Error sending message:', error);
            // Reset loading state on error
            isLoading = false;
        }
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            if (showConversation && currentChatId) {
                sendMessage(inputValue);
            } else {
                startNewConversation();
            }
        }
    }

    // Voice recording functions
    function insertTextAtCursor(text: string) {
        inputValue += text;
    }

    async function startVoiceRecording() {
        recordingLoading = true;
        try {
            // Request microphone permission
            let stream = await navigator.mediaDevices
                .getUserMedia({ audio: true })
                .catch(function (err) {
                    toast.error(`Permission denied when accessing microphone: ${err}`);
                    recordingLoading = false;
                    return null;
                });

            if (stream) {
                // Permission granted, start recording
                recording = true;
                // Keep recordingLoading true until recording actually starts
                const tracks = stream.getTracks();
                tracks.forEach((track) => track.stop());
            }
            
            if (!stream) {
                recordingLoading = false;
            }
            
            stream = null;
        } catch {
            toast.error('Permission denied when accessing microphone');
            recordingLoading = false;
        }
    }

    function onVoiceRecordingStarted() {
        recordingLoading = false;
    }

    function onVoiceRecordingCancel() {
        recording = false;
        recordingLoading = false;
    }

    function onVoiceRecordingConfirm(data: any) {
        const { text } = data.detail;
        recording = false;
        recordingLoading = false;
        insertTextAtCursor(text);
    }
</script>

<svelte:head>
    <title>Chat - MOSPI</title>
</svelte:head>

{#if !showConversation}
    <!-- Initial Centered Input (like /chat) -->
    <div class="h-screen flex flex-col items-center justify-center">
        <div class="w-full max-w-2xl mx-auto px-4">
            <!-- MOSPI Logo -->
            <div class="w-full flex justify-center mb-8">
                <img 
                    src="/MOSPI-Logo.svg" 
                    alt="MOSPI - Ministry of Statistics and Programme Implementation" 
                    class="h-20 w-auto"
                />
            </div>
            
            <!-- Centered Input Area -->
            <div class="w-full flex justify-center">
                <div class="w-full">
                    {#if recording}
                        <VoiceRecording
                            bind:recording
                            on:started={onVoiceRecordingStarted}
                            on:cancel={onVoiceRecordingCancel}
                            on:confirm={onVoiceRecordingConfirm}
                        />
                    {:else}
                        <input type="file" hidden multiple>
                        <form class="w-full flex flex-col gap-1.5" on:submit|preventDefault={startNewConversation}>
                            <div class="flex-1 flex flex-col relative w-full shadow-lg rounded-3xl transition px-1 bg-white/90 dark:bg-gray-2 dark:text-gray-12" dir="auto">
                                <div class="px-2.5">
                                    <div class="scrollbar-hidden rtl:text-right ltr:text-left bg-transparent dark:text-gray-12 outline-hidden w-full pt-2.5 pb-[5px] px-1 resize-none h-fit max-h-80 overflow-auto" id="chat-input-container">
                                        <div class="relative w-full min-w-full h-full min-h-fit input-prose">
                                            <textarea
                                                placeholder="How can I help you today?"
                                                class="w-full resize-none text-base text-gray-12 dark:text-gray-12 placeholder-gray-9 dark:placeholder-gray-9 bg-transparent border-none outline-none font-normal min-h-[30px] max-h-80 pr-2 pt-3 scrollbar-hidden"
                                                style="font-family: system-ui, sans-serif; overflow-y: hidden;"
                                                bind:value={inputValue}
                                                on:input={handleInput}
                                                on:keydown={handleKeyDown}
                                                disabled={isCreating}
                                            ></textarea>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="flex justify-between mt-0.5 mb-2.5 mx-0.5 max-w-full" dir="ltr">
                                    <div class="ml-1 self-end flex items-center flex-1 max-w-[80%]">
                                        <!-- Plus button removed -->
                                    </div>
                                    
                                    <div class="self-end flex space-x-1 mr-1 shrink-0">
                                        <div class="flex">
                                            <button 
                                                id="voice-input-button" 
                                                class="text-gray-11 dark:text-gray-11 hover:text-gray-12 dark:hover:text-gray-12 transition rounded-full p-1.5 mr-0.5 self-center {recordingLoading || recording ? 'cursor-not-allowed opacity-50' : ''}" 
                                                type="button" 
                                                aria-label="Voice Input"
                                                on:click={startVoiceRecording}
                                                disabled={recordingLoading || recording}
                                            >
                                                {#if recordingLoading || (recording && recordingLoading)}
                                                    <div class="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-8"></div>
                                                {:else}
                                                    <Mic class="w-5 h-5 translate-y-[0.5px]" />
                                                {/if}
                                            </button>
                                        </div>
                                        <div class="flex items-center">
                                            <div class="flex">
                                                <button 
                                                    id="send-message-button" 
                                                    class="text-white transition rounded-full p-1.5 self-center {isInputEmpty || isCreating || isLoading ? 'bg-gray-4 dark:bg-gray-6 cursor-not-allowed' : 'bg-primary hover:bg-primary/90'}" 
                                                    type="submit" 
                                                    disabled={isInputEmpty || isCreating || isLoading}
                                                >
                                                    {#if isCreating || isLoading}
                                                        <div class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                                    {:else}
                                                        <ArrowUp class="size-5" />
                                                    {/if}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Disclaimer: constrained to the input width and muted (11px) -->
                            <div class="mt-2 mx-auto w-full max-w-2xl px-4">
                                <p class="text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
                                    The MoSPI StatsDoc AI Assistant is an AI system. This AI chatbot is designed to answer queries related to MoSPI documents that are selected while asking queries. For more accurate and relevant responses, users are encouraged to provide prompts with clarity and context. There may be different responses for same query as they are generated by Large Language Model that are probabilistic in nature. By accessing this service, users agree to the following <a href="#" class="underline text-primary ml-1" on:click|preventDefault={() => (disclaimerOpen = true)}>Disclaimer</a>.
                                </p>
                            </div>

                            <div class="mb-1"></div>
                        </form>
                    {/if}
                </div>
            </div>
        </div>
    </div>
    {/if}

    <!-- Shared DisclaimerDialog (single instance) -->
    <DisclaimerDialog bind:open={disclaimerOpen} />

<style>
    :global(.prose table) {
        font-size: 0.75rem;
        border-collapse: collapse;
        width: 100%;
    }
    
    :global(.prose th),
    :global(.prose td) {
        border: 1px solid var(--gray-5);
        padding: 0.25rem 0.5rem;
        text-align: left;
    }
    
    :global(.prose th) {
        background-color: var(--gray-3);
        font-weight: 600;
    }

    :global(.dark .prose th) {
        background-color: var(--gray-6);
        border-color: var(--gray-7);
    }

    :global(.dark .prose td) {
        border-color: var(--gray-7);
    }

    /* Chart container styling */
    :global(.chart-container) {
        width: 100%;
        max-width: 100%;
        overflow: hidden;
    }

    :global(.chart-container svg) {
        max-width: 100%;
        height: auto;
    }

    :global(.chart-container div[id^="plotly"]) {
        max-width: 100% !important;
        width: 100% !important;
    }

    :global(.chart-container .plotly-graph-div) {
        max-width: 100% !important;
        width: 100% !important;
    }
</style>
