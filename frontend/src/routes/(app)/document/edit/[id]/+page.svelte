<script lang="ts">
  // Extend the Window interface to include doclingData
  declare global {
    interface Window {
      doclingData: any;
    }
  }

  import { onMount, onDestroy } from 'svelte';
  import { browser } from '$app/environment';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { get } from 'svelte/store';
  import { authToken } from '$lib/stores';
  import { WEBUI_API_BASE_URL } from '$lib/constants';
  import { toast } from 'svelte-sonner';
  
  // Use simple WebSocket service instead of complex collaboration
  import { getDocumentWebSocketService } from '$lib/services/collaboration';
  
  // Import authentication and API functions
  import { getDoclingJson, approveFile } from '$lib/apis/files';
  
  // Import our document components
  import DocumentHeader from '$lib/components/document/DocumentHeader.svelte';
  import DocumentSidebar from '$lib/components/document/DocumentSidebar.svelte';
  import MainViewer from '$lib/components/document/MainViewer.svelte';
  import AIComments from '$lib/components/document/AIComments.svelte';
  import ChangeLogs from '$lib/components/document/ChangeLogs.svelte';
  import { Button } from '$lib/components/ui/button';
  import { Skeleton } from '$lib/components/ui/skeleton';
  import { Alert, AlertDescription } from '$lib/components/ui/alert';
  import AlertCircle from 'lucide-svelte/icons/alert-circle';
  import FileCheck from 'lucide-svelte/icons/file-check';
  import LoadingOverlay from '$lib/components/LoadingOverlay.svelte';

  // State variables
  let selectedPage = 1;
  let totalPages = 0;
  let showPageNumbers = true;
  let hideBackdrop = false;
  let noTrim = false;
  let tooltips = true;
  let filterItems = '';
  let searchQuery = '';
  let selectedContentTypes: string[] = ['table'];
  let loading = true;
  let saving = false;
  let error = '';
  let doclingData: any = null;
  let doclingDataVersion = 0;
  let captionMappings: any = {};
  let mainViewer: MainViewer;
  let thumbnailComponent: any;
  
  // Merge table state
  let isMergeMode = false;
  let sourceTableRef: string | null = null;
  let destinationTableRef: string | null = null;
  let mergeStep: 'waiting' | 'source' | 'destination' = 'waiting';
  
  // WebSocket service - will be initialized with the document ID
  let documentWebSocketService: ReturnType<typeof getDocumentWebSocketService>;
  let documentId: string;

  // Approve state
  let approved = false;
  let approving = false;
  
  // Right sidebar toggle state - default to change logs
  let rightSidebarView: 'logs' | 'comments' = 'logs';
  
  // WebSocket message handler cleanup function
  let cleanupWebSocketHandlers: (() => void) | null = null;

  // Define the type for docling data
  interface DoclingData {
    pages?: Record<string, unknown>;
    tables?: unknown[];
    texts?: unknown[];
    [key: string]: unknown;
  }

  // Extend Window interface for doclingData and other global types
  declare global {
    interface Window {
      doclingData: DoclingData | null;
    }
    
    // Define DocumentUpdateEvent type
    interface DocumentUpdateEvent {
      targetRef: string;
      newData?: unknown;
      type?: string;
      file_id?: string;
      docling_json?: unknown;
      error?: string;
      success?: boolean;
      message?: string;
      updated_table?: any;
      table_ref?: string;
      source?: string;
      updatedBy?: string;
    }
  }
  
  // Declare isMobileView variable
  let isMobileView = false;

  // Get total pages from docling data with improved error handling
  $: {
    if (doclingData) {
      console.log('Calculating total pages from doclingData:', doclingData);
      
      // doclingData is now the direct docling_json structure
      if (doclingData.pages && typeof doclingData.pages === 'object') {
        totalPages = Object.keys(doclingData.pages).length;
        console.log('Total pages calculated:', totalPages);
      } else {
        console.warn('doclingData.pages is not available or not an object:', doclingData.pages);
        console.log('Available keys in doclingData:', Object.keys(doclingData || {}));
        totalPages = 0;
      }
    } else {
      totalPages = 0;
    }
  }
  
  // Check mobile view on window resize
  function checkMobileView() {
    isMobileView = window.innerWidth < 1024;
  }

  // Function to load docling data via HTTP API
  async function loadDoclingData() {
    if (!browser) return;
    
    try {
      loading = true;
      error = '';
      
      const token = get(authToken);
      if (!token) {
        error = 'Authentication required. Please log in again.';
        goto('/login');
        return;
      }

      console.log(`Loading document data via HTTP API for ID: ${documentId}`);
      
      // Fetch docling JSON via HTTP API
      const response = await getDoclingJson(token, documentId);
      console.log('Docling JSON response:', response);
      
      if (!response || !response.docling_json) {
        throw new Error('No document data found in the response');
      }
      
      // Store the actual docling_json data that components expect
      doclingData = response.docling_json;
      
      // Extract caption mappings from response
      if (response.caption_mappings) {
        captionMappings = response.caption_mappings;
        console.log('Caption mappings loaded:', captionMappings);
      }
      
      console.log('Docling data loaded successfully:', doclingData);
      
      // Make docling data available globally for debugging
      if (browser && window) {
        window.doclingData = doclingData;
      }
      
      return doclingData;
      
    } catch (err: any) {
      console.error('Error loading docling data via HTTP:', err);
      error = err.message || 'Failed to load document. Please try again.';
    } finally {
      loading = false;
    }
  }
  
  // Function to load docling data via WebSocket (fallback)
  async function loadDoclingViaWebSocket() {
    if (!browser) return;
    
    try {
      loading = true;
      error = '';
      
      const token = get(authToken);
      if (!token) {
        error = 'Authentication required. Please log in again.';
        goto('/login');
        return;
      }

      console.log(`Loading document data via WebSocket for ID: ${documentId}`);
      
      // Initialize collaboration service for this document
      const success = await documentWebSocketService.initializeDocument(documentId);
      
      if (!success) {
        throw new Error('Failed to initialize WebSocket connection');
      }

      // Send load_document request via WebSocket
      await requestDocumentViaWebSocket();
      
    } catch (err: any) {
      console.error('Error loading docling data via WebSocket:', err);
      throw err; // Re-throw to allow fallback to other methods
    }
  }

  onMount(async () => {
    if (!browser) return;
    
    // Get document ID from URL
    documentId = $page.params.id;
    
    // Initialize WebSocket service with the document ID
    documentWebSocketService = getDocumentWebSocketService(documentId);
    console.log('Loading document for editing, ID:', documentId);
    
    try {
      loading = true;
      error = '';
      
      // First try to load via HTTP API
      console.log('Attempting to load document via HTTP API...');
      await loadDoclingData();
      
      // Initialize WebSocket connection
      const token = get(authToken);
      if (!token) {
        throw new Error('Authentication token not found. Please log in again.');
      }
      
      console.log('Initializing WebSocket connection...');
      const wsConnected = await documentWebSocketService.initializeDocument(documentId);
      
      if (!wsConnected) {
        console.warn('WebSocket connection failed, continuing in offline mode');
        toast.warning('Real-time updates unavailable. Some features may be limited.');
      } else {
        console.log('WebSocket connection established successfully');
        // Set up WebSocket message handlers after successful connection
        setupDocumentEditHandlers();
      }
      
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred';
      console.error('Error loading document:', errorMessage);
      error = `Failed to load document: ${errorMessage}`;
      toast.error(error);
    } finally {
      loading = false;
    }
  })

  // Request document via WebSocket
  async function requestDocumentViaWebSocket() {
    return new Promise((resolve, reject) => {
      // Set up a timeout
      const timeout = setTimeout(() => {
        console.error('WebSocket document request timeout - no response received');
        reject(new Error('WebSocket document request timeout'));
      }, 10000);

      // Listen for document_loaded response
      const handleMessage = (event: DocumentUpdateEvent) => {
        console.log('WebSocket message handler called:', event);
        
        // Handle document_loaded messages
        if (event.targetRef === 'document_loaded' && event.newData?.type === 'document_loaded') {
          const message = event.newData;
          console.log('Processing document_loaded message:', message);
          
          if (message.file_id === documentId) {
            clearTimeout(timeout);
            
            if (message.docling_json) {
              doclingData = message.docling_json;
              loading = false;
              error = '';
              console.log('Document loaded via WebSocket:', doclingData);
              resolve(message.docling_json);
            } else {
              reject(new Error('Document has not been processed yet. Please wait and try again.'));
            }
          }
        }
        
        // Handle error messages
        if (event.targetRef === 'error' && event.newData?.type === 'error') {
          const message = event.newData;
          console.log('Processing error message:', message);
          clearTimeout(timeout);
          reject(new Error(message.error || 'WebSocket error occurred'));
        }
      };

      // Subscribe to WebSocket messages temporarily
      console.log('Setting up WebSocket message handler...');
      const unsubscribe = documentWebSocketService.onDocumentUpdate(handleMessage);
      
      // Send the load_document request
      console.log(`Sending load_document request for file_id: ${documentId}`);
      
      // Send via the collaboration service
      if (documentWebSocketService.isWebSocketConnected()) {
        const success = documentWebSocketService.sendWebSocketMessage({
          type: 'load_document',
          file_id: documentId
        });
        
        console.log('WebSocket message sent successfully:', success);
        
        if (!success) {
          clearTimeout(timeout);
          unsubscribe();
          reject(new Error('Failed to send WebSocket request'));
        }
      } else {
        console.error('WebSocket not connected when trying to send request');
        clearTimeout(timeout);
        unsubscribe();
        reject(new Error('WebSocket not connected'));
      }

      // Clean up subscription after timeout or success
      setTimeout(() => {
        console.log('Cleaning up WebSocket message handler...');
        unsubscribe();
      }, 11000);
    });
  }

  // Test function to simulate cell edit
  function testCellEdit() {
    const targetRef = "#/tables/0/data/grid/2/1/text";
    const newText = "Test updated cell text";
    
    console.log('🔧 [TEST] Testing cell edit with:', { targetRef, newText });
    
    if (documentWebSocketService) {
      console.log('🔧 [TEST] Calling sendDocumentUpdate...');
      documentWebSocketService.sendDocumentUpdate(targetRef, newText);
    } else {
      console.error('🔧 [TEST] documentWebSocketService not available');
    }
  }

  // Make test function available globally for debugging
  if (browser) {
    (window as any).testCellEdit = testCellEdit;
  }

  // Test function for cell editing
  function testCellEditFlow() {
    
    // Simulate a cell edit
    const targetRef = "#/tables/0/data/grid/2/1/text";
    const newData = "Test cell edit via direct function";
    sendDocumentUpdate(targetRef, newData);
  }
  
  // Make test function available globally for debugging
  $: if (browser) {
    (window as any).testCellEditFlow = testCellEditFlow;
  }

  // Make docling data available globally for the modal
  $: if (doclingData && browser) {
    (window as any).doclingData = doclingData;
    // Also make the WebSocket service available globally for the table component
    (window as any).documentWebSocketService = documentWebSocketService;
  }

  // Send document update via collaboration service
  async function sendDocumentUpdate(targetRef: string, newData: any) {
    // For specific cell updates (e.g., #/tables/0/data/grid/2/1/text), send only the text value
    if (targetRef.indexOf('/tables/') !== -1 && targetRef.indexOf('/grid/') !== -1 && targetRef.indexOf('/text') === targetRef.length - 5) {
      await documentWebSocketService.sendDocumentUpdate(targetRef, newData);
      return;
    }
    
    // For other text updates
    if (targetRef.indexOf('texts/') === 0) {
      const idx = Number(targetRef.split('/')[1]);
      if (doclingData.texts && doclingData.texts[idx]) {
        const textObj = doclingData.texts[idx];
        await documentWebSocketService.sendDocumentUpdate(targetRef, textObj);
        return;
      }
    }
    
    // For other updates, send as is (already processed if needed)
    console.log('🔧 Sending generic update:', { targetRef, newData });
    await documentWebSocketService.sendDocumentUpdate(targetRef, newData);
  }

  // Helper function to get the parent data structure
  function getParentData(document: any, targetRef: string): any {
    if (!document) return null;
    
    // Remove the leading #/ if present
    const path = targetRef.startsWith('#/') ? targetRef.substring(2) : targetRef;
    const parts = path.split('/');
    let current = document;
    
    // Navigate to the parent of the target
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (current[part] === undefined) {
        console.warn('Path not found in document:', part);
        return null;
      }
      current = current[part];
    }
    
    return current;
  }

  // Update document data locally with improved logic for docling JSON references
  function updateDocumentData(targetRef: string, newData: any, isFullUpdate: boolean = false) {
    if (!doclingData) return;

    try {
      console.log('Updating document data with targetRef:', targetRef, 'newData:', newData, 'isFullUpdate:', isFullUpdate);
      
      // If this is a full update (entire table or text), replace the entire structure
      if (isFullUpdate) {
        const parent = getParentData(doclingData, targetRef);
        const lastKey = targetRef.split('/').pop();
        
        if (parent && lastKey) {
          console.log('Performing full update for:', targetRef);
          parent[lastKey] = newData;
          
          // Force reactivity by creating new object
          doclingData = { ...doclingData };
          
          // Update the global reference
          if (browser) {
            window.doclingData = doclingData;
          }
          
          console.log('Full update completed for:', targetRef);
          return;
        }
      }
      
      // Handle docling JSON pointer format (e.g., "#/texts/1")
      if (targetRef.startsWith('#/')) {
        const path = targetRef.substring(2); // Remove "#/"
        const parts = path.split('/');
        
        console.log('Docling JSON pointer path parts:', parts);
        
        let current = doclingData;
        
        // Navigate to the target location
        for (let i = 0; i < parts.length - 1; i++) {
          const part = parts[i];
          if (!current[part]) {
            console.error('Path not found in docling data:', part);
            return;
          }
          current = current[part];
        }
        
        const lastPart = parts[parts.length - 1];
        const index = parseInt(lastPart);
        
        if (!isNaN(index) && Array.isArray(current)) {
          // Update array element
          if (current[index]) {
            console.log('Updating array element at index:', index);
            Object.assign(current[index], newData);
          } else {
            console.error('Array index not found:', index);
            return;
          }
        } else {
          // Update object property
          console.log('Updating object property:', lastPart);
          current[lastPart] = newData;
        }
      } 
      // Handle path-based updates (e.g., "body.items[0]")
      else if (targetRef.includes('.')) {
        const updateAtPath = (obj: any, path: string, value: any) => {
          const keys = path.split('.');
          let current = obj;
          
          for (let i = 0; i < keys.length - 1; i++) {
            const key = keys[i];
            if (key.includes('[') && key.includes(']')) {
              const [arrayKey, indexStr] = key.split('[');
              const index = parseInt(indexStr.replace(']', ''));
              if (!current[arrayKey]) current[arrayKey] = [];
              if (!current[arrayKey][index]) current[arrayKey][index] = {};
              current = current[arrayKey][index];
            } else {
              if (!current[key]) current[key] = {};
              current = current[key];
            }
          }
          
          const lastKey = keys[keys.length - 1];
          if (lastKey.includes('[') && lastKey.includes(']')) {
            const [arrayKey, indexStr] = lastKey.split('[');
            const index = parseInt(indexStr.replace(']', ''));
            if (!current[arrayKey]) current[arrayKey] = [];
            current[arrayKey][index] = value;
          } else {
            current[lastKey] = value;
          }
        };
        
        updateAtPath(doclingData, targetRef, newData);
      } 
      // Handle legacy format (e.g., "text_123")
      else if (targetRef.includes('_')) {
        const [category, index] = targetRef.split('_');
        if (doclingData[category] && Array.isArray(doclingData[category])) {
          const idx = parseInt(index);
          if (!isNaN(idx) && doclingData[category][idx]) {
            Object.assign(doclingData[category][idx], newData);
          }
        }
      } 
      // Direct property update
      else {
        if (doclingData[targetRef]) {
          Object.assign(doclingData[targetRef], newData);
        }
      }
      
      // Force reactivity by creating new object
      doclingData = { ...doclingData };
      
      console.log('Document data updated locally. Updated doclingData:', doclingData);
      
      // Update the global reference
      if (browser) {
        window.doclingData = doclingData;
      }
      
      // Trigger document re-render with updated data
      if (mainViewer && mainViewer.updateWithFilteredData) {
        setTimeout(() => {
          console.log('Refreshing document viewer with updated data...');
          mainViewer.updateWithFilteredData(doclingData);
        }, 100);
      }
      
    } catch (err) {
      console.error('Error updating document data:', err);
    }
  }

  // Execute table merge - optimized to prevent re-renders
  function executeMerge() {
    if (!sourceTableRef || !destinationTableRef) {
      toast.error('Both source and destination tables must be selected.');
      return;
    }

    // Send merge request using the existing backend format
    const success = documentWebSocketService.sendTableMergeRequest(
      sourceTableRef,
      destinationTableRef,
      documentId
    );
    
    if (success) {
      toast.success('Table merge request sent successfully!');
      console.log('Merge request sent via WebSocket');
      // Since the current backend doesn't send responses, we'll wait and then reload
      setTimeout(async () => {
        console.log('Reloading document after table merge...');
        await loadDoclingData();
        toast.success('Document updated with merged table');
      }, 2000);
      // Only reset merge mode, do not show cancel message
      isMergeMode = false;
      mergeStep = 'waiting';
      sourceTableRef = null;
      destinationTableRef = null;
    } else {
      toast.error('Failed to send merge request. Please check your connection.');
      console.error('Failed to send merge request via WebSocket');
      // Reset merge mode on failure
      handleCancelMerge();
    }
  }

  // Setup document edit handlers - simplified for existing backend
  function setupDocumentEditHandlers() {
    if (!browser) return;

    console.log('Setting up document edit handlers...');
    
    // Setup collaboration service event handlers
    const unsubscribeUpdates = documentWebSocketService.onDocumentUpdate(handleRemoteUpdate);
    
    return () => {
      console.log('Cleaning up document edit handlers...');
      unsubscribeUpdates();
    };
  }

  // Handle remote updates from other users - simplified for existing backend
  async function handleRemoteUpdate(event: DocumentUpdateEvent) {
    console.log('🔧 Remote update received:', event);
    console.log('🔧 Event structure:', {
      type: event.type,
      hasSuccess: 'success' in event,
      successValue: event.success,
      hasMessage: 'message' in event,
      messageValue: event.message,
      targetRef: event.targetRef,
      hasUpdatedTable: 'updated_table' in event,
      hasTableRef: 'table_ref' in event
    });
    
    // Skip system messages that we handle elsewhere
    if (event.targetRef === 'document_loaded' || event.targetRef === 'error') {
      return;
    }

    // Check if this is a server response with success/error status
    if (event.success !== undefined || event.message) {
      console.log('🔧 Received server response:', event);
      
      // Handle table structure updates (add/delete row/column) - update main doclingData
      if (event.updated_table && event.table_ref && doclingData) {
        
        // Call MainViewer's handleWebSocketResponse FIRST (while modal is still open)
        if (mainViewer && mainViewer.handleWebSocketResponse) {
          await mainViewer.handleWebSocketResponse(event);
        } else {
          console.warn('🔧 MainViewer or handleWebSocketResponse not available');
        }
        
        // Parse the table reference to find the table in doclingData
        const tableRef = event.table_ref as string;
        const pathParts = tableRef.replace('#/', '').split('/');
        
        if (pathParts[0] === 'tables' && pathParts[1]) {
          const tableIndex = parseInt(pathParts[1]);
          
          if (doclingData.tables && doclingData.tables[tableIndex]) {
            // Update the table in the main doclingData
            doclingData.tables[tableIndex].data = event.updated_table;
            
            // Force reactivity by reassigning
            doclingData = { ...doclingData };
            
            // Increment version to force MainViewer re-render
            doclingDataVersion++;
            
            // Update the global reference
            if (browser) {
              window.doclingData = doclingData;
            }
          }
        }
      } else {
        // For non-table-structure updates, just call handleWebSocketResponse
        if (mainViewer && mainViewer.handleWebSocketResponse) {
          await mainViewer.handleWebSocketResponse(event);
        } else {
          console.warn('🔧 MainViewer or handleWebSocketResponse not available');
        }
      }
      
      // If it's a successful update, don't process further
      if (event.success) {
        return;
      }
    }

    // Handle generic document updates from other users
    if (event.source === 'remote' && event.updatedBy !== 'system') {
      updateDocumentData(event.targetRef, event.newData);
      toast.info(`Document updated by ${event.updatedBy}`);
    }
  }

  // Handle document updates from MainViewer (table operations, etc.)
  function handleDocumentUpdate(targetRef: string, updateData: any) {
    
    if (!documentWebSocketService.isWebSocketConnected()) {
      toast.error('Connection lost, please refresh the page');
      return;
    }

    // Add file_id to the message
    const message = {
      ...updateData,
      file_id: documentId
    };

    
    try {
      const success = documentWebSocketService.sendWebSocketMessage(message);
      if (!success) {
        toast.error('Failed to send update');
      }
    } catch (error) {
      toast.error('Error sending update');
    }
  }

  // Handle approve document
  async function handleApprove() {
    if (approving || approved) return;
    
    try {
      approving = true;
      
      const token = get(authToken);
      if (!token) {
        toast.error('Authentication required');
        goto('/login');
        return;
      }

      await approveFile(token, documentId);
      
      approved = true;
      toast.success('Document approved successfully!');
      
      // Optional: redirect to dashboard after approval
      setTimeout(() => {
        goto('/dashboard');
      }, 2000);
      
    } catch (err: any) {
      console.error('Error approving document:', err);
      toast.error(err.message || 'Failed to approve document');
    } finally {
      approving = false;
    }
  }

  // Handle page selection from thumbnails
  function handlePageSelect(event: CustomEvent) {
    selectedPage = event.detail.pageNumber;
    if (mainViewer && typeof mainViewer.scrollToPage === 'function') {
      mainViewer.scrollToPage(selectedPage);
    }
  }

  // Handle scroll to page request from thumbnails
  function handleScrollToPage(event: CustomEvent) {
    const pageNumber = event.detail.pageNumber;
    if (mainViewer && typeof mainViewer.scrollToPage === 'function') {
      mainViewer.scrollToPage(pageNumber);
    }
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

  // Handle display options change
  function handleOptionsChanged(event: CustomEvent) {
    const options = event.detail;
    showPageNumbers = options.showPageNumbers;
    hideBackdrop = options.hideBackdrop;
    noTrim = options.noTrim;
    tooltips = options.tooltips;
    filterItems = options.filterItems;
    searchQuery = options.searchQuery || '';
    selectedContentTypes = options.selectedContentTypes || [];
    
    console.log('Display options changed:', {
      filterItems,
      searchQuery,
      selectedContentTypes
    });
  }

  // Handle back navigation
  function handleBack() {
    goto('/dashboard');
  }

  // Merge table functionality - optimized to prevent re-renders
  function handleStartMerge() {
    console.log('Starting merge mode - preventing unnecessary re-renders');
    isMergeMode = true;
    mergeStep = 'source';
    sourceTableRef = null;
    destinationTableRef = null;
    toast.info('Merge mode activated. Click on the SOURCE table first.');
  }

  function handleCancelMerge() {
    console.log('Cancelling merge mode - preventing unnecessary re-renders');
    isMergeMode = false;
    mergeStep = 'waiting';
    sourceTableRef = null;
    destinationTableRef = null;
    toast.info('Merge mode cancelled.');
  }

  function handleTableClick(itemRef: string, itemType: string) {
    if (!isMergeMode) return;

    // Only allow table clicks during merge mode
    if (itemType !== 'table') {
      toast.warning('Please click on a table. Other elements are not supported for merging.');
      return;
    }

    // Don't trigger re-renders, just update internal state
    if (mergeStep === 'source') {
      sourceTableRef = itemRef;
      mergeStep = 'destination';
      toast.info('Source table selected. Now click on the DESTINATION table.');
    } else if (mergeStep === 'destination') {
      if (itemRef === sourceTableRef) {
        toast.warning('Source and destination tables cannot be the same. Please select a different table.');
        return;
      }
      
      destinationTableRef = itemRef;
      executeMerge();
    }
  }

  // Lifecycle management following Open WebUI pattern
  onMount(async () => {
    documentId = $page.params.id;
    console.log(`Document Edit Page - Loading document with ID: ${documentId}`);
    
    if (!documentId) {
      error = 'No document ID provided';
      loading = false;
      return;
    }

    await loadDoclingData();
    cleanupWebSocketHandlers = setupDocumentEditHandlers();
  });

  onDestroy(() => {
    if (cleanupWebSocketHandlers) {
      cleanupWebSocketHandlers();
    }
  });
</script>

<div class="h-screen bg-background flex flex-col overflow-hidden relative overflow-y-auto">
  <!-- Header -->
  <div class="flex-shrink-0">
    <DocumentHeader 
      {doclingData} 
      {isMergeMode}
      isEditMode={true}
      on:back={handleBack}
      on:startMerge={handleStartMerge}
      on:cancelMerge={handleCancelMerge}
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
    <div class="flex-1 flex flex-row overflow-hidden">
      <!-- Left Sidebar - Document Navigation -->
      <div class="hidden lg:block w-72 flex-shrink-0 border-r bg-background overflow-y-auto">
        <DocumentSidebar
          bind:thumbnailComponent
          {doclingData}
          {selectedPage}
          {totalPages}
          {filterItems}
          {searchQuery}
          {selectedContentTypes}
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
      <div class="flex-1 overflow-hidden relative">
        <div class="absolute inset-0 lg:left-0 lg:right-0 overflow-auto">
          {#key doclingDataVersion}
            <MainViewer
              bind:this={mainViewer}
              {doclingData}
              {captionMappings}
              {selectedPage}
              showPageNumbers={false}
              {hideBackdrop}
              {noTrim}
              {tooltips}
              {filterItems}
              {searchQuery}
              {selectedContentTypes}
              {isMergeMode}
              saving={saving}
              isEditMode={true}
              onDocumentUpdate={handleDocumentUpdate}
              onTableClick={handleTableClick}
              on:pageChanged={handlePageChanged}
            />
          {/key}
        </div>
      </div>
      
      <!-- Right Sidebar - Change Logs & AI Comments (Extra Wide) -->
      <div class="w-full md:w-[28rem] flex-shrink-0">
        <div class="w-full h-full border-l bg-background flex flex-col">
          <!-- Toggle Header -->
          <div class="flex-shrink-0 p-3 border-b">
            <div class="flex space-x-1 bg-muted p-1 rounded-lg">
              <button
                class="flex-1 px-3 py-2 text-sm font-medium rounded-md transition-colors {rightSidebarView === 'logs' 
                  ? 'bg-background text-foreground shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground'}"
                onclick={() => rightSidebarView = 'logs'}
              >
                Change Logs
              </button>
              <!-- AI Comments tab temporarily disabled
              <button
                class="flex-1 px-3 py-2 text-sm font-medium rounded-md transition-colors {rightSidebarView === 'comments' 
                  ? 'bg-background text-foreground shadow-sm' 
                  : 'text-muted-foreground hover:text-foreground'}"
                onclick={() => rightSidebarView = 'comments'}
              >
                AI Comments
              </button>
              -->
            </div>
          </div>
          
          <!-- Content -->
          <div class="flex-1 min-h-0">
            {#if rightSidebarView === 'logs'}
              <ChangeLogs 
                {documentId}
                {doclingData}
                {loading}
              />
            {:else}
              <AIComments 
                {documentId}
                {doclingData}
                {loading}
                on:applySuggestion={(e) => {
                  // Handle AI suggestion application
                  const { comment, targetRef, sourceRef } = e.detail;
                  console.log('Applying AI suggestion:', { comment, targetRef, sourceRef });
                  
                  // Apply the suggestion to the document
                  if (comment.suggestedContent) {
                    handleDocumentUpdate(targetRef, { text: comment.suggestedContent });
                  }
                  
                  toast.success('AI suggestion applied successfully!');
                }}
                on:rejectSuggestion={(e) => {
                  console.log('AI suggestion rejected:', e.detail);
                  toast.info('AI suggestion rejected');
                }}
              />
            {/if}
          </div>
          
          <!-- Approve Button Section -->
          <div class="flex-shrink-0 p-4 border-t bg-muted/10">
            <Button
              size="default"
              class="w-full {approved ? 'bg-green-600 hover:bg-green-700' : 'bg-primary hover:bg-primary/90'}"
              disabled={approving || approved}
              onclick={handleApprove}
            >
                {#if approving}
                  <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Approving...
                {:else if approved}
                  <FileCheck class="h-4 w-4 mr-2" />
                  Approved
                {:else}
                  <FileCheck class="h-4 w-4 mr-2" />
                  Approve Document
                {/if}
            </Button>
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
