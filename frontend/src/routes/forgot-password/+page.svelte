<script lang="ts">
    import { Button } from "$lib/components/ui/button";
    import * as Card from "$lib/components/ui/card";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import { goto } from '$app/navigation';
    import { browser } from '$app/environment';
    import { page } from '$app/stores';
    const pathname = $derived($page.url.pathname);
    import { PublicNavbar } from "$lib/components/layout";
    import PublicFooter from '$lib/components/PublicFooter.svelte';
    import ContactUsDialog from '$lib/components/ContactUsDialog.svelte';
    import { WEBUI_API_BASE_URL } from '$lib/constants';

    let contactUsOpen = $state(false);
    let email = $state('');
    let loading = $state(false);
    let errorMessage = $state('');
    let successMessage = $state('');

    async function handleSubmit() {
        if (!email.trim()) {
            errorMessage = 'Please enter your email address.';
            return;
        }

        loading = true;
        errorMessage = '';
        successMessage = '';

        try {
            const response = await fetch(`${WEBUI_API_BASE_URL}/password-reset/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() })
            });

            const data = await response.json();

            if (response.ok) {
                successMessage = data.message || 'If this email is registered, a password reset link has been sent.';
            } else {
                const errors = data;
                if (typeof errors === 'object') {
                    const messages = Object.values(errors).flat();
                    errorMessage = messages.join(' ');
                } else {
                    errorMessage = 'Failed to send reset email. Please try again.';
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
    <title>Forgot Password - MOSPI</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
  <PublicNavbar />
  <main class="flex-1 overflow-auto bg-gradient-to-b from-blue-50/50 to-white" key={pathname}>
    <div class="flex items-center justify-center py-12 px-4" key={pathname}>
    <div class="w-full max-w-sm space-y-6 flex flex-col items-center justify-center">
        <Card.Root class="shadow-lg border-blue-100">
            <Card.Header class="bg-gradient-to-b from-blue-50/50 to-white border-b border-blue-100">
                <Card.Title class="text-2xl text-center text-gray-900">Forgot Password</Card.Title>
                <Card.Description class="text-center text-blue-600">Enter your email address and we'll send you instructions to reset your password.</Card.Description>
            </Card.Header>
            <Card.Content class="grid gap-4">
                {#if errorMessage}
                    <div class="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">{errorMessage}</div>
                {/if}
                {#if successMessage}
                    <div class="p-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg">{successMessage}</div>
                {/if}
                {#if !successMessage}
                    <div class="grid gap-2">
                        <Label for="email">Email Address</Label>
                        <Input id="email" type="email" placeholder="your_email@example.com" bind:value={email} required disabled={loading} />
                    </div>
                {/if}
            </Card.Content>
            <Card.Footer class="flex flex-col gap-4">
                {#if !successMessage}
                    <Button class="w-full" type="button" onclick={handleSubmit} disabled={loading}>
                        {loading ? 'Sending...' : 'Send Reset Instructions'}
                    </Button>
                {/if}
                <div class="text-center text-sm text-primary">
                    Remember your password? <a href="/login" class="text-primary hover:underline font-medium">Sign in</a>
                </div>
                <div class="text-center text-sm text-primary">
                    Don't have an account? <a href="/signup" class="text-primary hover:underline font-medium">Sign up</a>
                </div>
                <div class="text-center text-sm text-primary pt-2 border-t border-blue-50">
                    <ContactUsDialog bind:open={contactUsOpen}>
                        {#snippet children({ props })}
                            <button {...props} class="text-primary hover:underline font-medium">Contact Us</button>
                        {/snippet}
                    </ContactUsDialog>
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
