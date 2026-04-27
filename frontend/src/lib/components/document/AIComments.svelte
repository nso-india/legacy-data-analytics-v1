<script lang="ts">
  import { createEventDispatcher, onDestroy } from 'svelte';
  import { Badge } from '$lib/components/ui/badge';
  import { Card } from '$lib/components/ui/card';
  import { Separator } from '$lib/components/ui/separator';
  import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '$lib/components/ui/tooltip';
  import { Button } from '$lib/components/ui/button';
  import MessageSquare from 'lucide-svelte/icons/message-square';
  import Edit from 'lucide-svelte/icons/edit';
  import Trash2 from 'lucide-svelte/icons/trash-2';
  import Merge from 'lucide-svelte/icons/merge';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';
  import Check from 'lucide-svelte/icons/check';
  import X from 'lucide-svelte/icons/x';
  import Undo from 'lucide-svelte/icons/undo';
  import Redo from 'lucide-svelte/icons/redo';
  import Info from 'lucide-svelte/icons/info';
  import { toast } from 'svelte-sonner';
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { authToken } from '$lib/stores';
  import { getAIComments } from '$lib/apis/files';
  import { getDocumentWebSocketService } from '$lib/services/collaboration';
  
  // Types for our comments
  interface AIComment {
    id: string | number;
    comment: string;
    comment_type: 'EDIT' | 'REMOVE' | 'TABLE_MERGE';
    target_ref?: string;
    source_ref?: string;
    created_at?: string;
    status?: 'pending' | 'applied' | 'rejected';
  }

  const dispatch = createEventDispatcher();
  
  // Get the WebSocket service instance (will be initialized by the parent)
  let documentWebSocketService = getDocumentWebSocketService();
  
  export let documentId: string;
  // These props are kept for backward compatibility but marked as unused
  export const doclingData: any = null;
  export const loading = false;
  
  // Extend the API response type for AI comments
  interface AICommentsResponse {
    success: boolean;
    comments?: AIComment[];
    error?: string;
  }

  // Real comments from API
  let comments: AIComment[] = [];
  let loadingComments = false;
  let commentsError = '';
  let selectedComment: AIComment | null = null;

  // Load AI comments when component mounts or documentId changes
  $: if (documentId) {
    loadAIComments();
  }

  async function loadAIComments() {
    try {
      loadingComments = true;
      commentsError = '';
      const token = get(authToken);
      
      if (!token) {
        commentsError = 'Authentication required';
        return;
      }

      console.log('Loading AI comments for document:', documentId);
      
      // Load AI comments via HTTP API only
      const response = await getAIComments(token, documentId) as AICommentsResponse;
      
      if (response.success && response.comments) {
        comments = response.comments;
        console.log('AI comments loaded:', comments);
        
        if (comments.length === 0) {
          console.log('No AI comments found for this document');
        }
      } else {
        throw new Error(response.error || 'Failed to load AI comments');
      }
      
    } catch (error: any) {
      console.error('Error loading AI comments:', error);
      commentsError = error.message || 'Failed to load AI suggestions';
    } finally {
      loadingComments = false;
    }
  }

  // Apply suggestion handler
  async function handleApplySuggestion(comment: AIComment) {
    console.log('Applying suggestion:', comment);
    const toastId = 'applying-suggestion';
    toast.loading('Applying suggestion...', { id: toastId });
    
    // First update the UI optimistically
    comments = comments.map(c => c.id === comment.id ? { ...c, status: 'applied' as const } : c);
    
    try {
      // Create a comment update message object
      const message = {
        action: 'apply',
        commentId: comment.id,
        targetRef: comment.target_ref,
        timestamp: new Date().toISOString(),
        message: `Applying suggestion for comment ${comment.id}`
      };
      
      // Send the comment update with the message as a string
      const success = await documentWebSocketService.sendCommentUpdate(JSON.stringify(message), comment.target_ref);
      
      // --- FIX: Accept any truthy success value ---
      if (success) {
        console.log('Suggestion applied successfully');
        const event = new CustomEvent('applySuggestion', { detail: { comment } });
        dispatchEvent(event);
        toast.success('Suggestion applied successfully', { id: toastId });
      } else {
        // Only show error if success is explicitly false
        throw new Error('Failed to get confirmation from server');
      }
    } catch (error) {
      console.error('Error applying suggestion:', error);
      // Revert the UI if the server update failed
      comments = comments.map(c => c.id === comment.id ? { ...c, status: 'pending' as const } : c);
      toast.error('Failed to apply suggestion');
    } finally {
      selectedComment = null;
    }
  }

  async function handleRejectSuggestion(comment: AIComment) {
    console.log('Rejecting suggestion:', comment);
    const toastId = 'rejecting-suggestion';
    toast.loading('Rejecting suggestion...', { id: toastId });
    
    // First update the UI optimistically
    comments = comments.map(c => c.id === comment.id ? { ...c, status: 'rejected' as const } : c);
    
    try {
      // Create a comment rejection message object
      const message = {
        action: 'reject',
        commentId: comment.id,
        targetRef: comment.target_ref,
        timestamp: new Date().toISOString(),
        message: `Rejecting suggestion for comment ${comment.id}`
      };
      
      // Send the comment update with the message as a string
      const success = await documentWebSocketService.sendCommentUpdate(JSON.stringify(message), comment.target_ref);
      
      // --- FIX: Accept any truthy success value ---
      if (success) {
        console.log('Suggestion rejected successfully');
        const event = new CustomEvent('rejectSuggestion', { detail: { comment, targetRef: comment.target_ref } });
        dispatchEvent(event);
        toast.success('Suggestion rejected successfully', { id: toastId });
      } else {
        // Only show error if success is explicitly false
        throw new Error('Failed to get confirmation from server');
      }
    } catch (error) {
      console.error('Error rejecting suggestion:', error);
      // Revert the UI if the server update failed
      comments = comments.map(c => c.id === comment.id ? { ...c, status: 'pending' as const } : c);
      toast.error('Failed to reject suggestion: ');
    } finally {
      selectedComment = null;
    }
  }

  // Enhanced get variant function with better type mapping
  function getVariantByType(commentType: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    switch (commentType) {
      case 'EDIT':
        return 'default';
      case 'REMOVE':
        return 'destructive';
      case 'TABLE_MERGE':
        return 'secondary';
      default:
        return 'outline';
    }
  }
</script>

<TooltipProvider>
<div class="h-full flex flex-col border-l">
  <!-- Header -->
    <div class="flex-shrink-0 px-4 py-3 border-b bg-background">
    <div class="flex items-center gap-2">
      <h2 class="text-sm md:text-md font-semibold text-foreground">AI Generated Document Suggestions</h2>
      <Badge variant="secondary" class="text-xs dark:text-blue-200" style="background-color: #dbe5ff;">
        BETA
      </Badge>
      <Tooltip>
        <TooltipTrigger>
          <Button variant="ghost" size="sm" class="h-auto w-auto p-0 mt-2 hover:text-foreground">
            <Info class="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" class="max-w-xs">
          <p class="text-sm">
            These are AI Generated suggestions for the tables present in the document. The suggestions will be for spelling mistakes, or table merge. Please review these suggestions carefully before accepting them.
          </p>
        </TooltipContent>
      </Tooltip>
    </div>
  </div>

  <div class="flex-shrink-0 px-4 py-2 border-b bg-muted/20">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-1">
        <!-- Undo/Redo Buttons -->
        <div class="flex items-center rounded-md border bg-background">
          <button 
            class="h-7 w-7 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            disabled
            title="Undo"
          >
              <Undo class="h-3.5 w-3.5" />
          </button>
          <Separator orientation="vertical" class="h-4" />
          <button 
            class="h-7 w-7 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            disabled
            title="Redo"
          >
              <Redo class="h-3.5 w-3.5" />
          </button>
        </div>

        <!-- Accept/Reject All Buttons -->
        <div class="flex items-center gap-1">
          <button 
            class="h-7 gap-1 text-xs bg-primary text-primary-foreground hover:bg-primary/90 px-2 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            on:click={() => comments.forEach(comment => handleApplySuggestion(comment))}
            disabled={comments.length === 0}
          >
              <Check class="h-3.5 w-3.5" />
              <span>Accept All</span>
          </button>
          <button 
            class="h-7 gap-1 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90 px-2 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            on:click={() => comments.forEach(comment => handleRejectSuggestion(comment))}
            disabled={comments.length === 0}
          >
              <X class="h-3.5 w-3.5" />
              <span>Reject All</span>
          </button>
        </div>
      </div>

      <!-- Refresh Button -->
      <button 
        class="h-7 w-7 p-0 text-muted-foreground hover:bg-black/5 dark:hover:bg-white/5 hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
        on:click={loadAIComments}
        disabled={loadingComments}
        title="Refresh"
      >
          <RefreshCw class={`h-3.5 w-3.5 ${loadingComments ? 'animate-spin' : ''}`} />
      </button>
    </div>
  </div>

  <!-- Title Section with BETA Badge and Tooltip -->


  <!-- Comments Content -->
  <div class="flex-1 overflow-y-auto">
    <div class="divide-y">
      {#if loadingComments}
        <div class="flex items-center justify-center py-8">
          <div class="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw class="h-4 w-4 animate-spin" />
            <span>Loading suggestions...</span>
          </div>
        </div>
      {:else if commentsError}
        <div class="text-center py-8 px-4">
          <p class="text-sm text-destructive mb-3">{commentsError}</p>
          <button 
            class="text-xs gap-1 bg-primary text-primary-foreground hover:bg-primary/90 px-3 py-1 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            on:click={loadAIComments}
          >
              <RefreshCw class="h-3 w-3" />
              Try Again
          </button>
        </div>
      {:else if comments.length === 0}
        <div class="text-center py-8 px-4">
          <MessageSquare class="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p class="text-sm text-muted-foreground">No AI suggestions available for this document.</p>
          <p class="text-xs text-muted-foreground/70 mt-1">Check back later or try refreshing.</p>
        </div>
      {:else}
        {#each comments as comment (comment.id)}
          <div class="p-4 hover:bg-accent/50 border-b last:border-b-0 transition-colors {comment.status === 'applied' ? 'bg-green-50 dark:bg-green-900/20' : ''} {comment.status === 'rejected' ? 'opacity-60' : ''}">
            <div class="flex items-start gap-3">
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between mb-2">
                  <div class="flex items-center gap-2">
                    {#if comment.comment_type === 'EDIT'}
                      <Edit class="h-4 w-4 text-primary flex-shrink-0" />
                      <span class="text-xs font-medium text-primary">Edit Suggestion</span>
                    {:else if comment.comment_type === 'REMOVE'}
                      <Trash2 class="h-4 w-4 text-destructive flex-shrink-0" />
                      <span class="text-xs font-medium text-destructive">Remove Suggestion</span>
                    {:else if comment.comment_type === 'TABLE_MERGE'}
                      <Merge class="h-4 w-4 text-purple-500 flex-shrink-0" />
                      <span class="text-xs font-medium text-purple-600 dark:text-purple-400">Merge Tables</span>
                    {/if}
                  </div>
                  
                  {#if comment.status === 'applied'}
                    <Badge variant="secondary" class="text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                      Applied
                    </Badge>
                  {:else if comment.status === 'rejected'}
                    <Badge variant="outline" class="text-xs opacity-70">
                      Rejected
                    </Badge>
                  {/if}
                </div>
                
                <p class="text-sm">{comment.comment}</p>
                
                <div class="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  <div class="space-y-1.5">
                    {#if comment.target_ref}
                      <div class="flex items-start gap-2">
                        <span class="font-medium w-12 flex-shrink-0">Target:</span>
                        <code class="bg-muted px-1.5 py-0.5 rounded text-xs break-all font-mono">{comment.target_ref}</code>
                      </div>
                    {/if}
                    {#if comment.source_ref}
                      <div class="flex items-start gap-2">
                        <span class="font-medium w-12 flex-shrink-0">Source:</span>
                        <code class="bg-muted px-1.5 py-0.5 rounded text-xs break-all font-mono">{comment.source_ref}</code>
                      </div>
                    {/if}
                  </div>
                  
                  {#if comment.status === 'PENDING'}
                    <div class="flex justify-end gap-2 pt-2">
                      <button 
                        class="h-8 gap-1.5 text-xs whitespace-nowrap w-24 justify-center bg-primary text-primary-foreground hover:bg-primary/90 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
                        on:click={() => handleApplySuggestion(comment)}
                      >
                          <Check class="h-3.5 w-3.5" />
                          <span>Accept</span>
                      </button>
                      <button 
                        class="h-8 gap-1.5 text-xs whitespace-nowrap w-24 justify-center bg-destructive text-destructive-foreground hover:bg-destructive/90 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
                        on:click={() => handleRejectSuggestion(comment)}
                      >
                          <X class="h-3.5 w-3.5" />
                          <span>Reject</span>
                      </button>
                    </div>
                  {/if}
                  <!-- Timestamp removed as per design -->
                </div>
              </div>
            </div>
          </div>
        {/each}
      {/if}
    </div>
  </div>
</div>
</TooltipProvider>
