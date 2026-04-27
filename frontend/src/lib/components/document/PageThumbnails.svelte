<script lang="ts">
  import * as Card from '$lib/components/ui/card/index.js';
  import { Skeleton } from '$lib/components/ui/skeleton/index.js';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Separator } from '$lib/components/ui/separator/index.js';
  import { createEventDispatcher, onMount } from 'svelte';
  import { cn } from '$lib/utils';

  const dispatch = createEventDispatcher();

  export let doclingData: any = null;
  export let selectedPage: number = 1;
  export let totalPages: number = 0;
  export let filterItems: string = '';
  export let searchQuery: string = '';
  export let selectedContentTypes: string[] = [];

  let doclingLoaded = false;
  let thumbnailContainer: HTMLDivElement;
  let galleryElement: any = null;
  let galleryId: string;

  // Track previous values to prevent unnecessary re-renders
  let previousFilterItems = filterItems;
  let previousSearchQuery = searchQuery;
  let previousSelectedContentTypes = selectedContentTypes;
  let previousSelectedPage = selectedPage;
  let isInitialGallerySetup = true;
  let gallerySetupInProgress = false;

  // Function to apply content filtering
  function applyContentFiltering() {
    if (!galleryElement || !doclingData) return;
    
    let combinedFilterItems = '';
    
    // Build filter string from selected content types
    if (selectedContentTypes.length > 0) {
      const filterParts: string[] = [];
      
      selectedContentTypes.forEach(type => {
        switch (type) {
          case 'table':
            filterParts.push('#/tables');
            break;
          case 'text':
            filterParts.push('#/texts');
            break;
          case 'image':
            filterParts.push('#/pictures');
            break;
        }
      });
      
      combinedFilterItems = filterParts.join(',');
    }
    
    // Use the existing filterItems if provided, otherwise use content type filters
    const finalFilter = filterItems || combinedFilterItems;
    
    console.log('Applying content filter:', {
      selectedContentTypes,
      filterItems,
      combinedFilterItems,
      finalFilter
    });
    
    if (finalFilter) {
      galleryElement.setAttribute('items', finalFilter);
    } else {
      galleryElement.removeAttribute('items');
    }
    
    // Apply search query filtering if supported by docling
    if (searchQuery && galleryElement.setAttribute) {
      // Note: This may need to be implemented differently based on docling's search capabilities
      galleryElement.setAttribute('search', searchQuery);
    } else if (galleryElement.removeAttribute) {
      galleryElement.removeAttribute('search');
    }
  }

  // Calculate total pages from the correct data structure
  $: actualTotalPages = (() => {
    if (!doclingData) return 0;
    
    // doclingData is now the direct docling_json structure
    if (doclingData.pages && typeof doclingData.pages === 'object') {
      return Object.keys(doclingData.pages).length;
    }
    
    // Fallback: check if there's a nested structure (for backward compatibility)
    if (doclingData.docling_json?.pages) {
      return Object.keys(doclingData.docling_json.pages).length;
    }
    
    // Final fallback to provided totalPages
    return totalPages;
  })();

  // Log total pages for debugging
  $: if (doclingData) {
    console.log('PageThumbnails totalPages calculation:');
    console.log('- Provided totalPages:', totalPages);
    console.log('- Calculated actualTotalPages:', actualTotalPages);
    console.log('- Has doclingData.pages:', !!doclingData.pages);
    console.log('- Has doclingData.docling_json?.pages:', !!doclingData.docling_json?.pages);
    console.log('- doclingData structure:', Object.keys(doclingData || {}));
    if (doclingData.pages) {
      console.log('- Number of pages in doclingData.pages:', Object.keys(doclingData.pages).length);
    }
  }

  // Generate unique gallery ID to avoid conflicts between desktop/mobile
  function generateGalleryId() {
    return `page-gallery-thumbnails`;
  }

  // Load docling components - wait for auto-registration instead of trying to register
  async function loadDoclingComponents() {
    try {
      console.log('Loading docling components in PageThumbnails...');
      
      // Import the module - this may auto-register components
      await import('@docling/docling-components');
      
      // Wait for the components we need to be available
      const maxWait = 5000; // 5 seconds max wait
      const startTime = Date.now();
      
      while (Date.now() - startTime < maxWait) {
        const imgAvailable = customElements.get('docling-img');
        const pageAvailable = customElements.get('docling-img-page');
        const tableAvailable = customElements.get('docling-table');
        const tablePageAvailable = customElements.get('docling-table-page');
        
        // Accept either the image-based viewer OR the table-based viewer
        const viewerReady = (imgAvailable && pageAvailable) || (tableAvailable && tablePageAvailable);
        if (viewerReady) {
          console.log('All required PageThumbnails components are available (image or table viewer)');
          break;
        }
        
        // Wait a bit before checking again
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // Check if we have what we need
      const hasImg = !!customElements.get('docling-img') && !!customElements.get('docling-img-page');
      const hasTable = !!customElements.get('docling-table') && !!customElements.get('docling-table-page');
      if (!hasImg && !hasTable) {
        throw new Error('Required docling components are not available (need img or table viewer)');
      }
      
      console.log('PageThumbnails components ready');
      doclingLoaded = true;
      // DON'T call setupGallery() here - let reactive statements handle it
    } catch (error) {
      console.error('Error loading docling components in PageThumbnails:', error);
    }
  }

  // Setup gallery - exactly like the working version
  export function setupGallery() {
    if (!doclingData || !doclingLoaded) {
      console.log('Setup gallery skipped - doclingData:', !!doclingData, 'doclingLoaded:', doclingLoaded);
      return;
    }
    
    console.log('Setting up gallery with doclingData:', doclingData);
    console.log('DoclingData structure check:');
    console.log('- Has pages:', !!doclingData.pages);
    console.log('- Has body:', !!doclingData.body);
    console.log('- Has pictures:', !!doclingData.pictures);
    console.log('- Data keys:', Object.keys(doclingData));
    
    // Check if this is the full document structure or just the pages
    let dataToUse = doclingData;
    
    // doclingData should now be the direct docling_json structure
    if (doclingData.body) {
      console.log('Using direct body structure');
      dataToUse = doclingData;
    } else if (doclingData.docling_json?.body) {
      console.log('Using nested docling_json.body structure (fallback)');
      dataToUse = doclingData.docling_json;
    } else if (doclingData.docling_json) {
      console.log('Using nested docling_json structure (fallback)');
      dataToUse = doclingData.docling_json;
    } else {
      console.log('Using docling data as-is');
      dataToUse = doclingData;
    }
    
    console.log('Data to use for gallery:', dataToUse);
    console.log('Gallery data has pages:', !!dataToUse.pages);
    console.log('Gallery data has body:', !!dataToUse.body);
    if (dataToUse.body && dataToUse.body.pages) {
      console.log('Pages found in body:', Object.keys(dataToUse.body.pages).length);
    }
    
    // Wait for DOM element to be available
    const attemptSetup = (retryCount = 0) => {
      const maxRetries = 10;
      
      galleryElement = document.querySelector(`#${galleryId}`) as any;
      console.log(`Gallery setup attempt ${retryCount + 1}: element found:`, !!galleryElement);
      console.log('Gallery element ID:', galleryId);
      
      if (galleryElement) {
        try {
          console.log('Setting gallery src to dataToUse...');
          galleryElement.src = dataToUse;
          
          // Add some basic attributes that might help with rendering
          galleryElement.setAttribute('pagenumbers', 'false');
          galleryElement.setAttribute('backdrop', 'false');
          galleryElement.setAttribute('trim', 'pages');
          
          // Apply content filtering
          applyContentFiltering();
          
          // Wait for docling to render, then add badges and handlers
          setTimeout(() => {
            console.log('Checking for rendered pages...');
            if (galleryElement.shadowRoot) {
              const pages = galleryElement.shadowRoot.querySelectorAll('[part="page"]');
              console.log(`Found ${pages.length} rendered pages in gallery`);
              if (pages.length > 0) {
                addPageBadgesAndHandlers();
                updatePageSelection();
                console.log('Gallery setup complete');
              } else {
                console.warn('No pages rendered in gallery - trying alternative selectors');
                const altPages = galleryElement.shadowRoot.querySelectorAll('div, img, canvas');
                console.log(`Found ${altPages.length} alternative elements in gallery shadow DOM`);
              }
            } else {
              console.warn('Gallery shadow root not available');
            }
          }, 2000);
          
        } catch (e) {
          console.error('Error setting up gallery:', e);
        }
      } else if (retryCount < maxRetries) {
        console.log(`Gallery element not found, retrying in 200ms (${retryCount + 1}/${maxRetries})`);
        setTimeout(() => attemptSetup(retryCount + 1), 200);
      } else {
        console.error('Gallery element not found after max retries with ID:', galleryId);
        // Try to find any docling-img elements as fallback
        const allDoclingImgs = document.querySelectorAll('docling-img');
        console.log('All docling-img elements found:', allDoclingImgs.length);
        allDoclingImgs.forEach((el, i) => {
          console.log(`  ${i}: ID = ${el.id}, class = ${el.className}`);
        });
      }
    };
    
    // Start the setup attempt
    setTimeout(() => attemptSetup(), 100);
  }

  // Add badges and click handlers directly to docling pages
  function addPageBadgesAndHandlers() {
    if (!galleryElement?.shadowRoot) return;
    
    const pageElements = galleryElement.shadowRoot.querySelectorAll('[part="page"]');
    
    pageElements.forEach((pageEl: any, index: number) => {
      const pageNum = index + 1;
      
      // Make page clickable
      pageEl.style.cursor = 'pointer';
      pageEl.style.position = 'relative';
      
      // Remove existing badge containers to avoid duplicates
      const existingBadges = pageEl.querySelectorAll('.custom-badge-container');
      existingBadges.forEach((badge: any) => badge.remove());
      
      // Create badge container
      const badgeContainer = document.createElement('div');
      badgeContainer.className = 'custom-badge-container';
      badgeContainer.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: none;
        z-index: 10;
      `;
      
      // Add content type badges (bottom-left)
      const contentTypes = getPageContentTypes(pageNum);
      if (contentTypes && contentTypes.length > 0) {
        const contentBadgeContainer = document.createElement('div');
        contentBadgeContainer.className = 'content-badge-container';
        contentBadgeContainer.style.cssText = `
          position: absolute;
          bottom: 8px;
          left: 8px;
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
          max-width: calc(100% - 60px);
          z-index: 10;
        `;
        
        // Create simple badge elements instead of docling-content-tag
        contentTypes.forEach(({ type, count }) => {
          const badge = document.createElement('div');
          badge.textContent = `${type} ${count}`;
          badge.style.cssText = `
            background-color: ${getBadgeColor(type)};
            color: white;
            font-size: 10px;
            font-weight: 500;
            padding: 2px 6px;
            border-radius: 4px;
            box-shadow: 0 1px 2px rgba(0,0,0,0.1);
            pointer-events: auto;
            cursor: pointer;
            margin: 1px;
          `;
          
          badge.addEventListener('click', (e) => {
            e.stopPropagation();
            dispatch('filterByType', { type });
          });
          
          contentBadgeContainer.appendChild(badge);
        });
        
        badgeContainer.appendChild(contentBadgeContainer);
      }

      // Add tags for this page (bottom-right)
      if (doclingData && doclingData.tags) {
        const pageTags = doclingData.tags.filter((t: any) => t.page_no === pageNum);
        if (pageTags.length > 0) {
          const tagBadgeContainer = document.createElement('div');
          tagBadgeContainer.className = 'tag-badge-container';
          tagBadgeContainer.style.cssText = `
            position: absolute;
            bottom: 8px;
            right: 8px;
            display: flex;
            gap: 4px;
            flex-wrap: wrap;
            z-index: 10;
          `;
          pageTags.forEach((tagObj: any) => {
            const tagBadge = document.createElement('div');
            tagBadge.textContent = tagObj.tag || tagObj.name || tagObj.label || 'Tag';
            tagBadge.style.cssText = `
              background-color: #2563eb;
              color: white;
              font-size: 10px;
              font-weight: 500;
              padding: 2px 6px;
              border-radius: 3px;
              box-shadow: 0 1px 2px rgba(0,0,0,0.1);
            `;
            tagBadgeContainer.appendChild(tagBadge);
          });
          badgeContainer.appendChild(tagBadgeContainer);
        }
      }

      pageEl.appendChild(badgeContainer);
      
      // Add click handlers
      const handlePageClick = (e: Event) => {
        e.stopPropagation();
        selectedPage = pageNum;
        dispatch('pageSelect', { pageNumber: pageNum });
        updatePageSelection();
      };
      
      pageEl.addEventListener('click', handlePageClick);
    });
  }

  // Handle scroll sync from main viewer - simplified and optimized
  export function syncToPage(pageNum: number) {
    selectedPage = pageNum;
    updatePageSelection();
    
    if (!galleryElement?.shadowRoot || !thumbnailContainer) return;
    
    const pageElements = galleryElement.shadowRoot.querySelectorAll('[part="page"]');
    const targetPage = pageElements[pageNum - 1];
    
    if (targetPage) {
      // Get scroll position relative to container
      const containerRect = thumbnailContainer.getBoundingClientRect();
      const pageRect = targetPage.getBoundingClientRect();
      
      // Only scroll if page is not visible
      const isVisible = pageRect.top >= containerRect.top && 
                       pageRect.bottom <= containerRect.bottom;
      
      if (!isVisible) {
        const scrollTop = thumbnailContainer.scrollTop + 
                         pageRect.top - containerRect.top - 
                         (containerRect.height / 2) + (pageRect.height / 2);
        
        thumbnailContainer.scrollTo({
          top: Math.max(0, scrollTop),
          behavior: 'smooth'
        });
      }
    }
  }

  // Update page selection styling - simplified
  function updatePageSelection() {
    if (!galleryElement?.shadowRoot) return;
    
    const pageElements = galleryElement.shadowRoot.querySelectorAll('[part="page"]');
    
    pageElements.forEach((pageEl: any, index: number) => {
      const pageNum = index + 1;
      const isSelected = selectedPage === pageNum;
      
      // Update page styling
      if (isSelected) {
        pageEl.style.border = '3px solid #2563eb';
        pageEl.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.2)';
        pageEl.style.backgroundColor = 'rgba(37, 99, 235, 0.05)';
      } else {
        pageEl.style.border = '1px solid #e5e7eb';
        pageEl.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.1)';
        pageEl.style.backgroundColor = '#ffffff';
      }
      
      pageEl.style.transition = 'all 0.2s ease-in-out';
      pageEl.style.borderRadius = '8px';
    });
  }

  // Get content types for badges
  function getPageContentTypes(pageNum: number): Array<{type: string, count: number}> {
    if (!doclingData) return [];
    
    const contentCounts = {
      images: 0,
      tables: 0,
      headers: 0,
      lists: 0
    };
    
    // Count images/pictures
    if (doclingData.pictures?.length > 0) {
      doclingData.pictures.forEach((pic: any) => {
        if (pic.prov?.some((p: any) => p.page_no === pageNum)) {
          contentCounts.images++;
        }
      });
    }
    
    // Count tables
    if (doclingData.tables?.length > 0) {
      doclingData.tables.forEach((table: any) => {
        if (table.prov?.some((p: any) => p.page_no === pageNum)) {
          contentCounts.tables++;
        }
      });
    }

    // Count text elements by type
    if (doclingData.texts?.length > 0) {
      doclingData.texts.forEach((textItem: any) => {
        if (textItem.prov?.some((p: any) => p.page_no === pageNum)) {
          if (textItem.label === 'section_header' || textItem.label === 'title') {
            contentCounts.headers++;
          } else if (textItem.label === 'list_item' || textItem.label === 'list') {
            contentCounts.lists++;
          }
        }
      });
    }

    // Count groups (often lists)
    if (doclingData.groups?.length > 0) {
      doclingData.groups.forEach((group: any) => {
        if (group.prov?.some((p: any) => p.page_no === pageNum)) {
          if (group.label === 'list' || group.name === 'list') {
            contentCounts.lists++;
          }
        }
      });
    }
    
    const result: Array<{type: string, count: number}> = [];
    
    if (contentCounts.tables > 0) {
      result.push({type: 'Tables', count: contentCounts.tables});
    }
    if (contentCounts.images > 0) {
      result.push({type: 'Images', count: contentCounts.images});
    }
    if (contentCounts.headers > 0) {
      result.push({type: 'Headers', count: contentCounts.headers});
    }
    if (contentCounts.lists > 0) {
      result.push({type: 'Lists', count: contentCounts.lists});
    }
    
    return result.slice(0, 3);
  }

  // Get badge colors
  function getBadgeColor(type: string): string {
    const colors: Record<string, string> = {
      'Tables': '#2563eb',
      'Images': '#7c3aed',
      'Headers': '#dc2626',
      'Lists': '#ea580c'
    };
    return colors[type] || '#6b7280';
  }

  // Only setup gallery once on initial load, then only when filterItems actually changes
  $: if (doclingData && doclingLoaded && isInitialGallerySetup && !gallerySetupInProgress) {
    console.log('Initial gallery setup triggered');
    isInitialGallerySetup = false;
    gallerySetupInProgress = true;
    setTimeout(() => {
      setupGallery();
      gallerySetupInProgress = false;
    }, 100);
  }

  // Only re-setup gallery when filterItems actually changes (not just when it's defined)
  $: if (doclingLoaded && !isInitialGallerySetup && filterItems !== previousFilterItems && !gallerySetupInProgress) {
    console.log('Filter changed - re-setting up gallery. From:', previousFilterItems, 'To:', filterItems);
    previousFilterItems = filterItems;
    gallerySetupInProgress = true;
    setTimeout(() => {
      setupGallery();
      gallerySetupInProgress = false;
    }, 100);
  }

  // Handle content type filter changes
  $: if (doclingLoaded && !isInitialGallerySetup && 
    (JSON.stringify(selectedContentTypes) !== JSON.stringify(previousSelectedContentTypes)) && 
    !gallerySetupInProgress) {
    console.log('Content types changed - applying filter. From:', previousSelectedContentTypes, 'To:', selectedContentTypes);
    previousSelectedContentTypes = [...selectedContentTypes];
    applyContentFiltering();
  }

  // Handle search query changes
  $: if (doclingLoaded && !isInitialGallerySetup && searchQuery !== previousSearchQuery && !gallerySetupInProgress) {
    console.log('Search query changed - applying filter. From:', previousSearchQuery, 'To:', searchQuery);
    previousSearchQuery = searchQuery;
    applyContentFiltering();
  }

  // Only update page selection when selectedPage actually changes
  $: if (doclingLoaded && selectedPage !== previousSelectedPage && galleryElement) {
    console.log('Selected page changed from', previousSelectedPage, 'to', selectedPage);
    previousSelectedPage = selectedPage;
    updatePageSelection();
  }

  onMount(() => {
    galleryId = generateGalleryId();
    loadDoclingComponents();
  });
</script>

<Card.Root class="h-full flex flex-col border-0 shadow-none">
  <Card.Content class="flex-1 p-0 overflow-hidden">
    <div class="h-full overflow-y-auto overflow-x-hidden px-1 sm:px-2 md:px-2 lg:px-2 xl:px-2 relative" bind:this={thumbnailContainer}>
      {#if doclingLoaded && doclingData && actualTotalPages > 0}
        <!-- Simplified Docling Gallery -->
        <div class="space-y-2 relative py-2">
          <docling-img 
            id={galleryId}
            class="page-gallery-enhanced"
            pagenumbers="false"
            backdrop="false"
            trim="pages"
            contenttags
          ></docling-img>
        </div>
      {:else if !doclingLoaded}
        <!-- Loading Skeletons -->
        <div class="space-y-3 py-4">
          {#each Array(actualTotalPages || totalPages || 5) as _}
            <Skeleton class="h-40 w-full rounded-lg" />
          {/each}
        </div>
      {:else if !doclingData}
        <!-- No data state -->
        <div class="flex items-center justify-center h-32 text-muted-foreground">
          <div class="text-center">
            <p class="text-sm">No document data available</p>
            <p class="text-xs mt-1">Please wait for the document to load</p>
          </div>
        </div>
      {:else if actualTotalPages === 0}
        <!-- No pages state -->
        <div class="flex items-center justify-center h-32 text-muted-foreground">
          <div class="text-center">
            <p class="text-sm">No pages found in document</p>
            <p class="text-xs mt-1">Document may be empty or still processing</p>
          </div>
        </div>
      {:else}
        <!-- Fallback state -->
        <div class="flex items-center justify-center h-32 text-muted-foreground">
          <div class="text-center">
            <p class="text-sm">Loading document pages...</p>
            <p class="text-xs mt-1">doclingLoaded: {doclingLoaded}, actualTotalPages: {actualTotalPages}, totalPages: {totalPages}</p>
          </div>
        </div>
      {/if}
    </div>
  </Card.Content>
</Card.Root>

<style>
  :global(.page-gallery-enhanced) {
    display: flex !important;
    flex-direction: column !important;
    gap: 12px !important;
    width: 100% !important;
    overflow: visible !important;
  }
  
  :global(.page-gallery-enhanced::part(page)) {
    width: 100% !important;
    max-width: 180px !important;
    height: auto !important;
    min-height: 120px !important;
    display: block !important;
    overflow: visible !important;
    margin: 0 auto !important;
    cursor: pointer !important;
    transition: all 0.2s ease-in-out !important;
    border-radius: 8px !important;
    position: relative !important;
  }
  
  :global(.page-gallery-enhanced::part(page):hover) {
    transform: translateY(-2px) !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
  }
  
  /* Hide default docling page numbers */
  :global(.page-gallery-enhanced::part(page-number-top)),
  :global(.page-gallery-enhanced::part(page-number-bottom)) {
    display: none !important;
  }
</style>