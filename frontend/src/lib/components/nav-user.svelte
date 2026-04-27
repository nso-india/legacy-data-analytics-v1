<script lang="ts">
  import BadgeCheckIcon from "@lucide/svelte/icons/badge-check";
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import UsersIcon from "@lucide/svelte/icons/users";
  import * as Avatar from "$lib/components/ui/avatar/index.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
  import * as Sidebar from "$lib/components/ui/sidebar/index.js";
  import { useSidebar } from "$lib/components/ui/sidebar/index.js";
  import { logoutUser } from '$lib/stores';
  import { goto } from '$app/navigation';
  import type { SessionUser } from '$lib/stores';
  import ContactUsDialog from '$lib/components/ContactUsDialog.svelte';

  // Dialog / dropdown state (use $state for runes-mode consistency)
  let contactUsOpen = $state(false);
  let dropdownOpen = $state(false);

  let {
    user,
  }: {
    user: SessionUser | undefined;
  } = $props();
  
  const sidebar = useSidebar();

  // Handle logout
  async function handleLogout() {
    try {
      logoutUser();
      await goto('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  }

  // Get user initials for fallback avatar
  function getUserInitials(username: string): string {
    return username.slice(0, 2).toUpperCase();
  }

  // Handle contact us click (close dropdown first then open dialog — fixes focus/stacking issues)
  function handleContactUs() {
    dropdownOpen = false;
    setTimeout(() => {
      contactUsOpen = true;
    }, 100);
  }
</script>
<Sidebar.Menu>
  <Sidebar.MenuItem>
      <DropdownMenu.Root bind:open={dropdownOpen}>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <Sidebar.MenuButton
            {...props}
            size="lg"
            class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
            <Avatar.Root class="size-8 rounded-lg">
              <Avatar.Image src={user?.profile_image_url} alt={user?.username} />
              <Avatar.Fallback class="rounded-lg">{user?.username ? getUserInitials(user.username) : 'U'}</Avatar.Fallback>
            </Avatar.Root>
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{user?.username || 'User'}</span>
              <span class="truncate text-xs">{user?.email || ''}</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto size-4" />
          </Sidebar.MenuButton>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg z-50"
        side={sidebar.isMobile ? "bottom" : "right"}
        align="end"
        sideOffset={4}
      >
        <DropdownMenu.Label class="p-0 font-normal">
          <div class="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
            <Avatar.Root class="size-8 rounded-lg">
              <Avatar.Image src={user?.profile_image_url} alt={user?.username} />
              <Avatar.Fallback class="rounded-lg">{user?.username ? getUserInitials(user.username) : 'U'}</Avatar.Fallback>
            </Avatar.Root>
            <div class="grid flex-1 text-left text-sm leading-tight">
              <span class="truncate font-medium">{user?.username || 'User'}</span>
              <span class="truncate text-xs">{user?.email || ''}</span>
            </div>
          </div>
        </DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.Group>
          {#if user?.role === 'SUPERADMIN' || user?.role === 'STAFF' || user?.is_staff || user?.is_superuser}
            <DropdownMenu.Item onclick={() => goto('/users')}>
              <UsersIcon class="size-4 mr-2" />
              User Management
            </DropdownMenu.Item>
          {/if}
          <DropdownMenu.Item onclick={handleContactUs}>
            <svg class="size-4 mr-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <path d="M7 10l5 3 5-3"></path>
            </svg>
            Contact Us
          </DropdownMenu.Item>
        </DropdownMenu.Group>
        <DropdownMenu.Separator />
        <DropdownMenu.Item onclick={handleLogout}>
          <LogOutIcon class="size-4 mr-2" />
          Log out
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </Sidebar.MenuItem>
</Sidebar.Menu>

<!-- Keep dialogs mounted outside the dropdown so they can open after the menu closes -->
<ContactUsDialog bind:open={contactUsOpen} />