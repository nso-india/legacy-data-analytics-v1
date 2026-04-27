<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { browser } from '$app/environment';
  import { get } from 'svelte/store';
  
  import { Button } from '$lib/components/ui/button/index.js';
  import { Skeleton } from '$lib/components/ui/skeleton/index.js';
  import { Alert, AlertDescription } from '$lib/components/ui/alert/index.js';
  import AlertCircle from 'lucide-svelte/icons/alert-circle';
  import LoadingOverlay from '$lib/components/LoadingOverlay.svelte';
  
  // Import authentication and API functions
  import { authToken } from '$lib/stores';
  import { getDoclingJson } from '$lib/apis/files';
  
  // Import our document components
  import DocumentHeader from '$lib/components/document/DocumentHeader.svelte';
  import DocumentSidebar from '$lib/components/document/DocumentSidebar.svelte';
  import MainViewer from '$lib/components/document/MainViewer.svelte';

  // State variables
  let selectedPage = 1;
  let showPageNumbers = true;
  let hideBackdrop = false;
  let noTrim = false;
  let tooltips = true;
  let filterItems = '';
  let loading = true;
  let error = '';
  let doclingData: any = null;
  let mainViewer: MainViewer;
  let thumbnailComponent: any; // Reference to PageThumbnails component

  // Get total pages from docling data
  $: totalPages = doclingData ? Object.keys(doclingData.pages || {}).length : 0;

  // Load docling data from real API
  async function loadDoclingData() {
    if (!browser) return;
    
    try {
      loading = true;
      error = '';
      
      const documentId = $page.params.id;
      console.log('Loading document ID:', documentId);
      
      // Get auth token
      const token = get(authToken);
      if (!token) {
        console.error('No auth token found, redirecting to login');
        goto('/login');
        return;
      }
      
      console.log('Fetching processed document from API...');
      
      // Use the real API to get processed document data
      const response = await getDoclingJson(token, documentId);
      console.log('API response:', response);
      
      if (!response || !response.docling_json) {
        throw new Error('No processed document data found. The document may not be processed yet.');
      }
      
      doclingData = response.docling_json;
      console.log('Parsed docling data:', doclingData);
      
      if (!doclingData || typeof doclingData !== 'object') {
        throw new Error('Invalid document structure');
      }
      
      console.log('Document loaded successfully. Total pages:', Object.keys(doclingData.pages || {}).length);
      
    } catch (err: any) {
      console.error('Error loading docling data:', err);
      
      // Handle specific error cases
      if (err.message && err.message.includes('401')) {
        error = 'Authentication failed. Please log in again.';
        goto('/login');
        return;
      } else if (err.message && err.message.includes('404')) {
        error = 'Document not found or may have been deleted.';
      } else if (err.message && err.message.includes('processed')) {
        error = 'Document is still being processed. Please try again in a few moments.';
      } else {
        error = err.message || 'Failed to load document. Please try again.';
      }
    } finally {
      loading = false;
    }
  }

  // Handle page selection from thumbnails
  function handlePageSelect(event: CustomEvent) {
    selectedPage = event.detail.pageNumber;
    // Scroll main viewer to the selected page
    mainViewer?.scrollToPage(selectedPage);
  }

  // Handle scroll to page request from thumbnails
  function handleScrollToPage(event: CustomEvent) {
    const pageNumber = event.detail.pageNumber;
    mainViewer?.scrollToPage(pageNumber);
  }

  // Handle page change from main viewer (when user scrolls)
  function handlePageChanged(event: CustomEvent) {
    const newPage = event.detail.pageNumber;
    if (newPage !== selectedPage) {
      selectedPage = newPage;
      // Sync thumbnails to show the current page
      if (thumbnailComponent && thumbnailComponent.syncToPage) {
        thumbnailComponent.syncToPage(newPage);
      }
    }
  }

  // Add debugging for MainViewer interactions
  function handleViewerReady() {
    console.log('=== VIEW PAGE DEBUG ===');
    console.log('MainViewer is ready');
    console.log('DoclingData available:', !!doclingData);
    console.log('Click logging should be active now');
    console.log('Try clicking on any text or table in the document');
    console.log('========================');
  }

  // Handle display options change
  function handleOptionsChanged(event: CustomEvent) {
    const options = event.detail;
    showPageNumbers = options.showPageNumbers;
    hideBackdrop = options.hideBackdrop;
    noTrim = options.noTrim;
    tooltips = options.tooltips;
    filterItems = options.filterItems;
  }

  // Handle back navigation
  function handleBack() {
    goto('/dashboard');
  }

  onMount(() => {
    if (browser) {
      const pageId = $page.params.id;
      console.log('Document ID:', pageId);
      loadDoclingData();
    }
  });

  // Call debug function when docling data is loaded and viewer should be ready
  $: if (doclingData && !loading && !error) {
    setTimeout(() => {
      handleViewerReady();
    }, 3000); // Wait 3 seconds for components to fully initialize
  }
</script>

<svelte:head>
  <title>View Document - {doclingData?.origin?.filename || 'Loading...'}</title>
</svelte:head>

<div class="h-screen bg-background flex flex-col overflow-hidden overflow-y-auto">
  <!-- Header -->
  <div class="flex-shrink-0">
    <DocumentHeader 
      {doclingData} 
      on:back={handleBack}
    />
  </div>

  {#if !browser}
    <!-- SSR placeholder -->
    <div class="flex-1 flex items-center justify-center">
      <div class="text-center">
        <Skeleton class="w-16 h-16 rounded mx-auto mb-4" />
        <Skeleton class="h-6 w-48 mx-auto mb-2" />
        <Skeleton class="h-4 w-32 mx-auto" />
      </div>
    </div>
  {:else if loading}
    <LoadingOverlay />
  {:else if error}
    <div class="flex-1 flex items-center justify-center p-6">
      <div class="text-center max-w-md">
        <Alert variant="destructive" class="mb-4">
          <AlertCircle class="h-4 w-4" />
          <AlertDescription class="text-left">
            <strong>Error Loading Document</strong><br />
            {error}
          </AlertDescription>
        </Alert>
        <Button onclick={loadDoclingData}>Try Again</Button>
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col lg:flex-row overflow-hidden">
      <!-- Responsive Sidebar -->
      <div class="w-full lg:w-80 flex-shrink-0">
        <DocumentSidebar
          bind:thumbnailComponent
          {doclingData}
          {selectedPage}
          {totalPages}
          {filterItems}
          {showPageNumbers}
          {hideBackdrop}
          {noTrim}
          {tooltips}
          on:optionsChanged={handleOptionsChanged}
          on:pageSelect={handlePageSelect}
          on:scrollToPage={handleScrollToPage}
        />
      </div>
      <!-- Main Content Area -->
      <div class="flex-1 flex flex-col overflow-hidden">
        <MainViewer
          bind:this={mainViewer}
          {doclingData}
          {selectedPage}
          {showPageNumbers}
          {hideBackdrop}
          {noTrim}
          {tooltips}
          {filterItems}
          on:pageChanged={handlePageChanged}
        />
      </div>
    </div>
  {/if}
</div>