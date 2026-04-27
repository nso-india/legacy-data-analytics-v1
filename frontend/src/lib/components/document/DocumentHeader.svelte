<script lang="ts">
	import { Separator } from '$lib/components/ui/separator/index.js';
	import ArrowLeft from 'lucide-svelte/icons/arrow-left';
	import Eye from 'lucide-svelte/icons/eye';
	import Edit from 'lucide-svelte/icons/edit';
	import Merge from 'lucide-svelte/icons/merge';
	import { createEventDispatcher } from 'svelte';
	import { Button } from '../ui/button';

	const dispatch = createEventDispatcher();

	export let doclingData: any = null;
	export let isEditMode: boolean = false;
	export let isMergeMode: boolean = false;

	function handleBackClick() {
		dispatch('back');
	}

	function handleMergeTablesClick() {
		dispatch('startMerge');
	}

	function handleCancelMerge() {
		dispatch('cancelMerge');
	}
</script>

<div class="bg-background border-b px-3 sm:px-6 py-3 sm:py-4">
	<div class="flex items-center justify-between">
		<div class="flex items-center gap-2 sm:gap-4">
			<!-- Mobile: Icon only, Desktop: Icon + Text -->
			<!-- <button
				class="p-2 sm:px-3 sm:py-2 bg-transparent text-muted-foreground hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
				on:click={handleBackClick}
			>
				<ArrowLeft class="w-5 h-5" />
				<span class="hidden sm:inline sm:ml-2">Back to Dashboard</span>
			</button> -->

			<Button
				class="p-2 sm:px-3 sm:py-2 bg-primary text-primary-foreground hover:bg-primary/90 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
			onclick={handleBackClick}
        aria-label="Back to Dashboard">
				<ArrowLeft class="w-5 h-5" />
				<span class="hidden sm:inline sm:ml-2">Back to Dashboard</span>
			</Button>

			<!-- Hide separator on mobile -->
			<Separator orientation="vertical" class="h-6 hidden sm:block" />

			<div class="flex items-center gap-1 sm:gap-2">
				{#if isEditMode}
					<Edit class="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
				{:else}
					<Eye class="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
				{/if}
				<!-- Responsive title -->
				<h1 class="text-lg sm:text-xl font-semibold truncate max-w-[120px] sm:max-w-none">
					{doclingData?.name || 'Document'}
				</h1>
			</div>
		</div>

		<!-- Right side - merge button and current page -->
		<div class="flex items-center gap-2">
			<!-- Merge tables button - only show in edit mode -->
			{#if isEditMode}
				{#if isMergeMode}
					<button
						class="bg-destructive text-destructive-foreground hover:bg-destructive/90 h-9 rounded-md px-3 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
						on:click={handleCancelMerge}
					>
						Cancel Merge
					</button>
				{:else}
					<button
						class="border-input bg-background hover:bg-accent hover:text-accent-foreground border h-9 rounded-md px-3 ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
						on:click={handleMergeTablesClick}
					>
						<Merge class="w-4 h-4 mr-1" />
						<span class="hidden sm:inline">Merge Tables</span>
					</button>
				{/if}

				<Separator orientation="vertical" class="h-4" />
			{/if}
		</div>
	</div>
</div>
