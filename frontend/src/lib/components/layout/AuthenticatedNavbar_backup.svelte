<script lang="ts">
  import * as DropdownMenu from "$lib/components/ui/            <DropdownMenu.Separator />
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              onclick={handleChatNavigation}
            >
              <MessageSquare class="h-4 w-4" />
              Chat
            </button>
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              onclick={handleDashboardNavigation}
            >
              <LayoutDashboard class="h-4 w-4" />
              Dashboard
            </button> import { goto } from '$app/navigation';
  import { user, logoutUser } from '$lib/stores';
  import { createEventDispatcher } from 'svelte';
  import Users from "lucide-svelte/icons/users";
  import Settings from "lucide-svelte/icons/settings";
  import LogOut from "lucide-svelte/icons/log-out";
  import MessageSquare from "lucide-svelte/icons/message-square";
  import LayoutDashboard from "lucide-svelte/icons/layout-dashboard";

  const dispatch = createEventDispatcher();

  function handleLogout() {
    logoutUser();
    goto('/login');
  }

  function handleChatNavigation() {
    goto('/c');
  }

  function handleDashboardNavigation() {
    goto('/dashboard');
  }

  function handleUserManagementNavigation() {
    goto('/users');
  }
</script>

<!-- Blue bar at the top -->
<div class="h-5 bg-[#16306b]"></div>

<header class="bg-white text-gray-900 sticky top-0 z-10 shadow-md">
  <!-- Desktop Layout -->
  <div class="hidden md:block w-full">
    <div class="w-full flex items-center py-4 relative">
      <!-- Logo Section - Absolute Left -->
      <div class="absolute left-0 flex items-center pl-4">
        <img 
          src="/MOSPI-Logo.svg" 
          alt="MOSPI Logo" 
          class="h-20 w-auto" 
        />
      </div>
      
      <!-- Center Content - Absolutely centered -->
      <div class="w-full flex justify-center">
        <div class="text-center">
          <h1 class="text-xl font-bold text-[#16306b]">
            AI-based Legacy Data Extraction and Processing Tool
          </h1>
          <p class="text-sm text-gray-600 mt-1">
            Data Infomatics and Innovation Division
          </p>
        </div>
      </div>

      <!-- User Dropdown - Absolute Right -->
      <div class="absolute right-0 flex items-center pr-4">
        <DropdownMenu.Root>
          <DropdownMenu.Trigger class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border-input bg-background hover:bg-accent hover:text-accent-foreground border h-10 px-4 py-2">
            {$user?.name || $user?.email || 'User'}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            <DropdownMenu.Label>Account</DropdownMenu.Label>
            <DropdownMenu.Separator />
            {#if $user}
              <div class="px-2 py-1 text-xs text-muted-foreground">Role: {$user.role}</div>
              <DropdownMenu.Separator />
            {/if}
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              on:click={handleChatNavigation}
            >
              <MessageSquare class="h-4 w-4" />
              Chat
            </button>
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              on:click={handleDashboardNavigation}
            >
              <LayoutDashboard class="h-4 w-4" />
              Dashboard
            </button>
            {#if $user && ($user.role === 'SUPERADMIN' || $user.role === 'STAFF' || $user.is_staff || $user.is_superuser)}
              <button
                type="button"
                class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                on:click={handleUserManagementNavigation}
              >
                <Users class="h-4 w-4" />
                User Management
              </button>
            {/if}
            <DropdownMenu.Separator />
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground text-red-500"
              on:click={handleLogout}
            >
              <LogOut class="h-4 w-4" />
              Logout
            </button>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
    </div>
  </div>

  <!-- Mobile Layout -->
  <div class="md:hidden w-full">
    <div class="flex flex-col py-3 px-4 space-y-3">
      <!-- Top row: Logo and User dropdown -->
      <div class="flex items-center justify-between">
        <img 
          src="/MOSPI-Logo.svg" 
          alt="MOSPI Logo" 
          class="h-12 w-auto" 
        />
        
        <DropdownMenu.Root>
          <DropdownMenu.Trigger class="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border-input bg-background hover:bg-accent hover:text-accent-foreground border h-8 px-3 py-1">
            {$user?.name?.split(' ')[0] || $user?.email?.split('@')[0] || 'User'}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            <DropdownMenu.Label>Account</DropdownMenu.Label>
            <DropdownMenu.Separator />
            {#if $user}
              <div class="px-2 py-1 text-xs text-muted-foreground">Role: {$user.role}</div>
              <DropdownMenu.Separator />
            {/if}
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              on:click={handleChatNavigation}
            >
              <MessageSquare class="h-4 w-4" />
              Chat
            </button>
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
              on:click={handleDashboardNavigation}
            >
              <LayoutDashboard class="h-4 w-4" />
              Dashboard
            </button>
            {#if $user && ($user.role === 'SUPERADMIN' || $user.role === 'STAFF' || $user.is_staff || $user.is_superuser)}
              <button
                type="button"
                class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                on:click={handleUserManagementNavigation}
              >
                <Users class="h-4 w-4" />
                User Management
              </button>
            {/if}
            <DropdownMenu.Separator />
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground text-red-500"
              on:click={handleLogout}
            >
              <LogOut class="h-4 w-4" />
              Logout
            </button>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </div>
      
      <!-- Text content at bottom for mobile -->
      <div class="text-center">
        <h1 class="text-sm font-bold text-[#16306b] leading-tight">
          AI-based Legacy Data Extraction and Processing Tool
        </h1>
        <p class="text-xs text-gray-600 mt-1">
          Data Infomatics and Innovation Division
        </p>
      </div>
    </div>
  </div>
</header>
