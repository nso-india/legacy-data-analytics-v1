<script lang="ts">
    import { Button } from "$lib/components/ui/button";
    import * as Card from "$lib/components/ui/card";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import { goto } from '$app/navigation';
    import { onMount } from 'svelte';
    import { browser } from '$app/environment';
    import { page } from '$app/stores';
    const pathname = $derived($page.url.pathname);
    import { PublicNavbar } from "$lib/components/layout";
    import PublicFooter from '$lib/components/PublicFooter.svelte';
    import { WEBUI_API_BASE_URL } from '$lib/constants';

    let email = $state('');
    let token = $state('');
    let newPassword = $state('');
    let confirmPassword = $state('');
    let loading = $state(false);
    let errorMessage = $state('');
    let successMessage = $state('');
    let invalidLink = $state(false);

    onMount(() => {
        if (browser) {
            const params = new URLSearchParams(window.location.search);
            email = params.get('email') || '';
            token = params.get('token') || '';
            if (!email || !token) {
                invalidLink = true;
            }
        }
    });

    async function handleSubmit() {
        errorMessage = '';

        if (!newPassword) {
            errorMessage = 'Please enter a new password.';
            return;
        }
        if (newPassword !== confirmPassword) {
            errorMessage = 'Passwords do not match.';
            return;
        }
        if (newPassword.length < 8) {
            errorMessage = 'Password must be at least 8 characters.';
            return;
        }

        loading = true;
        try {
            const response = await fetch(`${WEBUI_API_BASE_URL}/password-reset/confirm/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, token, new_password: newPassword })
            });

            const data = await response.json();

            if (response.ok) {
                successMessage = data.message || 'Password reset successfully. You can now log in.';
                setTimeout(() => goto('/login'), 2500);
            } else {
                const errors = data;
                if (typeof errors === 'object') {
                    const messages = Object.values(errors).flat();
                    errorMessage = (messages as string[]).join(' ');
                } else {
                    errorMessage = 'Failed to reset password. Please try again or request a new link.';
                }
            }
        } catch (err) {
            errorMessage = 'Network error. Please check your connection and try again.';
        } finally {
            loading = false;
        }
    }
</script>

<svelte:head>
    <title>Reset Password - MOSPI</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
  <PublicNavbar />
  <main class="flex-1 overflow-auto bg-gradient-to-b from-blue-50/50 to-white" key={pathname}>
    <div class="flex items-center justify-center py-12 px-4">
    <div class="w-full max-w-sm space-y-6 flex flex-col items-center justify-center">
        <Card.Root class="shadow-lg border-blue-100">
            <Card.Header class="bg-gradient-to-b from-blue-50/50 to-white border-b border-blue-100">
                <Card.Title class="text-2xl text-center text-gray-900">Reset Password</Card.Title>
                <Card.Description class="text-center text-blue-600">Enter your new password below.</Card.Description>
            </Card.Header>
            <Card.Content class="grid gap-4">
                {#if invalidLink}
                    <div class="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                        Invalid or missing reset link. Please request a new password reset.
                    </div>
                {:else if errorMessage}
                    <div class="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">{errorMessage}</div>
                {/if}
                {#if successMessage}
                    <div class="p-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg">{successMessage}</div>
                {/if}
                {#if !invalidLink && !successMessage}
                    <div class="grid gap-2">
                        <Label for="new-password">New Password</Label>
                        <Input id="new-password" type="password" placeholder="Enter new password" bind:value={newPassword} required disabled={loading} />
                    </div>
                    <div class="grid gap-2">
                        <Label for="confirm-password">Confirm Password</Label>
                        <Input id="confirm-password" type="password" placeholder="Confirm new password" bind:value={confirmPassword} required disabled={loading} />
                    </div>
                {/if}
            </Card.Content>
            <Card.Footer class="flex flex-col gap-4">
                {#if invalidLink}
                    <a href="/forgot-password" class="w-full">
                        <Button class="w-full" type="button">Request New Reset Link</Button>
                    </a>
                {:else if !successMessage}
                    <Button class="w-full" type="button" onclick={handleSubmit} disabled={loading}>
                        {loading ? 'Resetting...' : 'Reset Password'}
                    </Button>
                {/if}
                <div class="text-center text-sm text-primary">
                    <a href="/login" class="text-primary hover:underline font-medium">Back to Sign in</a>
                </div>
            </Card.Footer>
        </Card.Root>
    </div>
  </div>
  </main>
  {#if typeof PublicFooter !== 'undefined' && browser}
    <PublicFooter />
  {/if}
</div>
