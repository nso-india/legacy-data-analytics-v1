<script lang="ts">
   import * as Card from '$lib/components/ui/card/index.js';
   import { Skeleton } from '$lib/components/ui/skeleton/index.js';
   import { Alert, AlertDescription } from '$lib/components/ui/alert/index.js';
   import { Button } from '$lib/components/ui/button/index.js';
   import { Input } from '$lib/components/ui/input/index.js';
   import * as Table from '$lib/components/ui/table/index.js';
   import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
   import { createEventDispatcher, onMount, onDestroy } from 'svelte';
   import AlertCircle from 'lucide-svelte/icons/alert-circle';
   import ArrowUp from 'lucide-svelte/icons/arrow-up';
   import ArrowDown from 'lucide-svelte/icons/arrow-down';
   import ArrowLeft from 'lucide-svelte/icons/arrow-left';
   import ArrowRight from 'lucide-svelte/icons/arrow-right';
   import Trash2 from 'lucide-svelte/icons/trash-2';
   import Maximize from 'lucide-svelte/icons/maximize';
   import Minimize from 'lucide-svelte/icons/minimize';
   import Pencil from 'lucide-svelte/icons/pencil';
   import Info from 'lucide-svelte/icons/info';
   import { tick } from 'svelte';
   import { toast } from 'svelte-sonner';
    const dispatch = createEventDispatcher();
    export let doclingData: any = null;
   export let selectedPage: number = 1;
   export let showPageNumbers: boolean = true;
   export let hideBackdrop: boolean = false;
   export let noTrim: boolean = false;
   export let tooltips: boolean = true;
   export let filterItems: string = '';
   export let searchQuery: string = '';
   export let selectedContentTypes: string[] = [];
   export let isEditMode: boolean = false;
   export let onDocumentUpdate: ((targetRef: string, newData: any) => void) | null = null;
   export let onUpdateSuccess: ((response: any) => void) | null = null; // New prop for WebSocket success callback
   export let isMergeMode: boolean = false;
   export let onTableClick: ((itemRef: string, itemType: string) => void) | null = null;
   export let saving = false;
   export let captionMappings: any = {}; // Caption mappings from API
   let doclingLoaded = false;
   let error = '';
   let scrollSyncInProgress = false;
   let selectedItem: any = null;
   let showModal = false;
   let editedContent = '';
   let currentItemRef = '';
   let modifiedCells: Set<string> = new Set(); // Track which cells were actually modified
   let originalCellValues: Map<string, string> = new Map(); // Store original cell values
   let originalEditContent = ''; // Store original content for comparison
   let gridVersion = 0; // Increment this to force grid re-render
   // When true the viewer will prefer the table-based viewer (for spreadsheets without page images)
   let preferTableViewer = false;
   
   // Caption editing state
   let editingCaption = false;
   let editedCaption = '';
   let originalCaption = '';
   let currentTableName = '';
   let savingCaption = false;
   let savingCaptionToastId: string | number | null = null;

   // Reactive statement to log grid version changes
   $: if (gridVersion > 0) {
   }

   // Reactive statement to track selectedItem changes
   $: if (selectedItem?.data?.grid) {
     console.log('🔧 MainViewer: selectedItem updated with grid:', {
       rows: selectedItem.data.num_rows,
       cols: selectedItem.data.num_cols,
       gridLength: selectedItem.data.grid.length,
       gridVersion
     });
   }

   // Force reactivity when selectedItem changes - ensure it's always an array
   $: tableGrid = selectedItem?.data?.grid || [];

   let showDeleteRowConfirm = false;
   let showDeleteColumnConfirm = false;
   let rowToDelete: number | null = null;
   let colToDelete: number | null = null;
   let isFullscreen = false;

   $: currentTableCaption = (() => {
     if (!selectedItem || selectedItem.label !== 'table') {
       return '';
     }
     
     // Extract all possible identifiers
     const tableRef = currentItemRef || selectedItem.self_ref;
     const tableName = selectedItem?.data?.table_name || selectedItem?.table_name;;
     
     let tableFromDocling = null;
     if (tableRef && doclingData?.tables) {
       tableFromDocling = doclingData.tables.find((t: any) => t.self_ref === tableRef);
       if (tableFromDocling) {
         console.log('📝 Table from docling:', {
           self_ref: tableFromDocling.self_ref,
           table_name: tableFromDocling.table_name,
           caption_text: tableFromDocling.caption_text,
           has_caption_text_field: 'caption_text' in tableFromDocling,
           has_captions_array: 'captions' in tableFromDocling,
           captions: tableFromDocling.captions
         });
       }
     } else {
       console.log('Cannot find table - tableRef:', tableRef, 'has doclingData.tables:', !!doclingData?.tables);
     }

     // Priority order: selectedItem.data.caption_text > selectedItem.caption_text > tableFromDocling.caption_text > captions array reference
     if (selectedItem?.data?.caption_text) {
       return selectedItem.data.caption_text;
     }
     
     if (selectedItem?.caption_text) {
       return selectedItem.caption_text;
     }
     
     if (tableFromDocling?.caption_text) {
       console.log('📝 Using caption_text from docling table:', tableFromDocling.caption_text);
       return tableFromDocling.caption_text;
     }
     
     // Check if there's a captions array reference
     if (tableFromDocling?.captions && Array.isArray(tableFromDocling.captions) && tableFromDocling.captions[0]) {
       const captionRef = tableFromDocling.captions[0].$ref;
       if (captionRef) {
         const captionText = getCaptionFromRef(captionRef);
         if (captionText) {
           console.log('📝 Using caption from reference:', captionRef, '->', captionText);
           return captionText;
         }
       }
     }
     
     return '';
   })();

   // Reactive variable to check if changes have been made
   $: hasChanges = (() => {
     // For tables, check if any cells were modified
     if (selectedItem?.label === 'table' && tableGrid) {
       return modifiedCells.size > 0;
     }
     // For text content, check if edited content differs from original
     return editedContent !== originalEditContent;
   })();

   // Simple modal functions
   function closeModal() {
     console.log('🔧 closeModal: Clearing modified cells, previous count:', modifiedCells.size);
     showModal = false;
     selectedItem = null;
     editedContent = '';
     originalEditContent = ''; // Reset original content
     modifiedCells.clear(); // Clear modified cells tracking
     originalCellValues.clear(); // Clear original cell values
   }


   function cancelEdit() {
     closeModal();
   }

   // Helper function to get caption text from a reference
   function getCaptionFromRef(ref: string): string {
     if (!ref || !doclingData) {
       console.log('📝 getCaptionFromRef: Missing data', {hasRef: !!ref, hasDoclingData: !!doclingData});
       return '';
     }
     
     try {
       // ref format: "#/texts/1"
       const parts = ref.replace('#/', '').split('/');
       // Access texts from the correct location: doclingData.docling_json.texts or doclingData.texts
       const textsArray = doclingData.docling_json?.texts || doclingData.texts;
       console.log('📝 getCaptionFromRef: Parsed ref', {ref, parts, hasTextsArray: !!textsArray, textsLength: textsArray?.length});
       
       if (parts[0] === 'texts' && parts[1]) {
         const index = parseInt(parts[1]);
         
         const textItem = textsArray?.[index];
         
         return textItem?.text || textItem?.orig || '';
       }
     } catch (e) {
       console.error('Error getting caption from ref:', e);
     }
     return '';
   }

   // Caption editing functions
   function startEditCaption() {
     if (selectedItem?.label === 'table') {
       // Get table name from multiple possible locations
       currentTableName = selectedItem?.data?.table_name || selectedItem?.table_name || '';
       
       // Use the reactive currentTableCaption which already handles all sources
       originalCaption = currentTableCaption;
       editedCaption = originalCaption;
       editingCaption = true;
     }
   }

   function cancelCaptionEdit() {
     editingCaption = false;
     editedCaption = '';
     originalCaption = '';
     currentTableName = '';
     savingCaption = false;
     if (savingCaptionToastId) {
       toast.dismiss(savingCaptionToastId);
       savingCaptionToastId = null;
     }
   }

   function saveCaptionEdit() {
     
     if (!onDocumentUpdate) {
       return;
     }
     
     if (!currentItemRef) {;
       return;
     }
     
     if (onDocumentUpdate && currentItemRef) {
       // Set saving state
       savingCaption = true;
       savingCaptionToastId = toast.info('Saving caption...');

       // Check if table has a native caption reference
       const nativeCaptionRef = selectedItem?.captions?.[0]?.$ref;
       let captionRef;
       
       
       if (nativeCaptionRef) {
         // Update the existing caption text item (e.g., #/texts/1/text)
         captionRef = nativeCaptionRef + '/text';
       } else {
         // Fallback: store at table level as caption_text
         captionRef = currentItemRef + '/caption_text';
       }
       
       const message = {
         type: 'update',
         target_ref: captionRef,
         new_data: editedCaption,
         is_caption_update: true,
         table_ref: currentItemRef
       };

       console.log('🔧 Sending caption update message:', message);
       
       try {
         onDocumentUpdate(captionRef, message);
       } catch (error) {
         savingCaption = false;
         toast.error('Failed to send update');
         return;
       }
       
       // Update local caption mappings optimistically
       if (currentTableName && captionMappings[currentTableName]) {
         captionMappings[currentTableName].caption_text = editedCaption;
       }
       
       // Update the selectedItem directly for immediate UI feedback
       if (selectedItem) {
         if (selectedItem.data) {
           selectedItem.data.caption_text = editedCaption;
         } else {
           selectedItem.caption_text = editedCaption;
         }
         // Force reactivity
         selectedItem = selectedItem;
       }
       
       // IMPORTANT: Also update the main doclingData source
       if (doclingData?.tables && currentItemRef) {
         const tableRef = currentItemRef;
         const tableInDocling = doclingData.tables.find((t: any) => t.self_ref === tableRef);
         if (tableInDocling) {
           tableInDocling.caption_text = editedCaption;
           // Force doclingData reactivity
           doclingData = { ...doclingData };
           console.log('📝 Updated caption in doclingData for table:', tableRef);
         }
       }
       
       // Exit edit mode immediately after sending update (optimistic UX)
       editingCaption = false;
       originalCaption = editedCaption; // Update original to new value
     } else {
       console.error('Cannot save caption: missing onDocumentUpdate or currentItemRef', {
         hasOnDocumentUpdate: !!onDocumentUpdate,
         currentItemRef
       });
       toast.error('Failed to save caption');
     }
   }


   function saveEdit() {
     // Save the changes and close modal
     if (onDocumentUpdate && currentItemRef) {

       if (selectedItem?.label === 'table' && selectedItem?.data?.grid) {
         // For table edits, only send updates for cells that were actually modified
         if (modifiedCells.size > 0) {
          
           // Send updates only for modified cells
           modifiedCells.forEach(cellKey => {
             const [rowIndex, colIndex] = cellKey.split(',').map(Number);
            
             if (!isNaN(rowIndex) && !isNaN(colIndex) &&
                 selectedItem.data.grid[rowIndex] &&
                 selectedItem.data.grid[rowIndex][colIndex]) {
              
               // Construct cell-specific reference
               const basePath = currentItemRef.replace('#/', '').split('/')[0]; // e.g., "tables"
               const tableIndex = currentItemRef.replace('#/', '').split('/')[1]; // e.g., "0"
               const cellRef = `#/${basePath}/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
               const cellText = selectedItem.data.grid[rowIndex][colIndex].text;
              
               // Send the update with proper format for backend
               const message = {
                 type: 'update',
                 target_ref: cellRef,
                 new_data: cellText
               };
               
               onDocumentUpdate(cellRef, message);
             }
           });
          
           
         } else if (currentItemRef.includes('/grid/') && currentItemRef.endsWith('/text')) {
           // This is a direct cell-specific edit (not from table modal)
           const pathParts = currentItemRef.replace('#/', '').split('/');
           const rowIndex = parseInt(pathParts[pathParts.length - 3]);
           const colIndex = parseInt(pathParts[pathParts.length - 2]);
          
           if (!isNaN(rowIndex) && !isNaN(colIndex) &&
               selectedItem.data.grid[rowIndex] &&
               selectedItem.data.grid[rowIndex][colIndex]) {
             const cellText = selectedItem.data.grid[rowIndex][colIndex].text;
             const message = {
               type: 'update',
               target_ref: currentItemRef,
               new_data: cellText
             };
             
             onDocumentUpdate(currentItemRef, message);
             
           }
         } else {
           console.log('🔧 MainViewer: No cells were modified, skipping table update');
         }
       } else {
         // For text items, send the text update
         if (editedContent !== selectedItem?.text) {
           console.log('🔧 MainViewer: Sending text item update:', {
             currentItemRef,
             newText: editedContent
           });
           
           // Send the update with proper format for backend
           const message = {
             type: 'update',
             target_ref: currentItemRef,
             new_data: { text: editedContent }
           };
           
           onDocumentUpdate(currentItemRef, message);
           
         } else {
           console.log('🔧 MainViewer: No text changes to save');
         }
       }
     }
   }


   // Handle WebSocket success response
   export function handleUpdateSuccess(response: any) {
     if (response?.success && response?.message) {
       toast.success(response.message);
     } else if (response?.success) {
       toast.success('Update processed successfully');
     }
   }

   // Handle any WebSocket message response 
   export async function handleWebSocketResponse(response: any) {
     console.log('🔧 MainViewer: Received WebSocket response:', response);
     console.log('🔧 MainViewer: Response structure check:', {
       hasUpdatedTable: !!response?.updated_table,
       hasTableRef: !!response?.table_ref,
       hasSelectedItem: !!selectedItem,
       updatedTableStructure: response?.updated_table,
       hasGrid: !!response?.updated_table?.grid,
       gridIsArray: Array.isArray(response?.updated_table?.grid),
       gridLength: response?.updated_table?.grid?.length
     });
     
     // Handle table structure updates (add/delete row/column)
     if (response?.updated_table && response?.table_ref && selectedItem) {
       console.log('🔧 MainViewer: Updating table structure:', response.updated_table);
       
       // The backend sends the full table object with {data: {grid: [...]}}
       // We need to access the grid from the correct path
       const tableData = response.updated_table.data || response.updated_table;
       const gridData = tableData.grid;
       
       // Update the table data in selectedItem
       if (selectedItem.data && gridData && Array.isArray(gridData)) {
         // IMPORTANT: Create a deep copy of the grid array to ensure Svelte detects the change
         const newGrid = gridData.map((row: any[]) => 
           Array.isArray(row) ? row.map((cell: any) => ({
             ...cell,
             text: cell.text || ''
           })) : []
         );
         
         // Create a completely new data object to ensure Svelte detects the change
         selectedItem = {
           ...selectedItem,
           data: {
             ...selectedItem.data,
             grid: newGrid,
             num_rows: tableData.num_rows || response.updated_table.num_rows || selectedItem.data.num_rows,
             num_cols: tableData.num_cols || response.updated_table.num_cols || selectedItem.data.num_cols,
             table_cells: tableData.table_cells || response.updated_table.table_cells || selectedItem.data.table_cells
           }
         };
         
         // Increment grid version to force complete re-render
         gridVersion++;
         console.log('🔧 MainViewer: Grid version incremented to', gridVersion);
         
         // Re-initialize original cell values for ALL cells after structure change
         originalCellValues.clear();
         modifiedCells.clear();
         
         if (newGrid) {
           newGrid.forEach((row: any[], rowIndex: number) => {
             if (Array.isArray(row)) {
               row.forEach((cell: any, colIndex: number) => {
                 if (cell) {
                   const cellKey = `${rowIndex},${colIndex}`;
                   const originalText = cell.text || '';
                   originalCellValues.set(cellKey, originalText);
                 }
               });
             }
           });
         }
         
         console.log('🔧 MainViewer: Re-initialized original values for', originalCellValues.size, 'cells after structure change');
         console.log('🔧 MainViewer: Table updated with new structure:', {
           rows: selectedItem.data.num_rows,
           cols: selectedItem.data.num_cols,
           gridSize: newGrid.length,
           gridVersion: gridVersion
         });
         
         // Wait for Svelte to update the DOM
         await tick();
         console.log('🔧 MainViewer: DOM updated after table structure change');
       }
     }
     
     // Handle caption update responses
     if (response?.is_caption_update && response?.success) {
       console.log('📝 Caption update confirmed by server');
       
       // Update doclingData if we have the table reference
       if (response?.table_ref && doclingData?.tables) {
         const tableInDocling = doclingData.tables.find((t: any) => t.self_ref === response.table_ref);
         if (tableInDocling && response?.new_data) {
           tableInDocling.caption_text = response.new_data;
           doclingData = { ...doclingData };
           console.log('📝 Updated caption in doclingData from server response');
         }
       }
       
       // Update selectedItem if modal is still open
       if (selectedItem && response?.new_data) {
         if (selectedItem.data) {
           selectedItem.data.caption_text = response.new_data;
         } else {
           selectedItem.caption_text = response.new_data;
         }
         selectedItem = selectedItem;
       }
       
       // Show success message only, don't exit edit mode
       if (savingCaption) {
         savingCaption = false;
         if (savingCaptionToastId) {
           toast.dismiss(savingCaptionToastId);
           savingCaptionToastId = null;
         }
         toast.success('Caption saved successfully');
       }
       return; // Exit early to prevent duplicate messages
     } else if (response?.is_caption_update && response?.success === false) {
       // Handle caption update failure
       savingCaption = false;
       if (savingCaptionToastId) {
         toast.dismiss(savingCaptionToastId);
         savingCaptionToastId = null;
       }
       toast.error(response?.message || 'Failed to save caption');
       return; // Exit early to prevent duplicate messages
     }
     
     // Handle server success responses (only if not a caption update)
     if (response?.success && response?.message) {
       toast.success(response.message);
     } else if (response?.success) {
       toast.success('Update processed successfully');
     } else if (response?.message && response?.success === false) {
       toast.error(response.message);
     } else if (response?.type === 'update' && response?.message) {
       toast.success(response.message);
     } else {
       console.log('WebSocket response received:', response);
     }
   }   // Table editing functions
   function handleCellEdit(rowIndex: number, colIndex: number, newValue: string) {
     if (!selectedItem?.data?.grid) {
       console.log('🔧 handleCellEdit: No grid data available');
       return;
     }
    
     // Get the original cell value (stored when modal opened)
     const cellKey = `${rowIndex},${colIndex}`;
     const originalValue = originalCellValues.get(cellKey) || '';
    
     console.log('🔧 handleCellEdit called:', {
       rowIndex,
       colIndex,
       originalValue: `"${originalValue}"`,
       newValue: `"${newValue}"`,
       areEqual: originalValue === newValue,
       cellKey,
       hasOriginalValue: originalCellValues.has(cellKey)
     });
    
     // Only track as modified if the value actually changed from the original
     if (originalValue !== newValue) {
       // Update the cell value in memory (this is optimistic update)
       selectedItem.data.grid[rowIndex][colIndex].text = newValue;
       
       // Also update in the main doclingData for persistence across UI updates
       if (doclingData && currentItemRef) {
         updateDoclingDataOptimistically(currentItemRef, rowIndex, colIndex, newValue);
       }
      
       // Track this cell as modified
       modifiedCells.add(cellKey);
     } else {
       // Value is same as original, remove from modified set if it was there
       modifiedCells.delete(cellKey);
     }
   }

   // Helper function to update the main doclingData optimistically
   function updateDoclingDataOptimistically(itemRef: string, rowIndex: number, colIndex: number, newValue: string) {
     try {
       // Parse the reference to find the table in doclingData
       const pathParts = itemRef.replace('#/', '').split('/');
       if (pathParts[0] === 'tables' && pathParts[1]) {
         const tableIndex = parseInt(pathParts[1]);
         
         // Navigate through doclingData to find the table
         const tables = doclingData?.tables;
         if (tables && tables[tableIndex] && 
             tables[tableIndex].data && 
             tables[tableIndex].data.grid &&
             tables[tableIndex].data.grid[rowIndex] &&
             tables[tableIndex].data.grid[rowIndex][colIndex]) {
           
           // Update the value in the main data source
           tables[tableIndex].data.grid[rowIndex][colIndex].text = newValue;
         }
       }
     } catch (error) {
       console.warn('🔧 MainViewer: Could not apply optimistic update to doclingData:', error);
     }
   }


   function handleCellBlur() {
     // Just log, don't auto-save
     console.log('Cell editing finished');
   }


   // Remove auto-save timeout functionality
   function handleContentChange() {
     // Just update the content in memory, don't auto-save
     console.log('Content changed:', editedContent);
   }

   // Table row/column operations
   async function addRow(position: 'top' | 'bottom' | 'at_index', rowIndex?: number) {
     if (!selectedItem || !currentItemRef) return;
     
     if (onDocumentUpdate) {
       const message = {
         type: 'add_row',
         table_ref: currentItemRef,
         position,
         row_index: rowIndex
       };
       
       console.log('🔧 MainViewer: addRow - sending message:', message);
       onDocumentUpdate(currentItemRef, message);
       toast.success(`Adding row at ${position}...`);
     } else {
       console.error('🔧 MainViewer: addRow - onDocumentUpdate is not available');
     }
   }

   async function addColumn(position: 'left' | 'right' | 'at_index', colIndex?: number) {
     if (!selectedItem || !currentItemRef) return;
     
     if (onDocumentUpdate) {
       const message = {
         type: 'add_column',
         table_ref: currentItemRef,
         position,
         col_index: colIndex
       };
       
       onDocumentUpdate(currentItemRef, message);
       toast.success(`Adding column at ${position}...`);
     } else {
       console.error('🔧 MainViewer: addColumn - onDocumentUpdate is not available');
     }
   }

   function confirmDeleteRow(rowIndex: number) {
     rowToDelete = rowIndex;
     showDeleteRowConfirm = true;
   }

   function confirmDeleteColumn(colIndex: number) {
     colToDelete = colIndex;
     showDeleteColumnConfirm = true;
   }

   async function deleteRow() {
     if (rowToDelete === null || !selectedItem || !currentItemRef) {
       return;
     }
     
     console.log('🔧 deleteRow: Deleting row', rowToDelete, 'from table', currentItemRef);
     
     if (onDocumentUpdate) {
       const message = {
         type: 'delete_row',
         table_ref: currentItemRef,
         row_index: rowToDelete
       };
       
       console.log('🔧 deleteRow: Sending message:', message);
       onDocumentUpdate(currentItemRef, message);
       toast.success('Deleting row...');
     } else {
       console.error('🔧 deleteRow: onDocumentUpdate is not available');
     }
     
     showDeleteRowConfirm = false;
     rowToDelete = null;
   }

   async function deleteColumn() {
     if (colToDelete === null || !selectedItem || !currentItemRef) {
       console.log('🔧 deleteColumn: Cannot delete - missing required data:', {
         colToDelete,
         hasSelectedItem: !!selectedItem,
         currentItemRef
       });
       return;
     }
     
     console.log('🔧 deleteColumn: Deleting column', colToDelete, 'from table', currentItemRef);
     
     if (onDocumentUpdate) {
       const message = {
         type: 'delete_column',
         table_ref: currentItemRef,
         col_index: colToDelete
       };
       
       console.log('🔧 deleteColumn: Sending message:', message);
       onDocumentUpdate(currentItemRef, message);
       toast.success('Deleting column...');
     } else {
       console.error('🔧 deleteColumn: onDocumentUpdate is not available');
     }
     
     showDeleteColumnConfirm = false;
     colToDelete = null;
   }

   function addRowAt(rowIndex: number) {
     addRow('at_index', rowIndex);
   }

   function addColumnAt(colIndex: number) {
     addColumn('at_index', colIndex);
   }
    async function loadDoclingComponents() {
     try {
       console.log('Loading docling components in MainViewer...');
      
       // Import the module - this may auto-register components
       await import('@docling/docling-components');
      
       // Wait for the components we need to be available
       const maxWait = 5000; // 5 seconds max wait
       const startTime = Date.now();
      
       while (Date.now() - startTime < maxWait) {
         const imgAvailable = customElements.get('docling-img');
         const imgPageAvailable = customElements.get('docling-img-page');
         const tableAvailable = customElements.get('docling-table');
         const tablePageAvailable = customElements.get('docling-table-page');
         const modalAvailable = !isEditMode || customElements.get('docling-modal');
         const tooltipAvailable = !tooltips || isEditMode || customElements.get('docling-tooltip');
        
         // Accept either the image-based viewer OR the table-based viewer (for spreadsheets)
         const viewerReady = (imgAvailable && imgPageAvailable) || (tableAvailable && tablePageAvailable);

         if (viewerReady && modalAvailable && tooltipAvailable) {
           console.log('All required MainViewer components are available (image or table viewer)');
           break;
         }
        
         // Wait a bit before checking again
         await new Promise(resolve => setTimeout(resolve, 100));
       }
      
       // Check if we have what we need (image OR table viewer)
       const hasImg = !!customElements.get('docling-img') && !!customElements.get('docling-img-page');
       const hasTable = !!customElements.get('docling-table') && !!customElements.get('docling-table-page');
       if (!hasImg && !hasTable) {
         throw new Error('Required docling components are not available (need img or table viewer)');
       }
      
       if (isEditMode && !customElements.get('docling-modal')) {
         console.warn('Edit mode requested but docling-modal not available, continuing without edit functionality');
       }
      
       if (tooltips && !isEditMode && !customElements.get('docling-tooltip')) {
         console.warn('Tooltips requested but docling-tooltip not available, continuing without tooltip functionality');
       }
      
       console.log('MainViewer components ready');
       doclingLoaded = true;
       updateMainViewer();
     } catch (error) {
       console.error('Failed to load docling components in MainViewer:', error);
       error = 'Failed to load document viewer components: ' + String(error);
     }
   }
    // Function to apply content filtering to main viewer
   function applyContentFiltering(docElement: any) {
     if (!docElement) return;
    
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
    
     console.log('Applying content filter to main viewer:', {
       selectedContentTypes,
       filterItems,
       combinedFilterItems,
       finalFilter
     });
    
     if (finalFilter) {
       docElement.setAttribute('items', finalFilter);
     } else {
       docElement.removeAttribute('items');
     }
    
     // Apply search query filtering if supported by docling
     if (searchQuery && docElement.setAttribute) {
       // Note: This may need to be implemented differently based on docling's search capabilities
       docElement.setAttribute('search', searchQuery);
     } else if (docElement.removeAttribute) {
       docElement.removeAttribute('search');
     }
   }


   async function updateMainViewer() {
     if (!doclingData || !doclingLoaded) {
       console.log('MainViewer update skipped - doclingData:', !!doclingData, 'doclingLoaded:', doclingLoaded);
       return;
     }
     console.log('=== UPDATING MAIN VIEWER ===');
     console.log('Merge mode:', isMergeMode);
     console.log('Docling data for main viewer:', doclingData);
    
     // doclingData should now be the direct docling_json structure
     let dataToUse = doclingData;
     if (doclingData.docling_json) {
       console.log('Using nested docling_json structure (fallback)');
       dataToUse = doclingData.docling_json;
     }
    
     console.log('Data to use:', dataToUse);
     console.log('Total pages in data:', dataToUse.pages ? Object.keys(dataToUse.pages).length : 0);

     // Decide whether to prefer the table-based viewer (for spreadsheets) when there are
     // tables but no page images. This makes Excel/CSV behave like PDFs in the UI.
     try {
       const pages = dataToUse.pages ? Object.values(dataToUse.pages) : [];
       const pagesHaveImage = pages.some((p: any) => p && p.image && p.image.uri);
       preferTableViewer = !!(Array.isArray(dataToUse.tables) && dataToUse.tables.length > 0 && !pagesHaveImage);
       console.log('Viewer preference:', { pagesHaveImage, tables: (dataToUse.tables || []).length, preferTableViewer });
     } catch (e) {
       console.warn('Failed to compute viewer preference:', e);
       preferTableViewer = false;
     }

     await tick();
     const docElement = document.querySelector('#main-docling-viewer') as any;
     if (!docElement) {
       console.error('Main docling viewer element not found.');
       return;
     }
     try {
       docElement.innerHTML = '';
       docElement.src = null;
       await tick();
       docElement.src = dataToUse;
       if (showPageNumbers) {
         docElement.setAttribute('pagenumbers', '');
       } else {
         docElement.removeAttribute('pagenumbers');
       }
       if (hideBackdrop) {
         docElement.setAttribute('backdrop', '');
       } else {
         docElement.removeAttribute('backdrop');
       }
       if (noTrim) {
         docElement.setAttribute('trim', 'false');
       } else {
         docElement.removeAttribute('trim');
       }
       if (isEditMode && !isMergeMode) {
         console.log('Edit mode enabled - using Svelte modal');
         setupEditModeHandlers(docElement);
       } else {
         console.log('No edit mode - merge mode or view mode');
       }
       docElement.setAttribute('selectable', '');
      
       // Apply tooltips functionality - ONLY in view mode (not edit mode)
       if (tooltips && !isEditMode) {
         // Add tooltip element as child if not already present
         const existingTooltip = docElement.querySelector('docling-tooltip');
         if (!existingTooltip) {
           const tooltipElement = document.createElement('docling-tooltip');
           docElement.appendChild(tooltipElement);
           console.log('Added docling-tooltip element for hover functionality (view mode only)');
         }
       } else {
         // Remove tooltip element if present (either tooltips disabled or in edit mode)
         const existingTooltip = docElement.querySelector('docling-tooltip');
         if (existingTooltip) {
           existingTooltip.remove();
           console.log('Removed docling-tooltip element', isEditMode ? '(edit mode)' : '(tooltips disabled)');
         }
       }
      
       // Apply content filtering
       applyContentFiltering(docElement);
      
       docElement.style.opacity = '1';
       setupDocumentInteractions();
       setupScrollSync();
       // Optionally, you can check for content rendering here if needed
     } catch (e) {
       console.error('Failed to update main viewer:', e);
       error = 'Failed to update document viewer: ' + String(e);
     }
   }


   function setupEditModeHandlers(docElement: any) {
     if (!onDocumentUpdate) return;
    
     // Listen for document update events from the modal
     const handleDocumentUpdate = (event: CustomEvent) => {
       const { targetRef, modifications } = event.detail;
       console.log('Document update from modal:', { targetRef, modifications });
      
       if (onDocumentUpdate) {
         // Check if this is a table update that should be converted to cell-specific updates
         if (targetRef && targetRef.includes('/tables/') &&
             modifications && typeof modifications === 'object' && modifications.data && modifications.data.grid) {
          
           console.log('🔧 MainViewer: Converting modal table update to cell-specific updates');
           console.log('🔧 MainViewer: Modified cells count:', modifiedCells.size);
          
           // Only send updates for modified cells during modal save
           if (modifiedCells.size > 0) {
             modifiedCells.forEach(cellKey => {
               const [rowIndex, colIndex] = cellKey.split(',').map(Number);
              
               if (!isNaN(rowIndex) && !isNaN(colIndex) &&
                   modifications.data.grid[rowIndex] &&
                   modifications.data.grid[rowIndex][colIndex]) {
                
                 // Construct cell-specific reference
                 const basePath = targetRef.replace('#/', '').split('/')[0]; // e.g., "tables"
                 const tableIndex = targetRef.replace('#/', '').split('/')[1]; // e.g., "0"
                 const cellRef = `#/${basePath}/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
                 const cellText = modifications.data.grid[rowIndex][colIndex].text;
                
                 console.log('🔧 MainViewer: Sending modal cell update:', {
                   cellRef,
                   rowIndex,
                   colIndex,
                   text: cellText
                 });
                
                 onDocumentUpdate(cellRef, cellText);
               }
             });
           } else {
             console.log('🔧 MainViewer: No modified cells for modal save, skipping');
           }
         } else {
           // For non-table updates or already cell-specific updates, send as-is
           onDocumentUpdate(targetRef, modifications);
         }
       }
     };
    
     // Listen for modal save events
     document.addEventListener('docling-modal-save', handleDocumentUpdate as EventListener);
    
     // Cleanup function will be called by parent component
     return () => {
       document.removeEventListener('docling-modal-save', handleDocumentUpdate as EventListener);
     };
   }
    // Listen for docling-modal-autosave events and call onDocumentUpdate
   function handleModalAutosave(event: Event) {
     const customEvent = event as CustomEvent;
     const { targetRef, newData } = customEvent.detail;
    
     if (onDocumentUpdate) {
       // Check if this is a table update that should be converted to cell-specific updates
       if (targetRef && targetRef.includes('/tables/') &&
           newData && typeof newData === 'object' && newData.data && newData.data.grid) {
        
         console.log('🔧 MainViewer: Converting autosave table update to cell-specific updates');
         console.log('🔧 MainViewer: Modified cells count:', modifiedCells.size);
        
         // Only send updates for modified cells during autosave
         if (modifiedCells.size > 0) {
           modifiedCells.forEach(cellKey => {
             const [rowIndex, colIndex] = cellKey.split(',').map(Number);
            
             if (!isNaN(rowIndex) && !isNaN(colIndex) &&
                 newData.data.grid[rowIndex] &&
                 newData.data.grid[rowIndex][colIndex]) {
              
               // Construct cell-specific reference
               const basePath = targetRef.replace('#/', '').split('/')[0]; // e.g., "tables"
               const tableIndex = targetRef.replace('#/', '').split('/')[1]; // e.g., "0"
               const cellRef = `#/${basePath}/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
               const cellText = newData.data.grid[rowIndex][colIndex].text;
              
               console.log('🔧 MainViewer: Sending autosave cell update:', {
                 cellRef,
                 rowIndex,
                 colIndex,
                 text: cellText
               });
              
               onDocumentUpdate(cellRef, cellText);
             }
           });
         } else {
           console.log('🔧 MainViewer: No modified cells for autosave, skipping');
         }
       } else {
         // For non-table updates or already cell-specific updates, send as-is
         onDocumentUpdate(targetRef, newData);
       }
     }
   }


   onMount(() => {
     document.addEventListener('docling-modal-autosave', handleModalAutosave as EventListener);
     return () => {
       document.removeEventListener('docling-modal-autosave', handleModalAutosave as EventListener);
     };
   });
    export function updateWithFilteredData(filteredData: any, isLiveUpdate: boolean = false) {
     if (filteredData) {
       doclingData = filteredData;
     }
     if (!isLiveUpdate) {
       updateMainViewer();
     }
   }
    function setupDocumentInteractions() {
     const mainDocElement = document.querySelector('#main-docling-viewer') as any;
     if (mainDocElement) {
       mainDocElement.setAttribute('selectable', '');
      
       // Set up the proper click handler using the docling component's onClickItem property
       mainDocElement.onClickItem = (ev: MouseEvent, page: any, item?: any) => {
         if (item) {
           // Get the correct type/label from the item
           const itemType = item.type || item.label || 'Unknown';
          
           // Log the clicked item reference
           console.log('=== DOCLING ITEM CLICKED ===');
           console.log('Item Reference:', item.self_ref || 'No reference');
           console.log('Item Type:', itemType);
           console.log('Item Label:', item.label || 'No label');
           console.log('Item ID:', item.id || 'No ID');
           console.log('Page Number:', page.page_no || 'Unknown');
           console.log('Full Item Data:', item);
           console.log('===============================');
          
           // Handle merge mode clicks - ONLY pass reference, NO modal
           if (isMergeMode && onTableClick) {
             onTableClick(item.self_ref || 'No reference', itemType);
             return; // Exit early, don't do anything else
           }
          
           // Regular click handling - ONLY show modal if NOT in merge mode AND in edit mode
           if (!isMergeMode && isEditMode) {
             currentItemRef = item.self_ref;
             
             // Enrich table with table_name from doclingData if it's a table
             if (item.label === 'table' && item.self_ref && doclingData?.tables) {
               const tableFromDocling = doclingData.tables.find((t: any) => t.self_ref === item.self_ref);
               console.log('🔧 Found table in doclingData:', tableFromDocling);
               if (tableFromDocling) {
                 console.log('🔧 Table details:', {
                   self_ref: tableFromDocling.self_ref,
                   table_name: tableFromDocling.table_name,
                   caption_text: tableFromDocling.caption_text
                 });
                 
                 // Ensure item.data exists
                 if (!item.data) {
                   item.data = {};
                 }
                 
                 // Add table_name
                 if (tableFromDocling.table_name) {
                   item.data.table_name = tableFromDocling.table_name;
                   console.log('🔧 Added table_name to item.data:', tableFromDocling.table_name);
                 }
                 
                 // Add caption_text
                 if (tableFromDocling.caption_text) {
                   item.data.caption_text = tableFromDocling.caption_text;
                   console.log('🔧 Added caption_text to item.data:', tableFromDocling.caption_text);
                 }
               }
             }
             
             // Set selectedItem AFTER enrichment to trigger reactivity
             selectedItem = item;
            
             // Reset modified cells tracking when opening a modal
             console.log('🔧 Opening modal: Clearing modified cells, previous count:', modifiedCells.size);
             modifiedCells.clear();
             originalCellValues.clear();
            
             console.log('Opening edit modal for item:', item);
             console.log('Item has table data:', !!item.data?.grid);
            
             // Handle different content types
             if (item.label === 'table' && item.data?.grid) {
               // For tables, we need to prepare both the structured data and text representation
               console.log('Table data structure:', item.data);
               console.log('Table grid:', item.data.grid);
               
               // Store original cell values and ensure all cells have a text property
               item.data.grid.forEach((row: any[], rowIndex: number) => {
                 if (Array.isArray(row)) {
                   row.forEach((cell: any, colIndex: number) => {
                     if (cell) {
                       const cellKey = `${rowIndex},${colIndex}`;
                       const originalText = cell.text || '';
                       originalCellValues.set(cellKey, originalText);
                       
                       if (cell.text === undefined) {
                         cell.text = ''; // Initialize empty text if undefined
                         console.log(`🔧 Initialized empty text for cell [${rowIndex}][${colIndex}]`);
                       }
                     }
                   });
                 }
               });
               
               console.log('🔧 Stored original values for', originalCellValues.size, 'cells');
               
               // Convert table grid to text representation for fallback
               const tableText = item.data.grid.map((row: any) =>
                 row.map((cell: any) => cell.text || '').join('\t')
               ).join('\n') || '';
               editedContent = tableText;
               originalEditContent = tableText; // Store original content for comparison
             } else {
               // For text items, use the text content
               const originalText = item.text || item.orig || '';
               editedContent = originalText;
               originalEditContent = originalText;
             }
            
             showModal = true;
           }
           // In view mode (non-edit), just log - no modal
         } else {
           console.log('=== PAGE CLICKED (no item) ===');
           console.log('Page Number:', page.page_no || 'Unknown');
           console.log('Page Data:', page);
           console.log('===============================');
         }
       };
      
       // Also listen for the item-modified event (from table or direct cell edits)
       mainDocElement.addEventListener('item-modified', (event: CustomEvent) => {
         const { targetRef, newData } = event.detail;
         console.log('=== ITEM MODIFIED (table/cell) ===');
         console.log('Target Reference:', targetRef);
         console.log('New Data:', newData);
         console.log('====================');
        
         if (onDocumentUpdate) {
           // Check if this is a table update that should be converted to cell-specific updates
           if (targetRef && targetRef.includes('/tables/') &&
               newData && typeof newData === 'object' && newData.data && newData.data.grid) {
            
             console.log('🔧 MainViewer: Converting item-modified table update to cell-specific updates');
             console.log('🔧 MainViewer: Modified cells count:', modifiedCells.size);
            
             // Only send updates for modified cells during item-modified events
             if (modifiedCells.size > 0) {
               modifiedCells.forEach(cellKey => {
                 const [rowIndex, colIndex] = cellKey.split(',').map(Number);
                
                 if (!isNaN(rowIndex) && !isNaN(colIndex) &&
                     newData.data.grid[rowIndex] &&
                     newData.data.grid[rowIndex][colIndex]) {
                  
                   // Construct cell-specific reference
                   const basePath = targetRef.replace('#/', '').split('/')[0]; // e.g., "tables"
                   const tableIndex = targetRef.replace('#/', '').split('/')[1]; // e.g., "0"
                   const cellRef = `#/${basePath}/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
                   const cellText = newData.data.grid[rowIndex][colIndex].text;
                  
                   console.log('🔧 MainViewer: Sending item-modified cell update:', {
                     cellRef,
                     rowIndex,
                     colIndex,
                     text: cellText
                   });
                  
                   onDocumentUpdate(cellRef, cellText);
                 }
               });
             } else {
               console.log('🔧 MainViewer: No modified cells for item-modified, skipping');
             }
           } else {
             // For non-table updates or already cell-specific updates, send as-is
             onDocumentUpdate(targetRef, newData);
           }
         }
       });
     }
   }
    function setupScrollSync() {
     setTimeout(() => {
       const mainDocElement = document.querySelector('#main-docling-viewer') as any;
       if (mainDocElement?.shadowRoot) {
         setupDocumentInteractions();
         const pageElements = mainDocElement.shadowRoot.querySelectorAll('[part="page"]');
         if (pageElements.length > 0) {
           const observer = new IntersectionObserver((entries) => {
             if (scrollSyncInProgress) return;
            
             let mostVisiblePage = 1;
             let maxVisibleRatio = 0;
            
             entries.forEach((entry) => {
               if (entry.isIntersecting && entry.intersectionRatio > maxVisibleRatio) {
                 maxVisibleRatio = entry.intersectionRatio;
                 const pageIndex = Array.from(pageElements).indexOf(entry.target);
                 mostVisiblePage = pageIndex + 1;
               }
             });
            
             if (mostVisiblePage !== selectedPage && maxVisibleRatio > 0.3) {
               dispatch('pageChanged', { pageNumber: mostVisiblePage });
             }
           }, {
             threshold: [0.1, 0.3, 0.5, 0.7, 0.9],
             rootMargin: '-10% 0px -10% 0px'
           });
          
           pageElements.forEach((page: Element) => observer.observe(page));
         }
       }
     }, 1000);
   }
    export function scrollToPage(pageNumber: number) {
     scrollSyncInProgress = true;
    
     setTimeout(() => {
       const mainDocElement = document.querySelector('#main-docling-viewer') as any;
       if (mainDocElement?.shadowRoot) {
         const pageElements = mainDocElement.shadowRoot.querySelectorAll('[part="page"]');
         const targetPage = pageElements[pageNumber - 1];
        
         if (targetPage) {
           targetPage.scrollIntoView({
             behavior: 'smooth',
             block: 'start',
             inline: 'nearest'
           });
         }
       }
     }, 150);
    
     setTimeout(() => {
       scrollSyncInProgress = false;
     }, 1000);
   }
    // Track previous values to prevent unnecessary re-renders
   let previousMergeMode = isMergeMode;
   let previousShowPageNumbers = showPageNumbers;
   let previousHideBackdrop = hideBackdrop;
   let previousNoTrim = noTrim;
   let previousTooltips = tooltips;
   let previousFilterItems = filterItems;
   let previousSearchQuery = searchQuery;
   let previousSelectedContentTypes = selectedContentTypes;
   let isInitialLoad = true;


   // Only re-render when docling data or loaded state actually changes
   $: if (doclingData && doclingLoaded && isInitialLoad) {
     isInitialLoad = false;
     updateMainViewer();
   }


   // Only re-render when merge mode actually changes (not just when it's defined)
   $: if (doclingLoaded && isMergeMode !== previousMergeMode) {
     console.log('Merge mode changed from', previousMergeMode, 'to', isMergeMode);
     previousMergeMode = isMergeMode;
     setTimeout(() => updateMainViewer(), 100);
   }


   // Only re-render when display options actually change
   $: if (doclingLoaded && (
     showPageNumbers !== previousShowPageNumbers ||
     hideBackdrop !== previousHideBackdrop ||
     noTrim !== previousNoTrim ||
     tooltips !== previousTooltips ||
     filterItems !== previousFilterItems ||
     searchQuery !== previousSearchQuery ||
     JSON.stringify(selectedContentTypes) !== JSON.stringify(previousSelectedContentTypes)
   )) {
     console.log('Display options changed - re-rendering');
     previousShowPageNumbers = showPageNumbers;
     previousHideBackdrop = hideBackdrop;
     previousNoTrim = previousNoTrim;
     previousTooltips = tooltips;
     previousFilterItems = filterItems;
     previousSearchQuery = searchQuery;
     previousSelectedContentTypes = [...selectedContentTypes];
     setTimeout(() => updateMainViewer(), 100);
   }




   onMount(() => {
     loadDoclingComponents();
   });
 </script>
  <Card.Root class="h-full flex flex-col">
   <Card.Content class="flex-1 p-0 overflow-hidden">
     <div class="h-full w-full relative">
       {#if error}
         <div class="p-6">
           <Alert variant="destructive">
             <AlertCircle class="h-4 w-4" />
             <AlertDescription>{error}</AlertDescription>
           </Alert>
         </div>
       {:else if doclingLoaded && doclingData}
         <div class="h-full overflow-auto">
           <div class="max-w-5xl mx-auto p-6">
             {#if preferTableViewer}
               <!-- For spreadsheets without page-images render the table-based viewer so
                    tables and cell-editing are immediately available (no broken image). -->
               <docling-table
                 id="main-docling-viewer"
                 class="w-full docling-viewer"
               ></docling-table>
             {:else}
               <docling-img
                 id="main-docling-viewer"
                 class="w-full docling-viewer"
               ></docling-img>
             {/if}
           </div>
         </div>
       {:else}
         <!-- Loading State - Centered -->
         <div class="h-full flex items-center justify-center">
           <div class="text-center space-y-4">
             <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
             <div>
               <h3 class="text-lg font-medium mb-2">Loading Document Viewer...</h3>
               <p class="text-sm text-muted-foreground">Setting up document components</p>
             </div>
           </div>
         </div>
       {/if}
     </div>
   </Card.Content>
 </Card.Root>


 <!-- Edit Content Modal -->
 {#if showModal}
   <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center {isFullscreen ? 'p-0' : 'p-4'}" on:click|self={closeModal}>
     <div class="relative bg-background border border-border rounded-lg shadow-lg w-full {isFullscreen ? 'h-full max-w-none max-h-none' : 'max-w-2xl max-h-[85vh]'} flex flex-col" on:click|stopPropagation>
       <!-- Modal Header -->
       <div class="flex items-center justify-between p-6 border-b border-border">
         <div class="flex-1">
           <h2 class="text-lg font-semibold">Edit Content</h2>
           
           <!-- Caption Display/Edit (only for tables) -->
           {#if selectedItem?.label === 'table'}
             {@const tableName = selectedItem?.data?.table_name || selectedItem?.table_name}
             {@const tableRef = currentItemRef || selectedItem?.self_ref}
             {@const displayCaption = currentTableCaption}
             {@const hasCaption = displayCaption.length > 0}
             
             <div class="mt-2 space-y-2">
               <div class="text-xs text-muted-foreground mb-1">
                 {#if tableRef}
                   Table: {tableRef}
                 {:else if tableName}
                   Table: {tableName}
                 {:else}
                   No reference available
                 {/if}
               </div>
               {#if !editingCaption}
                 <!-- Display Mode -->
                 <div class="flex items-start gap-2">
                   <div class="flex-1">
                     <div class="text-sm text-muted-foreground">Table Caption:</div>
                     {#if hasCaption}
                       <div class="flex items-center gap-2 mt-1">
                         <span class="text-sm font-medium">{displayCaption}</span>
                         {#if isEditMode}
                           <button
                             on:click={startEditCaption}
                             class="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                             title="Edit caption"
                           >
                             <Pencil class="h-3 w-3" />
                             Edit
                           </button>
                         {/if}
                       </div>
                     {:else}
                       <div class="flex items-center gap-2 mt-1">
                         <span class="text-sm text-muted-foreground italic">No caption detected</span>
                         {#if isEditMode}
                           <button
                             on:click={startEditCaption}
                             class="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                             title="Add caption"
                           >
                             <Pencil class="h-3 w-3" />
                             Add Caption
                           </button>
                         {/if}
                       </div>
                     {/if}
                   </div>
                 </div>
               {:else}
                 <!-- Edit Mode -->
                 <div class="space-y-2">
                   <div class="text-sm text-muted-foreground">Edit Table Caption:</div>
                   <div class="flex items-center gap-2">
                     <Input
                       bind:value={editedCaption}
                       placeholder="Enter caption..."
                       class="flex-1"
                     />
                     <Button
                       size="sm"
                       onclick={(e) => {
                         e.stopPropagation();
                         e.preventDefault();
                         saveCaptionEdit();
                       }}
                       disabled={savingCaption || editedCaption.trim() === '' || (editedCaption === originalCaption && originalCaption !== '')}
                     >
                       {savingCaption ? 'Saving...' : 'Save'}
                     </Button>
                     <Button
                       size="sm"
                       variant="outline"
                       onclick={(e) => {
                         e.stopPropagation();
                         e.preventDefault();
                         cancelCaptionEdit();
                       }}
                       disabled={savingCaption}
                     >
                       Cancel
                     </Button>
                   </div>
                   {#if originalCaption}
                     <div class="text-xs text-muted-foreground">
                       Original: {originalCaption}
                     </div>
                   {/if}
                 </div>
               {/if}
             </div>
           {/if}
         </div>
         
         <div class="flex items-center gap-2">
           <!-- Fullscreen Toggle (only for tables) -->
           {#if selectedItem?.label === 'table'}
             <button
               class="h-8 w-8 p-0 inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground"
               on:click|stopPropagation={() => isFullscreen = !isFullscreen}
               title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
             >
               {#if isFullscreen}
                 <Minimize class="h-4 w-4" />
               {:else}
                 <Maximize class="h-4 w-4" />
               {/if}
             </button>
           {/if}
           <!-- Close Button -->
           <button
             class="h-6 w-6 p-0 inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground"
             on:click|stopPropagation={closeModal}
           >
             <span class="sr-only">Close</span>
             <svg class="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
               <path d="m6 6 12 12"/>
               <path d="m18 6-12 12"/>
             </svg>
           </button>
         </div>
       </div>
      
       <!-- Modal Body -->
       <div class="flex-1 overflow-auto p-6">
         {#if selectedItem?.label === 'table' && tableGrid}
           <!-- Table Editor using shadcn Table -->
           <div class="table-editor space-y-3">
             <!-- Table Container -->
             <div class="table-container {isFullscreen ? 'max-h-[70vh]' : 'max-h-[400px]'} overflow-auto border rounded-md">
               <Table.Root>
                 <Table.Body>
                   {#key `${gridVersion}-${selectedItem.data.num_rows}-${selectedItem.data.num_cols}`}
                     {#each tableGrid as row, rowIndex (rowIndex)}
                       {#if row && Array.isArray(row)}
                       <Table.Row>
                         {#each row as cell, colIndex (colIndex)}
                           <Table.Cell
                             class="p-0 min-w-[100px] {cell.column_header ? 'bg-muted font-semibold' : ''} {cell.row_header ? 'bg-muted/50 font-medium' : ''}"
                           >
                           <div class="relative group">
                             <!-- Cell Input -->
                             <input
                               type="text"
                               bind:value={cell.text}
                               on:input={(e) => {
                                 const target = e.target;
                                 if (target && 'value' in target) {
                                   handleCellEdit(rowIndex, colIndex, String(target.value));
                                 }
                               }}
                               on:change={(e) => {
                                 const target = e.target;
                                 if (target && 'value' in target) {
                                   handleCellEdit(rowIndex, colIndex, String(target.value));
                                 }
                               }}
                               on:keyup={(e) => {
                                 const target = e.target;
                                 if (target && 'value' in target) {
                                   handleCellEdit(rowIndex, colIndex, String(target.value));
                                 }
                               }}
                               on:blur={handleCellBlur}
                               class="w-full border-0 rounded-none h-auto min-h-[32px] p-2 focus:outline-none focus:ring-1 focus:ring-blue-500"
                               placeholder="Enter text..."
                             />
                             
                             <!-- Column Menu Button (only in first row) -->
                             {#if rowIndex === 0}
                               <div class="absolute top-0 right-0 z-[60]">
                                 <DropdownMenu.Root>
                                   <DropdownMenu.Trigger>
                                     <Button variant="ghost" size="sm" class="h-6 w-6 p-0 bg-background/95 hover:bg-accent border border-border/50">
                                       <svg class="h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                         <circle cx="12" cy="12" r="1"/>
                                         <circle cx="12" cy="5" r="1"/>
                                         <circle cx="12" cy="19" r="1"/>
                                       </svg>
                                     </Button>
                                   </DropdownMenu.Trigger>
                                   <DropdownMenu.Content align="end" class="z-[200]">
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Add Column Before at index', colIndex);
                                       addColumn('at_index', colIndex);
                                     }}>
                                       <ArrowLeft class="h-4 w-4 mr-2" />
                                       Add Column Before
                                     </DropdownMenu.Item>
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Add Column After at index', colIndex + 1);
                                       addColumn('at_index', colIndex + 1);
                                     }}>
                                       <ArrowRight class="h-4 w-4 mr-2" />
                                       Add Column After
                                     </DropdownMenu.Item>
                                     <DropdownMenu.Separator />
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Delete Column at index', colIndex);
                                       confirmDeleteColumn(colIndex);
                                     }} class="text-destructive">
                                       <Trash2 class="h-4 w-4 mr-2" />
                                       Delete Column
                                     </DropdownMenu.Item>
                                   </DropdownMenu.Content>
                                 </DropdownMenu.Root>
                               </div>
                             {/if}

                             <!-- Row Menu Button (only in first column, but not in first row) -->
                             {#if colIndex === 0 && rowIndex > 0}
                               <div class="absolute top-0 left-0 z-[60]">
                                 <DropdownMenu.Root>
                                   <DropdownMenu.Trigger>
                                     <Button variant="ghost" size="sm" class="h-6 w-6 p-0 bg-background/95 hover:bg-accent border border-border/50">
                                       <svg class="h-3 w-3 rotate-90" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                         <circle cx="12" cy="12" r="1"/>
                                         <circle cx="12" cy="5" r="1"/>
                                         <circle cx="12" cy="19" r="1"/>
                                       </svg>
                                     </Button>
                                   </DropdownMenu.Trigger>
                                   <DropdownMenu.Content align="start" class="z-[200]">
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Add Row Before at index', rowIndex);
                                       addRow('at_index', rowIndex);
                                     }}>
                                       <ArrowUp class="h-4 w-4 mr-2" />
                                       Add Row Before
                                     </DropdownMenu.Item>
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Add Row After at index', rowIndex + 1);
                                       addRow('at_index', rowIndex + 1);
                                     }}>
                                       <ArrowDown class="h-4 w-4 mr-2" />
                                       Add Row After
                                     </DropdownMenu.Item>
                                     <DropdownMenu.Separator />
                                     <DropdownMenu.Item onSelect={() => {
                                       console.log('🔧 CLICKED: Delete Row at index', rowIndex);
                                       confirmDeleteRow(rowIndex);
                                     }} class="text-destructive">
                                       <Trash2 class="h-4 w-4 mr-2" />
                                       Delete Row
                                     </DropdownMenu.Item>
                                   </DropdownMenu.Content>
                                 </DropdownMenu.Root>
                               </div>
                             {/if}
                           </div>
                         </Table.Cell>
                       {/each}
                     </Table.Row>
                     {/if}
                   {/each}
                 {/key}
               </Table.Body>
               </Table.Root>
             </div>
           </div>
         {:else}
           <!-- Text Editor using textarea -->
           <div class="text-editor">
             <textarea
               bind:value={editedContent}
               on:input={handleContentChange}
               placeholder="Edit content here..."
               rows="10"
               class="w-full p-3 border border-input rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
             ></textarea>
           </div>
         {/if}
       </div>


       <!-- Modal Footer -->
       <div class="flex items-center justify-end gap-3 p-6 border-t border-border">
         <button
           disabled={!hasChanges}
           class="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 {hasChanges 
             ? 'bg-primary text-primary-foreground hover:bg-primary/90' 
             : 'bg-primary/30 text-primary-foreground/50 cursor-not-allowed opacity-60'}"
           on:click|stopPropagation={hasChanges ? saveEdit : undefined}
         >
           Save & Continue
         </button>
       </div>
     </div>
   </div>
 {/if}




<!-- Delete Row Confirmation -->
{#if showDeleteRowConfirm}
  <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" on:click|self={() => { showDeleteRowConfirm = false; rowToDelete = null; }}>
    <div class="bg-background border border-border rounded-lg shadow-lg p-6 max-w-md w-full space-y-4" on:click|stopPropagation>
      <div>
        <h3 class="text-lg font-semibold">Delete Row</h3>
        <p class="text-sm text-muted-foreground mt-2">
          Are you sure you want to delete row {rowToDelete !== null ? rowToDelete + 1 : ''}? This action cannot be undone.
        </p>
      </div>
      <div class="flex justify-end gap-2">
        <button
          class="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground"
          on:click|stopPropagation={() => { 
            console.log('🔧 Cancel delete row clicked');
            showDeleteRowConfirm = false; 
            rowToDelete = null; 
          }}
        >
          Cancel
        </button>
        <button
          class="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          on:click|stopPropagation={deleteRow}
        >
          Delete Row
        </button>
      </div>
    </div>
  </div>
{/if}<!-- Delete Column Confirmation -->
{#if showDeleteColumnConfirm}
  <div class="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" on:click|self={() => { showDeleteColumnConfirm = false; colToDelete = null; }}>
    <div class="bg-background border border-border rounded-lg shadow-lg p-6 max-w-md w-full space-y-4" on:click|stopPropagation>
      <div>
        <h3 class="text-lg font-semibold">Delete Column</h3>
        <p class="text-sm text-muted-foreground mt-2">
          Are you sure you want to delete column {colToDelete !== null ? colToDelete + 1 : ''}? This action cannot be undone.
        </p>
      </div>
      <div class="flex justify-end gap-2">
        <button
          class="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 border border-input bg-background hover:bg-accent hover:text-accent-foreground"
          on:click|stopPropagation={() => { 
            console.log('🔧 Cancel delete column clicked');
            showDeleteColumnConfirm = false; 
            colToDelete = null; 
          }}
        >
          Cancel
        </button>
        <button
          class="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 h-10 px-4 py-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          on:click|stopPropagation={deleteColumn}
        >
          Delete Column
        </button>
      </div>
    </div>
  </div>
{/if}

  <style>
   :global(.docling-viewer) {
     display: block;
     width: 100%;
   }
  
   :global([data-item-type]) {
     cursor: pointer;
     transition: all 0.2s ease;
   }
  
   :global([data-item-type]:hover) {
     background-color: rgba(59, 130, 246, 0.1);
     outline: 2px solid rgba(59, 130, 246, 0.5);
     border-radius: 4px;
   }
  
   :global(docling-modal) {
     --modal-max-width: 90vw;
     --modal-max-height: 90vh;
     --modal-background: var(--background);
     --modal-border-radius: 0.5rem;
     --modal-padding: 1.5rem;
     --modal-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
   }
  
   :global(.docling-viewer::part(page)) {
     margin-bottom: 2rem !important;
     border-radius: 8px !important;
     box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1) !important;
     border: 1px solid hsl(var(--border)) !important;
     background: hsl(var(--background)) !important;
   }
    :global(.docling-viewer::part(page-number-top)) {
     background: hsl(var(--primary)) !important;
     color: hsl(var(--primary-foreground)) !important;
     border-radius: 6px !important;
     font-weight: 600 !important;
   }


   /* Custom styles for table editor consistency */
   .table-editor {
     width: 100%;
   }

   /* Tooltip styling */
   :global(docling-tooltip) {
     --tooltip-background: hsl(var(--background));
     --tooltip-border: hsl(var(--border));
     --tooltip-text: hsl(var(--foreground));
     --tooltip-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
   }

   :global(.docling-viewer::part(tooltip)) {
     background: hsl(var(--background)) !important;
     border: 1px solid hsl(var(--border)) !important;
     color: hsl(var(--foreground)) !important;
     border-radius: 6px !important;
     padding: 0.75rem !important;
     box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06) !important;
     font-size: 0.875rem !important;
     line-height: 1.25rem !important;
     z-index: 50 !important;
     max-width: 300px !important;
   }


 </style>

