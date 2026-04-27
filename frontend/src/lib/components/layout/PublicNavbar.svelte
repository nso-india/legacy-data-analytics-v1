<script lang="ts">
  import ContactUsDialog from '$lib/components/ContactUsDialog.svelte';
  let contactOpen = $state(false);
</script>

<!-- Blue bar at the top -->
<div class="h-5 bg-[#16306b]"></div>

<header class="bg-white text-gray-900 sticky top-0 z-10 shadow-md">
  <!-- Desktop Layout -->
  <div class="hidden md:block w-full">
    <div class="w-full flex items-center py-4 relative">
      <!-- Logo Section - Absolute Left -->
      <div class="absolute left-0 flex items-center pl-4 gap-2">
        <img 
          src="/MOSPI-Logo.svg" 
          alt="MOSPI Logo" 
          class="h-20 w-auto" 
        />
        <img 
          src="/MOSPILOGO.webp" 
          alt="MOSPI Logo 2" 
          class="h-16 w-auto" 
        />
      </div>
      
      <!-- Center Content - Absolutely centered -->
      <div class="w-full flex justify-center">
        <div class="text-center">
          <h1 class="text-xl font-bold text-[#16306b]">
            MoSPI Legacy Data Extraction &amp; Analytics Tool<sup class="text-sm font-normal">βeta</sup>
          </h1>
          <p class="text-sm text-gray-600 mt-1">
            AI-Based MoSPI Legacy Data Extraction, Processing &amp; Analytics Tool
          </p>
        </div>
      </div>
    </div>
  </div>

  <!-- Mobile Layout -->
  <div class="md:hidden w-full">
    <div class="flex flex-col items-center py-4 px-4 space-y-3">
      <!-- Logo at top for mobile -->
      <div class="flex justify-center gap-2">
        <img 
          src="/MOSPI-Logo.svg" 
          alt="MOSPI Logo" 
          class="h-16 w-auto" 
        />
        <img 
          src="/MOSPILOGO.webp" 
          alt="MOSPI Logo 2" 
          class="h-12 w-auto" 
        />
      </div>
      
      <!-- Text content at bottom for mobile -->
      <div class="text-center">
        <h1 class="text-sm font-bold text-[#16306b] leading-tight">
          MoSPI Legacy Data Extraction &amp; Analytics Tool<sup class="text-xs font-normal">βeta</sup>
        </h1>
        <p class="text-xs text-gray-600 mt-1">
          AI-Based MoSPI Legacy Data Extraction, Processing &amp; Analytics Tool
        </p>
      </div>
    </div>
  </div>
</header>
