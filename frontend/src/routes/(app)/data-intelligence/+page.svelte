<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Search, Download, FileText, X, Trash2, ExternalLink, ChevronDown, ChevronUp, Info } from 'lucide-svelte';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card';
	import { Badge } from '$lib/components/ui/badge';
	import * as Tooltip from '$lib/components/ui/tooltip';
	import { searchTables, downloadTableDump, getTotalTablesIndexed, listAllTables, type TableSearchResult } from '$lib/apis/tables';
	import { ChatsAPI } from '$lib/api/chats';
	import LoadingOverlay from '$lib/components/LoadingOverlay.svelte';

	let searchQuery = '';
	let isSearching = false;
	let loadingAllTables = false;
	let isShowingAll = false;
	let allSearchResults: TableSearchResult[] = [];
	let selectedTables: TableSearchResult[] = [];
	let error: string | null = null;
	let expandedSummaries: Set<string> = new Set();
	let totalTablesIndexed = 0;
	let loadingTableCount = true;

	// Pagination
	const PAGE_SIZE = 10;
	let currentPage = 1;
	let totalPages = 1;
	let totalResultsCount = 0;

	// For search: paginate client-side; for "show all": backend returns one page at a time
	$: paginatedResults = isShowingAll
		? allSearchResults
		: allSearchResults.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

	$: pageNumbers = (() => {
		const pages: (number | '…')[] = [];
		const delta = 2;
		let prev = 0;
		for (let i = 1; i <= totalPages; i++) {
			if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
				if (prev && i - prev > 1) pages.push('…');
				pages.push(i);
				prev = i;
			}
		}
		return pages;
	})();

	const mospiFacts = [
		"MOSPI was formed in 1999 after the merger of the Department of Statistics and DPI.",
		"The NSSO under MOSPI conducts the world's largest sample surveys.",
		"India's monthly CPI data is a core responsibility of MOSPI's central office.",
		"The Periodic Labour Force Survey (PLFS) is managed by this Ministry."
	];

	let currentFact = mospiFacts[0];

	function toggleSummary(tableName: string) {
		if (expandedSummaries.has(tableName)) {
			expandedSummaries.delete(tableName);
		} else {
			expandedSummaries.add(tableName);
		}
		expandedSummaries = expandedSummaries; // Trigger reactivity
	}

	onMount(async () => {
		try {
			const response = await getTotalTablesIndexed();
			totalTablesIndexed = response.total_tables_indexed;
		} catch (err) {
			console.error('Failed to fetch total tables:', err);
			totalTablesIndexed = 0;
		} finally {
			loadingTableCount = false;
		}
	});

	async function handleSearch() {
		if (!searchQuery.trim()) {
			allSearchResults = [];
			return;
		}

		isSearching = true;
		isShowingAll = false;
		currentPage = 1;
		error = null;
		currentFact = mospiFacts[Math.floor(Math.random() * mospiFacts.length)];

		try {
			await new Promise(resolve => setTimeout(resolve, 1500));
			const response = await searchTables(searchQuery);
			allSearchResults = response.tables || [];
			totalResultsCount = allSearchResults.length;
			totalPages = Math.ceil(allSearchResults.length / PAGE_SIZE) || 1;
		} catch (err) {
			console.error('Search failed:', err);
			error = 'Failed to search tables. Please try again.';
			allSearchResults = [];
			totalPages = 1;
		} finally {
			isSearching = false;
		}
	}

	async function handleShowAllTables(page = 1) {
		loadingAllTables = true;
		isShowingAll = true;
		error = null;
		searchQuery = '';
		try {
			const response = await listAllTables(page, PAGE_SIZE);
			allSearchResults = response.tables || [];
			currentPage = response.page;
			totalPages = response.total_pages;
			totalResultsCount = response.total_tables_found;
			goto(`?page=${page}`, { replaceState: true, noScroll: true });
		} catch (err) {
			console.error('Failed to load all tables:', err);
			error = 'Failed to load tables. Please try again.';
			allSearchResults = [];
			totalPages = 1;
		} finally {
			loadingAllTables = false;
		}
	}

	async function changePage(page: number) {
		if (page < 1 || page > totalPages || page === currentPage) return;
		expandedSummaries = new Set();
		if (isShowingAll) {
			await handleShowAllTables(page);
		} else {
			currentPage = page;
		}
	}

	function removeTable(tableName: string) {
		selectedTables = selectedTables.filter(t => t.table_name !== tableName);
	}

	function clearAllTables() {
		selectedTables = [];
	}

	async function downloadSQLDump(tableName: string) {
		try {
			await downloadTableDump(tableName);
		} catch (err) {
			console.error('Download failed:', err);
			alert(`Failed to download SQL dump for: ${tableName}`);
		}
	}

	async function openChat() {
		if (selectedTables.length === 0) return;

		try {
			// Create a new chat with selected tables using the dedicated endpoint
			const tableNamesArray = selectedTables.map(t => t.table_name);
			const response = await ChatsAPI.createChatWithTables(tableNamesArray);
			
			// Redirect to the chat page (tables and snapshots are stored in backend)
			goto(`/c/${response.chat_id}`);
		} catch (err) {
			console.error('Failed to create chat:', err);
			alert('Failed to create chat. Please try again.');
		}
	}

	function viewPDF(pdfUrl: string) {
		const path = pdfUrl.startsWith('/') ? pdfUrl : `/${pdfUrl}`;
		const fullUrl = `${window.location.origin}${path}`;
		window.open(fullUrl, '_blank');
	}

	function selectTable(table: TableSearchResult) {
		if (!selectedTables.find(t => t.table_name === table.table_name)) {
			selectedTables = [...selectedTables, table];
		}
	}

	const examplePrompts = [
		'PLFS Data Tables',
		'ASI Data Tables',
		'ASUSE Data Tables',
		'MPCE Data Tables'
	];

	let showPromptDropdown = false;

	function handleInputFocus() {
		showPromptDropdown = true;
	}

	function handleInputBlur() {
		setTimeout(() => { showPromptDropdown = false; }, 150);
	}

	async function handleExamplePrompt(prompt: string) {
		searchQuery = prompt;
		showPromptDropdown = false;
		await handleSearch();
	}
</script>

<svelte:head>
	<title>Data Intelligence Hub - MOSPI</title>
</svelte:head>

<div class="flex h-full w-full overflow-hidden bg-white">
	<!-- Main Content - Search and Results -->
	<main class="flex-1 flex flex-col overflow-hidden">
		<section class="flex-1 flex flex-col bg-white overflow-hidden">
			<header class="pt-4 pb-6 px-12 border-b flex flex-col items-center text-center relative bg-gradient-to-b from-blue-50/50 to-white">
				<div class="absolute top-2 right-6 text-right">
					<Tooltip.Root>
						<Tooltip.Trigger class="block text-right mb-1">
							<span class="text-xs font-semibold text-blue-500 hover:text-blue-700 cursor-pointer border border-blue-300 hover:border-blue-500 rounded-md px-2 py-0.5 transition-colors inline-block">
								Didn't find the tables you are looking for?
							</span>
						</Tooltip.Trigger>
						<Tooltip.Content class="max-w-sm bg-white border-2 border-blue-200 text-gray-700 text-xs p-3 rounded-lg shadow-xl text-left leading-relaxed">
							<p>Please send the documents containing tables published by MoSPI to <strong>di.lab@mospi.gov.in</strong> with the subject line <em>"Request for Knowledge Update for MoSPI Legacy Data Analytics Tool"</em>. The submitted documents will be reviewed and incorporated into the chatbot's knowledge base within 2 working days.</p>
						</Tooltip.Content>
					</Tooltip.Root>
					<p class="text-xs font-semibold text-gray-500 uppercase tracking-widest mt-1">Total Tables Indexed</p>
					{#if loadingTableCount}
						<div class="text-4xl font-bold text-blue-600 mt-1">
							<div class="w-20 h-10 bg-gradient-to-r from-blue-200 to-blue-100 rounded animate-pulse"></div>
						</div>
					{:else}
						<button
							on:click={() => handleShowAllTables(1)}
							disabled={loadingAllTables}
							class="text-4xl font-bold text-blue-600 mt-1 hover:text-blue-800 hover:underline underline-offset-4 transition-colors cursor-pointer disabled:opacity-50"
							title="Click to browse all indexed tables"
						>
							{loadingAllTables ? '...' : totalTablesIndexed.toLocaleString()}
						</button>
						<button
							on:click={() => handleShowAllTables(1)}
							disabled={loadingAllTables}
							class="text-[11px] text-blue-500 hover:text-blue-700 hover:underline transition-colors mt-0.5 block text-right w-full disabled:opacity-50"
						>
							Click here to see all tables
						</button>
					{/if}
				</div>
				<div class="mt-10">
				<h1 class="text-2xl font-semibold text-gray-900 mb-2">MoSPI Data Discovery</h1>
				<p class="text-sm text-gray-600 mb-8 max-w-lg">Locate and analyze tables across all ministry reports using natural language.</p>
				</div>

				<div class="relative w-full max-w-3xl">
					<div class="flex w-full shadow-lg rounded-xl overflow-hidden border-2 border-gray-200 focus-within:border-blue-500 transition-all">
						<div class="flex-1 relative">
							<input
								type="text"
								bind:value={searchQuery}
								placeholder="Describe the data you are looking for..."
								class="w-full pl-6 pr-12 py-3 bg-gray-50 outline-none text-lg"
								on:keydown={(e) => { if (e.key === 'Enter') handleSearch(); }}
								on:input={() => { if (!searchQuery.trim()) { allSearchResults = []; currentPage = 1; } }}
								on:focus={handleInputFocus}
								on:blur={handleInputBlur}
							/>
							{#if searchQuery.trim()}
								<button
									class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
									on:click={() => { searchQuery = ''; allSearchResults = []; currentPage = 1; }}
									aria-label="Clear search"
								>
									<X class="w-5 h-5" />
								</button>
							{/if}
						</div>
						<button
							on:click={handleSearch}
							disabled={isSearching || !searchQuery.trim()}
							class="bg-blue-600 text-white px-10 font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50 shadow-md"
						>
							<Search class="w-5 h-5" />
							Search
						</button>
					</div>

					<!-- Prompt Suggestions Dropdown -->
					{#if showPromptDropdown && !allSearchResults.length && !isSearching}
					<div class="absolute top-full left-0 right-0 mt-1 bg-white border border-blue-200 rounded-xl shadow-xl z-50 overflow-hidden">
						<div class="px-4 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-widest border-b border-gray-100">
							Try searching for
						</div>
						{#each examplePrompts as prompt}
							<button
								on:mousedown|preventDefault={() => handleExamplePrompt(prompt)}
								class="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-3 transition-colors border-b border-gray-50 last:border-b-0"
							>
								<Search class="w-4 h-4 text-blue-400 flex-shrink-0" />
								{prompt}
							</button>
						{/each}
					</div>
					{/if}
				</div>
			</header>

			<!-- Results Area -->
			<div class="flex-1 flex flex-col overflow-hidden">
			<div class="flex-1 overflow-y-auto p-8 space-y-4">
				{#if allSearchResults.length > 0}
					<!-- Results header -->
					<div class="flex items-center justify-between mb-1">
						<p class="text-sm text-gray-500">
							{#if isShowingAll}
								Showing <span class="font-semibold text-blue-700">{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, totalResultsCount)}</span> of <span class="font-semibold text-blue-700">{totalResultsCount.toLocaleString()}</span> indexed tables
							{:else}
								<span class="font-semibold text-blue-700">{totalResultsCount}</span> result{totalResultsCount !== 1 ? 's' : ''} found{totalPages > 1 ? ` — page ${currentPage} of ${totalPages}` : ''}
							{/if}
						</p>
						{#if isShowingAll}
							<button
								on:click={() => { isShowingAll = false; allSearchResults = []; currentPage = 1; goto('?', { replaceState: true, noScroll: true }); }}
								class="text-xs text-gray-500 hover:text-gray-700 underline"
							>← Back to search</button>
						{/if}
					</div>

					{#each paginatedResults as table}
						{@const isExpanded = expandedSummaries.has(table.table_name)}
						<div class="bg-blue-50/30 border border-blue-100 rounded-xl p-6 shadow-sm hover:border-blue-400 hover:shadow-md transition-all">
							<div class="flex justify-between items-start gap-4 mb-4">
								<div class="flex-1">
									<p class="text-sm text-blue-600 font-semibold tracking-wide">Table: {table.caption}</p>
								</div>
								<button 
									on:click={() => selectTable(table)} 
									disabled={selectedTables.find(t => t.table_name === table.table_name)}
									class="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md whitespace-nowrap"
								>
									{selectedTables.find(t => t.table_name === table.table_name) ? 'Selected' : 'Select'}
								</button>
							</div>
							<p class="text-sm text-gray-700 leading-relaxed {isExpanded ? '' : 'line-clamp-2'}">{table.summary}</p>
							<button
								on:click={() => toggleSummary(table.table_name)}
								class="text-xs text-blue-600 hover:text-blue-700 font-semibold mt-2 flex items-center gap-1"
							>
								{isExpanded ? 'Show less' : 'Show more'}
								{#if isExpanded}
									<ChevronUp class="w-3 h-3" />
								{:else}
									<ChevronDown class="w-3 h-3" />
								{/if}
							</button>
							<div class="flex items-center gap-2 mt-3">
								<button 
									on:click={() => viewPDF(table.pdf_url)}
									class="text-[10px] font-semibold px-3 py-1 bg-white text-blue-600 border border-blue-200 rounded hover:bg-blue-600 hover:text-white transition-colors"
								>
									View Document
								</button>
								<Tooltip.Root>
									<Tooltip.Trigger class="p-1 text-blue-500 hover:text-blue-700 transition-colors" aria-label="Information">
										<Info class="w-4 h-4" />
									</Tooltip.Trigger>
									<Tooltip.Content class="max-w-xs bg-white border-2 border-blue-200 text-gray-800 text-xs p-3 rounded-lg shadow-xl">
										<p>If the source document contains multiple tables, then each table is created separately under Data Intelligence Hub.</p>
									</Tooltip.Content>
								</Tooltip.Root>
								<button 
									on:click={() => downloadSQLDump(table.table_name)}
									class="text-[10px] font-semibold px-3 py-1 border border-blue-200 text-blue-600 rounded hover:bg-blue-50 transition-colors uppercase"
								>
									EXPORT SQL
								</button>
							</div>
						</div>
					{/each}

				{:else}
					<div class="text-center py-20 opacity-40">
						<p class="font-medium italic">Discoverable tables will appear here...</p>
					</div>
				{/if}
			</div>

				<!-- Pagination Controls - fixed outside scroll -->
				{#if totalPages > 1}
					<div class="flex items-center justify-center gap-1 py-3 px-8 border-t border-gray-100 bg-white shrink-0">
						<button
							on:click={() => changePage(currentPage - 1)}
							disabled={currentPage === 1 || loadingAllTables}
							class="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
						>← Prev</button>

						{#each pageNumbers as p}
							{#if p === '…'}
								<span class="px-2 py-1.5 text-sm text-gray-400">…</span>
							{:else}
								<button
									on:click={() => changePage(p as number)}
									disabled={loadingAllTables}
									class="min-w-[36px] px-3 py-1.5 text-sm rounded-lg border transition-colors disabled:cursor-not-allowed
										{currentPage === p ? 'bg-blue-600 text-white border-blue-600 font-semibold' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}"
								>{p}</button>
							{/if}
						{/each}

						<button
							on:click={() => changePage(currentPage + 1)}
							disabled={currentPage === totalPages || loadingAllTables}
							class="px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
						>Next →</button>
					</div>
				{/if}
			</div>
		</section>
	</main>

	<!-- Selected Tables Sidebar - RIGHT SIDE -->
	<aside class="w-80 bg-blue-50/30 dark:bg-gray-800 flex flex-col shrink-0 border-l border-blue-100 dark:border-gray-700">
		<div class="p-6 border-b border-blue-100 dark:border-gray-700 bg-white dark:bg-gray-900">
			<h3 class="font-semibold text-xs uppercase tracking-wider text-gray-800 dark:text-gray-400">Selected Context</h3>
		</div>

		<div class="flex-1 p-4 space-y-3 overflow-y-auto">
			{#if selectedTables.length === 0}
				<div class="text-center py-10"><p class="text-xs text-blue-400 italic">No tables selected</p></div>
			{:else}
				{#each selectedTables as table}
					<div class="bg-white dark:bg-gray-700 p-4 rounded-xl border border-blue-200 dark:border-blue-700 shadow-sm flex items-start justify-between gap-3">
						<div class="flex-1">
							<p class="text-[10px] font-semibold text-blue-600 dark:text-blue-400 mb-1">READY FOR ANALYSIS</p>
							<p class="text-xs font-medium text-gray-800 dark:text-gray-200">{table.caption}</p>
						</div>
						<button on:click={() => removeTable(table.table_name)} class="text-blue-400 hover:text-red-500 transition-colors flex-shrink-0" aria-label="Remove table">
							<X class="w-4 h-4" />
						</button>
					</div>
				{/each}
			{/if}
		</div>

		<div class="p-6 border-t border-blue-100 dark:border-gray-700 bg-white dark:bg-gray-900 space-y-3">
			{#if selectedTables.length > 0}
				<button on:click={clearAllTables} class="w-full text-blue-600 dark:text-gray-300 hover:text-blue-700 dark:hover:text-gray-100 text-sm font-semibold py-2 rounded-lg border border-blue-200 dark:border-gray-600 hover:border-blue-400 dark:hover:border-gray-500 transition-colors">
					Clear All
				</button>
			{/if}
			<button on:click={openChat} disabled={selectedTables.length === 0} class="w-full font-semibold py-3 rounded-xl shadow-lg transition-all {selectedTables.length > 0 ? 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}">
				Start Chat to Get Insights
			</button>
			<p class="text-[9px] text-center text-blue-500 leading-tight">
				AI chat is for analysis. Always verify data against the source PDF.
			</p>
		</div>
	</aside>

	<!-- Search Loader Overlay -->
	{#if isSearching}
		<LoadingOverlay fact={currentFact} />
	{/if}
</div>

<style>
	:global(.line-clamp-2) {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
</style>
