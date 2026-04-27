<script lang="ts">
    import { Button } from "$lib/components/ui/button";
    import * as Card from "$lib/components/ui/card";
    import { Input } from "$lib/components/ui/input";
    import { Label } from "$lib/components/ui/label";
    import * as RadioGroup from "$lib/components/ui/radio-group";
    import { goto } from '$app/navigation';
    import { toast } from 'svelte-sonner';
    import { Spinner } from "$lib/components/ui/loading";
    import { userManagementApi } from '$lib/api';
    import type { SignupRequest } from '$lib/types';
    import { PublicNavbar } from "$lib/components/layout";
    import PublicFooter from '$lib/components/PublicFooter.svelte';    import { browser } from '$app/environment';    import { page } from '$app/stores';
    const pathname = $derived($page.url.pathname);
    import Eye from 'lucide-svelte/icons/eye';
    import EyeOff from 'lucide-svelte/icons/eye-off';
    import ContactUsDialog from '$lib/components/ContactUsDialog.svelte';

    // Form state
    let contactUsOpen = $state(false);
    let firstName = $state('');
    let showPassword = $state(false);
    let lastName = $state('');
    let email = $state('');
    let phone = $state('');
    let userType = $state('individual');
    let organizationName = $state('');
    let password = $state('');
    let loading = $state(false);
    let errorMessage = $state('');
    let successMessage = $state('');

    // Validation states
    let emailError = $state('');
    let passwordError = $state('');
    let organizationError = $state('');
    let showResendOption = $state(false);
    function validateEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    function validatePassword(password: string): string[] {
        const errors = [];
        if (password.length < 8) {
            errors.push('Password must be at least 8 characters long');
        }
        if (!/(?=.*[a-z])/.test(password)) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (!/(?=.*[A-Z])/.test(password)) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (!/(?=.*\d)/.test(password)) {
            errors.push('Password must contain at least one number');
        }
        return errors;
    }

    function validateForm(): boolean {
        let isValid = true;
        
        // Reset errors
        emailError = '';
        passwordError = '';
        organizationError = '';
        errorMessage = '';
        showResendOption = false;

        // Email validation
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
            emailError = 'Email is required';
            isValid = false;
        } else if (!validateEmail(normalizedEmail)) {
            emailError = 'Please enter a valid email address';
            isValid = false;
        }

        // Password validation
        if (!password) {
            passwordError = 'Password is required';
            isValid = false;
        } else {
            const passwordValidationErrors = validatePassword(password);
            if (passwordValidationErrors.length > 0) {
                passwordError = passwordValidationErrors[0]; // Show first error
                isValid = false;
            }
        }

        // Organization name validation for company type
        if (userType === 'company' && !organizationName.trim()) {
            organizationError = 'Organization name is required for company accounts';
            isValid = false;
        }

        return isValid;
    }

    async function handleSignup() {
        if (!validateForm()) {
            return;
        }

        try {
            loading = true;
            errorMessage = '';
            successMessage = '';

            const signupData: SignupRequest = {
                first_name: firstName.trim(),
                last_name: lastName.trim(),
                email: email.trim().toLowerCase(),
                phone: phone.trim(),
                user_type: userType,
                organization_name: userType === 'company' ? organizationName.trim() : '',
                password: password
            };

            const response = await userManagementApi.signup(signupData);

            if (response.success && response.data) {
                successMessage = response.data.message || 'Account created successfully! Please check your email to verify your account.';
                toast.success('Account created successfully! Please check your email for verification.');
                
                // Redirect to login after 3 seconds
                setTimeout(() => {
                    goto('/login');
                }, 3000);
            } else {
                // Prefer field-level errors returned from the API (DRF format)
                if (response.fieldErrors) {
                    if (response.fieldErrors.email?.length) {
                        emailError = response.fieldErrors.email[0];
                        // Show resend option when email is already registered (verified or not)
                        if (emailError.toLowerCase().includes('already') || emailError.toLowerCase().includes('registered') || emailError.toLowerCase().includes('verified')) {
                            showResendOption = true;
                        }
                    }
                    if (response.fieldErrors.password?.length) {
                        passwordError = response.fieldErrors.password[0];
                    }
                    if (response.fieldErrors.organization_name?.length) {
                        organizationError = response.fieldErrors.organization_name[0];
                    }
                    if (response.fieldErrors.non_field_errors?.length) {
                        errorMessage = response.fieldErrors.non_field_errors.join(' ');
                    }
                } else {
                    // Fall back to generic error string
                    const errorMsg = response.error || 'Please correct the errors and try again.';
                    if (errorMsg.toLowerCase().includes('email')) {
                        emailError = errorMsg;
                        if (errorMsg.toLowerCase().includes('already') || errorMsg.toLowerCase().includes('registered') || errorMsg.toLowerCase().includes('verified')) {
                            showResendOption = true;
                        }
                    } else if (errorMsg.toLowerCase().includes('password')) {
                        passwordError = errorMsg;
                    } else if (errorMsg.toLowerCase().includes('organization')) {
                        organizationError = errorMsg;
                    } else {
                        errorMessage = errorMsg;
                    }
                }

                const displayError = emailError || passwordError || organizationError || errorMessage || 'Please correct the errors and try again.';
                toast.error(displayError);
            }
        } catch (error: any) {
            console.error('Signup error:', error);
            errorMessage = 'Unable to create account. Please check your internet connection and try again.';
            toast.error('Unable to create account. Please try again.');
        } finally {
            loading = false;
        }
    }

    async function handleResendVerification() {
        try {
            loading = true;
            errorMessage = '';
            
            const emailToSend = email.trim();
            console.log('Sending email:', emailToSend); // Debug log
            
            if (!emailToSend) {
                toast.error('Please enter a valid email address first.');
                return;
            }
            
            const response = await userManagementApi.resendVerification({ email: emailToSend });

            if (response.success && response.data) {
                successMessage = response.data.message || 'Verification email sent! Please check your inbox.';
                toast.success('Verification email sent! Please check your inbox.');
                showResendOption = false;
            } else {
                const errorMsg = response.error || 'Failed to send verification email.';
                toast.error(errorMsg);
            }
        } catch (error: any) {
            console.error('Resend verification error:', error);
            toast.error('Failed to send verification email. Please try again.');
        } finally {
            loading = false;
        }
    }

    function handleKeydown(e: KeyboardEvent) {
        if (e.key === 'Enter' && !loading) {
            handleSignup();
        }
    }

    // Watch for user type changes to clear organization data when switching to individual
    $effect(() => {
        if (userType === 'individual') {
            organizationError = '';
            organizationName = '';
        }
    });
</script>

<svelte:head>
    <title>Sign Up - MOSPI</title>
</svelte:head>

<div class="min-h-screen flex flex-col">
  <PublicNavbar />
  <main class="flex-1 overflow-auto bg-gradient-to-b from-blue-50/50 to-white" key={pathname}>
    <div class="flex items-center justify-center py-12 px-4" key={pathname}>
    <div class="w-full max-w-md space-y-6 flex flex-col items-center justify-center">
        
        <Card.Root class="w-full shadow-lg border-blue-100">
            <Card.Header class="space-y-1 pb-6 bg-gradient-to-b from-blue-50/50 to-white border-b border-blue-100">
                <Card.Title class="text-2xl font-semibold text-center text-gray-900">Create Account</Card.Title>
                <Card.Description class="text-center text-blue-600">
                    Enter your information below to create your account
                </Card.Description>
            </Card.Header>
            
            <Card.Content class="grid gap-4">
                {#if successMessage}
                    <div class="p-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-md">
                        {successMessage}
                    </div>
                {/if}

                {#if errorMessage}
                    <div class="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
                        {errorMessage}
                    </div>
                {/if}

                <!-- Name fields -->
                <div class="grid grid-cols-2 gap-4">
                    <div class="grid gap-2">
                        <Label for="firstName">First Name</Label>
                        <Input 
                            id="firstName" 
                            type="text" 
                            placeholder="First Name" 
                            bind:value={firstName} 
                            disabled={loading}
                        />
                    </div>
                    <div class="grid gap-2">
                        <Label for="lastName">Last Name</Label>
                        <Input 
                            id="lastName" 
                            type="text" 
                            placeholder="Last Name" 
                            bind:value={lastName} 
                            disabled={loading}
                        />
                    </div>
                </div>

                <!-- Email -->
                <div class="grid gap-2">
                    <Label for="email">Email <span class="text-red-500">*</span></Label>
                    <div class="relative"
                        oncopy={(e) => e.preventDefault()}
                        oncut={(e) => e.preventDefault()}
                        onpaste={(e) => e.preventDefault()}>
                        <Input 
                            id="email" 
                            type="email" 
                            placeholder="Enter your email address" 
                            bind:value={email} 
                            required 
                            disabled={loading}
                            autocomplete="username"
                        />
                    </div>
                    {#if emailError}
                        <span class="text-sm text-red-500">{emailError}</span>
                        {#if showResendOption}
                            <div class="mt-2">
                                <Button 
                                    type="button" 
                                    variant="outline" 
                                    size="sm" 
                                    onclick={handleResendVerification}
                                    disabled={loading}
                                >
                                    Resend Verification Email
                                </Button>
                            </div>
                        {/if}
                    {/if}
                </div>

                <!-- Phone -->
                <div class="grid gap-2">
                    <Label for="phone">Phone Number</Label>
                    <Input 
                        id="phone" 
                        type="tel" 
                        placeholder="+91 XXXXX XXXXX" 
                        bind:value={phone} 
                        disabled={loading}
                    />
                </div>

                <!-- User Type -->
                <div class="grid gap-3">
                    <Label>Account Type <span class="text-red-500">*</span></Label>
                    <RadioGroup.Root bind:value={userType} class="flex flex-row space-x-6">
                        <div class="flex items-center space-x-2">
                            <RadioGroup.Item value="individual" id="individual" />
                            <Label for="individual" class="text-sm font-normal cursor-pointer">Individual</Label>
                        </div>
                        <div class="flex items-center space-x-2">
                            <RadioGroup.Item value="company" id="company" />
                            <Label for="company" class="text-sm font-normal cursor-pointer">Company</Label>
                        </div>
                    </RadioGroup.Root>
                </div>

                <!-- Organization Name (only for company type) -->
                {#if userType === 'company'}
                    <div class="grid gap-2">
                        <Label for="organizationName">Organization Name <span class="text-red-500">*</span></Label>
                        <Input 
                            id="organizationName" 
                            type="text" 
                            placeholder="Your Company Name" 
                            bind:value={organizationName} 
                            required 
                            disabled={loading}
                        />
                        {#if organizationError}
                            <span class="text-sm text-red-500">{organizationError}</span>
                        {/if}
                    </div>
                {/if}

                <!-- Password -->
                <div class="grid gap-2">
                    <Label for="password">Password <span class="text-red-500">*</span></Label>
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
                            autocomplete="new-password"
                        />
                        <button type="button" tabindex="-1" class="absolute right-2 top-2 p-1 text-gray-500 hover:text-gray-700 focus:outline-none" onclick={() => showPassword = !showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                            {#if showPassword}
                                <Eye class="w-5 h-5" />
                            {:else}
                                <EyeOff class="w-5 h-5" />
                            {/if}
                        </button>
                    </div>
                    {#if passwordError}
                        <span class="text-sm text-red-500">{passwordError}</span>
                    {/if}
                </div>

                <div class="text-xs text-gray-11">
                    Password must be at least 8 characters with uppercase, lowercase, and numbers.
                </div>
            </Card.Content>
            
            <Card.Footer class="flex flex-col gap-4">
                <Button class="w-full" onclick={handleSignup} disabled={loading}>
                    {#if loading}
                        <Spinner size="sm" className="mr-2" />
                    {/if}
                    {loading ? 'Creating Account...' : 'Create Account'}
                </Button>
                <div class="text-center text-sm text-primary">
                    Already have an account? 
                    <a href="/login" class="text-primary hover:underline font-medium">Sign in</a>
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
  </div>
  </main>
  {#if typeof PublicFooter !== 'undefined' && browser}
    <PublicFooter />
  {/if}
</div>


