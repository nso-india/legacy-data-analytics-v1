<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from "$app/navigation";
  import { get } from 'svelte/store';
  import { authToken, logoutUser, user } from '../../../lib/stores';
  import { getFiles } from '../../../lib/apis/files';
  import { toast } from 'svelte-sonner';
  
  // Import UI components with relative paths as fallback
  import { Badge } from "../../../lib/components/ui/badge";
  import { Button } from "../../../lib/components/ui/button";
  import * as Card from "../../../lib/components/ui/card";
  import * as DropdownMenu from "../../../lib/components/ui/dropdown-menu";
  import { Input } from "../../../lib/components/ui/input";
  import * as Table from "../../../lib/components/ui/table";
  import { Spinner } from "../../../lib/components/ui/loading";
  import { SimpleFileStepper } from "../../../lib/components/ui/stepper";
  import { formatDateToIST, flyAndScale, smoothFade, createButtonPress, smoothSlide } from "../../../lib/utils";
  import { AuthenticatedNavbar } from "../../../lib/components/layout";
  import Modal from "../../../lib/components/common/Modal.svelte";
  
  import Eye from "lucide-svelte/icons/eye";
  import Pencil from "lucide-svelte/icons/pencil";
  import Trash2 from "lucide-svelte/icons/trash-2";
  import Search from "lucide-svelte/icons/search";
  import ListFilter from "lucide-svelte/icons/list-filter";
  import Download from "lucide-svelte/icons/download";
  import FileCheck from "lucide-svelte/icons/file-check";
  import Activity from "lucide-svelte/icons/activity";
  import X from "lucide-svelte/icons/x";
  import Users from "lucide-svelte/icons/users";
  import Settings from "lucide-svelte/icons/settings";
  import LogOut from "lucide-svelte/icons/log-out";
  import RefreshCw from "lucide-svelte/icons/refresh-cw";

  // State management following OpenWebUI patterns
  interface File {
    id: number;
    file_name: string;
    uploaded_at: string;
    status: string;
    reviewed: boolean;
  }

  // Component state
  let files = $state<File[]>([]);
  let selectedFiles = $state<number[]>([]);
  let loading = $state(false);
  let uploadLoading = $state(false);
  let errorMessage = $state('');
  
  // Pagination state
  let currentPage = $state(1);
  const itemsPerPage = 10;
  
  // Filter state
  let searchQuery = $state('');
  let selectedStatus = $state('');
  
  // Dialog state
  let showDeleteDialog = $state(false);
  let deleteLoading = $state(false);
  let fileToDelete = $state<number | null>(null);

  // Reactive computed properties following OpenWebUI patterns
  const filteredFiles = $derived(filterFiles(files, searchQuery, selectedStatus));
  const totalPages = $derived(Math.ceil(filteredFiles.length / itemsPerPage));

  const paginatedFiles = $derived(filteredFiles.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  ));

  const selectedFileObjects = $derived(files.filter(file => fileToDelete === file.id));

  // Smart pagination: show limited page numbers
  const visiblePageNumbers = $derived.by(() => {
    const maxVisible = 7; // Maximum number of page buttons to show
    const pages: number[] = [];
    
    if (totalPages <= maxVisible) {
      // Show all pages if total is small
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);
      
      // Calculate range around current page
      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);
      
      // Adjust range if near the beginning
      if (currentPage <= 3) {
        end = Math.min(totalPages - 1, 5);
      }
      
      // Adjust range if near the end
      if (currentPage >= totalPages - 2) {
        start = Math.max(2, totalPages - 4);
      }
      
      // Add ellipsis after first page if needed
      if (start > 2) {
        pages.push(-1); // -1 represents ellipsis
      }
      
      // Add middle pages
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      // Add ellipsis before last page if needed
      if (end < totalPages - 1) {
        pages.push(-2); // -2 represents second ellipsis
      }
      
      // Always show last page
      pages.push(totalPages);
    }
    
    return pages;
  });

  // Data fetching following OpenWebUI async patterns
  async function loadFiles() {
    try {
      loading = true;
      errorMessage = '';
      
      const token = get(authToken);
      if (!token) {
        goto('/login');
        return;
      }
      
      files = await getFiles(token);
      console.log("Fetched files:", files);
      
    } catch (error: any) {
      console.error('Error loading files:', error);
      errorMessage = error.message || 'Failed to fetch files.';
      toast.error(errorMessage);
    } finally {
      loading = false;
    }
  }

  // File filtering logic
  function filterFiles(files: File[], query: string, status: string): File[] {
    return files.filter(file => {
      const matchesQuery = !query || 
        file.file_name.toLowerCase().includes(query.toLowerCase());
      
      const matchesStatus = !status || file.status === status;
      
      return matchesQuery && matchesStatus;
    });
  }

  // Event handlers following OpenWebUI patterns
  async function handleFilesSelected(selectedFiles: FileList) {
    console.log('Files selected for upload:', selectedFiles);

    // Client-side validation (final-extension allow-list) to give immediate feedback
    const allowedExts = ['pdf','xlsx','xls','csv','png','jpg','jpeg','tif','tiff','docx','doc','txt'];
    const filesArray = Array.from(selectedFiles || []);

    const accepted: File[] = [];
    const rejected: { name: string; reason: string }[] = [];

    for (const f of filesArray) {
      const parts = f.name.split('.');
      const finalExt = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
      if (!finalExt) {
        rejected.push({ name: f.name, reason: 'missing extension' });
        continue;
      }
      if (!allowedExts.includes(finalExt)) {
        rejected.push({ name: f.name, reason: `.${finalExt} not allowed` });
        continue;
      }
      accepted.push(f);
    }

    if (rejected.length > 0) {
      const names = rejected.map(r => `${r.name} (${r.reason})`).join('; ');
      toast.error(`Rejected files: ${names}`);
    }

    if (accepted.length === 0) {
      return; // nothing to upload after validation
    }

    // Start upload only for accepted files
    await uploadSelectedFiles(accepted);
  }

  async function uploadSelectedFiles(filesToUpload: globalThis.File[]) {
    try {
      uploadLoading = true;
      
      const token = get(authToken);
      if (!token) {
        toast.error('Authentication required');
        goto('/login');
        return;
      }

      // Import the upload function
      const { uploadFiles } = await import('../../../lib/apis/files');
      
      // Upload files
      const result = await uploadFiles(token, filesToUpload);
      
      if (result) {
        toast.success(`Successfully uploaded ${filesToUpload.length} file(s)`);
        // Refresh the file list to show new uploads
        await loadFiles();
      }
      
    } catch (error: any) {
      console.error('Upload error:', error);
      toast.error(`Upload failed: ${error.message || error}`);
    } finally {
      uploadLoading = false;
    }
  }

  function handleUpload() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.multiple = true;
    fileInput.accept = '.pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.tif,.tiff,.docx,.doc,.txt';
    fileInput.onchange = (event) => {
      const files = (event.target as HTMLInputElement)?.files;
      if (files && files.length > 0) {
        handleFilesSelected(files);
      }
    };
    fileInput.click();
  }

  function handleUploadClick(event: Event) {
    event.stopPropagation();
    handleUpload();
  }

  // Drag and drop handlers - Fixed types
  let isDragOver = $state(false);
  let uploadAreaRef: HTMLDivElement;

  function handleDragEnter(event: CustomEvent) {
    const dragEvent = event.detail || (event as any);
    console.log('Drag enter event:', dragEvent);
    if (dragEvent.preventDefault) dragEvent.preventDefault();
    if (dragEvent.stopPropagation) dragEvent.stopPropagation();
    isDragOver = true;
  }

  function handleDragOver(event: CustomEvent) {
    const dragEvent = event.detail || (event as any);
    console.log('Drag over event:', dragEvent);
    if (dragEvent.preventDefault) dragEvent.preventDefault();
    if (dragEvent.stopPropagation) dragEvent.stopPropagation();
    isDragOver = true;
  }

  function handleDragLeave(event: CustomEvent) {
    const dragEvent = event.detail || (event as any);
    console.log('Drag leave event:', dragEvent);
    if (dragEvent.preventDefault) dragEvent.preventDefault();
    if (dragEvent.stopPropagation) dragEvent.stopPropagation();
    isDragOver = false;
  }

  function handleDrop(event: CustomEvent) {
    const dragEvent = event.detail || (event as any);
    console.log('Drop event:', dragEvent);
    console.log('Files in drop:', dragEvent.dataTransfer?.files);
    if (dragEvent.preventDefault) dragEvent.preventDefault();
    if (dragEvent.stopPropagation) dragEvent.stopPropagation();
    isDragOver = false;
    
    const files = dragEvent.dataTransfer?.files;
    if (files && files.length > 0) {
      console.log('Files dropped:', files);
      handleFilesSelected(files);
    } else {
      console.log('No files found in drop event');
    }
  }

  // Setup drag and drop manually
  function setupDragAndDrop() {
    if (!uploadAreaRef) return;

    const preventDefaults = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDragEnterRaw = (e: DragEvent) => {
      preventDefaults(e);
      console.log('Raw drag enter');
      isDragOver = true;
    };

    const handleDragOverRaw = (e: DragEvent) => {
      preventDefaults(e);
      console.log('Raw drag over');
      isDragOver = true;
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDragLeaveRaw = (e: DragEvent) => {
      preventDefaults(e);
      console.log('Raw drag leave');
      isDragOver = false;
    };

    const handleDropRaw = (e: DragEvent) => {
      preventDefaults(e);
      console.log('Raw drop event');
      isDragOver = false;
      
      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        console.log('Raw files dropped:', files);
        handleFilesSelected(files);
      }
    };

    // Add event listeners directly to the element
    uploadAreaRef.addEventListener('dragenter', handleDragEnterRaw);
    uploadAreaRef.addEventListener('dragover', handleDragOverRaw);
    uploadAreaRef.addEventListener('dragleave', handleDragLeaveRaw);
    uploadAreaRef.addEventListener('drop', handleDropRaw);

    // Prevent default drag behaviors globally
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      document.addEventListener(eventName, preventDefaults, false);
    });

    return () => {
      uploadAreaRef?.removeEventListener('dragenter', handleDragEnterRaw);
      uploadAreaRef?.removeEventListener('dragover', handleDragOverRaw);
      uploadAreaRef?.removeEventListener('dragleave', handleDragLeaveRaw);
      uploadAreaRef?.removeEventListener('drop', handleDropRaw);
      
      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        document.removeEventListener(eventName, preventDefaults, false);
      });
    };
  }

  // Lifecycle
  onMount(() => {
    loadFiles();
    
    // Set up drag and drop after a short delay to ensure DOM is ready
    setTimeout(() => {
      const cleanup = setupDragAndDrop();
      return cleanup;
    }, 100);
  });
  
  function clearFilters() {
    selectedStatus = '';
    currentPage = 1;
  }

  function toggleSelect(id: number) {
    if (selectedFiles.includes(id)) {
      selectedFiles = selectedFiles.filter(fileId => fileId !== id);
    } else {
      selectedFiles = [...selectedFiles, id];
    }
  }

  function toggleSelectAll(event: Event) {
    if ((event.target as HTMLInputElement)?.checked) {
      selectedFiles = paginatedFiles.map(file => file.id);
    } else {
      selectedFiles = [];
    }
  }

  function goToPage(page: number) {
    if (page >= 1 && page <= totalPages) {
      currentPage = page;
    }
  }

  // File action handlers following OpenWebUI patterns
  function handleViewFormatted(id: number) {
    goto(`/document/view/${id}`);
  }

  async function handleViewOriginal(id: number) {
    try {
      // Import and use the authenticated viewRawFile function
      const { viewRawFile } = await import('../../../lib/apis/files');
      await viewRawFile(id);
    } catch (error: any) {
      console.error('Error viewing original file:', error);
      toast.error(`Failed to view file: ${error.message || error}`);
    }
  }

  function handleEdit(id: number) {
    goto(`/document/edit/${id}`);
  }

  function handleDelete(id: number) {
    fileToDelete = id;
    showDeleteDialog = true;
  }

  // Delete confirmation handlers
  async function handleDeleteConfirm() {
    if (!fileToDelete) return;
    
    try {
      deleteLoading = true;
      
      console.log('Deleting file:', fileToDelete);
      
      // Import the delete function
      const { deleteFile } = await import('../../../lib/apis/files');
      
      // Call the delete API
      const result = await deleteFile(fileToDelete);
      
      if (result.success) {
        toast.success('File deleted successfully');
        
        // Refresh the file list
        await loadFiles();
        
        // Clear selection and close dialog
        fileToDelete = null;
        showDeleteDialog = false;
      } else {
        throw new Error(result.error || 'Failed to delete file');
      }
      
    } catch (error: any) {
      console.error('Error deleting file:', error);
      toast.error(`Failed to delete file: ${error.message || error}`);
    } finally {
      deleteLoading = false;
    }
  }

  function handleDeleteCancel() {
    fileToDelete = null;
    showDeleteDialog = false;
  }

  // Filter options
  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'IN_PROGRESS', label: 'In Progress' },
    { value: 'UNDER_REVIEW', label: 'Under Review' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'POST_REVIEW_PROCESSING', label: 'Post Review Processing' },
    { value: 'FAILED', label: 'Failed' },
    { value: 'POST_REVIEW_PROCESSING_FAILED', label: 'Post Review Processing Failed' }
  ];
</script>

<div class="min-h-screen bg-background overflow-y-auto max-h-screen">
  <AuthenticatedNavbar />
  
  <!-- Main Content -->
  <main class="container mx-auto px-4 py-6 overflow-y-auto">
    <h1 class="text-2xl font-semibold mb-6 animate-in fade-in duration-300">My Files</h1>
    
    <!-- Error Message -->
    {#if errorMessage}
      <div 
        class="bg-destructive/15 text-destructive p-4 rounded-md mb-6"
        in:smoothFade
        out:smoothFade
      >
        {errorMessage}
      </div>
    {/if}
    
    <!-- File Uploader -->
    <div class="mb-6">
        <div 
          bind:this={uploadAreaRef}
          class="flex flex-col items-center justify-center py-16 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-200 min-h-[280px] bg-white shadow-sm
            {isDragOver ? 'border-blue-600 bg-blue-50 shadow-lg' : 'border-blue-200 hover:border-blue-400 hover:bg-blue-50/50'} 
            {uploadLoading ? 'pointer-events-none opacity-50' : ''}"
          on:click={() => !uploadLoading && handleUpload()}
          role="button"
          tabindex="0"
          on:keydown={(e) => {
            const keyEvent = e as KeyboardEvent;
            if ((keyEvent.key === 'Enter' || keyEvent.key === ' ') && !uploadLoading) {
              e.preventDefault();
              handleUpload();
            }
          }}
        >
          {#if uploadLoading}
            <div class="text-center">
              <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p class="text-center text-muted-foreground">Uploading files...</p>
            </div>
          {:else}
            <div class="text-center">
              <svg 
                class="mx-auto h-16 w-16 text-blue-9 mb-4" 
                stroke="currentColor" 
                fill="none" 
                viewBox="0 0 48 48"
              >
                <path 
                  d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" 
                  stroke-width="2" 
                  stroke-linecap="round" 
                  stroke-linejoin="round"
                />
              </svg>
              
              <h3 class="text-lg font-semibold text-gray-900 mb-1">
                {isDragOver ? 'Drop files here to upload' : 'Drag and Drop, Upload a file or a URL'}
              </h3>
              <p class="text-sm text-gray-600 mb-6">
                Supported formats: PDF, XLXS,IMAGES 
              </p>
              
              <Button 
                variant="default" 
                onclick={handleUploadClick}
                disabled={uploadLoading}
                class="shadow-2"
              >
                Upload Files
              </Button>
            </div>
          {/if}
        </div>
    </div>
    
    <!-- File Filters -->
    <div class="flex flex-col md:flex-row gap-4 mb-6" in:smoothFade={{ delay: 100 }}>
      <!-- Search Input -->
      <div class="relative flex-1">
        <Search class="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search files..." 
          bind:value={searchQuery}
          class="pl-10"
        />
      </div>

      <!-- Separate Filter Buttons -->
      <div class="flex items-center gap-2">
        <!-- Status Filter Button -->
        <DropdownMenu.Root>
          <DropdownMenu.Trigger class="relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border-input bg-background hover:bg-accent hover:text-accent-foreground border h-9 px-3">
            <Activity class="h-4 w-4" />
            <span class="hidden sm:inline">Status</span>
            {#if selectedStatus}
              <div class="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 bg-primary rounded-full"></div>
            {/if}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content 
            align="end"
            class="w-48"
            transition={flyAndScale}
          >
            <div class="p-1">
              <DropdownMenu.Label>Status Filter</DropdownMenu.Label>
              {#if selectedStatus}
                <DropdownMenu.Item
                  class="flex items-center gap-2"
                  onclick={() => { selectedStatus = ''; currentPage = 1; }}
                >
                  <X class="h-3 w-3" />
                  Clear Status Filter
                </DropdownMenu.Item>
                <DropdownMenu.Separator />
              {/if}
              {#each statusOptions as option}
                <DropdownMenu.Item
                  class={selectedStatus === option.value ? 'bg-accent text-accent-foreground' : ''}
                  onclick={() => { selectedStatus = option.value; currentPage = 1; }}
                >
                  {option.label}
                </DropdownMenu.Item>
              {/each}
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Root>

        <!-- Clear All Filters Button (only show if any filter is active) -->
        {#if selectedStatus}
          <Button 
            variant="ghost" 
            size="sm" 
            onclick={clearFilters} 
            class="h-9 px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <X class="h-3 w-3 mr-1" />
            Clear All
          </Button>
        {/if}
      </div>
    </div>
    
    <!-- File Actions -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6" in:smoothFade={{ delay: 150 }}>
      <!-- File Statistics -->
      <div class="flex items-center gap-4">
        <div class="text-sm text-muted-foreground">
          Total: <span class="font-medium">{files.length}</span> files
        </div>
      </div>

      <!-- Refresh Button -->
      <Button
        variant="outline"
        size="sm"
        onclick={loadFiles}
        disabled={loading}
        class="flex items-center gap-2"
      >
        <RefreshCw class="h-4 w-4 {loading ? 'animate-spin' : ''}" />
        {loading ? 'Refreshing...' : 'Refresh'}
      </Button>
    </div>
    
    <!-- File Table -->
    <Card.Root class="shadow-3">
      <div class="overflow-x-auto">
        <Table.Root>
          <Table.Header>
            <Table.Row class="border-b border-blue-200 bg-blue-100/50">
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">
                <!-- Select All Checkbox -->
                <div class="flex items-center">
                  <input 
                    type="checkbox" 
                    class="h-4 w-4 text-primary border-gray-300 rounded focus:ring-primary-500" 
                    on:change={toggleSelectAll}
                    checked={selectedFiles.length === paginatedFiles.length && paginatedFiles.length > 0}
                    indeterminate={selectedFiles.length > 0 && selectedFiles.length < paginatedFiles.length}
                  />
                </div>
              </Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">File Name</Table.Head>
              <Table.Head class="text-xs font-medium text-blue-600 uppercase tracking-wider">Date Created</Table.Head>
              <Table.Head class="min-w-[400px] text-xs font-medium text-blue-600 uppercase tracking-wider">Processing Status</Table.Head>
              <Table.Head class="text-center text-xs font-medium text-blue-600 uppercase tracking-wider">Actions</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body class="bg-white/80 divide-y divide-blue-100">
            {#if loading}
              <Table.Row>
                <Table.Cell colspan="5" class="text-center py-8">
                  <Spinner size="lg" />
                </Table.Cell>
              </Table.Row>
            {:else if paginatedFiles.length === 0}
              <Table.Row>
                <Table.Cell colspan="5" class="text-center py-8 text-muted-foreground">
                  No files found
                </Table.Cell>
              </Table.Row>
            {:else}
              {#each paginatedFiles as file, index (file.id)}
                <Table.Row class="border-b border-blue-100 hover:bg-blue-50/50 transition-colors"  data-file-id={file.id}>
                  <Table.Cell class="py-3">
                    <!-- File Checkbox -->
                    <div class="flex items-center">
                      <input 
                        type="checkbox" 
                        class="h-4 w-4 text-primary border-gray-300 rounded focus:ring-primary-500" 
                        checked={selectedFiles.includes(file.id)}
                        on:change={() => toggleSelect(file.id)}
                      />
                    </div>
                  </Table.Cell>
                  <Table.Cell class="py-3 font-medium">
                    {file.file_name}
                  </Table.Cell>
                  <Table.Cell class="py-3">{formatDateToIST(file.uploaded_at)}</Table.Cell>
                  <Table.Cell class="py-3">
                    <SimpleFileStepper status={file.status} size="sm" />
                  </Table.Cell>
                  <Table.Cell class="py-3 text-center">
                    <div class="flex items-center justify-center space-x-2">
                      <!-- View button: Excel/CSV = dropdown with View Original only; others = full dropdown -->
                      {#if file.file_name.toLowerCase().match(/\.(xlsx?|csv)$/)}
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger 
                            class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-8 w-8 {['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status) ? 'opacity-50 cursor-not-allowed' : ''}"
                            disabled={['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status)}
                          >
                            <Eye class="h-4 w-4" />
                            <span class="sr-only">View</span>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Content 
                            align="end"
                            transition={flyAndScale}
                          >
                            <DropdownMenu.Label>View options</DropdownMenu.Label>
                            <DropdownMenu.Item
                              class="flex items-center"
                              disabled={['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status)}
                              onclick={() => handleViewOriginal(file.id)}
                            >
                              View Original
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
                      {:else}
                        <DropdownMenu.Root>
                          <DropdownMenu.Trigger 
                            class="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-8 w-8 {['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status) ? 'opacity-50 cursor-not-allowed' : ''}"
                            disabled={['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status)}
                          >
                            <Eye class="h-4 w-4" />
                            <span class="sr-only">View</span>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Content 
                            align="end"
                            transition={flyAndScale}
                          >
                            <DropdownMenu.Label>View options</DropdownMenu.Label>
                            <DropdownMenu.Item
                              class="flex items-center"
                              disabled={['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status)}
                              onclick={() => handleViewFormatted(file.id)}
                            >
                              View Formatted
                            </DropdownMenu.Item>
                            <DropdownMenu.Item
                              class="flex items-center"
                              disabled={['PENDING', 'IN_PROGRESS', 'FAILED'].includes(file.status)}
                              onclick={() => handleViewOriginal(file.id)}
                            >
                              View Original
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Root>
                      {/if}

                      <!-- Edit button: hidden for Excel/CSV -->
                      {#if !file.file_name.toLowerCase().match(/\.(xlsx?|csv)$/)}
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          class="h-8 w-8 {['PENDING', 'IN_PROGRESS', 'FAILED', 'COMPLETED', 'POST_REVIEW_PROCESSING'].includes(file.status) ? 'opacity-50 cursor-not-allowed' : ''}"
                          disabled={['PENDING', 'IN_PROGRESS', 'FAILED', 'COMPLETED', 'POST_REVIEW_PROCESSING'].includes(file.status)}
                          onclick={() => !['PENDING', 'IN_PROGRESS', 'FAILED', 'COMPLETED', 'POST_REVIEW_PROCESSING'].includes(file.status) && handleEdit(file.id)}
                        >
                          <Pencil class="h-4 w-4" />
                          <span class="sr-only">Edit</span>
                        </Button>
                      {/if}
                      
                      <!-- Delete button -->
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        class="h-8 w-8 text-red-500"
                        onclick={() => handleDelete(file.id)}
                      >
                        <Trash2 class="h-4 w-4" />
                        <span class="sr-only">Delete</span>
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              {/each}
            {/if}
          </Table.Body>
        </Table.Root>
      </div>
      
      {#if paginatedFiles.length > 0}
        <Card.Footer class="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="text-muted-foreground text-xs order-2 sm:order-1">
            Showing <strong>{(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, filteredFiles.length)}</strong> of <strong>{filteredFiles.length}</strong> files
          </div>

          <div class="flex items-center space-x-2 order-1 sm:order-2">
            <Button 
              variant="outline" 
              size="sm" 
              onclick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              class="disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </Button>
            
            {#each visiblePageNumbers as pageNum}
              {#if pageNum === -1 || pageNum === -2}
                <!-- Ellipsis -->
                <span class="px-2 text-muted-foreground">...</span>
              {:else}
                <Button 
                  variant={currentPage === pageNum ? "default" : "outline"} 
                  size="sm"
                  onclick={() => goToPage(pageNum)}
                  class="min-w-[2rem]"
                >
                  {pageNum}
                </Button>
              {/if}
            {/each}
            
            <Button 
              variant="outline" 
              size="sm" 
              onclick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              class="disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </Button>
          </div>
        </Card.Footer>
      {/if}
    </Card.Root>
  </main>
</div>

<!-- Delete Confirmation Dialog -->
<Modal bind:show={showDeleteDialog} size="sm">
  <div class="p-6">
    <div class="mb-4">
      <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
        Delete File
      </h3>
      <p class="text-sm text-gray-600 dark:text-gray-400">
        Are you sure you want to delete {selectedFileObjects.length} file{selectedFileObjects.length !== 1 ? 's' : ''}? . Once deleted, the chats will no longer work. All related data will be permanently removed.
      </p>
    </div>
    
    {#if selectedFileObjects.length > 0}
      <div 
        class="max-h-40 overflow-y-auto border rounded-lg p-3 bg-blue-50/30 dark:bg-gray-800 my-4"
        in:smoothSlide
      >
        {#each selectedFileObjects as file, index}
          <div 
            class="text-sm py-1 px-2 rounded text-gray-900 dark:text-gray-100"
            in:smoothFade={{ delay: index * 50 }}
          >
            {file.file_name}
          </div>
        {/each}
      </div>
    {/if}

    <div class="flex gap-3 pt-4">
      <Button 
        variant="outline" 
        onclick={handleDeleteCancel} 
        disabled={deleteLoading} 
        class="flex-1"
      >
        Cancel
      </Button>
      <Button 
        variant="destructive" 
        onclick={handleDeleteConfirm} 
        disabled={deleteLoading} 
        class="flex-1"
      >
        {#if deleteLoading}
          <Spinner size="sm" className="mr-2" />
        {/if}
        Delete
      </Button>
    </div>
  </div>
</Modal>