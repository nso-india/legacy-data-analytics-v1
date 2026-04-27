import { isDoclingDocItem, TableCell, TableItem } from '@docling/docling-core';
import { css, html } from 'lit';
import { DoclingItemElement } from './ItemElement';
import { customDoclingItemElement } from '.';

@customDoclingItemElement('docling-item-table')
export class ItemTable extends DoclingItemElement<TableItem> {
  private checkIfInEditMode(): boolean {
    // Simple check: if URL contains '/edit', we're in edit mode
    const isEditMode = window.location.pathname.includes('/edit');
    console.log('🔧 checkIfInEditMode - Current pathname:', window.location.pathname);
    console.log('🔧 checkIfInEditMode - Detected edit mode:', isEditMode);
    return isEditMode;
  }

  constructor() {
    super();
    console.log('🔧 ItemTable component constructed');
  }

  private handleCellEdit(cell: TableCell, rowIndex: number, colIndex: number, tableIndex: number, event?: Event) {
    // Prevent the event from bubbling up to avoid opening the modal
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    
    const newText = prompt('Edit cell text:', cell.text);
    if (newText !== null && newText !== cell.text) {
      // Update the cell locally first
      cell.text = newText;
      
      // Construct the target reference for the specific cell text
      const targetRef = `#/tables/${tableIndex}/data/grid/${rowIndex}/${colIndex}/text`;
      
      console.log('🔧 Cell edit:', {
        tableIndex,
        rowIndex,
        colIndex,
        targetRef,
        oldText: cell.text,
        newText
      });

      // Send the update via WebSocket
      this.sendCellUpdate(targetRef, newText);
    }
  }

  private sendCellUpdate(targetRef: string, newText: string) {
    try {
      // Get the collaboration service from window if available
      const collaborationService = (window as any).documentWebSocketService;
      
      if (collaborationService && collaborationService.sendDocumentUpdate) {
        console.log('🔧 Sending cell update via collaboration service:', {
          targetRef,
          newText
        });
        
        collaborationService.sendDocumentUpdate(targetRef, newText);
      } else {
        // Fallback: Dispatch a custom event that the parent can handle
        console.log('🔧 Dispatching cell update event:', {
          targetRef,
          newText
        });
        
        const event = new CustomEvent('cellUpdate', {
          detail: { targetRef, newText },
          bubbles: true
        });
        
        // Try to dispatch on window or document
        if (typeof window !== 'undefined') {
          window.dispatchEvent(event);
        }
      }
    } catch (error) {
      console.error('🔧 Error sending cell update:', error);
    }
  }

  private getTableIndex(): number {
    // Extract table index from the item's self_ref
    if (this.item?.self_ref) {
      const match = this.item.self_ref.match(/\/tables\/(\d+)$/);
      if (match) {
        return parseInt(match[1], 10);
      }
    }
    return 0; // Default to 0 if we can't determine the index
  }

  renderItem(item: TableItem) {
    const coveredCells = new Set<string>();
    const ref = item.self_ref ? `#${item.self_ref.replace(/^#\//, '')}` : '';

    // Check if we're in edit mode by looking at the parent docling viewer
    const isInEditMode = this.checkIfInEditMode();

    // Check if table has a table_name field and display it instead of or along with the ref
    const tableName = (item as any).table_name;

    // Debug logging
    console.log('=== ITEMTABLE RENDER DEBUG ===');
    console.log('URL path:', window.location.pathname);
    console.log('isInEditMode:', isInEditMode);
    console.log('item.self_ref:', item.self_ref);
    console.log('ref (processed):', ref);
    console.log('tableName from item:', tableName);
    console.log('Full item object:', item);
    console.log('item keys:', Object.keys(item));
    console.log('Typeof item:', typeof item);
    console.log('Item constructor:', item.constructor.name);
    console.log('Item prototype:', Object.getPrototypeOf(item));
    
    // Try different ways to access table_name
    console.log('item.table_name:', (item as any).table_name);
    console.log('item["table_name"]:', (item as any)['table_name']);
    
    // Check all enumerable properties
    console.log('All enumerable properties:');
    for (const key in item) {
      console.log(`  ${key}:`, (item as any)[key]);
    }
    
    // Check if it's in prototype or descriptor
    const descriptor = Object.getOwnPropertyDescriptor(item, 'table_name');
    console.log('table_name property descriptor:', descriptor);
    
    console.log('==============================');

    // In view mode: show table_name only (if available), otherwise show ref
    // In edit mode: show ref only (for editing functionality)
    const displayName = isInEditMode ? ref : (tableName || ref);
    
    console.log('Final displayName:', displayName);

    return html`
      <div class="table-container">
        <span class="item-ref">${displayName}</span>
        <table>
          <tbody>
            ${item.data.grid.map(
              (row: any, rowIndex: number) =>
                html`<tr>
                  ${row.map((cell: any, colIndex: number) => {
                    if (!isCovered(cell)) {
                      return html`<td
                        class=${cell.column_header || cell.row_header
                          ? 'header'
                          : ''} ${isInEditMode ? 'editable' : ''}
                        colspan=${cell.col_span ?? 1}
                        rowspan=${cell.row_span ?? 1}
                        @dblclick=${isInEditMode ? (e: Event) => this.handleCellEdit(cell, rowIndex, colIndex, this.getTableIndex(), e) : null}
                        title=${isInEditMode ? 'Double-click to edit' : ''}
                      >
                        ${cell.text}
                      </td>`;
                    }
                  })}
                </tr>`
            )}
          </tbody>
        </table>
      </div>
    `;

    function isCovered(cell: TableCell) {
      const covered = coveredCells.has(
        [cell.start_col_offset_idx, cell.start_row_offset_idx].join()
      );

      if (!covered) {
        for (
          let x = cell.start_col_offset_idx;
          x < cell.end_col_offset_idx;
          x++
        ) {
          for (
            let y = cell.start_row_offset_idx;
            y < cell.end_row_offset_idx;
            y++
          ) {
            coveredCells.add([x, y].join());
          }
        }
      }

      return covered;
    }
  }

  canDrawItem(item: object): item is TableItem {
    return isDoclingDocItem.TableItem(item);
  }

  static styles = [
    css`
      .table-container {
        position: relative;
        min-width: 0;
        max-width: 100%;
        min-height: 0;
        overflow: auto;
      }
      .item-ref {
        display: inline-block;
        padding: 1px 6px;
        background-color: #f5f5ff;
        border-radius: 4px;
        font-size: 0.7em;
        font-family: monospace;
        color: #4a4aff;
        border: 1px solid #e0e0ff;
        white-space: nowrap;
        margin: 2px 2px 6px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      .item-ref-secondary {
        display: inline-block;
        padding: 1px 6px;
        background-color: #f0f0f0;
        border-radius: 4px;
        font-size: 0.65em;
        font-family: monospace;
        color: #666;
        border: 1px solid #ddd;
        white-space: nowrap;
        margin: 2px 0 6px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      table {
        border-collapse: collapse;
        font-size: 75%;
        line-height: 1.25;
      }
      td {
        padding: 0.125rem 0.25rem;
        background-color: var(--cds-layer);
        border: 1px solid rgb(220, 220, 220);
        color: black;
        text-decoration: none;
        word-break: normal;
        text-align: left;
      }
      td.header {
        font-weight: bold;
      }
      td.editable {
        cursor: pointer;
        transition: background-color 0.2s ease;
      }
      td.editable:hover {
        background-color: #f0f8ff;
        border-color: #4a90e2;
      }
      td:hover {
        filter: brightness(95%);
      }
      td:target {
        outline: 3px solid blue;
      }
    `,
  ];
}