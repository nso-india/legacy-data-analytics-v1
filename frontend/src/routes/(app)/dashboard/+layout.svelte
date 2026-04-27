<script lang="ts">
	import { user } from '$lib/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	onMount(() => {
		// Check if user has access to dashboard (staff or admin)
		if (!$user || (!$user.is_staff && !$user.is_superuser)) {
			goto('/data-intelligence');
		}
	});
</script>

{#if $user && ($user.is_staff || $user.is_superuser)}
	<slot />
{:else}
	<div class="p-4">
		<p>Access denied. You need staff privileges to access the dashboard.</p>
	</div>
{/if}