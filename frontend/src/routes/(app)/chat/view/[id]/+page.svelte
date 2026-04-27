<script lang="ts">
	import { page } from '$app/stores';
	import { Copy } from 'lucide-svelte';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { newChatApi } from '$lib/api/newchat.js';
	import { toast } from 'svelte-sonner';

	// Import components for rich content rendering
	import MarkdownRenderer from '$lib/components/rag/MarkdownRenderer.svelte';
	import PlotlyChart from '$lib/components/charts/PlotlyChart.svelte';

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
		content: string | MessageContent; // API returns parsed object
		created_at?: string;
		timestamp?: string;
		chat_id?: number;
	}

	// Get conversation ID from URL params
	let conversationId: number;
	let messages: ChatMessage[] = [];
	let loading = true;
	let error = '';

	// Theme support for markdown
	let theme: 'light' | 'dark' | 'auto' = 'auto';

	// Helper function to normalize message content
	function getMessageContent(message: ChatMessage): string {
		try {
			if (typeof message.content === 'string') {
				return message.content;
			} else if (message.content && typeof message.content === 'object') {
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

	async function copyMessage(content: string | MessageContent) {
		try {
			const textContent = typeof content === 'string' ? content : (content?.content || '');
			if (textContent) {
				await navigator.clipboard.writeText(textContent);
				toast.success('Successfully copied to clipboard');
			}
		} catch (err) {
			console.error('Failed to copy:', err);
			toast.error('Failed to copy to clipboard');
		}
	}

	async function loadChatHistory() {
		try {
			console.log('Loading chat history for chat ID:', conversationId);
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
						
						// Structure the message to have both content and data_response at the right level
						return {
							id: apiMessage.id,
							role: 'assistant',
							content: {
								content: parsedContent.content || '',
								data_response: parsedContent.data_response || null
							},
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
				});
			} else {
				error = 'Invalid chat ID';
				loading = false;
			}
		}
	});
</script>

<svelte:head>
	<title>View Chat {conversationId || 'Loading...'} - MOSPI</title>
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
</style>

<div class="h-screen flex flex-col bg-white dark:bg-gray-2">
	{#if loading}
		<div class="flex h-full items-center justify-center">
			<div class="text-center">
				<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
				<p class="text-gray-11 dark:text-gray-10">Loading conversation...</p>
			</div>
		</div>
	{:else if error}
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
		<div class="flex-1 overflow-y-auto px-4 py-4">
			{#if messages.length === 0}
				<div class="text-center py-12">
					<div class="text-gray-9 dark:text-gray-8 mb-4">
						<svg class="h-12 w-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
						</svg>
					</div>
					<h3 class="text-lg font-medium text-gray-12 dark:text-gray-12 mb-2">No messages found</h3>
					<p class="text-gray-11 dark:text-gray-10">This conversation appears to be empty.</p>
				</div>
			{/if}

			{#each messages as message (message.id || message.created_at)}
				{#if message.role === 'user'}
					<!-- User Message -->
					<div class="flex flex-col justify-between px-0 mb-6 w-full max-w-5xl mx-auto rounded-lg group">
						<div class="flex w-full user-message group" id="message-{message.id}">
							<div class="flex-auto w-0 max-w-full pl-1">
								<div class="flex justify-end pr-2 text-xs">
										<div class="text-[0.65rem] text-gray-9 dark:text-gray-8 font-medium first-letter:capitalize mb-0.5">
										<div class="flex">
											<span class="line-clamp-1">{formatTimestamp(message)}</span>
										</div>
									</div>
								</div>
								<div class="chat-user w-full min-w-full markdown-prose">
									<div class="w-full">
										<div class="flex justify-end pb-1">
											<div class="rounded-3xl max-w-[90%] px-5 py-3 bg-gray-50 dark:bg-gray-850 rounded-tr-lg">
												<p dir="auto" class="whitespace-pre-wrap text-gray-12 dark:text-gray-12">{getMessageContent(message)}</p>
											</div>
										</div>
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
								<img crossorigin="anonymous" src="/favicon.png" class="size-8 assistant-message-profile-image object-cover rounded-full" alt="profile" draggable="false">
							</div>
							<div class="flex-auto w-0 pl-1 relative">
								<div class="self-center text-xs text-gray-9 dark:text-gray-8 font-medium first-letter:capitalize mb-2">
									<div class="flex">
										<span class="line-clamp-1">{formatTimestamp(message)}</span>
									</div>
								</div>
								<div>
									<div class="chat-assistant w-full min-w-full markdown-prose">
									<div class="w-full flex flex-col relative" id="response-content-container">
										<!-- Main content with markdown rendering - HIDDEN -->
										<!-- <div class="prose prose-sm max-w-none dark:prose-invert text-gray-800 dark:text-gray-100">
											<MarkdownRenderer content={getMessageContent(message)} {theme} />
										</div> -->
										
										<!-- Data Response Section -->
											{#if getDataResponse(message)}
												{@const dataResponse = getDataResponse(message)}
												
												<!-- Plotly Chart Display -->
												{#if dataResponse.figure}
											<div class="mt-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-3 dark:bg-gray-2">
												<h4 class="text-sm font-semibold text-gray-12 dark:text-gray-11 mb-2">Data Visualization</h4>
														<div class="chart-container">
															<PlotlyChart figureData={dataResponse.figure} className="rounded-md overflow-hidden" debug={true} />
														</div>
													</div>
												{/if}

												<!-- Data Table Display -->
												{#if dataResponse.dataframe}
											<div class="mt-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-3 dark:bg-gray-2">
												<h4 class="text-sm font-semibold text-gray-12 dark:text-gray-11 mb-2">Query Results</h4>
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
								</div>
								
								<!-- Action Buttons -->
								<div class="flex justify-start overflow-x-auto buttons text-gray-600 dark:text-gray-400 mt-2">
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
		</div>
	{/if}
</div>
