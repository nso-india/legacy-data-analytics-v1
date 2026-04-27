<script lang="ts">
  import { onMount } from 'svelte';
  import { toast } from 'svelte-sonner';
  import { goto } from '$app/navigation';
  import { flyAndScale } from '../../../lib/utils/transitions';

  // Import ShadCN UI components
  import { Badge } from '../../../lib/components/ui/badge';
  import { Button } from '../../../lib/components/ui/button';
  import { Input } from '../../../lib/components/ui/input';
  import * as Table from '../../../lib/components/ui/table';
  import { Label } from '../../../lib/components/ui/label';
  import * as Avatar from '../../../lib/components/ui/avatar';
  import * as DropdownMenu from '../../../lib/components/ui/dropdown-menu';

  // Icons
  import Search from 'lucide-svelte/icons/search';
  import UserPlus from 'lucide-svelte/icons/user-plus';
  import Upload from 'lucide-svelte/icons/upload';
  import Download from 'lucide-svelte/icons/download';
  import Pencil from 'lucide-svelte/icons/pencil';
  import MessageSquare from 'lucide-svelte/icons/message-square';
  import X from 'lucide-svelte/icons/x';
  import MoreHorizontal from 'lucide-svelte/icons/more-horizontal';
  import Trash2 from 'lucide-svelte/icons/trash-2';
  import LogOut from 'lucide-svelte/icons/log-out';
  import Settings from 'lucide-svelte/icons/settings';
  import Users from 'lucide-svelte/icons/users';
  import LayoutDashboard from 'lucide-svelte/icons/layout-dashboard';
  import { Spinner } from '../../../lib/components/ui/loading';

  // Modals
  import AddUserModal from '../../../lib/components/admin/AddUserModal.svelte';
  import UserChatsModal from '../../../lib/components/admin/UserChatsModal.svelte';
  import AuthGuard from '../../../lib/components/auth/AuthGuard.svelte';
  import { AuthenticatedNavbar } from '../../../lib/components/layout';

  // API
  import { UsersAPI, type ApiUser, type UserListResponse } from '../../../lib/api/users';
  import { ChatsAPI, type Chat } from '../../../lib/api/chats';
  import { user, isAuthenticated, logoutUser } from '../../../lib/stores';

  // Interfaces
  interface User {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    full_name: string;
    phone?: string;
    user_type: 'individual' | 'company';
    organization_name?: string;
    email_verified: boolean;
    role: 'SUPERADMIN' | 'STAFF' | 'USER';
    is_active: boolean;
    is_staff: boolean;
    is_superuser: boolean;
    last_login: string | null;
    date_joined: string;
  }

  // Component state
  let users = $state<User[]>([]);
  let filteredUsers = $state<User[]>([]);
  let loading = $state(false);
  let errorMessage = $state('');
  let searchQuery = $state('');
  let showAddUserModal = $state(false);
  let showEditUserModal = $state(false);
  let showUserChatsModal = $state(false);
  let selectedUser = $state<User | null>(null);
  let selectedUserChats = $state<Chat[]>([]);
  
  // Pagination state
  let currentPage = $state(1);
  let totalPages = $state(1);
  let totalCount = $state(0);
  let pageSize = $state(20);

  // Bulk upload state
  let fileInput: HTMLInputElement;
  let bulkUploading = $state(false);

  function handleAddUserClick() {
    showAddUserModal = true;
  }

  // Initialize component
  onMount(async () => {
    if (!loading) {
      await loadUsers();
    }
    
    // Cleanup function
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  });

  async function loadUsers() {
    if (loading) return; // Prevent multiple simultaneous calls
    loading = true;
    errorMessage = '';
    const startTime = Date.now();
    console.log('🔄 Starting to load users...', { searchQuery, currentPage, pageSize });
    
    try {
      const response: UserListResponse = await UsersAPI.listUsers(
        searchQuery || undefined,
        undefined, // is_active filter
        currentPage,
        pageSize
      );
      
      console.log('✅ Users API response:', response);
      
      users = response.users.map(apiUser => ({
        id: apiUser.id,
        username: apiUser.username,
        email: apiUser.email,
        first_name: apiUser.first_name,
        last_name: apiUser.last_name,
        full_name: apiUser.full_name,
        phone: apiUser.phone,
        user_type: apiUser.user_type,
        organization_name: apiUser.organization_name,
        email_verified: apiUser.email_verified,
        role: apiUser.is_superuser ? 'SUPERADMIN' : apiUser.is_staff ? 'STAFF' : 'USER',
        is_active: apiUser.is_active,
        is_staff: apiUser.is_staff,
        is_superuser: apiUser.is_superuser,
        last_login: apiUser.last_login,
        date_joined: apiUser.date_joined
      }));
      
      // Update pagination
      currentPage = response.pagination.page;
      totalPages = response.pagination.total_pages;
      totalCount = response.pagination.total_count;
      
      filteredUsers = users; // Since filtering is now done server-side
      console.log('✅ Processed users:', users.length);
    } catch (error) {
      console.error('❌ Error loading users:', error);
      errorMessage = error instanceof Error ? error.message : 'Failed to load users';
      toast.error('Failed to load users');
    } finally {
      // Ensure minimum loading time to prevent flickering
      const elapsed = Date.now() - startTime;
      const minLoadingTime = 300; // 300ms minimum
      console.log('⏱️ Loading took:', elapsed, 'ms');
      if (elapsed < minLoadingTime) {
        setTimeout(() => {
          loading = false;
          console.log('🏁 Loading state set to false (delayed)');
        }, minLoadingTime - elapsed);
      } else {
        loading = false;
        console.log('🏁 Loading state set to false (immediate)');
      }
    }
  }

  // Remove the applyFilters function since filtering is now server-side
  
  // Debounced search function
  let searchTimeout: NodeJS.Timeout;
  function handleSearchChange() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      if (currentPage !== 1) {
        currentPage = 1; // Reset to first page when searching
      }
      loadUsers();
    }, 500); // Increased debounce time for better performance
  }

  // Only trigger search when user actually types
  function handleSearchInput() {
    handleSearchChange();
  }

  async function handleAddUser(event: CustomEvent) {
    const response = event.detail.user;
    try {
      // User was already created via API in the modal
      // Reload the users list to get the updated data
      await loadUsers();
    } catch (error) {
      console.error('Error refreshing users:', error);
      toast.error('Failed to refresh user list');
    }
  }

  async function deleteUser(userId: number) {
    if (!confirm('Are you sure you want to permanently delete this user? This action cannot be undone.')) {
      return;
    }

    try {
      console.log('Attempting to delete user with ID:', userId);
      const result = await UsersAPI.deleteUser(userId);
      console.log('Delete result:', result);
      await loadUsers(); // Reload users after deletion
      toast.success(result.message || 'User deleted permanently');
    } catch (error) {
      console.error('Error deleting user:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        toast.error(error.message);
      } else {
        console.error('Unknown error:', error);
        toast.error('Failed to delete user');
      }
    }
  }

  async function activateUser(userId: number) {
    try {
      console.log('Attempting to activate user with ID:', userId);
      const result = await UsersAPI.activateUser(userId);
      console.log('Activate result:', result);
      await loadUsers(); // Reload users after activation
      toast.success(result.message || 'User activated successfully');
    } catch (error) {
      console.error('Error activating user:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        toast.error(error.message);
      } else {
        console.error('Unknown error:', error);
        toast.error('Failed to activate user');
      }
    }
  }

  async function deactivateUser(userId: number) {
    if (!confirm('Are you sure you want to deactivate this user?')) {
      return;
    }

    try {
      console.log('Attempting to deactivate user with ID:', userId);
      const result = await UsersAPI.deactivateUser(userId);
      console.log('Deactivate result:', result);
      await loadUsers(); // Reload users after deactivation
      toast.success(result.message || 'User deactivated successfully');
    } catch (error) {
      console.error('Error deactivating user:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        toast.error(error.message);
      } else {
        console.error('Unknown error:', error);
        toast.error('Failed to deactivate user');
      }
    }
  }

  async function toggleUserStatus(userId: number) {
    try {
      const result = await UsersAPI.toggleUserStatus(userId);
      await loadUsers(); // Reload users after status change
      toast.success(result.message || 'User status updated successfully');
    } catch (error) {
      console.error('Error toggling user status:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update user status');
    }
  }

  function openChatHistory(user: User) {
    selectedUser = user;
    loadUserChats(user.id);
    showUserChatsModal = true;
  }

  async function loadUserChats(userId: number) {
    try {
      selectedUserChats = []; // Clear previous chats
      console.log('Loading chats for user ID:', userId);
      const chats = await ChatsAPI.getUserChatsById(userId);
      console.log('Received chats:', chats);
      selectedUserChats = chats;
    } catch (error) {
      console.error('Error loading user chats:', error);
      toast.error('Failed to load user chats');
      selectedUserChats = [];
    }
  }

  async function handleDeleteChat(event: CustomEvent) {
    const { chatId } = event.detail;
    if (selectedUser) {
      try {
        await ChatsAPI.deleteChat(chatId);
        selectedUserChats = selectedUserChats.filter(chat => chat.id !== chatId);
        toast.success('Chat deleted successfully');
      } catch (error) {
        console.error('Error deleting chat:', error);
        toast.error('Failed to delete chat');
      }
    }
  }

  function formatTimeAgo(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    const diffMonths = Math.floor(diffDays / 30);

    if (diffSecs < 60) return 'a few seconds ago';
    if (diffMins < 60) return diffMins === 1 ? 'a minute ago' : `${diffMins} minutes ago`;
    if (diffHours < 24) return diffHours === 1 ? 'an hour ago' : `${diffHours} hours ago`;
    if (diffDays < 30) return diffDays === 1 ? 'a day ago' : `${diffDays} days ago`;
    return diffMonths === 1 ? 'a month ago' : `${diffMonths} months ago`;
  }

  function formatCreatedDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function formatChatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return (
      date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }) +
      ' ' +
      date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
    );
  }

  function getRoleBadgeVariant(role: string) {
    switch (role) {
      case 'SUPERADMIN':
        return 'default'; // Blue badge for Super Admin
      case 'STAFF':
        return 'secondary';
      case 'USER':
      default:
        return 'outline';
    }
  }

  function getRoleDisplayName(role: string) {
    switch (role) {
      case 'SUPERADMIN':
        return 'Super Admin';
      case 'STAFF':
        return 'Staff';
      case 'USER':
      default:
        return 'User';
    }
  }

  function getInitials(username: string): string {
    return username.charAt(0).toUpperCase();
  }

  function resetAddUserForm() {
    // This function can be used to reset any form state if needed
    // Currently, the AddUserModal handles its own state
    console.log('Add user form reset');
  }

  function logout() {
    logoutUser();
    goto('/login');
  }

  async function handleBulkUpload() {
    fileInput.click();
  }

  async function handleFileSelected(event: Event) {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    
    if (!file) return;

    if (!file.name.match(/\.(csv|xlsx|xls)$/i)) {
      toast.error('Please select a CSV or Excel file');
      return;
    }

    bulkUploading = true;
    try {
      const result = await UsersAPI.bulkCreateUsers(file);
      
      if (result.summary.successfully_created > 0) {
        toast.success(`Successfully created ${result.summary.successfully_created} users`);
        await loadUsers(); // Reload users list
      }
      
      // Show detailed results in console or modal
      console.log('Bulk upload results:', result);
      
      if (result.validation_errors.length > 0 || result.creation_errors.length > 0) {
        let errorMessage = `Validation errors: ${result.validation_errors.length}, Creation errors: ${result.creation_errors.length}`;
        toast.warning(errorMessage);
      }
      
    } catch (error) {
      console.error('Error bulk uploading users:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to upload users');
    } finally {
      bulkUploading = false;
      // Reset file input
      target.value = '';
    }
  }

  async function downloadTemplate() {
    try {
      const blob = await UsersAPI.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'user_template.csv';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Template downloaded successfully');
    } catch (error) {
      console.error('Error downloading template:', error);
      toast.error('Failed to download template');
    }
  }
</script>

<svelte:head>
  <title>Users - Mospi PS2</title>
</svelte:head>

<AuthGuard requireAdmin={true}>
<div class="w-full h-screen bg-background overflow-y-auto">
  <AuthenticatedNavbar />

  <!-- Main Content -->
  <main class="w-full p-4 md:p-6 bg-gradient-to-b from-blue-50/30 to-white min-h-screen">
    <!-- Header with Title, Search, and Add Button -->
    <div class="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0 mb-6">
      <div class="flex items-center gap-3">
        <h1 class="text-xl md:text-2xl font-semibold flex items-center gap-2">
          Users
          <span class="ml-2 text-base md:text-lg font-bold text-primary leading-none">{totalCount}</span>
        </h1>
      </div>
      
      <!-- Desktop controls -->
      <div class="hidden md:flex items-center gap-4">
        <div class="relative w-80">
          <Search class="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input bind:value={searchQuery} oninput={handleSearchInput} placeholder="Search" class="pl-8" />
        </div>
        <div class="flex items-center gap-2">
          <Button 
            variant="outline"
            onclick={downloadTemplate}
            class="inline-flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted transition-colors"
          >
            <Download class="h-4 w-4" />
            Template
          </Button>
          <Button 
            variant="outline"
            onclick={handleBulkUpload}
            disabled={bulkUploading}
            class="inline-flex items-center gap-2 px-4 py-2 border rounded-md hover:bg-muted transition-colors"
          >
            {#if bulkUploading}
              <Spinner className="h-4 w-4" />
            {:else}
              <Upload class="h-4 w-4" />
            {/if}
            Bulk Upload
          </Button>
          <Button 
            onclick={() => { 
              showAddUserModal = true;
              resetAddUserForm();
            }}
            class="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            <UserPlus class="h-4 w-4" />
            Add User
          </Button>
        </div>
      </div>

      <!-- Mobile controls -->
      <div class="md:hidden space-y-4">
        <!-- Search bar for mobile -->
        <div class="relative">
          <Search class="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input bind:value={searchQuery} oninput={handleSearchInput} placeholder="Search users..." class="pl-8" />
        </div>
        
        <!-- Action buttons for mobile -->
        <div class="grid grid-cols-2 gap-2">
          <Button 
            variant="outline"
            onclick={downloadTemplate}
            class="inline-flex items-center justify-center gap-2 px-3 py-2 border rounded-md hover:bg-muted transition-colors text-sm"
          >
            <Download class="h-4 w-4" />
            Template
          </Button>
          <Button 
            variant="outline"
            onclick={handleBulkUpload}
            disabled={bulkUploading}
            class="inline-flex items-center justify-center gap-2 px-3 py-2 border rounded-md hover:bg-muted transition-colors text-sm"
          >
            {#if bulkUploading}
              <Spinner className="h-4 w-4" />
            {:else}
              <Upload class="h-4 w-4" />
            {/if}
            Bulk Upload
          </Button>
        </div>
        
        <!-- Add User button full width on mobile -->
        <Button 
          onclick={() => { 
            showAddUserModal = true;
            resetAddUserForm();
          }}
          class="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          <UserPlus class="h-4 w-4" />
          Add User
        </Button>
      </div>
    </div>

    <!-- Users Table -->
      {#if loading}
        <div class="flex items-center justify-center p-8">
          <Spinner className="h-8 w-8" />
          <span class="ml-2">Loading users...</span>
        </div>
      {:else if errorMessage}
        <div class="text-center p-8 text-red-500">{errorMessage}</div>
      {:else if filteredUsers.length > 0}
        <!-- Desktop Table -->
        <div class="hidden md:block w-full overflow-x-auto bg-blue-50/30 border border-blue-100 rounded-xl shadow-sm">
          <Table.Root class="w-full">
          <Table.Header>
            <Table.Row class="border-b border-blue-200 bg-blue-100/50">
              <Table.Head class="w-[100px] text-xs font-medium text-blue-600 uppercase tracking-wider">ROLE</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">NAME</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">EMAIL</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">TYPE</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">ORGANIZATION</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">LAST ACTIVE</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">CREATED AT</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">ACTIONS</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body class="bg-white/80 divide-y divide-blue-100">
                {#each filteredUsers as user (user.id)}
                  <Table.Row class="border-b border-blue-100 hover:bg-blue-50/50 transition-colors">
                    <Table.Cell class="py-3">
                      <div class="flex items-center gap-2">
                        <Badge variant={getRoleBadgeVariant(user.role)} class="text-xs bg-blue-100 text-blue-800 hover:bg-blue-200">
                          {getRoleDisplayName(user.role)}
                        </Badge>
                        {#if !user.is_active}
                          <Badge variant="outline" class="text-xs text-orange-600 border-orange-200 bg-orange-50">
                            Inactive
                          </Badge>
                        {/if}
                      </div>
                    </Table.Cell>
                    <Table.Cell class="py-3">
                      <div class="flex items-center gap-3">
                        <Avatar.Root class="h-8 w-8">
                          <Avatar.Fallback>{getInitials(user.username)}</Avatar.Fallback>
                        </Avatar.Root>
                        <div class="flex flex-col">
                          <span class="font-medium">{user.username}</span>
                          {#if user.full_name}
                            <span class="text-xs text-muted-foreground">
                              {user.full_name}
                            </span>
                          {:else if user.first_name || user.last_name}
                            <span class="text-xs text-muted-foreground">
                              {user.first_name} {user.last_name}
                            </span>
                          {/if}
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell class="py-3 text-muted-foreground">{user.email}</Table.Cell>
                    <Table.Cell class="py-3">
                      <Badge variant="secondary" class="text-xs capitalize">
                        {user.user_type || 'individual'}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell class="py-3 text-muted-foreground">
                      {user.organization_name || '-'}
                    </Table.Cell>
                    <Table.Cell class="py-3 text-muted-foreground">
                      {user.last_login ? formatTimeAgo(user.last_login) : 'Never'}
                    </Table.Cell>
                    <Table.Cell class="py-3 text-muted-foreground">
                      {formatCreatedDate(user.date_joined)}
                    </Table.Cell>
                    <Table.Cell class="py-3">
                      <div class="flex items-center gap-2">
                        <Button 
                          variant="ghost"
                          size="icon"
                          class="h-8 w-8"
                          onclick={() => openChatHistory(user)}
                        >
                          <MessageSquare class="h-4 w-4" />
                        </Button>
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger asChild>
                            <Button variant="ghost" size="icon" class="h-8 w-8">
                              <MoreHorizontal class="h-4 w-4" />
                              <span class="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Content align="end">
                            <DropdownMenu.Item onclick={() => toggleUserStatus(user.id)}>
                              <LogOut class="mr-2 h-4 w-4" />
                              {user.is_active ? 'Deactivate' : 'Activate'}
                            </DropdownMenu.Item>
                            <DropdownMenu.Separator />
                            <DropdownMenu.Item class="text-red-600" onclick={() => deleteUser(user.id)}>
                              <Trash2 class="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                {/each}
              </Table.Body>
            </Table.Root>
          </div>

          <!-- Mobile Card Layout -->
          <div class="md:hidden space-y-4">
            {#each filteredUsers as user (user.id)}
              <div class="bg-card border border-border rounded-lg p-4 space-y-3">
                <!-- User info header -->
                <div class="flex items-start justify-between">
                  <div class="flex items-center gap-3">
                    <Avatar.Root class="h-10 w-10">
                      <Avatar.Fallback>{getInitials(user.username)}</Avatar.Fallback>
                    </Avatar.Root>
                    <div>
                      <div class="font-medium text-sm">{user.username}</div>
                      {#if user.full_name}
                        <div class="text-xs text-muted-foreground">
                          {user.full_name}
                        </div>
                      {:else if user.first_name || user.last_name}
                        <div class="text-xs text-muted-foreground">
                          {user.first_name} {user.last_name}
                        </div>
                      {/if}
                    </div>
                  </div>
                  
                  <!-- Action menu for mobile -->
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger class="p-2 hover:bg-blue-50 rounded-md">
                      <MoreHorizontal class="h-4 w-4" />
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item 
                        class="flex items-center gap-2 text-red-600"
                        onclick={() => deleteUser(user.id)}
                      >
                        <Trash2 class="h-4 w-4" />
                        Delete
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </div>

                <!-- User details -->
                <div class="space-y-2 text-sm">
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">Email:</span>
                    <span class="text-right break-all">{user.email}</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">Role:</span>
                    <Badge variant={getRoleBadgeVariant(user.role)} class="text-xs">
                      {getRoleDisplayName(user.role)}
                    </Badge>
                  </div>
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">Type:</span>
                    <Badge variant="secondary" class="text-xs capitalize">
                      {user.user_type || 'individual'}
                    </Badge>
                  </div>
                  {#if user.organization_name}
                    <div class="flex items-center justify-between">
                      <span class="text-muted-foreground">Organization:</span>
                      <span class="text-right">{user.organization_name}</span>
                    </div>
                  {/if}
                  <div class="flex items-center justify-between">
                    <span class="text-muted-foreground">Created:</span>
                    <span>{formatCreatedDate(user.date_joined)}</span>
                  </div>
                  {#if !user.is_active}
                    <div class="flex items-center justify-between">
                      <span class="text-muted-foreground">Status:</span>
                      <Badge variant="outline" class="text-xs text-red-600 border-red-200">
                        Inactive
                      </Badge>
                    </div>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
          
          <!-- Pagination -->
          {#if totalPages > 1}
            <div class="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0 mt-6">
              <div class="text-sm text-muted-foreground text-center md:text-left">
                Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalCount)} of {totalCount} users
              </div>
              <div class="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onclick={() => {
                    currentPage = currentPage - 1;
                    loadUsers();
                  }}
                >
                  Previous
                </Button>
                
                <div class="flex items-center gap-1">
                  {#each Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const startPage = Math.max(1, currentPage - 2);
                    return startPage + i;
                  }).filter(page => page <= totalPages) as page}
                    <Button
                      variant={page === currentPage ? "default" : "outline"}
                      size="sm"
                      class="w-8 h-8 p-0"
                      onclick={() => {
                        currentPage = page;
                        loadUsers();
                      }}
                    >
                      {page}
                    </Button>
                  {/each}
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onclick={() => {
                    currentPage = currentPage + 1;
                    loadUsers();
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          {/if}
          {:else}
            <div class="text-center py-8 text-muted-foreground">
              No users found.
            </div>
          {/if}
    </main>
</div>
</AuthGuard>

<!-- Modals -->
<AddUserModal bind:show={showAddUserModal} on:save={handleAddUser} />
<UserChatsModal bind:show={showUserChatsModal} user={selectedUser} chats={selectedUserChats} on:deleteChat={handleDeleteChat} />

<!-- Hidden file input for bulk upload -->
<input
  type="file"
  bind:this={fileInput}
  onchange={handleFileSelected}
  accept=".csv,.xlsx,.xls"
  style="display: none;"
/>