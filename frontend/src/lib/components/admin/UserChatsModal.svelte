<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import Modal from '$lib/components/common/Modal.svelte';
	import { Input } from '$lib/components/ui/input';
	import { Button } from '$lib/components/ui/button';
	import { toast } from 'svelte-sonner';
	import X from 'lucide-svelte/icons/x';
	import Trash2 from 'lucide-svelte/icons/trash-2';
	import MessageSquare from 'lucide-svelte/icons/message-square';
	import Search from 'lucide-svelte/icons/search';
	import Eye from 'lucide-svelte/icons/eye';
	import type { Chat } from '$lib/api/chats';

	const dispatch = createEventDispatcher();

	export let show = false;
	export let user: any = null;
	export let chats: Chat[] = [];

	let searchQuery = '';
	let filteredChats: Chat[] = [];

	$: if (chats && searchQuery !== undefined) {
		filteredChats = chats.filter(chat =>
			chat.title.toLowerCase().includes(searchQuery.toLowerCase())
		);
		console.log('Filtered chats:', filteredChats);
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

	function deleteChat(chatId: number) {
		if (!confirm('Are you sure you want to delete this chat?')) {
			return;
		}
		
		dispatch('deleteChat', { chatId });
		toast.success('Chat deletion request sent');
	}

	function openChatInNewTab(chatId: number) {
		// Open chat in new tab for viewing only, include user ID for admin access
		const url = `/chat/view/${chatId}?user=${user.id}`;
		window.open(url, '_blank');
	}

	$: if (show && chats) {
		filteredChats = [...chats];
		searchQuery = '';
	}
</script>

<Modal size="lg" bind:show>
	<div>
		<div class="flex justify-between items-center px-5 pt-4 pb-2 border-b border-blue-100">
			<div class="text-lg font-semibold text-gray-900">
				{user?.username || 'User'}'s Chats
			</div>
			<Button
				variant="ghost"
				size="icon"
				class="hover:bg-blue-50"
				onclick={() => {
					show = false;
				}}
			>
				<X class="size-5" />
			</Button>
		</div>

		<div class="flex flex-col w-full px-4 pb-3">
			<!-- Search -->
			<div class="mb-4">
				<div class="relative">
					<Search class="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-400 h-4 w-4" />
					<Input
						bind:value={searchQuery}
						placeholder="Search chats..."
						class="pl-10 text-sm focus:ring-blue-400/50"
					/>
				</div>
			</div>

			<!-- Chat List -->
			<div class="space-y-2 max-h-96 overflow-y-auto">
				{#if filteredChats.length > 0}
					{#each filteredChats as chat (chat.id)}
						<div class="border border-blue-100 rounded-lg p-3 hover:bg-blue-50 transition-colors">
							<div class="flex justify-between items-start">
								<div class="flex-1 min-w-0">
									<h4 class="font-medium text-sm truncate text-gray-900">{chat.title}</h4>
									<p class="text-xs text-gray-500 mt-1">
										Created: {formatChatDate(chat.created_at)}
									</p>
									{#if chat.updated_at !== chat.created_at}
										<p class="text-xs text-gray-500">
											Updated: {formatChatDate(chat.updated_at)}
										</p>
									{/if}
								</div>
								<div class="flex gap-1 ml-2">
									<Button
										variant="ghost"
										size="icon"
										class="h-8 w-8 hover:bg-blue-100"
										onclick={() => openChatInNewTab(chat.id)}
										title="View chat"
									>
										<Eye class="h-4 w-4 text-blue-600" />
									</Button>
									<Button
										variant="ghost"
										size="icon"
										class="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
										onclick={() => deleteChat(chat.id)}
										title="Delete chat"
									>
										<Trash2 class="h-4 w-4" />
									</Button>
								</div>
							</div>
						</div>
					{/each}
				{:else if chats.length === 0}
					<div class="text-center py-8 text-gray-500">
						<MessageSquare class="mx-auto h-12 w-12 text-blue-200 mb-4" />
						<p>No chats found for this user</p>
					</div>
				{:else}
					<div class="text-center py-8 text-gray-500">
						<p>No chats match your search</p>
					</div>
				{/if}
			</div>

			<!-- Footer -->
			<div class="flex justify-between items-center pt-3 mt-3 border-t border-gray-200 dark:border-gray-700">
				<p class="text-xs text-gray-500">
					{filteredChats.length} chat{filteredChats.length !== 1 ? 's' : ''} found
				</p>
				<Button
					onclick={() => {
						show = false;
					}}
					variant="outline"
					class="px-3 py-1 text-sm"
				>
					Close
				</Button>
			</div>
		</div>
	</div>
</Modal>