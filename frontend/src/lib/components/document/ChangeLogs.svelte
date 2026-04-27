<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from 'svelte';
  import { Badge } from '$lib/components/ui/badge';
  import { Card } from '$lib/components/ui/card';
  import { Separator } from '$lib/components/ui/separator';
  import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '$lib/components/ui/tooltip';
  import { Button } from '$lib/components/ui/button';
  import { Skeleton } from '$lib/components/ui/skeleton';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import { toast } from 'svelte-sonner';
  import { get } from 'svelte/store';
  import { authToken } from '$lib/stores';
  import { getChangeLogs, type ChangeLog } from '$lib/apis/files';
  import { createDocumentWebSocket } from '$lib/websocket';

  const dispatch = createEventDispatcher();

  export let documentId: string;
  export let doclingData: any = null;
  export let loading = false;

  let changeLogs: ChangeLog[] = [];
  let isLoading = false;
  let isLoadingMore = false;
  let error = '';
  let nextPageUrl: string | null = null;
  let totalCount: number = 0;
  let wsConnection: any = null;

  // Expose refresh method to parent component
  export function refresh() {
    loadChangeLogs(true);
  }

  onMount(async () => {
    await loadChangeLogs();
    
    // Connect to WebSocket to listen for updates
    wsConnection = createDocumentWebSocket(documentId);
    wsConnection.connect(
      (data: any) => {
        // Auto-refresh change logs when any update happens
        if (data.type === 'update_response' || data.type === 'update') {
          loadChangeLogs(true); // Silent refresh
        }
      },
      (error: any) => {
        console.error('WebSocket error in ChangeLogs:', error);
      }
    );
  });

  onDestroy(() => {
    if (wsConnection) {
      wsConnection.disconnect();
    }
  });

  async function loadChangeLogs(silent = false) {
    if (!silent) {
      isLoading = true;
      error = '';
    }

    try {
      const token = get(authToken);
      if (!token) {
        if (!silent) {
          error = 'Authentication required';
        }
        return;
      }

      const response = await getChangeLogs(token, parseInt(documentId));
      
      if (response.success && response.results) {
        changeLogs = response.results;
        nextPageUrl = response.next || null;
        totalCount = response.count || response.results.length;
      } else {
        changeLogs = [];
        nextPageUrl = null;
        totalCount = 0;
        if (!silent) {
          error = response.error || 'Failed to load change logs';
        }
      }
    } catch (err: any) {
      console.error('Error loading change logs:', err);
      changeLogs = [];
      if (!silent) {
        error = err.message || 'Failed to load change logs';
      }
    } finally {
      if (!silent) {
        isLoading = false;
      }
    }
  }



  function getChangeTypeColor(changeType: string) {
    switch (changeType) {
      case 'update':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400';
      case 'merge_table':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400';
      case 'comment_edit':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400';
      case 'comment_remove':
        return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400';
      case 'comment_table_merge':
        return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/20 dark:text-indigo-400';
      case 'comment_undo':
        return 'bg-gray-3 text-gray-12 dark:bg-gray-7 dark:text-gray-11';
      default:
        return 'bg-gray-3 text-gray-12 dark:bg-gray-7 dark:text-gray-11';
    }
  }

  function formatTimestamp(timestamp: string) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 1) {
      return 'Just now';
    } else if (minutes < 60) {
      return `${minutes}m ago`;
    } else if (hours < 24) {
      return `${hours}h ago`;
    } else if (days < 7) {
      return `${days}d ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  function formatFullTimestamp(timestamp: string) {
    return new Date(timestamp).toLocaleString();
  }

  function truncateData(data: any, maxLength = 100) {
    if (!data) return '';
    const str = typeof data === 'string' ? data : JSON.stringify(data);
    return str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
  }

  function extractTableReference(log: ChangeLog) {
    // Extract table reference from target_ref like "#/tables/0/data/grid/3/1/text" -> "#/tables/0"
    if (log.target_ref && log.target_ref.includes('/tables/')) {
      const parts = log.target_ref.split('/');
      if (parts.length >= 3 && parts[1] === 'tables') {
        return `#/tables/${parts[2]}`;
      }
    }
    return null;
  }

  function extractCellLocation(log: ChangeLog) {
    // Extract cell location from target_ref like "#/tables/0/data/grid/3/1/text" -> "Column 2, Row 4"
    if (log.target_ref && log.target_ref.includes('/tables/') && log.target_ref.includes('/grid/')) {
      const parts = log.target_ref.split('/');
      // Format: #/tables/0/data/grid/3/1/text
      // parts: ['#', 'tables', '0', 'data', 'grid', '3', '1', 'text']
      if (parts.length >= 7 && parts[4] === 'grid') {
        const rowIndex = parseInt(parts[5]);
        const colIndex = parseInt(parts[6]);
        if (!isNaN(rowIndex) && !isNaN(colIndex)) {
          return `Column ${colIndex + 1}, Row ${rowIndex + 1}`; // Convert to 1-based indexing
        }
      }
    }
    return null;
  }

  async function loadMoreChangeLogs() {
    if (!nextPageUrl || isLoadingMore) return;

    isLoadingMore = true;
    try {
      const token = get(authToken);
      if (!token) {
        toast.error('Authentication required');
        return;
      }

      // Use the nextPageUrl directly to fetch next page
      const response = await fetch(nextPageUrl, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.results) {
        // APPEND new results to existing logs
        changeLogs = [...changeLogs, ...data.results];
        nextPageUrl = data.next || null;
        totalCount = data.count || totalCount;
      }
    } catch (err: any) {
      console.error('Error loading more change logs:', err);
      toast.error('Failed to load more logs');
    } finally {
      isLoadingMore = false;
    }
  }

  async function handleRefresh() {
    await loadChangeLogs();
    toast.success('Change logs refreshed');
  }
</script>

<TooltipProvider>
<div class="h-full flex flex-col border-l">
  <!-- Header -->
  <div class="flex-shrink-0 px-4 py-3 border-b bg-background">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <h2 class="text-sm md:text-md font-semibold text-foreground">Change Logs</h2>
        {#if changeLogs.length > 0}
          <Badge variant="secondary" class="text-xs">
            {changeLogs.length}{#if totalCount > changeLogs.length}/{totalCount}{/if}
          </Badge>
        {/if}
      </div>
      <button
        class="h-7 w-7 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
        onclick={handleRefresh}
        disabled={isLoading}
        title="Refresh"
      >
        <RefreshCw class="h-3.5 w-3.5 {isLoading ? 'animate-spin' : ''}" />
      </button>
    </div>
  </div>

  <!-- Content -->
  <div class="flex-1 overflow-y-auto">
    <div class="divide-y">
      {#if isLoading}
        <div class="flex items-center justify-center py-8">
          <div class="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw class="h-4 w-4 animate-spin" />
            <span>Loading change logs...</span>
          </div>
        </div>
      {:else if error}
        <div class="text-center py-8 px-4">
          <p class="text-sm text-destructive mb-3">{error}</p>
          <button 
            class="text-xs gap-1 bg-primary text-primary-foreground hover:bg-primary/90 px-3 py-1 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            onclick={handleRefresh}
          >
            <RefreshCw class="h-3 w-3" />
            Try Again
          </button>
        </div>
      {:else if changeLogs.length === 0}
        <div class="text-center py-8 px-4">
          <p class="text-sm text-muted-foreground">No change logs found for this document.</p>
          <p class="text-xs text-muted-foreground/70 mt-1">Changes will appear here when made.</p>
        </div>
      {:else}
        {#each changeLogs as log (log.id)}
          <div class="p-4 border-b last:border-b-0">
            <div class="flex items-start gap-3">
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between mb-2">
                  <div class="flex flex-col gap-1">
                    <div class="flex items-center gap-2">
                      {#if extractTableReference(log)}
                        <Badge class="text-xs text-white" style="background-color: #162e6a;">
                          {extractTableReference(log)}
                        </Badge>
                      {:else}
                        <Badge class="{getChangeTypeColor(log.change_type)} text-xs">
                          {log.change_type_display}
                        </Badge>
                      {/if}
                    </div>
                    {#if extractCellLocation(log)}
                      <div class="text-xs text-muted-foreground">
                        {extractCellLocation(log)}
                      </div>
                    {/if}
                  </div>
                  
                  <Tooltip>
                    <TooltipTrigger>
                      <div class="text-xs text-muted-foreground">
                        {formatTimestamp(log.timestamp)}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      {formatFullTimestamp(log.timestamp)}
                    </TooltipContent>
                  </Tooltip>
                </div>

                <!-- Data changes -->
                {#if log.old_data || log.new_data}
                  <div class="space-y-2">
                    {#if log.old_data}
                      <div class="text-sm">
                        <span class="text-black dark:text-white font-medium">Old:</span>
                        <div class="text-xs bg-red-50 dark:bg-red-900/20 p-2 rounded mt-1 font-mono">
                          {truncateData(log.old_data)}
                        </div>
                      </div>
                    {/if}
                    {#if log.new_data}
                      <div class="text-sm">
                        <span class="text-black dark:text-white font-medium">New:</span>
                        <div class="text-xs bg-green-50 dark:bg-green-900/20 p-2 rounded mt-1 font-mono">
                          {truncateData(log.new_data)}
                        </div>
                      </div>
                    {/if}
                  </div>
                {/if}
              </div>
            </div>
          </div>
        {/each}
        
        <!-- Load More Button -->
        {#if nextPageUrl && !isLoading}
          <div class="p-4 text-center border-t">
            <button
              class="text-sm gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 px-4 py-2 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
              onclick={loadMoreChangeLogs}
              disabled={isLoadingMore}
            >
              {#if isLoadingMore}
                <RefreshCw class="h-4 w-4 animate-spin" />
                Loading...
              {:else}
                Load More ({totalCount - changeLogs.length} remaining)
              {/if}
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </div>
</div>
</TooltipProvider>
