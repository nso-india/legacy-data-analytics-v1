<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { ArrowUp, Copy, Mic, Check, X, MicOff, Info } from 'lucide-svelte';
	import { onMount, onDestroy } from 'svelte';
	import { browser } from '$app/environment';
	import { writable, get } from 'svelte/store';
	import { newChatApi } from '$lib/api/newchat.js';
	import { speechApi } from '$lib/api/speech.js';
	import { WEBSOCKET_BASE_URL } from '$lib/constants.js';
	import { authToken } from '$lib/stores';
	import { toast } from 'svelte-sonner';
	import DOMPurify from 'dompurify';
	import { copyToClipboard } from '$lib/utils';
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import Maximize from 'lucide-svelte/icons/maximize';
	import Minimize from 'lucide-svelte/icons/minimize';
	import XIcon from 'lucide-svelte/icons/x';

	// Import components for rich content rendering
	import MarkdownRenderer from '$lib/components/rag/MarkdownRenderer.svelte';
	import PlotlyChart from '$lib/components/charts/PlotlyChart.svelte';
	import VoiceRecording from '$lib/components/VoiceRecording.svelte';
	import LoadingOverlay from '$lib/components/LoadingOverlay.svelte';
	import DisclaimerDialog from '$lib/components/DisclaimerDialog.svelte';

	// Language interface
	interface Language {
		id: string;
		code: string;
		name: string;
		is_active: boolean;
		display_order: number;
	}

	// Types for our message structure
	interface MessageContent {
		content: string;
		data_response?: {
			text?: string;
			dataframe?: string;
			figure?: any;
			table_names_identified?: string[];
			documents_relevance?: any[];
		};
	}

	interface ChatMessage {
		id: number;
		role: 'user' | 'assistant';
		content: string | MessageContent; // API returns parsed object, WebSocket sends string
		created_at?: string;
		timestamp?: string;
		chat_id?: number;
	}

	// Get conversation ID from URL params
	let conversationId: number;
	let messages: ChatMessage[] = [];
	let loading = true;
	let error = '';
	let sending = false;

	let chatData: any = null;
	let showTableData = false;
	let showTablesDropdown = false;
	let selectedSnapshotIndex = 0;
	let currentPage = 0;
	let rowsPerPage = 50; // Show more rows for expanded view
	let chartMode = false; // Toggle for chart visualization
	let isTableModalOpen = false; // For expanded table view
	let expandedTableIndex = 0; // Track which table is expanded
	
	$: rowCount = chatData?.data_snapshots?.[selectedSnapshotIndex]?.data_json?.length || 0;
	$: columnCount = chatData?.data_snapshots?.[selectedSnapshotIndex]?.columns?.length || 0;
	$: totalPages = chatData?.data_snapshots?.[selectedSnapshotIndex]?.data_json ? Math.ceil(chatData.data_snapshots[selectedSnapshotIndex].data_json.length / rowsPerPage) : 0;
	$: paginatedData = chatData?.data_snapshots?.[selectedSnapshotIndex]?.data_json?.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage) || [];
	$: selectedSnapshot = chatData?.data_snapshots?.[selectedSnapshotIndex];
	
	function nextPage() {
		console.log('Next page clicked. Current:', currentPage, 'Total:', totalPages);
		if (currentPage < totalPages - 1) {
			currentPage++;
			console.log('New page:', currentPage);
		}
	}
	
	function prevPage() {
		console.log('Previous page clicked. Current:', currentPage);
		if (currentPage > 0) {
			currentPage--;
			console.log('New page:', currentPage);
		}
	}

	// WebSocket connection
	let ws: WebSocket | null = null;
	let wsConnected = false;
	const connectionStatus = writable<'connecting' | 'connected' | 'disconnected'>('disconnected');

	// Input handling
	let inputValue = '';
	let isInputEmpty = true;
	let textarea: HTMLTextAreaElement;
	let messagesContainer: HTMLElement;

	// Edit message handling
	let editingMessageId: string | null = null;
	let editValue = '';
	let editTextarea: HTMLTextAreaElement;

	// Loading states
	let isLoading = false;
	let creatingTableChat = false;

	// Theme support for markdown
	let theme: 'light' | 'dark' | 'auto' = 'auto';

	// Voice recording state
	let isVoiceRecording = false;
	let recordingLoading = false;
	
	// Disclaimer dialog (shared component)
	let disclaimerOpen = false;
	
	// Language selection
	let availableLanguages: any[] = [];
	let selectedLanguageId: string | null = null;
	


	// Voice recording handlers
	function handleVoiceRecordingConfirm(event: CustomEvent) {
		const { text, file, blob } = event.detail;
		
		if (text && text.trim()) {
			// Use transcribed text
			inputValue = text.trim();
			isInputEmpty = false;
			
			// Focus textarea and adjust height
			if (textarea) {
				textarea.focus();
				handleInput({ target: textarea } as any);
			}
		} else if (file || blob) {
			// Handle file/blob if needed (for future file upload functionality)
			console.log('Voice recording file/blob received:', { file, blob });
		}
		
		// Stop recording
		isVoiceRecording = false;
	}

	function handleVoiceRecordingCancel() {
		isVoiceRecording = false;
		recordingLoading = false;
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
				isVoiceRecording = true;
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

	// Helper function to normalize message content
	function getMessageContent(message: ChatMessage): string {
		try {
			if (typeof message.content === 'string') {
				return message.content;
			} else if (message.content && typeof message.content === 'object') {
				// Debug logging for chart mode
				if (message.content.chart_html || message.content.text) {
					console.log('DEBUG: Chart mode message detected:', {
						hasChartHtml: !!message.content.chart_html,
						hasText: !!message.content.text,
						contentKeys: Object.keys(message.content),
						contentType: typeof message.content
					});
				}
				return message.content.content || '';
			}
			return '';
		} catch (error) {
			console.warn('Error processing message content:', error);
			return 'Error displaying message content';
		}
	}

	// Helper function to get data response
	function getDataResponse(message: ChatMessage) {
		try {
			if (typeof message.content === 'object' && message.content && message.content.data_response) {
				return message.content.data_response;
			}
			return null;
		} catch (error) {
			console.warn('Error processing data response:', error);
			return null;
		}
	}

	// Helper function to format timestamp
	function formatTimestamp(message: ChatMessage): string {
		const timestamp = message.created_at || message.timestamp;
		if (!timestamp) return '';
		
		const date = new Date(timestamp);
		return date.toLocaleDateString('en-US', { 
			month: '2-digit', 
			day: '2-digit', 
			year: 'numeric'
		}) + ' at ' + date.toLocaleTimeString('en-US', { 
			hour: 'numeric', 
			minute: '2-digit',
			hour12: true
		});
	}
	// Create table-specific chat from message
	async function createTableChat(messageId: number) {
		if (!messageId) {
			toast.error('Cannot create table chat: message ID missing');
			return;
		}
		
		creatingTableChat = true;
		try {
			const response = await newChatApi.createTableSpecificChat(messageId, 'Table Analysis Chat');
			toast.success('Table chat created successfully!');
			
			if (response && response.chat_id) {
				goto(`/c/${response.chat_id}`);
			}
		} catch (error) {
			console.error('Error creating table chat:', error);
			toast.error('Failed to create table chat');
		} finally {
			creatingTableChat = false;
		}
	}

	// Auto-scroll to bottom when messages change
	function scrollToBottom() {
		if (messagesContainer) {
			setTimeout(() => {
				messagesContainer.scrollTop = messagesContainer.scrollHeight;
			}, 100);
		}
	}

	function handleInput(event: Event) {
		const textarea = event.target as HTMLTextAreaElement;
		inputValue = textarea.value;
		isInputEmpty = inputValue.trim() === '';
		
		// Reset height to auto to get the actual scroll height
		textarea.style.height = 'auto';
		
		// Set height based on scroll height, but within min/max bounds
		const scrollHeight = textarea.scrollHeight;
		const minHeight = 30; // min-h-[30px]
		const maxHeight = 320; // max-h-80 (80 * 4px = 320px)
		
		if (scrollHeight <= maxHeight) {
			textarea.style.height = Math.max(scrollHeight, minHeight) + 'px';
			textarea.style.overflowY = 'hidden';
		} else {
			textarea.style.height = maxHeight + 'px';
			textarea.style.overflowY = 'auto';
		}
	}

	async function sendMessage() {
		if (isInputEmpty || sending) return;

		const messageContent = inputValue.trim();
		if (!messageContent) return;

		// Clear input immediately for smooth UX
		inputValue = '';
		isInputEmpty = true;
		sending = true;

		// Reset textarea height
		if (textarea) {
			textarea.style.height = '30px';
		}

		try {
			// If we don't have a valid conversation ID or WebSocket connection, 
			// we need to create a new chat first
			if (!conversationId || !wsConnected) {
				// Create new chat via API
				const newChat = await newChatApi.createChat(messageContent);
				
				// Navigate to the new chat page
				if (newChat && newChat.id) {
					window.location.href = `/c/${newChat.id}`;
					return;
				} else {
					throw new Error('Failed to create new chat');
				}
			}

			// Add user message immediately to UI (optimistic update)
			const userMessage: ChatMessage = {
				id: `temp-${Date.now()}`, // Temporary ID with prefix
				role: 'user',
				content: messageContent,
				created_at: new Date().toISOString(),
				chat_id: conversationId
			};
			messages = [...messages, userMessage];
			scrollToBottom();

			// Set loading immediately when user sends message
			isLoading = true;

			// Send via WebSocket
			if (ws && ws.readyState === WebSocket.OPEN) {
				const messageData = {
					message: messageContent,
					chat_id: conversationId,
					mode: chartMode ? 'chart' : 'normal',
					language_id: selectedLanguageId
				};
				ws.send(JSON.stringify(messageData));
			} else {
				throw new Error('WebSocket not connected');
			}

		} catch (err) {
			console.error('Message sending failed:', err);
			error = 'Unable to send message. Please check your connection.';
			
			// Remove the optimistic message on error
			messages = messages.filter(m => !m.id.toString().startsWith('temp-'));
			
			// Restore input value
			inputValue = messageContent;
			isInputEmpty = false;
			
			// Reset loading state on error
			isLoading = false;
		} finally {
			sending = false;
		}
	}

	function handleWebSocketMessage(data: any) {
		console.log('Received WebSocket message:', data);
		
		try {
			switch (data.type) {
				case 'message':
					const message = data.message;
					
					// Only add messages for this specific chat
					if (message.chat_id === conversationId) {
						// Remove any temporary/optimistic messages
						messages = messages.filter(m => !m.id.toString().startsWith('temp-'));
						
						// Add the new message if it doesn't already exist
						const messageExists = messages.some(m => m.id === message.id);
						if (!messageExists) {
							try {
								// Convert WebSocket message to our format
								let messageContent;
								if (message.role === 'assistant') {
									// For assistant messages, preserve chart_html and other fields
									if (typeof message.content === 'object' && message.content !== null) {
										messageContent = message.content;
									} else {
										messageContent = {
											content: message.content,
											data_response: message.data_response
										};
									}
								} else {
									messageContent = message.content;
								}
								
								const newMessage: ChatMessage = {
									id: message.id,
									role: message.role,
									content: messageContent,
									created_at: message.timestamp,
									chat_id: message.chat_id
								};
								
								// Validate the message can be processed before adding
								getMessageContent(newMessage);
								
								messages = [...messages, newMessage];
								scrollToBottom();
							} catch (error) {
								console.warn('Skipping invalid WebSocket message:', message.id, error);
							}
						}
					}
					break;
					
				case 'loading':
					isLoading = data.loading;
					console.log('Loading state changed:', isLoading);
					break;
					
				case 'error':
					console.error('WebSocket error:', data.message);
					error = data.message || 'An error occurred while processing your request.';
					isLoading = false;
					break;
					
				default:
					console.log('Unknown WebSocket message type:', data.type);
			}
		} catch (error) {
			console.error('Error handling WebSocket message:', error);
		}
	}

	function connectWebSocket() {
		// Don't create a new connection if one already exists and is connected
		if (ws && ws.readyState === WebSocket.OPEN) {
			console.log('WebSocket already connected');
			return;
		}

		// Don't connect if we don't have a valid conversation ID
		if (!conversationId || isNaN(conversationId)) {
			console.log('No valid conversation ID, skipping WebSocket connection');
			return;
		}

		// Close existing connection if it exists
		if (ws) {
			if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
				console.log('Closing existing WebSocket before creating new one, state:', ws.readyState);
				ws.close(1000, 'Creating new connection');
			}
			ws = null;
		}

		// Get auth token from store
		const token = get(authToken);
		if (!token) {
			console.error('No auth token available for WebSocket connection');
			error = 'Authentication required. Please log in again.';
			return;
		}

		// Use the conversation ID from the URL
		const chatId = conversationId;
		const wsUrl = `${WEBSOCKET_BASE_URL}/ws/chat/${chatId}/?token=${encodeURIComponent(token)}`;
		
		connectionStatus.set('connecting');
		ws = new WebSocket(wsUrl);

		ws.onopen = () => {
			wsConnected = true;
			connectionStatus.set('connected');
			console.log('WebSocket connected successfully to chat:', chatId);
			error = ''; // Clear any previous errors
		};

		ws.onmessage = (event) => {
			const data = JSON.parse(event.data);
			handleWebSocketMessage(data);
		};

		ws.onclose = (event) => {
			wsConnected = false;
			connectionStatus.set('disconnected');
			console.log('WebSocket disconnected:', event.code, event.reason);
		};

		ws.onerror = (error) => {
			console.error('WebSocket error:', error);
			connectionStatus.set('disconnected');
			wsConnected = false;
		};
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			sendMessage();
		}
	}

	// Edit message functions
	function startEditMessage(messageId: string, currentContent: string) {
		editingMessageId = messageId;
		editValue = currentContent;
		setTimeout(() => {
			if (editTextarea) {
				editTextarea.focus();
				editTextarea.style.height = 'auto';
				editTextarea.style.height = editTextarea.scrollHeight + 'px';
			}
		}, 50);
	}

	function cancelEdit() {
		editingMessageId = null;
		editValue = '';
	}

	function handleEditInput(event: Event) {
		const textarea = event.target as HTMLTextAreaElement;
		editValue = textarea.value;
		
		// Auto-resize textarea
		textarea.style.height = 'auto';
		const scrollHeight = textarea.scrollHeight;
		const minHeight = 40;
		const maxHeight = 200;
		
		if (scrollHeight <= maxHeight) {
			textarea.style.height = Math.max(scrollHeight, minHeight) + 'px';
			textarea.style.overflowY = 'hidden';
		} else {
			textarea.style.height = maxHeight + 'px';
			textarea.style.overflowY = 'auto';
		}
	}

	function handleEditKeyDown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			saveEditMessage();
		} else if (event.key === 'Escape') {
			event.preventDefault();
			cancelEdit();
		}
	}

	function saveEditMessage() {
		if (!editingMessageId || editValue.trim() === '') return;
		
		// Update the message content locally
		messages = messages.map(msg => {
			if (msg.id === editingMessageId) {
				return { ...msg, content: editValue.trim() };
			}
			return msg;
		});
		
		// Reset edit state
		editingMessageId = null;
		editValue = '';
	}

	async function copyMessage(content: string | MessageContent) {
		try {
			let textContent = '';
			
			if (typeof content === 'string') {
				textContent = content;
			} else if (content && typeof content === 'object') {
				// Try to extract text from various content structures
				textContent = content.content || content.text || '';
				
				// If no direct text content, try to get it from data_response
				if (!textContent && content.data_response?.text) {
					textContent = content.data_response.text;
				}
			}
			
			if (textContent && textContent.trim()) {
				const success = await copyToClipboard(textContent);
				if (success) {
					toast.success('Successfully copied to clipboard');
				} else {
					toast.error('Failed to copy to clipboard');
				}
			} else {
				toast.error('No content to copy');
			}
		} catch (err) {
			console.error('Failed to copy:', err);
			toast.error('Failed to copy to clipboard');
		}
	}

	async function loadChatDetails() {
		try {
			console.log('Loading chat details for chat ID:', conversationId);
			chatData = await newChatApi.getChatDetails(conversationId);
			console.log('Chat data loaded:', chatData);
			console.log('Data snapshots:', chatData?.data_snapshots);
		} catch (err) {
			console.error('Error loading chat details:', err);
			if (!err.message?.includes('404')) {
				console.warn('Failed to load chat details, but continuing');
			}
		}
	}

	async function loadChatHistory() {
		try {
			console.log('Loading chat history for chat ID:', conversationId);
			await loadChatDetails();
			const chatMessages = await newChatApi.getMessages(conversationId);
			
			// Process API messages to properly handle content structure
			const processedMessages = (chatMessages || []).map((apiMessage: any) => {
				console.log('Raw API message:', apiMessage);
				
				// For user messages, use as-is
				if (apiMessage.role === 'user') {
					return {
						...apiMessage,
						timestamp: apiMessage.created_at || apiMessage.timestamp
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
						
						// Structure the message - preserve all fields including chart_html
						return {
							id: apiMessage.id,
							role: 'assistant',
							content: parsedContent, // Preserve all fields: content, data_response, chart_html, etc.
							created_at: apiMessage.created_at,
							timestamp: apiMessage.created_at || apiMessage.timestamp,
							chat_id: conversationId
						};
					} catch (parseError) {
						// If parsing fails, treat as plain text content
						console.log('Could not parse assistant message as JSON, using as plain text:', parseError);
						return {
							id: apiMessage.id,
							role: 'assistant',
							content: {
								content: apiMessage.content || '',
								data_response: null
							},
							created_at: apiMessage.created_at,
							timestamp: apiMessage.created_at || apiMessage.timestamp,
							chat_id: conversationId
						};
					}
				}
				
				// Fallback for any other cases
				return {
					...apiMessage,
					timestamp: apiMessage.created_at || apiMessage.timestamp
				};
			});
			
			// Filter out any messages that might cause frontend errors
			const validMessages = processedMessages.filter(msg => {
				try {
					// Test if we can safely process the message
					getMessageContent(msg);
					return true;
				} catch (error) {
					console.warn('Filtering out invalid message:', msg.id, error);
					return false;
				}
			});
			
			console.log('Processed API messages:', validMessages);
			messages = validMessages;
		} catch (err) {
			console.error('Error loading chat history:', err);
			// Don't show error for 404 - might be a new chat
			if (!err.message?.includes('404') && !err.message?.includes('No Chat matches')) {
				error = 'Failed to load chat history.';
			}
			messages = [];
		}
	}

	// Initialize on mount
	onMount(() => {
		if (browser && $page.params.id) {
			conversationId = parseInt($page.params.id);
			if (!isNaN(conversationId)) {
				loadChatHistory().finally(() => {
					loading = false;
					scrollToBottom();
				});
				connectWebSocket();
				
				// Fetch available languages
				newChatApi.getLanguages().then((languages) => {
					availableLanguages = languages || [];
					// Set default language to first available if exists
					if (availableLanguages.length > 0 && !selectedLanguageId) {
						selectedLanguageId = availableLanguages[0].id;
					}
				}).catch((error) => {
					console.error('Error fetching languages:', error);
				});
			} else {
				error = 'Invalid chat ID';
				loading = false;
			}
		}
	});

	// Cleanup on destroy
	onDestroy(() => {
		console.log('/c/[id] page destroying, cleaning up WebSocket');
		if (ws) {
			if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
				ws.close(1000, 'Component destroyed');
			}
			ws = null;
		}
		wsConnected = false;
	});

	// Reactive statements - Only handle navigation, WebSocket connects in onMount
	$: if ($page.params.id && browser) {
		const newId = parseInt($page.params.id);
		if (newId !== conversationId && !isNaN(newId)) {
			conversationId = newId;
			loading = true;
			error = '';
			
			// Close existing WebSocket connection
			if (ws) {
				if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
					ws.close(1000, 'Switching to new chat');
				}
				ws = null;
				wsConnected = false;
			}
			
			loadChatHistory().finally(() => {
				loading = false;
				scrollToBottom();
			});
			
			// Connect WebSocket for the new chat
			connectWebSocket();
		}
	}

	// Auto-scroll when messages change
	$: if (messages.length > 0) {
		setTimeout(scrollToBottom, 100);
	}

</script>

<svelte:head>
	<title>Chat {conversationId || 'Loading...'} - MOSPI</title>
</svelte:head>

<style>
	/* Custom styles for OpenWebUI-like interface */
	:global(.line-clamp-1) {
		overflow: hidden;
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}

	.markdown-prose {
		color: inherit;
	}

	.chat-user, .chat-assistant {
		position: relative;
	}

	:global(.group:hover .invisible) {
		visibility: visible;
	}

	.assistant-message-profile-image {
		width: 2rem;
		height: 2rem;
	}

	/* Chart container styling */
	.chart-container {
		width: 100%;
		max-width: 100%;
		overflow: hidden;
	}

	.chart-container :global(svg) {
		max-width: 100%;
		height: auto;
	}

	.chart-container :global(div[id^="plotly"]) {
		max-width: 100% !important;
		width: 100% !important;
	}

	.chart-container :global(.plotly-graph-div) {
		max-width: 100% !important;
		width: 100% !important;
	}

	/* Dark mode support */
	:global(.dark .bg-gray-850) {
		background-color: rgb(31 41 55);
	}

	:global(.dark .bg-gray-900) {
		background-color: rgb(17 24 39);
	}

	/* Hover effects */
	:global(.hover\:bg-black\/5:hover) {
		background-color: rgba(0, 0, 0, 0.05);
	}

	:global(.dark .dark\:hover\:bg-white\/5:hover) {
		background-color: rgba(255, 255, 255, 0.05);
	}

	/* Input styling */
	:global(.scrollbar-hidden) {
		scrollbar-width: none;
		-ms-overflow-style: none;
	}

	:global(.scrollbar-hidden::-webkit-scrollbar) {
		display: none;
	}

	:global(.outline-hidden) {
		outline: none;
	}

	:global(.outline-hidden:focus) {
		outline: none;
		box-shadow: none;
	}

	:global(.input-prose) {
		word-wrap: break-word;
		overflow-wrap: break-word;
	}

	/* Edit mode styling */
	.edit-textarea {
		font-family: system-ui, sans-serif;
		line-height: 1.5;
	}

	.edit-textarea:focus {
		outline: none;
		box-shadow: none;
	}

	/* Background effects */
	:global(.bg-white\/90) {
		background-color: rgba(255, 255, 255, 0.9);
	}

	:global(.dark .bg-gray-400\/5) {
		background-color: rgba(156, 163, 175, 0.05);
	}

	/* Table styling for data responses */
	:global(.prose table) {
		font-size: 0.75rem;
		border-collapse: collapse;
		width: 100%;
	}
	
	:global(.prose th),
	:global(.prose td) {
		border: 1px solid #e5e7eb;
		padding: 0.25rem 0.5rem;
		text-align: left;
	}
	
	:global(.prose th) {
		background-color: #f9fafb;
		font-weight: 600;
	}

	:global(.dark .prose th) {
		background-color: #374151;
		border-color: #4b5563;
	}

	:global(.dark .prose td) {
		border-color: #4b5563;
	}

	/* Custom scrollbar for table dropdown */
	.custom-scrollbar::-webkit-scrollbar {
		width: 4px;
		height: 4px;
	}

	.custom-scrollbar::-webkit-scrollbar-thumb {
		background: #cbd5e1;
		border-radius: 10px;
	}
</style>

<div class="flex flex-col h-full bg-white dark:bg-gray-900">
	<!-- Header with table dropdown for table-specific chats -->
	{#if chatData?.mode === 'table_specific' && chatData?.selected_tables && chatData.selected_tables.length > 0}
		<div class="px-4 py-2 border-b bg-white dark:bg-gray-900 relative z-10">
			<div class="flex items-center gap-4">
				<button 
					on:click={() => showTablesDropdown = !showTablesDropdown}
					class="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
				>
					<svg class="w-3 h-3 transition-transform {showTablesDropdown ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
					</svg>
					Inspect Selected Tables ({chatData.selected_tables.length})
				</button>
			</div>
					
			{#if showTablesDropdown}
				<!-- Click outside to close -->
				<button class="fixed inset-0 z-30 cursor-default" on:click={() => showTablesDropdown = false} aria-label="Close dropdown"></button>
				<div class="absolute top-full left-4 mt-2 w-[75vw] max-w-4xl bg-white dark:bg-gray-900 shadow-2xl rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-40">
					<div class="flex h-[55vh]">
						<!-- Table list sidebar -->
						<div class="w-40 bg-gray-50 dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 p-2 space-y-1 overflow-y-auto">
							{#each chatData.data_snapshots || [] as snapshot, index}
								<button
									on:click={() => { selectedSnapshotIndex = index; currentPage = 0; }}
									class="w-full p-2 text-left rounded-lg text-xs font-medium transition-all {selectedSnapshotIndex === index ? 'bg-blue-600 text-white shadow-md' : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-600'}"
								>
									<div class="font-semibold truncate text-xs">{snapshot.table_name || `Table ${index + 1}`}</div>
								</button>
							{/each}
						</div>
								
								<!-- Table preview with expand button -->
								<div class="flex-1 flex flex-col overflow-hidden bg-white dark:bg-gray-900">
									{#if selectedSnapshot}
										<!-- Caption header with expand button -->
										<div class="px-6 py-4 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800 flex items-start justify-between">
											<div class="flex-1">
												{#if selectedSnapshot.caption_text}
													<h3 class="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-1">Table Caption</h3>
													<p class="text-sm text-blue-800 dark:text-blue-200">{selectedSnapshot.caption_text}</p>
												{:else}
													<h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">{selectedSnapshot.table_name || 'Table'}</h3>
												{/if}
											</div>
											<button
												on:click={() => { expandedTableIndex = selectedSnapshotIndex; isTableModalOpen = true; }}
												class="ml-4 p-2 hover:bg-blue-100 dark:hover:bg-blue-800 rounded-md transition-colors"
												title="Expand to fullscreen"
											>
												<Maximize class="h-5 w-5 text-blue-700 dark:text-blue-300" />
											</button>
										</div>
										
										<!-- Table info bar -->
										<div class="px-6 py-3 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
											<div class="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
												<span class="font-medium">{selectedSnapshot.table_name || 'Table'}</span>
												<span>•</span>
												<span>{selectedSnapshot.data_json?.length || 0} rows</span>
												<span>•</span>
												<span>{selectedSnapshot.columns?.length || 0} columns</span>
											</div>
											{#if totalPages > 1}
												<div class="flex items-center gap-3">
													<span class="text-sm text-gray-600 dark:text-gray-400">
														Page {currentPage + 1} of {totalPages}
													</span>
													<div class="flex gap-2">
														<button 
															on:click={prevPage}
															disabled={currentPage === 0}
															class="px-3 py-1.5 text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
														>
															Previous
														</button>
														<button 
															on:click={nextPage}
															disabled={currentPage === totalPages - 1}
															class="px-3 py-1.5 text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
														>
															Next
														</button>
													</div>
												</div>
											{/if}
										</div>
										
										<!-- Scrollable table container -->
										<div class="flex-1 overflow-auto p-6">
											<div class="min-w-full inline-block">
												<table class="w-full border-collapse text-sm">
													<thead class="sticky top-0 z-10">
														<tr class="bg-gray-100 dark:bg-gray-800">
															{#each selectedSnapshot.columns as column}
																<th class="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300 border-b-2 border-blue-500 dark:border-blue-400 whitespace-nowrap">
																	{column}
																</th>
															{/each}
														</tr>
													</thead>
													<tbody>
														{#each paginatedData as row, rowIdx}
															<tr class="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
																{#each row as cell, cellIdx}
																	<td class="px-4 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap">
																		{cell ?? 'N/A'}
																	</td>
																{/each}
															</tr>
														{/each}
													</tbody>
												</table>
											</div>
										</div>
									{/if}
								</div>
							</div>
						</div>
					{/if}
				</div>
	{/if}
	
	<!-- Fullscreen Table Modal -->
	{#if isTableModalOpen && chatData?.data_snapshots?.[expandedTableIndex]}
		{@const snapshot = chatData.data_snapshots[expandedTableIndex]}
		{@const totalRows = snapshot.data_json?.length || 0}
		{@const totalPages = Math.ceil(totalRows / rowsPerPage)}
		{@const paginatedRows = snapshot.data_json?.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage) || []}
		
		<div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" on:click={() => isTableModalOpen = false}>
			<div class="relative bg-white dark:bg-gray-900 rounded-lg shadow-2xl w-full h-full max-w-[95vw] max-h-[95vh] flex flex-col" on:click|stopPropagation>
				<!-- Modal Header -->
				<div class="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
					<div class="flex-1">
						<h2 class="text-lg font-bold text-gray-900 dark:text-gray-100">
							{snapshot.table_name || 'Table'}
						</h2>
						{#if snapshot.caption_text}
							<p class="text-sm text-gray-600 dark:text-gray-400 mt-1">
								{snapshot.caption_text}
							</p>
						{/if}
					</div>
					<button
						on:click={() => isTableModalOpen = false}
						class="ml-4 p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md transition-colors"
						title="Close"
					>
						<XIcon class="h-5 w-5 text-gray-600 dark:text-gray-400" />
					</button>
				</div>
				
				<!-- Table Info and Pagination Bar -->
				<div class="px-6 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
					<div class="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
						<span>{totalRows} rows</span>
						<span>•</span>
						<span>{snapshot.columns?.length || 0} columns</span>
						{#if totalPages > 1}
							<span>•</span>
							<span>Page {currentPage + 1} of {totalPages}</span>
						{/if}
					</div>
					{#if totalPages > 1}
						<div class="flex gap-2">
							<button 
								on:click={() => currentPage = Math.max(0, currentPage - 1)}
								disabled={currentPage === 0}
								class="px-3 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
							>
								Previous
							</button>
							<button 
								on:click={() => currentPage = Math.min(totalPages - 1, currentPage + 1)}
								disabled={currentPage === totalPages - 1}
								class="px-3 py-1.5 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
							>
								Next
							</button>
						</div>
					{/if}
				</div>
				
				<!-- Scrollable Table -->
				<div class="flex-1 overflow-auto p-6">
					<table class="w-full border-collapse text-sm">
						<thead class="sticky top-0 z-10 bg-gray-100 dark:bg-gray-800">
							<tr>
								{#each snapshot.columns as column}
									<th class="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300 border-b-2 border-blue-500 dark:border-blue-400 whitespace-nowrap">
										{column}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each paginatedRows as row, rowIdx}
								<tr class="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
									{#each row as cell, cellIdx}
										<td class="px-4 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap">
											{cell ?? 'N/A'}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	{/if}

	<!-- Original table data section (keep for backward compatibility) -->
	{#if chatData?.mode === 'table_specific' && chatData?.snapshot_info}
			<div class="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
				<button
					on:click={() => showTableData = !showTableData}
					class="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
				>
					<div class="flex items-center gap-2">
						<svg class="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
						</svg>
						<span class="text-sm font-medium text-gray-700 dark:text-gray-300">
							Table Data ({rowCount} rows × {columnCount} columns)
						</span>
					</div>
					<svg 
						class="w-5 h-5 text-gray-600 dark:text-gray-400 transform transition-transform {showTableData ? 'rotate-180' : ''}"
						fill="none" 
						stroke="currentColor" 
						viewBox="0 0 24 24"
					>
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
					</svg>
				</button>

				{#if showTableData}
					<div class="px-4 pb-4">
						<div class="rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
							<div class="overflow-x-auto max-h-96">
								<table class="w-full text-sm">
									<thead class="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
										<tr>
											{#each chatData.snapshot_info.columns as column}
												<th class="h-12 px-4 text-left align-middle font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
													{column}
												</th>
											{/each}
										</tr>
									</thead>
									<tbody class="[&_tr:last-child]:border-0">
										{#each paginatedData as row}
											<tr class="border-b border-gray-200 dark:border-gray-700 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50">
												{#each row as cell}
													<td class="p-4 align-middle text-gray-600 dark:text-gray-400 whitespace-nowrap">
														{cell ?? 'N/A'}
													</td>
												{/each}
											</tr>
										{/each}
									</tbody>
								</table>
							</div>
							
							<!-- Pagination -->
							{#if totalPages > 1}
								<div class="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
									<div class="text-sm text-gray-500 dark:text-gray-400">
										Showing {currentPage * rowsPerPage + 1} to {Math.min((currentPage + 1) * rowsPerPage, rowCount)} of {rowCount} rows
									</div>
									<div class="flex items-center space-x-2">
										<button
										on:click={prevPage}
										disabled={currentPage === 0}
										class="h-8 w-8 p-0 inline-flex items-center justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
									>
										<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
										</svg>
									</button>
										<div class="text-sm font-medium text-gray-700 dark:text-gray-300">
											Page {currentPage + 1} of {totalPages}
										</div>
										<button
										on:click={nextPage}
										disabled={currentPage === totalPages - 1}
										class="h-8 w-8 p-0 inline-flex items-center justify-center rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
									>
										<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
										</svg>
									</button>
									</div>
								</div>
							{/if}
						</div>
					</div>
				{/if}
			</div>
		{/if}	
	
	<!-- Content Wrapper: messages + input -->
	<div class="flex-1 flex flex-col min-h-0 overflow-hidden">
		{#if error}
			<div class="flex h-full items-center justify-center">
				<div class="text-center">
					<p class="text-red-600 dark:text-red-400 mb-4">{error}</p>
					<button 
						on:click={() => { loading = true; loadChatHistory().finally(() => loading = false); }}
						class="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
					>
						Retry
					</button>
				</div>
			</div>
		{:else}
			<!-- Messages Area - Scrollable -->
			<div bind:this={messagesContainer} class="flex-1 overflow-y-auto px-4 pt-4">

				
				{#if messages.length === 0}
					<div class="text-center py-12">
						<div class="text-gray-400 dark:text-gray-600 mb-4">
							<svg class="h-12 w-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
							</svg>
						</div>
						<h3 class="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">Continue your conversation</h3>
						<p class="text-gray-500 dark:text-gray-400">Ask me anything about data analysis, statistics, or documents.</p>
					</div>
				{/if}

				{#each messages as message (message.id || message.created_at)}
					{#if message.role === 'user'}
						<!-- User Message -->
						<div class="flex flex-col justify-between px-0 mb-6 w-full max-w-5xl mx-auto rounded-lg group">
							<div class="flex w-full user-message group" id="message-{message.id}">
								<div class="flex-auto w-0 max-w-full pl-1">
									<div class="flex justify-end pr-2 text-xs">
										<div class="text-[0.65rem] text-gray-400 dark:text-gray-600 font-medium first-letter:capitalize mb-0.5">
											<div class="flex">
												<span class="line-clamp-1">{formatTimestamp(message)}</span>
											</div>
										</div>
									</div>
									<div class="chat-user w-full min-w-full markdown-prose">
										<div class="w-full">
											<div class="flex justify-end pb-1">
												{#if editingMessageId === message.id.toString()}
													<!-- Edit Mode -->
													<div class="rounded-3xl max-w-[90%] px-5 py-3 bg-gray-50 dark:bg-gray-850 rounded-tr-lg w-full">
														<div class="w-full">
															<textarea
																bind:this={editTextarea}
																bind:value={editValue}
																on:input={handleEditInput}
																on:keydown={handleEditKeyDown}
																class="w-full resize-none text-gray-800 dark:text-gray-100 bg-transparent border-none outline-none font-normal min-h-[40px] max-h-48 scrollbar-hidden edit-textarea"
																style="font-family: system-ui, sans-serif; overflow-y: hidden;"
																placeholder="Edit your message..."
															></textarea>
														</div>
														<div class="flex justify-end gap-2 mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
															<button 
																on:click={cancelEdit}
																class="px-3 py-1.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors"
																title="Cancel (Esc)"
															>
																Cancel
															</button>
															<button 
																on:click={saveEditMessage}
																class="px-3 py-1.5 text-sm font-medium text-white bg-primary hover:bg-primary/90 rounded-md transition-colors"
																title="Save (Enter)"
															>
																Save
															</button>
														</div>
													</div>
												{:else}
													<!-- Display Mode -->
													<div class="rounded-3xl max-w-[90%] px-5 py-3 rounded-tr-lg" style="background-color: #f2f7fe;">
														<p dir="auto" class="whitespace-pre-wrap text-gray-800 dark:text-gray-100">{getMessageContent(message)}</p>
													</div>
												{/if}
											</div>
											<!-- User message action buttons commented out
											<div class="flex justify-end text-gray-600 dark:text-gray-400">
												<div class="flex">
													<button 
														on:click={() => startEditMessage(message.id.toString(), getMessageContent(message))}
														class="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition edit-user-message-button"
														title="Edit message"
													>
														<Edit class="w-4 h-4" />
													</button>
												</div>
												<div class="flex">
													<button 
														on:click={() => copyMessage(message.content)}
														class="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition"
														title="Copy message"
													>
														<Copy class="w-4 h-4" />
													</button>
												</div>
											</div>
											-->
										</div>
									</div>
								</div>
							</div>
						</div>
					{:else}
						<!-- Assistant Message -->
						<div class="flex flex-col justify-between px-4 mb-6 w-full max-w-5xl mx-auto rounded-lg group">
							<div class="flex w-full message-{message.id}" id="message-{message.id}">
								<div class="shrink-0 ltr:mr-3 rtl:ml-3 mt-1">
									<img crossorigin="anonymous" src="/apple-touch-icon.png" class="size-5 sm:size-8 assistant-message-profile-image object-cover rounded-full" alt="profile" draggable="false">
								</div>
								<div class="flex-auto w-0 pl-1 relative">
									<div class="self-center text-xs text-gray-400 dark:text-gray-600 font-medium first-letter:capitalize mb-2">
										<div class="flex">
											<span class="line-clamp-1">{formatTimestamp(message)}</span>
										</div>
									</div>
									<div>
										<div class="chat-assistant w-full min-w-full markdown-prose">
											<div class="w-full flex flex-col relative" id="response-content-container">
												<!-- Chart rendering for structured output (plotly_json + explanation) -->
												{#if typeof message.content === 'object' && message.content?.plotly_json}
													{@const chartId = `chart-${message.id}`}
													
													<!-- Plotly Chart Display (shown first) -->
													<div class="mb-4">
														<!-- Beta Badge and Info Tooltip -->
														<div class="flex justify-end mb-2">
															<div class="flex items-center gap-2">
																<Badge variant="secondary" class="text-xs dark:text-blue-200" style="background-color: #dbe5ff;">
																	BETA
																</Badge>
																<Tooltip.Provider>
																	<Tooltip.Root>
																		<Tooltip.Trigger>
																			<Button variant="ghost" size="sm" class="h-auto w-auto p-0 hover:text-foreground">
																				<Info class="h-4 w-4" />
																			</Button>
																		</Tooltip.Trigger>
																		<Tooltip.Content side="bottom" class="max-w-xs">
																			<p class="text-sm">
																				These charts are AI generated based on your query and might contain inaccuracies. Please verify the data before using it for important decisions.
																			</p>
																		</Tooltip.Content>
																	</Tooltip.Root>
																</Tooltip.Provider>
															</div>
														</div>
														
														<div class="border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
															<button 
																class="w-full p-4 flex items-center justify-between text-left hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
																on:click={() => {
																	const chartElement = document.getElementById(chartId);
																	const isExpanded = chartElement?.style.display !== 'none';
																	if (chartElement) {
																		chartElement.style.display = isExpanded ? 'none' : 'block';
																	}
																	const arrow = document.getElementById(`arrow-${chartId}`);
																	if (arrow) {
																		arrow.style.transform = isExpanded ? 'rotate(0deg)' : 'rotate(90deg)';
																	}
																}}
															>
																<h4 class="text-sm font-semibold text-gray-700 dark:text-gray-300">Charts</h4>
																<svg 
																	id="arrow-{chartId}"
																	class="w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform"
																	style="transform: rotate(90deg);"
																	fill="none" 
																	stroke="currentColor" 
																	viewBox="0 0 24 24"
																>
																	<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
																</svg>
															</button>
															
															<div id={chartId} class="px-4 pb-4" style="display: block;">
																<div class="chart-container">
																	<PlotlyChart figureData={message.content.plotly_json} className="rounded-md overflow-hidden" debug={true} />
																</div>
															</div>
														</div>
													</div>
													
													<!-- Show explanation text below chart -->
													{#if message.content?.text}
														<div class="prose prose-sm max-w-none dark:prose-invert text-gray-800 dark:text-gray-100">
															<MarkdownRenderer content={message.content.text} {theme} />
														</div>
													{/if}
												<!-- Legacy: Chart HTML rendering (for old chart mode responses) -->
												{:else if typeof message.content === 'object' && message.content?.chart_html}
													<div class="chart-container my-4 w-full min-h-[400px] bg-white dark:bg-gray-800 rounded-lg p-4 border-2 border-blue-500">
														<div class="mb-2 text-xs text-green-600">DEBUG: Rendering chart_html (length: {message.content.chart_html?.length || 0})</div>
														{@html DOMPurify.sanitize(String(message.content.chart_html || ''))}
													</div>
													{#if message.content?.text}
														<div class="prose prose-sm max-w-none dark:prose-invert text-gray-800 dark:text-gray-100 mt-4">
															<MarkdownRenderer content={message.content.text} {theme} />
														</div>
													{/if}
												{:else if getMessageContent(message)}
													<!-- Regular text content for non-chart messages -->
													<div class="prose prose-sm max-w-none dark:prose-invert text-gray-800 dark:text-gray-100 mb-4">
														<MarkdownRenderer content={getMessageContent(message)} {theme} />
													</div>
												{/if}
												
												<!-- Data Response Section -->
												{#if getDataResponse(message)}
													{@const dataResponse = getDataResponse(message)}
													
													<!-- Plotly Chart Display -->
													{#if dataResponse.figure}
														{@const chartId = `chart-${message.id}`}
														
														<!-- Beta Badge and Info Tooltip - Top Right Outside -->
														<div class="mt-4 flex justify-end">
															<div class="flex items-center gap-2">
																<Badge variant="secondary" class="text-xs dark:text-blue-200" style="background-color: #dbe5ff;">
																	BETA
																</Badge>
																<Tooltip.Provider>
																	<Tooltip.Root>
																		<Tooltip.Trigger>
																			<Button variant="ghost" size="sm" class="h-auto w-auto p-0 hover:text-foreground">
																				<Info class="h-4 w-4" />
																			</Button>
																		</Tooltip.Trigger>
																		<Tooltip.Content side="bottom" class="max-w-xs">
																			<p class="text-sm">
																				These charts are AI generated based on your query and might contain inaccuracies. Please verify the data before using it for important decisions.
																			</p>
																		</Tooltip.Content>
																	</Tooltip.Root>
																</Tooltip.Provider>
															</div>
														</div>
														
														<div class="border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
															<button 
																class="w-full p-4 flex items-center justify-between text-left hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
																on:click={() => {
																	const chartElement = document.getElementById(chartId);
																	const isExpanded = chartElement?.style.display !== 'none';
																	if (chartElement) {
																		chartElement.style.display = isExpanded ? 'none' : 'block';
																	}
																	// Update arrow rotation
																	const arrow = document.getElementById(`arrow-${chartId}`);
																	if (arrow) {
																		arrow.style.transform = isExpanded ? 'rotate(0deg)' : 'rotate(90deg)';
																	}
																}}
															>
																<h4 class="text-sm font-semibold text-gray-700 dark:text-gray-300">Charts</h4>
																<svg 
																	id="arrow-{chartId}"
																	class="w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform"
																	style="transform: rotate(0deg);"
																	fill="none" 
																	stroke="currentColor" 
																	viewBox="0 0 24 24"
																>
																	<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
																</svg>
															</button>
															
															<div id={chartId} class="px-4 pb-4" style="display: none;">
																<div class="chart-container">
																	<PlotlyChart figureData={dataResponse.figure} className="rounded-md overflow-hidden" debug={true} />
																</div>
															</div>
														</div>
													{/if}

													<!-- Data Table Display -->
					{#if dataResponse.dataframe}
						<div class="mt-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
							<div class="flex items-center justify-between mb-2">
								<h4 class="text-sm font-semibold text-gray-700 dark:text-gray-300">Query Results</h4>
								<button
									on:click={() => createTableChat(message.id)}
									disabled={creatingTableChat}
									class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
								>
									{#if creatingTableChat}
										<svg class="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
											<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
											<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
										</svg>
										Creating...
									{:else}
										<svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
										</svg>
										Chat with this table
									{/if}
								</button>
							</div>
							<div class="overflow-x-auto">
								<div class="prose prose-sm max-w-none dark:prose-invert">
									<MarkdownRenderer content={dataResponse.dataframe} {theme} />
								</div>
							</div>
						</div>
					{/if}													

													<!-- Table Names Identified -->
													{#if dataResponse.table_names_identified && dataResponse.table_names_identified.length > 0}
														<div class="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
															<h4 class="text-sm font-semibold text-blue-700 dark:text-blue-300 mb-2">Data Sources Used</h4>
															<div class="flex flex-wrap gap-2">
																{#each dataResponse.table_names_identified as tableName}
																	<span class="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-800 text-blue-700 dark:text-blue-200 rounded-full">
																		{tableName}
																	</span>
																{/each}
															</div>
														</div>
													{/if}

													<!-- Document Relevance -->
													{#if dataResponse.documents_relevance && dataResponse.documents_relevance.length > 0}
														<div class="mt-4 p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
															<h4 class="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Related Documents</h4>
															<div class="space-y-2">
																{#each dataResponse.documents_relevance.slice(0, 3) as doc, index}
																	<div class="flex items-start gap-2 text-xs">
																		<span class="flex-shrink-0 w-5 h-5 bg-gray-200 dark:bg-gray-600 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300">
																			{index + 1}
																		</span>
																		<div class="flex-1">
																			<p class="text-gray-700 dark:text-gray-300 font-medium">
																				{doc.metadata?.file_name || 'Document reference'}
																			</p>
																			{#if doc.score}
																				<p class="text-gray-500 dark:text-gray-400">
																					Relevance: {(doc.score * 100).toFixed(1)}%
																				</p>
																			{/if}
																			{#if doc.document}
																				<p class="text-gray-600 dark:text-gray-400 text-xs mt-1">
																					{doc.document}
																				</p>
																			{:else if doc.payload?.text}
																				<p class="text-gray-600 dark:text-gray-400 text-xs mt-1">
																					{doc.payload.text}
																				</p>
																			{:else if doc.metadata?.document}
																				<p class="text-gray-600 dark:text-gray-400 text-xs mt-1">
																					{doc.metadata.document}
																				</p>
																			{/if}
																		</div>
																	</div>
																{/each}
															</div>
														</div>
													{/if}
												{/if}
											</div>
										</div>

										<div class="flex">
											<button 
												aria-label="Copy" 
												on:click={() => copyMessage(message.content)}
												class="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 rounded-lg dark:hover:text-white hover:text-black transition copy-response-button"
											>
												<Copy class="w-4 h-4" />
											</button>
										</div>
									</div>
								</div>
							</div>
						</div>
					{/if}
				{/each}

				{#if isLoading}
					<div class="flex flex-col justify-between px-0 mb-6 w-full max-w-5xl mx-auto rounded-lg">
						<div class="flex w-full">
							<div class="shrink-0 ltr:mr-3 rtl:ml-3 mt-1">
								<img crossorigin="anonymous" src="/apple-touch-icon.png" class="size-8 assistant-message-profile-image object-cover rounded-full" alt="profile" draggable="false">
							</div>
							<div class="flex-auto w-0 pl-1 relative">
								<div class="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
									<div class="flex items-center space-x-2">
										<div class="flex space-x-1">
											<div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 0ms"></div>
											<div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 150ms"></div>
											<div class="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style="animation-delay: 300ms"></div>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				{/if}
		</div>

		<!-- Input Area - Fixed at bottom -->
		<div class="flex-shrink-0 bg-white dark:bg-gray-900 px-4 pt-8 pb-4 pb-safe">
			<div class="w-full max-w-4xl mx-auto">
				{#if isVoiceRecording}
					<!-- Voice Recording Component - Replaces entire form -->
					<VoiceRecording
						bind:recording={isVoiceRecording}
						transcribe={true}
						on:started={onVoiceRecordingStarted}
						on:confirm={handleVoiceRecordingConfirm}
						on:cancel={handleVoiceRecordingCancel}
					/>
				{:else}
					<input type="file" hidden multiple>
					<form class="w-full flex flex-col gap-1.5" on:submit|preventDefault={sendMessage}>
						<div class="flex-1 flex flex-col relative w-full shadow-lg rounded-3xl transition px-1 bg-white/90 dark:bg-gray-400/5 dark:text-gray-100" dir="auto">
							<div class="px-2.5">
								<div class="scrollbar-hidden rtl:text-right ltr:text-left bg-transparent dark:text-gray-100 outline-hidden w-full pt-2.5 pb-[5px] px-1 resize-none h-fit max-h-80 overflow-auto" id="chat-input-container">
									<div class="relative w-full min-w-full h-full min-h-fit input-prose">
										<textarea
											bind:this={textarea}
											placeholder="Continue the conversation..."
											class="w-full resize-none text-base text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent border-none outline-none focus:outline-none focus:ring-0 font-normal min-h-[30px] max-h-80 pr-2 pt-3 scrollbar-hidden"
											style="font-family: system-ui, sans-serif; overflow-y: hidden;"
											bind:value={inputValue}
											on:input={handleInput}
											on:keydown={handleKeyDown}
											disabled={sending || !wsConnected}
										></textarea>
									</div>
								</div>
							</div>
							
							<div class="flex justify-between mt-0.5 mb-2.5 mx-0.5 max-w-full" dir="ltr">
<div class="ml-1 self-end flex items-center flex-1 max-w-[80%] gap-3">
							<!-- Chart Mode Toggle (only for table-specific chats) - Small and inside input -->
							{#if chatData?.mode === 'table_specific'}
								<label class="relative inline-flex items-center cursor-pointer">
									<input 
										type="checkbox" 
										bind:checked={chartMode}
										class="sr-only peer"
									>
									<div class="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
									<span class="ml-2 text-[10px] font-semibold text-slate-500 uppercase tracking-tight">
										Chart Mode
									</span>
								</label>
							{/if}

							<!-- Language Dropdown -->
							{#if availableLanguages.length > 0}
								<div class="relative inline-flex items-center">
								<img src="/language.svg" alt="Language" class="absolute left-2.5 w-4 h-4 pointer-events-none opacity-90" />
								<select 
									id="language-select"
									bind:value={selectedLanguageId}
									on:change={() => {
										if (ws && ws.readyState === WebSocket.OPEN && selectedLanguageId) {
											ws.send(JSON.stringify({
												type: 'set_language',
												language_id: selectedLanguageId
											}));
										}
									}}
									class="text-sm pl-8 pr-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer appearance-none"
									style="background-image: url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23666666%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E'); background-repeat: no-repeat; background-position: right 0.5rem center; background-size: 0.6rem; padding-right: 1.5rem;"
								>
									{#each availableLanguages as language}
										<option value={language.id}>{language.name}</option>
									{/each}
								</select>
							</div>
						{/if}

					</div>
					
					<!-- Microphone Button -->
					<div class="flex">
						<button 
							id="voice-input-button" 
							class="text-gray-600 dark:text-gray-300 hover:text-gray-700 dark:hover:text-gray-200 transition rounded-full p-1.5 mr-0.5 self-center {recordingLoading || isVoiceRecording ? 'cursor-not-allowed opacity-50' : ''}" 
							type="button" 
							aria-label="Voice Input"
							on:click={startVoiceRecording}
							disabled={recordingLoading || isVoiceRecording}
						>
							{#if recordingLoading}
								<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-600 dark:border-gray-300"></div>
							{:else}
								<Mic class="w-5 h-5 translate-y-[0.5px]" />
							{/if}
						</button>
					</div>
					
					<div class="flex items-center">
						<div class="flex">
							<button 
								id="send-message-button" 
								class="text-white transition rounded-full p-1.5 self-center {isInputEmpty || sending ? 'bg-gray-200 dark:bg-gray-700 cursor-not-allowed' : 'bg-blue-500 dark:bg-blue-600 hover:bg-blue-600 dark:hover:bg-blue-700'}" 
								type="submit" 
								disabled={isInputEmpty || sending}
							>
								{#if sending}
									<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
								{:else}
									<ArrowUp class="size-5" />
								{/if}
							</button>
						</div>
					</div>
				</div>
				
				<div class="mb-1"></div>
                    </form>
                {/if}
				
				<!-- Disclaimer: completely separate from the input form -->
				<div class="mt-2 mx-auto w-full max-w-4xl px-4">
					<p class="text-[11px] text-gray-500 dark:text-gray-400 leading-tight">
						The MoSPI StatsDoc AI Assistant is an AI system. This AI chatbot is designed to answer queries related to MoSPI documents that are selected while asking queries. For more accurate and relevant responses, users are encouraged to provide prompts with clarity and context. There may be different responses for same query as they are generated by Large Language Model that are probabilistic in nature. By accessing this service, users agree to the following <a href="#" class="underline text-primary ml-1" on:click|preventDefault={() => (disclaimerOpen = true)}>Disclaimer</a>.
					</p>
				</div>
            </div>
        </div>
        {/if}
    </div>

    <!-- End Content Wrapper -->

    <!-- Shared DisclaimerDialog (single instance) -->
    <DisclaimerDialog bind:open={disclaimerOpen} />
	
	<!-- Loading Overlay -->
	{#if loading}
		<LoadingOverlay />
	{/if}
</div>