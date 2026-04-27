<script lang="ts">
    import * as Sheet from '$lib/components/ui/sheet/index.js';

    import { Separator } from '$lib/components/ui/separator/index.js';
    import DisplayOptions from './DisplayOptions.svelte';
    import PageThumbnails from './PageThumbnails.svelte';
    import Menu from 'lucide-svelte/icons/menu';
    import X from 'lucide-svelte/icons/x';
    import { createEventDispatcher } from 'svelte';
  
    const dispatch = createEventDispatcher();
  
    export let doclingData: any = null;
    export let selectedPage: number = 1;
    export let totalPages: number = 0;
    export let filterItems: string = '';
    export let searchQuery: string = '';
    export let selectedContentTypes: string[] = [];
    export let showPageNumbers: boolean = true;
    export let hideBackdrop: boolean = false;
    export let noTrim: boolean = false;
    export let tooltips: boolean = true;
  
    let open = false;
    
    // Export the thumbnail component reference so parent can access it
    export let thumbnailComponent: any = null;
    let mobileThumbnailComponent: any = null;
  
    function handleOptionsChanged(event: CustomEvent) {
      dispatch('optionsChanged', event.detail);
    }
  
    function handlePageSelect(event: CustomEvent) {
      dispatch('pageSelect', event.detail);
      open = false; // Close sidebar on mobile after page selection
    }
  
    function handleScrollToPage(event: CustomEvent) {
      dispatch('scrollToPage', event.detail);
    }

    // Force docling components to re-initialize when mobile sheet opens
    function handleSheetOpenChange(isOpen: boolean) {
      if (isOpen && mobileThumbnailComponent) {
        // Force re-setup of docling components in mobile view
        setTimeout(() => {
          if (mobileThumbnailComponent.setupGallery) {
            mobileThumbnailComponent.setupGallery();
          }
        }, 300);
      }
    }

    $: handleSheetOpenChange(open);
  </script>
  
  <!-- Mobile Trigger Button -->
  <div class="lg:hidden">
    <button 
      class="h-9 rounded-md px-3 border-input bg-background hover:bg-accent hover:text-accent-foreground border ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
      on:click={() => open = true}
    >
        <Menu class="h-4 w-4 mr-2" />
        Pages & Options
    </button>
  </div>
   
  <!-- Desktop Sidebar (always visible) -->
  <div class="h-full w-72 flex flex-col border-r bg-background overflow-hidden">
    <div class="p-3 border-b">
      <DisplayOptions
        bind:showPageNumbers
        bind:hideBackdrop
        bind:noTrim
        bind:tooltips
        bind:filterItems
        bind:searchQuery
        bind:selectedContentTypes
        {doclingData}
        on:optionsChanged={handleOptionsChanged}
      />
    </div>
    
    <div class="flex-1 overflow-y-auto">
      <PageThumbnails
        bind:this={thumbnailComponent}
        {doclingData}
        {selectedPage}
        {totalPages}
        {filterItems}
        {searchQuery}
        {selectedContentTypes}
        on:pageSelect={handlePageSelect}
        on:scrollToPage={handleScrollToPage}
      />
    </div>
  </div>
  
  <!-- Mobile Sidebar (sheet) -->
  <Sheet.Root bind:open>
    <Sheet.Content 
      side="left" 
      class="w-[calc(100vw-1.5rem)] h-full flex flex-col p-0 bg-background relative"
    >
      <div class="p-4 border-b">
        <Sheet.Header class="pb-3">
          <div class="flex items-center justify-between">
            <Sheet.Title class="text-lg font-semibold">Document Navigation</Sheet.Title>
            <Sheet.Close class="rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
              <X class="h-5 w-5" />
              <span class="sr-only">Close</span>
            </Sheet.Close>
          </div>
        </Sheet.Header>
      </div>
      
      <div class="p-3 border-b">
        <DisplayOptions
          bind:showPageNumbers
          bind:hideBackdrop
          bind:noTrim
          bind:tooltips
          bind:filterItems
          bind:searchQuery
          bind:selectedContentTypes
          {doclingData}
          on:optionsChanged={handleOptionsChanged}
        />
      </div>
      
      <div class="flex-1 overflow-y-auto">
        <PageThumbnails
          bind:this={mobileThumbnailComponent}
          {doclingData}
          {selectedPage}
          {totalPages}
          {filterItems}
          {searchQuery}
          {selectedContentTypes}
          on:pageSelect={handlePageSelect}
          on:scrollToPage={handleScrollToPage}
        />
      </div>
    </Sheet.Content>
  </Sheet.Root>