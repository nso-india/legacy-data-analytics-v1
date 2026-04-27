<script lang="ts">
	export let message: {
		id?: number;
		role: 'user' | 'assistant';
		content: string;
		timestamp: string;
		chat_id?: number;
		data_response?: {
			text?: string;
			dataframe?: string;
			figure?: string;
			table_names_identified?: string[];
			documents_relevance?: any[];
		};
	};

	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { newChatApi } from '$lib/api/newchat';
import DOMPurify from 'dompurify';
	onMount(() => {
		// Render Plotly chart if figure data exists
		if (message.data_response?.figure && plotlyContainer) {
			renderPlotlyChart();
		}
	});

	async function renderPlotlyChart() {
		try {
			// Dynamically import Plotly
			const Plotly = await import('plotly.js-dist-min') as any;
			
			// Parse the HTML and extract the JSON data
			const parser = new DOMParser();
			const doc = parser.parseFromString(message.data_response!.figure!, 'text/html');
			const scriptTag = doc.querySelector('script[type="application/json"]');
			
			if (scriptTag) {
				const plotData = JSON.parse(scriptTag.textContent || '{}');
				await Plotly.newPlot(plotlyContainer, plotData.data, plotData.layout, {
					responsive: true,
					displayModeBar: true
				});
			}
		} catch (error) {
			console.error('Failed to render Plotly chart:', error);
		}
	}

	function formatTimestamp(timestamp: string) {
		return new Date(timestamp).toLocaleTimeString([], { 
			hour: '2-digit', 
			minute: '2-digit' 
		});
	}

	async function copyToClipboard(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			toast.success('Copied to clipboard successfully!');
		} catch (err) {
			console.error('Failed to copy:', err);
			toast.error('Failed to copy to clipboard');
		}
	}

	let isCreatingTableChat = false;
	
	async function createTableChat() {
		if (!message.id) {
			toast.error('Cannot create table chat: message ID missing');
			return;
		}
		
		isCreatingTableChat = true;
		
		try {
			const response = await newChatApi.createTableSpecificChat(message.id, 'Table Analysis Chat');
			toast.success('Table chat created successfully!');
			
			// Navigate to the new chat
			if (response && response.chat_id) {
				goto(`/data-intelligence/${response.chat_id}`);
			}
		} catch (error) {
			console.error('Error creating table chat:', error);
			toast.error('Failed to create table chat');
		} finally {
			isCreatingTableChat = false;
		}
	}
</script>

<div class="flex items-start space-x-3 {message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''}">
	<!-- Avatar -->
	<div class="w-8 h-8 rounded-full flex items-center justify-center {message.role === 'user' ? 'bg-blue-500' : 'bg-gray-500'}">
		{#if message.role === 'user'}
			<svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
				<path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd"/>
			</svg>
		{:else}
			<svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
				<path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
				<path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd"/>
			</svg>
		{/if}
	</div>

	<!-- Message Content -->
	<div class="flex-1 {message.role === 'user' ? 'max-w-xs lg:max-w-md' : 'max-w-full'}">
		<div class="bg-white rounded-lg p-4 shadow-sm border border-gray-200 {message.role === 'user' ? 'bg-blue-50 border-blue-200' : ''}">
<!-- Main message content (sanitized) -->
            <div class="prose prose-sm max-w-none">
                {@html DOMPurify.sanitize(String(message.content || '')).replace(/\n/g, '<br>')}
			</div>

			<!-- Data Response (for assistant messages) -->
			{#if message.role === 'assistant' && message.data_response}
				<div class="mt-4 space-y-4">
					<!-- Dataframe Table -->
					{#if message.data_response.dataframe}
						<div class="border border-gray-200 rounded-lg overflow-hidden">
							<div class="bg-gray-50 px-3 py-2 border-b border-gray-200 flex items-center justify-between">
								<h4 class="text-sm font-medium text-gray-700">Data Results</h4>
								<div class="flex items-center gap-2">
									<button 
										on:click={createTableChat}
										disabled={isCreatingTableChat}
										class="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
									>
										{#if isCreatingTableChat}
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
									<button 
										on:click={() => copyToClipboard(message.data_response?.dataframe || '')}
										class="text-xs text-gray-500 hover:text-gray-700"
									>
										Copy
									</button>
								</div>
							</div>
							<div class="p-3 overflow-x-auto">
								<div class="prose prose-sm max-w-none">
									{@html DOMPurify.sanitize(String(message.data_response.dataframe || ''))}
								</div>
							</div>
						</div>
					{/if}

					<!-- Plotly Chart -->
					{#if message.data_response.figure}
						<div class="border border-gray-200 rounded-lg overflow-hidden">
							<div class="bg-gray-50 px-3 py-2 border-b border-gray-200">
								<h4 class="text-sm font-medium text-gray-700">Visualization</h4>
							</div>
							<div class="p-3">
								<div bind:this={plotlyContainer} class="w-full h-64"></div>
							</div>
						</div>
					{/if}

					<!-- Table Names -->
					{#if message.data_response.table_names_identified && message.data_response.table_names_identified.length > 0}
						<div class="bg-gray-50 rounded-lg p-3">
							<h4 class="text-sm font-medium text-gray-700 mb-2">Tables Analyzed</h4>
							<div class="flex flex-wrap gap-1">
								{#each message.data_response.table_names_identified as tableName}
									<span class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-800">
										{tableName}
									</span>
								{/each}
							</div>
						</div>
					{/if}

					<!-- Relevant Documents -->
					{#if message.data_response.documents_relevance && message.data_response.documents_relevance.length > 0}
						<details class="bg-gray-50 rounded-lg p-3">
							<summary class="text-sm font-medium text-gray-700 cursor-pointer">
								Relevant Documents ({message.data_response.documents_relevance.length})
							</summary>
							<div class="mt-2 space-y-3">
								{#each message.data_response.documents_relevance.slice(0, 5) as doc}
									<div class="bg-white rounded-lg p-3 border border-gray-200 text-xs">
										<!-- Document Header -->
										<div class="flex justify-between items-start mb-2">
											<div class="font-medium text-gray-900">
												{doc.metadata?.file_name || doc.metadata?.title || 'Document'}
											</div>
											{#if doc.score}
												<div class="text-green-600 font-medium">
													{(doc.score * 100).toFixed(1)}%
												</div>
											{/if}
										</div>
										
										<!-- Document ID -->
										{#if doc.id}
											<div class="text-gray-500 mb-2">
												<span class="font-medium">ID:</span> {doc.id}
											</div>
										{/if}
										
										<!-- File Information -->
										{#if doc.metadata}
											<div class="mb-2 space-y-1">
												{#if doc.metadata.file_id}
													<div class="text-gray-600">
														<span class="font-medium">File ID:</span> {doc.metadata.file_id}
													</div>
												{/if}
												{#if doc.metadata.file_name}
													<div class="text-gray-600">
														<span class="font-medium">File:</span> {doc.metadata.file_name}
													</div>
												{/if}
											</div>
										{/if}
										
										<!-- Document Content -->
										{#if doc.document}
											<div class="mt-2 p-2 bg-gray-50 rounded border-l-4 border-blue-400">
												<div class="text-gray-700 font-medium text-xs mb-1">Content:</div>
												<div class="text-gray-800 text-xs leading-relaxed whitespace-pre-wrap">
													{doc.document.length > 200 ? doc.document.substring(0, 200) + '...' : doc.document}
												</div>
											</div>
										{/if}
										
										<!-- Metadata Document (if different from main document) -->
										{#if doc.metadata?.document && doc.metadata.document !== doc.document}
											<div class="mt-2 p-2 bg-yellow-50 rounded border-l-4 border-yellow-400">
												<div class="text-gray-700 font-medium text-xs mb-1">Metadata Content:</div>
												<div class="text-gray-800 text-xs leading-relaxed whitespace-pre-wrap">
													{doc.metadata.document.length > 200 ? doc.metadata.document.substring(0, 200) + '...' : doc.metadata.document}
												</div>
											</div>
										{/if}
									</div>
								{/each}
							</div>
						</details>
					{/if}
				</div>
			{/if}

			<!-- Timestamp -->
			<div class="mt-2 text-xs text-gray-500">
				{formatTimestamp(message.timestamp)}
			</div>
		</div>
	</div>
</div>

<style>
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
</style>
