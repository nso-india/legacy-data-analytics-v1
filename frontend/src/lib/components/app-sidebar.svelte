<script lang="ts">
  import NavUser from "./nav-user.svelte";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import * as Sidebar from "$lib/components/ui/sidebar/index.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
  import EditIcon from "@lucide/svelte/icons/edit";
  import MoreVerticalIcon from "@lucide/svelte/icons/more-vertical";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import UsersIcon from "@lucide/svelte/icons/users";
  import HomeIcon from "@lucide/svelte/icons/home";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import TableIcon from "@lucide/svelte/icons/table";
  import { newChatApi } from "$lib/api/newchat";
  import { user } from "$lib/stores";
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { browser } from "$app/environment";
  import { toast } from 'svelte-sonner';
  import type { ComponentProps } from "svelte";
  import { onMount, onDestroy } from "svelte";
  
  let { ref = $bindable(null), ...restProps }: ComponentProps<typeof Sidebar.Root> = $props();

  // Conversation state - adapted for Django backend
  interface ChatItem {
    id: number;
    title: string;
    created_at: string;
    updated_at: string;
    message_count: number;
    last_message?: {
      id: number;
      role: string;
      content: any;
      created_at: string;
    } | null;
  }

  let conversations: ChatItem[] = $state([]);
  let loading = $state(true);
  let error = $state('');
  
  // Debounced refresh to avoid too many API calls
  let refreshTimeout: number | null = null;
  
  function debouncedRefresh() {
    if (refreshTimeout) {
      clearTimeout(refreshTimeout);
    }
    refreshTimeout = setTimeout(() => {
      loadConversations();
    }, 300);
  }

  // Load conversations from Django API
  async function loadConversations() {
    loading = true;
    try {
      const chats = await newChatApi.getChats();
      conversations = chats;
      error = '';
    } catch (err) {
      console.error('Failed to load conversations:', err);
      error = 'Failed to load conversations';
      conversations = [];
    } finally {
      loading = false;
    }
  }

  // Format date for display
  function formatDate(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return 'Today';
    if (diffDays === 2) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays-1}d ago`;
    
    return date.toLocaleDateString();
  }

  // Get display title
  function getDisplayTitle(conversation: ChatItem): string {
    return conversation.title || 'New Conversation';
  }

  // Get preview text
  function getPreviewText(conversation: ChatItem): string {
    if (conversation.last_message) {
      // Handle both string and object content
      let content = '';
      if (typeof conversation.last_message.content === 'string') {
        content = conversation.last_message.content;
      } else if (conversation.last_message.content?.message || conversation.last_message.content?.content) {
        content = conversation.last_message.content.message || conversation.last_message.content.content;
      } else {
        content = JSON.stringify(conversation.last_message.content);
      }
      return content.length > 60 ? content.substring(0, 60) + '...' : content;
    }
    return `${conversation.message_count} messages`;
  }

  // Action handlers
  async function handleDelete(conversationId: number, event?: Event) {
    // Stop event propagation to prevent triggering the parent link
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    
    try {
      await newChatApi.deleteChat(conversationId);
      
      // Show success toast
      toast.success('Conversation deleted successfully');
      
      // If we're currently on the deleted chat, redirect to /data-intelligence FIRST
      if (browser && $page.params.id && parseInt($page.params.id) === conversationId) {
        console.log('Deleted current chat, redirecting to /data-intelligence');
        await goto('/data-intelligence', { replaceState: true });
      }
      
      // Then remove from local state to update sidebar
      conversations = conversations.filter(c => c.id !== conversationId);
      
      // Dispatch event to notify other components
      if (browser) {
        window.dispatchEvent(new CustomEvent('chatDeleted', { 
          detail: { chatId: conversationId } 
        }));
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
      error = 'Failed to delete conversation';
      toast.error('Failed to delete conversation');
    }
  }

  // Lifecycle
  onMount(() => {
    loadConversations();
    
    // Listen for custom events to refresh chat list
    const handleChatCreated = () => {
      console.log('Chat created event received, refreshing sidebar');
      debouncedRefresh();
    };
    
    const handleChatDeleted = (event: any) => {
      console.log('Chat deleted event received:', event.detail);
      // The delete handler already updates the list, but refresh to be sure
      debouncedRefresh();
    };
    
    window.addEventListener('chatCreated', handleChatCreated);
    window.addEventListener('chatDeleted', handleChatDeleted);
    
    return () => {
      window.removeEventListener('chatCreated', handleChatCreated);
      window.removeEventListener('chatDeleted', handleChatDeleted);
      if (refreshTimeout) {
        clearTimeout(refreshTimeout);
      }
    };
  });

  // Track last pathname to avoid unnecessary reloads
  let lastPathname = '';
  
  // Reload conversations when navigating between chat routes
  $effect(() => {
    if (browser && $page.url.pathname !== lastPathname) {
      const currentPath = $page.url.pathname;
      
      // Reload if we're going to /c (new chat) from a specific chat
      if (currentPath === '/c' && lastPathname.startsWith('/c/')) {
        debouncedRefresh();
      }
      
      // Reload if we're going to a specific chat from /c (new chat created)
      if (currentPath.startsWith('/c/') && lastPathname === '/c') {
        debouncedRefresh();
      }
      
      // Reload if switching between different specific chats
      if (currentPath.startsWith('/c/') && lastPathname.startsWith('/c/') && currentPath !== lastPathname) {
        debouncedRefresh();
      }
      
      lastPathname = currentPath;
    }
  });
</script>

<div class="sidebar-custom">
<Sidebar.Root bind:ref variant="inset" {...restProps}>
  <Sidebar.Header>
    <div class="mb-3 flex-shrink-0 flex items-center gap-2 pl-1 py-2">
      <img 
        src="/MOSPI-Logo.svg" 
        alt="MOSPI Logo" 
        class="h-12 w-auto" 
      />
      <img 
        src="/MOSPILOGO.webp" 
        alt="MOSPI Logo 2" 
        class="h-10 w-auto" 
      />
    </div>

  </Sidebar.Header>
  <Sidebar.Content class="px-1 flex flex-col h-full">
    <!-- Navigation - Fixed at top -->
    <div class="mb-6 flex-shrink-0">
      <nav class="space-y-1">
        {#if $user?.role === 'SUPERADMIN' || $user?.role === 'STAFF' || $user?.is_staff || $user?.is_superuser}
          <a 
            href="/dashboard"
            class="flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors {$page.url.pathname === '/dashboard' ? 'bg-blue-100 text-blue-900 font-bold' : ''}"
          >
            <HomeIcon class="size-4" />
            <span>Feeder</span>
          </a>
        {/if}
        <a 
          href="/data-intelligence"
          class="flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors {$page.url.pathname === '/data-intelligence' ? 'bg-blue-100 text-blue-900 font-bold' : ''}"
        >
          <TableIcon class="size-4" />
          <span>Data Intelligence Hub</span>
        </a>
      </nav>
    </div>
    
    <!-- Chat List - Scrollable -->
    <div class="flex-1 min-h-0 flex flex-col">
      <div class="mb-4 flex-shrink-0">
        <h3 class="px-3 text-xs font-semibold text-blue-600 uppercase tracking-wide">Chats</h3>
      </div>
      <div class="flex-1 overflow-y-auto">
        {#if loading}
          <div class="px-3 py-2 text-sm text-muted-foreground">Loading conversations...</div>
        {:else if error}
          <div class="px-3 py-2 text-sm text-red-500">{error}</div>
        {:else if conversations.length === 0}
          <div class="px-3 py-2 text-sm text-muted-foreground">No conversations yet</div>
        {:else}
          <div class="space-y-1">
            {#each conversations as conversation (conversation.id)}
              <!-- Conversation Item with integrated three-dot menu -->
              <div class="group relative">
                <a 
                  href="/c/{conversation.id}" 
                  class="flex items-center justify-between px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors min-w-0 {$page.params.id && parseInt($page.params.id) === conversation.id ? 'bg-blue-100 text-blue-900 font-bold border-l-4 border-blue-600' : ''}"
                >
                  <div class="flex-1 min-w-0">
                    <div class="truncate font-medium">
                      {getDisplayTitle(conversation)}
                    </div>
                  </div>
                  
                  <!-- Three-dot menu inside the conversation item -->
                  <div class="flex-shrink-0 ml-2">
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger class="p-1 hover:bg-blue-100 rounded-sm opacity-100 transition-opacity" onclick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                        <MoreVerticalIcon class="size-4 text-gray-500 hover:text-blue-600" />
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Content align="end" class="w-48 dropdown-menu">
                        <DropdownMenu.Item class="text-red-600" onclick={(e) => handleDelete(conversation.id, e)}>
                          <Trash2Icon class="size-4 mr-2" />
                          Delete
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Root>
                  </div>
                </a>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </Sidebar.Content>
  <Sidebar.Footer>
    {#if $user}
      <NavUser user={$user} />
    {/if}
  </Sidebar.Footer>
</Sidebar.Root>
</div>

<style>
  :global(.sidebar-custom .sidebar) {
    background-color: #f8fafc !important;
    border-right: 1px solid #e0e7ff !important;
  }
  
  :global(.sidebar-custom [data-sidebar="sidebar"]) {
    background-color: #f8fafc !important;
  }
  
  :global(.sidebar-custom) {
    background-color: #f8fafc !important;
  }
  
  /* Ensure dropdown menus also follow the hover color scheme */
  :global(.dropdown-menu) {
    border: 1px solid #e0e7ff;
  }
  
  :global(.dropdown-menu [data-menu-item]:hover) {
    background-color: #eff6ff !important;
    color: #1e40af !important;
  }
</style>