<script lang="ts">
    import { Button } from "$lib/components/ui/button";
    import * as Card from "$lib/components/ui/card";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import { goto } from '$app/navigation';
    import { page } from '$app/stores';
    const pathname = $derived($page.url.pathname);
    import { browser } from '$app/environment';
    import { user, authToken, isAuthenticated, loginUser } from '$lib/stores';
    import { toast } from 'svelte-sonner';
    import { get } from 'svelte/store';
    import { onMount } from 'svelte';
    import { Spinner } from "$lib/components/ui/loading";
    import { PublicNavbar } from "$lib/components/layout";
    import PublicFooter from '$lib/components/PublicFooter.svelte';
    import ContactUsDialog from '$lib/components/ContactUsDialog.svelte';
    let contactUsOpen = $state(false);

    import Eye from 'lucide-svelte/icons/eye';
    import EyeOff from 'lucide-svelte/icons/eye-off';
    let email = $state('');
    let password = $state('');
    let showPassword = $state(false);
    let errorMessage = $state('');
    let loading = $state(false);

    // Get redirect parameter from URL.
    // Only honour relative paths that start with '/' to prevent open-redirect
    // and javascript: URL attacks (CWE-79 / CWE-601).
    function isSafeRedirect(url: string | null): url is string {
        if (!url) return false;
        // Must be a relative path — no protocol, no protocol-relative URLs.
        return /^\/[^/\\]/.test(url) || url === '/';
    }
    const redirectUrl = $derived(
        isSafeRedirect($page.url.searchParams.get('redirect'))
            ? $page.url.searchParams.get('redirect')
            : null
    );

    // Function to determine post-login redirect based on user role
    function getPostLoginRedirect(userData: any): string {
        if (redirectUrl) {
            return redirectUrl; // Validated safe relative path only
        }
        // Default redirect to /data-intelligence for all users
        return '/data-intelligence';
    }

    async function handleLogin() {
        try {
            loading = true;
            errorMessage = '';

            // Basic validation
            if (!email.trim()) {
                throw new Error('Email is required');
            }
            if (!password.trim()) {
                throw new Error('Password is required');
            }

            await loginUser(email, password);
            toast.success('Successfully logged in!');
            
            // Get current user data and redirect to appropriate page
            const currentUser = get(user);
            const postLoginRedirect = getPostLoginRedirect(currentUser);
            goto(postLoginRedirect);
        } catch (error: any) {
            console.error('Login error:', error);
            
            // Handle different types of errors
            let displayMessage = 'An unexpected error occurred';
            
            if (error && typeof error === 'object') {
                // Handle Django REST Framework error responses
                if (error.detail) {
                    if (typeof error.detail === 'string') {
                        displayMessage = error.detail;
                    } else if (error.detail.non_field_errors) {
                        displayMessage = Array.isArray(error.detail.non_field_errors) 
                            ? error.detail.non_field_errors.join(', ')
                            : error.detail.non_field_errors;
                    } else if (error.detail.message) {
                        displayMessage = error.detail.message;
                    }
                }
                // Handle validation errors
                else if (error.email) {
                    displayMessage = Array.isArray(error.email) 
                        ? `Email: ${error.email.join(', ')}`
                        : `Email: ${error.email}`;
                }
                else if (error.password) {
                    displayMessage = Array.isArray(error.password) 
                        ? `Password: ${error.password.join(', ')}`
                        : `Password: ${error.password}`;
                }
                // Handle generic error messages
                else if (error.message) {
                    displayMessage = error.message;
                }
                // Handle network errors
                else if (error.name === 'TypeError' && error.message.includes('fetch')) {
                    displayMessage = 'Unable to connect to server. Please check your internet connection.';
                }
                // Handle timeout errors
                else if (error.name === 'AbortError') {
                    displayMessage = 'Request timed out. Please try again.';
                }
            }
            // Handle string errors
            else if (typeof error === 'string') {
                displayMessage = error;
            }

            // Map common backend error messages to user-friendly ones
            if (displayMessage.toLowerCase().includes('invalid credentials') || 
                displayMessage.toLowerCase().includes('unable to log in') ||
                displayMessage.toLowerCase().includes('no active account found')) {
                displayMessage = 'Invalid email or password. Please try again.';
            }
            else if (displayMessage.toLowerCase().includes('user is not active') ||
                     displayMessage.toLowerCase().includes('account is not active')) {
                displayMessage = 'Your account is not active. Please check your email for a verification link.';
                // Show a link to resend verification
                errorMessage = displayMessage + ' Need to resend verification? ';
                toast.error(displayMessage);
                return; // Don't set errorMessage again below
            }
            else if (displayMessage.toLowerCase().includes('too many')) {
                displayMessage = 'Too many login attempts. Please try again later.';
            }

            errorMessage = displayMessage;
            toast.error(displayMessage);
        } finally {
            loading = false;
        }
    }

    onMount(() => {
        // Check if user is already authenticated
        const currentUser = get(user);
        if (get(isAuthenticated) && currentUser) {
            const postLoginRedirect = getPostLoginRedirect(currentUser);
            goto(postLoginRedirect);
        }
    });

    function handleKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter' && !loading) {
            handleLogin();
        }
    }
</script>

<svelte:head>
    <title>Login - MOSPI</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
    <PublicNavbar />
    <main class="flex-1 bg-gradient-to-b from-blue-50/50 to-white">
        <div class="flex" key={pathname}>

      <!-- LEFT PANEL: Info -->
    <div class="hidden lg:flex w-1/2 flex-col px-12 py-16 border-r border-blue-100" style="background-color: #f7fafc;">
        <div class="max-w-xl mx-auto">

          <!-- The Challenge -->
          <div class="mb-9">
            <h2 class="text-xl font-bold mb-3 flex items-center gap-2 text-blue-700">
              <span class="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-700">!</span>
              The Challenge
            </h2>
            <p class="text-gray-600 text-[15px] leading-relaxed">
              Legacy data from NSO India was locked in PDFs with tables and images, and Excel files with merged cells and multilingual text. The lack of automated extraction tools creates a significant barrier to analysis, requiring specialized coding skills that hinder timely, data-driven decision-making.
            </p>
          </div>

          <!-- The Solution -->
          <div class="mb-9">
            <h2 class="text-xl font-bold mb-3 flex items-center gap-2 text-blue-700">
              <span class="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-700">✓</span>
              The Solution: AI-Powered Extraction & Analytics
            </h2>
            <p class="text-gray-600 text-[15px] leading-relaxed mb-4">
              This AI-driven extraction tool is designed to digitize and rejuvenate legacy records, eliminating technical barriers through:
            </p>
            <ul class="space-y-3 text-[15px] text-gray-600">
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">Multi-Format Extraction:</strong> Seamlessly processes tables and text from disparate document types into a structured database.</span></li>
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">Natural Language Processing (NLP):</strong> Enables descriptive statistical analysis via simple text or voice commands.</span></li>
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">No-Code Interface:</strong> Empowers non-technical stakeholders to query and manipulate data without programming expertise.</span></li>
            </ul>
          </div>

          <!-- Key Benefits -->
          <div>
            <h2 class="text-xl font-bold mb-3 flex items-center gap-2 text-blue-700">
              <span class="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-700">★</span>
              Key Benefits
            </h2>
            <ul class="space-y-3 text-[15px] text-gray-600">
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">Enhanced Accessibility:</strong> Transforms legacy data into usable formats, democratizing access across Government, Academia, Industries and citizens.</span></li>
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">Operational Efficiency:</strong> Drastically reduces manual processing time, allowing users to focus on high-value strategic insights.</span></li>
              <li class="flex gap-2"><span class="text-blue-500 font-bold mt-0.5">→</span><span><strong class="text-blue-700">Informed Decision-Making:</strong> Accelerates the transition from raw data to actionable intelligence through analytics.</span></li>
            </ul>
          </div>
        </div>
      </div>

      <!-- RIGHT PANEL: Login Form -->
    <div class="w-1/2 flex items-center justify-center py-16 px-8">
    <div class="w-full max-w-sm">
        
        <Card.Root class="shadow-lg border-blue-100">
            <Card.Header class="bg-gradient-to-b from-blue-50/50 to-white border-b border-blue-100">
                <Card.Title class="text-2xl text-center text-gray-900">Login</Card.Title>
                <Card.Description class="text-center text-blue-600">Enter your email and password below to login to your account.</Card.Description>
            </Card.Header>
                <Card.Content class="grid gap-4">
            {#if errorMessage}
                <div class="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {errorMessage}
                    {#if errorMessage.includes('not active')}
                        <a href="/verify-email" class="text-blue-600 hover:text-blue-700 underline font-medium">
                            Resend verification email
                        </a>
                    {/if}
                </div>
            {/if}

            <div class="grid gap-2">
                <Label for="email">Email</Label>
                <div class="relative" 
                    oncopy={(e) => e.preventDefault()} 
                    oncut={(e) => e.preventDefault()} 
                    onpaste={(e) => e.preventDefault()}>
                    <Input 
                        id="email" 
                        type="email" 
                        placeholder="your_email@example.com" 
                        bind:value={email} 
                        required 
                        disabled={loading}
                        autocomplete="username"
                    />
                </div>
            </div>
            <div class="grid gap-2">
                <Label for="password">Password</Label>
                <div class="relative" 
                    oncopy={(e) => e.preventDefault()} 
                    oncut={(e) => e.preventDefault()} 
                    onpaste={(e) => e.preventDefault()}>
                    <Input 
                        id="password" 
                        type={showPassword ? 'text' : 'password'} 
                        bind:value={password} 
                        required 
                        disabled={loading}
                        onkeydown={handleKeydown}
                        autocomplete="current-password"
                    />
                    <button type="button" tabindex="-1" class="absolute right-2 top-2 p-1 text-gray-500 hover:text-gray-700 focus:outline-none" onclick={() => showPassword = !showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                        {#if showPassword}
                            <Eye class="w-5 h-5" />
                        {:else}
                            <EyeOff class="w-5 h-5" />
                        {/if}
                    </button>
                </div>
            </div>
        </Card.Content>
        <Card.Footer class="flex flex-col gap-4">
            <Button class="w-full" onclick={handleLogin} disabled={loading}>
                {#if loading}
                    <Spinner size="sm" className="mr-2" />
                {/if}
                {loading ? 'Signing in...' : 'Sign in'}
            </Button>
            <div class="text-center text-sm text-primary">
                <a href="/forgot-password" class="text-primary hover:underline font-medium">Forgot Password?</a>
            </div>
            <div class="text-center text-sm text-primary">
                Don't have an account? 
                <a href="/signup" class="text-primary hover:underline font-medium">Sign up</a>
            </div>
            <div class="text-center text-sm text-primary">
                Need to verify your email? 
                <a href="/verify-email" class="text-primary hover:underline font-medium">Verify email</a>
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
      </div><!-- end RIGHT PANEL -->
    </div><!-- end split layout -->
  </main>
    {#if typeof PublicFooter !== 'undefined' && browser}
        <PublicFooter />
    {/if}
</div>

