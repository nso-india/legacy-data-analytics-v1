<script lang="ts">
  import * as Card from '$lib/components/ui/card/index.js';
  import { Input } from '$lib/components/ui/input/index.js';

  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Label } from '$lib/components/ui/label/index.js';
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
  import Search from 'lucide-svelte/icons/search';
  import ListFilter from 'lucide-svelte/icons/list-filter';
  import Settings from 'lucide-svelte/icons/settings';
  import { Checkbox } from '$lib/components/ui/checkbox/index.js';
  import * as Select from '$lib/components/ui/select/index.js';
  import { Separator } from '$lib/components/ui/separator/index.js';
  import { createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher();

  export let filterItems: string = '';
  export let searchQuery: string = '';
  export let selectedContentTypes: string[] = ['table']; // Default to table selected
  export const doclingData: any = null;
  
  // Filter state
  let pageRangeStart: string = '';
  let pageRangeEnd: string = '';
  let selectedFilter = { value: '', label: 'All content' }; // Add missing selectedFilter variable

  // Display options
  export let showPageNumbers: boolean = true;
  export let hideBackdrop: boolean = false;
  export let noTrim: boolean = false;
  export let tooltips: boolean = true;

  const contentTypes = [
    { value: 'table', label: 'Tables', doclingRef: '#/tables' },
    { value: 'text', label: 'Text', doclingRef: '#/texts' },
    { value: 'image', label: 'Images', doclingRef: '#/pictures' }
  ];

  const filterOptions = [
    { value: '', label: 'All content' },
    { value: '#/tables', label: 'Tables only' },
    { value: '#/texts', label: 'Text only' },
    { value: '#/pictures', label: 'Images only' }
  ];

  function handleOptionChange() {
    // Convert selectedContentTypes to combined filter string for docling
    let newFilterItems = '';
    
    if (selectedContentTypes.length > 0) {
      // Create combined filter for multiple content types
      const filterParts: string[] = [];
      
      selectedContentTypes.forEach(type => {
        const contentType = contentTypes.find(ct => ct.value === type);
        if (contentType) {
          filterParts.push(contentType.doclingRef);
        }
      });
      
      // Combine multiple filters with comma (docling supports this)
      newFilterItems = filterParts.join(',');
    }
    
    filterItems = newFilterItems;
    
    dispatch('optionsChanged', {
      filterItems: newFilterItems,
      searchQuery,
      selectedContentTypes,
      pageRangeStart,
      pageRangeEnd,
      showPageNumbers,
      hideBackdrop,
      noTrim,
      tooltips
    });
  }

  function toggleContentType(type: string) {
    console.log('Toggle content type:', type, 'Current selection:', selectedContentTypes);
    if (selectedContentTypes.includes(type)) {
      selectedContentTypes = selectedContentTypes.filter(t => t !== type);
    } else {
      selectedContentTypes = [...selectedContentTypes, type];
    }
    console.log('New selection:', selectedContentTypes);
    handleOptionChange();
  }

  function clearAllFilters() {
    selectedContentTypes = [];
    pageRangeStart = '';
    pageRangeEnd = '';
    searchQuery = '';
    filterItems = '';
    handleOptionChange();
  }

  function handleSearchChange() {
    handleOptionChange();
  }

  // Check if any filters are active
  $: hasActiveFilters = selectedContentTypes.length > 0 || pageRangeStart || pageRangeEnd || filterItems || searchQuery;
  
  // Debug reactive statements
  $: console.log('selectedContentTypes changed:', selectedContentTypes);
  $: console.log('hasActiveFilters:', hasActiveFilters);
</script>

<Card.Root class="border-0 shadow-none">
  <Card.Header class="pb-2 px-2 pt-2">
    <Card.Title class="text-xl font-semibold">
      Document Pages
    </Card.Title>
  </Card.Header>
  
  <Card.Content class="space-y-4 p-0">
    <!-- Search and Filter Row -->
    <div class="flex gap-2 w-full">
      <!-- Search Bar -->
      <div class="flex-1 min-w-0 relative">
        <Search class="absolute left-2.5 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search pages..."
          bind:value={searchQuery}
          on:input={handleSearchChange}
          class="pl-8 h-9 text-sm w-full"
        />
      </div>
      
      <!-- Filter Icon Button -->
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <button 
            class="relative h-9 w-9 p-0 flex-shrink-0 border-input bg-background hover:bg-accent hover:text-accent-foreground border ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
            aria-label="Filter options">
            <ListFilter class="h-4 w-4" />
            {#if hasActiveFilters}
              <div class="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 bg-primary rounded-full"></div>
            {/if}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content 
          class="w-72 z-50"
          side="bottom"
          align="end"
          sideOffset={8}
          avoidCollisions={true}
        >
          <div class="p-4 space-y-4">
            <!-- Clear all button (no header) -->
            {#if hasActiveFilters}
              <div class="flex justify-end">
                 <button 
                  class="h-7 px-3 text-xs bg-transparent text-muted-foreground hover:text-foreground ring-offset-background focus-visible:ring-ring inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" 
                  on:click={clearAllFilters}
                >
                  Clear all
                </button>
              </div>
            {/if}
            
            <!-- Content Type Section -->
            <div class="space-y-2">
              <Label class="text-sm font-medium">Content type</Label>
              <div class="flex flex-wrap gap-2">
                {#each contentTypes as type}
                  <button
                    type="button"
                    class="inline-flex select-none items-center rounded-full border font-semibold text-xs px-3 py-1.5 cursor-pointer transition-colors
                      {selectedContentTypes.includes(type.value) 
                        ? 'bg-primary text-primary-foreground border-primary' 
                        : 'border-input bg-background text-foreground hover:bg-accent hover:text-accent-foreground'}"
                    on:click={() => toggleContentType(type.value)}
                  >
                    {type.label}
                  </button>
                {/each}
              </div>
            </div>
            
            <!-- Page Range Section -->
            <div class="space-y-2">
              <Label class="text-sm font-medium">Page range</Label>
              <div class="flex gap-2">
                <Input
                  type="number"
                  placeholder="1"
                  bind:value={pageRangeStart}
                  on:input={handleOptionChange}
                  class="flex-1 rounded-md h-8 text-sm"
                  min="1"
                />
                <Input
                  type="number"
                  placeholder="100"
                  bind:value={pageRangeEnd}
                  on:input={handleOptionChange}
                  class="flex-1 rounded-md h-8 text-sm"
                  min="1"
                />
              </div>
            </div>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>

    <!-- Active Filters Display -->
    {#if hasActiveFilters}
      <div class="flex flex-wrap gap-1 px-2">
        {#each selectedContentTypes as type}
          {@const contentType = contentTypes.find(ct => ct.value === type)}
          {#if contentType}
            <Badge variant="secondary" class="text-xs py-0.5 px-2">
              {contentType.label}
              <button
                class="ml-1 hover:bg-muted-foreground/20 rounded-full p-0.5"
                on:click={() => toggleContentType(type)}
              >
                ×
              </button>
            </Badge>
          {/if}
        {/each}
        {#if pageRangeStart || pageRangeEnd}
          <Badge variant="secondary" class="text-xs py-0.5 px-2">
            Pages {pageRangeStart || '1'}-{pageRangeEnd || 'end'}
            <button
              class="ml-1 hover:bg-muted-foreground/20 rounded-full p-0.5"
              on:click={() => { pageRangeStart = ''; pageRangeEnd = ''; handleOptionChange(); }}
            >
              ×
            </button>
          </Badge>
        {/if}
      </div>
    {/if}
  </Card.Content>
</Card.Root>