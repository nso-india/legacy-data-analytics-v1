import {
  DocItem,
  isDocling,
  PageItem,
  ProvenanceItem,
  isDoclingDocItem,
  isDoclingAnnotation,
} from '@docling/docling-core';
import { customElement, property } from 'lit/decorators.js';
import { html, css } from 'lit';
import {
  Annotation,
  DoclingAnnotationElement,
} from '../annotation/AnnotationElement';
import { customDoclingAnnotationElements } from '../annotation/registry';
import { DoclingItemElement } from './ItemElement';
import { customDoclingItemElements } from './registry';

@customElement('docling-view')
export abstract class ItemView extends DoclingItemElement<DocItem> {
  abstract type: string;

  private get itemChildren() {
    return Array.from(this.childNodes ?? []).filter(
      c => c instanceof DoclingItemElement
    );
  }

  private get annotationChildren() {
    return Array.from(this.childNodes).filter(
      c => c instanceof DoclingAnnotationElement
    );
  }

  private get isCustomized() {
    return this.itemChildren.length > 0 || this.annotationChildren.length > 0;
  }

  renderItem(item: DocItem, page: PageItem, prov: ProvenanceItem) {
    const shadowElements: (DoclingItemElement | DoclingAnnotationElement)[] =
      [];
    const isCustomized = this.isCustomized;

    // Item elements.
    if (isCustomized) {
      this.itemChildren
        .filter(c => c.canDrawItem(item))
        .forEach(c => shadowElements.push(c));
    } else {
      customDoclingItemElements
        .filter((el: any) => el.prototype.canDrawItem(item))
        .forEach(el => shadowElements.push(new (el as any)()));
    }

    // Annotation elements.
    const annotations = ((item as any).annotations ?? []) as Annotation[];
    for (const ann of annotations) {
      const annElements: DoclingAnnotationElement[] = [];

      if (isCustomized) {
        this.annotationChildren
          .filter(c => c.canDrawItem(c) && c.canDrawAnnotation(ann))
          .forEach(c =>
            annElements.push(c.cloneNode(true) as DoclingAnnotationElement)
          );
      } else {
        customDoclingAnnotationElements
          .filter(
            (el: any) =>
              el.prototype.canDrawItem(item) &&
              el.prototype.canDrawAnnotation(ann)
          )
          .forEach(el => annElements.push(new (el as any)()));
      }

      for (const el of annElements) {
        el.annotation = ann;
      }

      shadowElements.push(...annElements);
    }

    for (const el of shadowElements) {
      el.item = item;
      el.page = page;
      el.prov = prov;
    }

    return html`${shadowElements}`;
  }

  canDrawItem(item: object): item is DocItem {
    if (isDocling.DocItem(item) && this.isCustomized) {
      return (
        this.itemChildren.some((c: any) => c.canDrawItem(item)) ||
        this.annotationChildren.some(
          (c: any) =>
            c.canDrawItem(item) &&
            (item as any).annotations?.some((a: any) => c.canDrawAnnotation(a))
        )
      );
    } else {
      return (
        customDoclingItemElements.some(el => el.prototype.canDrawItem(item)) ||
        customDoclingAnnotationElements.some(
          el =>
            el.prototype.canDrawItem(item) &&
            (item as any).annotations?.some((a: any) =>
              el.prototype.canDrawAnnotation(a)
            )
        )
      );
    }
  }

  static styles = css`
    /* Base styles for ItemView */
  `;
}

@customElement('docling-overlay')
export class ItemOverlay extends ItemView {
  type = 'overlay';
}

@customElement('docling-tooltip')
export class ItemTooltip extends ItemView {
  type = 'tooltip';
}

@customElement('docling-modal')
export class ItemModal extends ItemView {
  type = 'modal';

  @property({ type: Boolean })
  isOpen = false;

  @property({ type: Object })
  item?: DocItem;

  @property()
  onSave?: (item: DocItem, modifiedContent: any) => void;

  @property()
  onClose?: () => void;

  private modifiedData: Map<string, any> = new Map();
  
  // Add event deduplication to prevent multiple triggers
  private lastSaveTimestamp: number = 0;
  private saveDebounceMs: number = 1000; // Prevent duplicate saves within 1 second

  private textDebounceTimeout: any = null;
  private lastTextValue: string = '';

  render() {
    if (!this.isOpen || !this.item) {
      return html``;
    }
    
    return html`
      <div class="modal-backdrop" @click=${this.handleBackdropClick}>
        <div class="modal-content" @click=${(e: Event) => e.stopPropagation()}>
          <div class="modal-header">
            <h2>Edit Content</h2>
            <button class="modal-close" @click=${this.handleClose}>×</button>
          </div>
          <div class="modal-body">
            ${this.renderEditableContent(this.item)}
          </div>
          <!-- Removed modal-footer and all buttons -->
        </div>
      </div>
    `;
  }

  renderItem(item: DocItem, page: PageItem, prov: ProvenanceItem) {
    const isTextEdit = isDoclingDocItem.TextItem(item);
    const isTableEdit = isDoclingDocItem.TableItem(item);
    return html`
      <div class="modal-backdrop" @click=${this.handleBackdropClick}>
        <div class="modal-content" @click=${(e: Event) => e.stopPropagation()}>
          <div class="modal-header">
            <h2>Edit Content</h2>
            <button class="modal-close" @click=${this.handleClose}>×</button>
          </div>
          <div class="modal-body">
            ${this.renderEditableContent(item)}
          </div>
          <!-- Removed modal-footer and all buttons -->
        </div>
      </div>
    `;
  }

  private renderEditableContent(item: DocItem) {
    if (isDoclingDocItem.TextItem(item)) {
      return html`
        <div class="editable-text">
          <textarea
            .value=${item.text || ''}
            @input=${(e: Event) => this.handleTextInput(item, e)}
            placeholder="Enter your text content here..."
          ></textarea>
        </div>
      `;
    } else if (isDoclingDocItem.TableItem(item)) {
      return html`
        <div class="editable-table">
          <div class="table-editor">
            ${item.data.grid.map((row, rowIndex) =>
              html`<div class="table-row">
                ${row.map((cell, cellIndex) =>
                  html`<input
                    type="text"
                    .value=${cell.text || ''}
                    @blur=${(e: Event) => this.handleTableCellBlur(item, rowIndex, cellIndex, e)}
                    class="table-cell-input"
                    placeholder="Cell content"
                  />`
                )}
              </div>`
            )}
          </div>
        </div>
      `;
    } else {
      return html`
        <div class="editable-text">
          <textarea
            .value=${(item as any).text || 'No editable content available'}
            @input=${(e: Event) =>
              this.updateItemData(
                item.self_ref,
                'text',
                (e.target as HTMLTextAreaElement).value
              )}
            placeholder="Enter your content here..."
          ></textarea>
        </div>
      `;
    }
  }

  private handleTextInput(item: DocItem, e: Event) {
    const value = (e.target as HTMLTextAreaElement).value;
    this.lastTextValue = value;
    // Debounce sending update
    if (this.textDebounceTimeout) clearTimeout(this.textDebounceTimeout);
    this.textDebounceTimeout = setTimeout(() => {
      this.sendTextUpdate(item, value);
    }, 1000); // 1 second debounce
  }

  private async sendTextUpdate(item: DocItem, value: string) {
    // Send granular update for only the text field
    const targetRef = `${item.self_ref}/text`;
    const newData = value; // send as string, not object
    // Dispatch a custom event for the update (replace with your WebSocket logic)
    const updateEvent = new CustomEvent('docling-modal-autosave', {
      detail: {
        targetRef,
        newData,
        timestamp: Date.now(),
      },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(updateEvent);
  }

  private handleTableCellInput(item: DocItem, rowIndex: number, cellIndex: number, e: Event) {
    const value = (e.target as HTMLInputElement).value;
    this.updateTableCell(item.self_ref, rowIndex, cellIndex, value);
    // Autosave: dispatch granular update for this cell
    const targetRef = `${item.self_ref}/data/grid/${rowIndex}/${cellIndex}/text`;
    const newData = value; // send as string, not object
    const updateEvent = new CustomEvent('docling-modal-autosave', {
      detail: {
        targetRef,
        newData,
        timestamp: Date.now(),
      },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(updateEvent);
  }

  // Add this new method for blur handling
  private handleTableCellBlur(item: DocItem, rowIndex: number, cellIndex: number, e: Event) {
    const value = (e.target as HTMLInputElement).value;
    // Dispatch autosave event on blur
    const targetRef = `${item.self_ref}/data/grid/${rowIndex}/${cellIndex}/text`;
    const newData = value; // send as string, not object
    const updateEvent = new CustomEvent('docling-modal-autosave', {
      detail: {
        targetRef,
        newData,
        timestamp: Date.now(),
      },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(updateEvent);
  }

  private updateItemData(selfRef: string, field: string, value: any) {
    if (!this.modifiedData.has(selfRef)) {
      this.modifiedData.set(selfRef, {});
    }
    const itemData = this.modifiedData.get(selfRef);
    itemData[field] = value;
  }

  private updateTableCell(
    selfRef: string,
    rowIndex: number,
    cellIndex: number,
    value: string
  ) {
    if (!this.modifiedData.has(selfRef)) {
      this.modifiedData.set(selfRef, { tableData: {} });
    }
    const itemData = this.modifiedData.get(selfRef);
    if (!itemData.tableData) itemData.tableData = {};
    if (!itemData.tableData[rowIndex]) itemData.tableData[rowIndex] = {};
    itemData.tableData[rowIndex][cellIndex] = value;
  }

  private updateAnnotationData(
    selfRef: string,
    annotationType: string,
    field: string,
    value: any
  ) {
    if (!this.modifiedData.has(selfRef)) {
      this.modifiedData.set(selfRef, { annotations: {} });
    }
    const itemData = this.modifiedData.get(selfRef);
    if (!itemData.annotations) itemData.annotations = {};
    if (!itemData.annotations[annotationType]) itemData.annotations[annotationType] = {};
    itemData.annotations[annotationType][field] = value;
  }

  private updateClassificationData(
    selfRef: string,
    classIndex: number,
    field: string,
    value: any
  ) {
    if (!this.modifiedData.has(selfRef)) {
      this.modifiedData.set(selfRef, { annotations: { classification: { predicted_classes: [] } } });
    }
    const itemData = this.modifiedData.get(selfRef);
    if (!itemData.annotations) itemData.annotations = {};
    if (!itemData.annotations.classification) itemData.annotations.classification = { predicted_classes: [] };
    if (!itemData.annotations.classification.predicted_classes[classIndex]) {
      itemData.annotations.classification.predicted_classes[classIndex] = {};
    }
    itemData.annotations.classification.predicted_classes[classIndex][field] = value;
  }

  private handleSave(item: DocItem) {
    const modifications = this.modifiedData.get(item.self_ref);
    if (modifications) {
      // Event deduplication: prevent duplicate saves within the debounce window
      const currentTime = Date.now();
      if (currentTime - this.lastSaveTimestamp < this.saveDebounceMs) {
        console.log('=== DUPLICATE SAVE PREVENTED ===');
        console.log('Last save was', currentTime - this.lastSaveTimestamp, 'ms ago, skipping duplicate');
        this.handleClose();
        return;
      }
      
      this.lastSaveTimestamp = currentTime;
      
      console.log('=== CUSTOM MODAL SAVE TRIGGERED ===');
      console.log('Saving modifications for item:', item.self_ref, modifications);
      
      // Call the onSave callback if provided (standard Lit approach)
      this.onSave?.(item, modifications);
      
      // SINGLE DISPATCH STRATEGY - Only dispatch one event to prevent duplicates
      const saveEvent = new CustomEvent('docling-modal-save', {
        detail: {
          targetRef: item.self_ref,
          originalItem: item,
          modifications: modifications,
          timestamp: currentTime,
          deduplicationId: `${item.self_ref}-${currentTime}`
        },
        bubbles: true,
        composed: true
      });
      
      console.log('=== DISPATCHING SINGLE MODAL SAVE EVENT ===');
      console.log('Event detail:', saveEvent.detail);
      this.dispatchEvent(saveEvent);
      console.log('=== SINGLE DISPATCH COMPLETED ===');
    }
    this.handleClose();
  }

  openModal(targetRef: string, originalItem: any) {
    console.log('=== ITEM MODAL OPENING ===');
    console.log('targetRef:', targetRef);
    console.log('originalItem:', originalItem);
    
    // Set the item data for the modal
    this.item = originalItem;
    this.isOpen = true;
    
    // Focus on textarea after modal opens
    this.updateComplete.then(() => {
      const textarea = this.shadowRoot?.querySelector('textarea') as HTMLTextAreaElement;
      if (textarea) {
        textarea.focus();
        textarea.select();
      }
    });
  }

  private handleBackdropClick = (e: Event) => {
    if (e.target === e.currentTarget) {
      this.handleClose();
    }
  };

  private handleClose() {
    this.isOpen = false;
    this.modifiedData.clear();
    this.onClose?.();
  }

  private handleBackdropClick(e: Event) {
    if (e.target === e.currentTarget) {
      this.handleClose();
    }
  }

  static styles = css`
    ${ItemView.styles}

    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background-color: hsl(0 0% 0% / 0.8);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 50;
      backdrop-filter: blur(4px);
    }

    .modal-content {
      background: hsl(0 0% 100%);
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.5rem;
      box-shadow: 0 10px 15px -3px hsl(0 0% 0% / 0.1), 0 4px 6px -2px hsl(0 0% 0% / 0.05);
      max-width: 42rem;
      width: 90vw;
      max-height: 85vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem;
      border-bottom: 1px solid hsl(214.3 31.8% 91.4%);
      background: hsl(0 0% 100%);
    }

    .modal-header h2 {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 600;
      color: hsl(222.2 84% 4.9%);
      line-height: 1.25;
    }

    .modal-close {
      background: none;
      border: none;
      width: 2rem;
      height: 2rem;
      border-radius: 0.25rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: hsl(215.4 16.3% 46.9%);
      font-size: 1.25rem;
      font-weight: 400;
      transition: all 0.2s ease;
    }

    .modal-close:hover {
      background: hsl(210 40% 96%);
      color: hsl(222.2 84% 4.9%);
    }

    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
      flex: 1;
      background: hsl(0 0% 100%);
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1.5rem;
      border-top: 1px solid hsl(214.3 31.8% 91.4%);
      background: hsl(210 40% 98%);
    }

    .btn-cancel {
      background: hsl(0 0% 100%);
      color: hsl(222.2 84% 4.9%);
      border: 1px solid hsl(214.3 31.8% 91.4%);
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.875rem;
      font-weight: 500;
      height: 2.25rem;
      transition: all 0.2s ease;
      font-family: inherit;
    }

    .btn-cancel:hover {
      background: hsl(210 40% 96%);
    }

    .btn-save {
      background: hsl(222.2 84% 4.9%);
      color: hsl(210 40% 98%);
      border: 1px solid hsl(222.2 84% 4.9%);
      padding: 0.5rem 1rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.875rem;
      font-weight: 500;
      height: 2.25rem;
      transition: all 0.2s ease;
      font-family: inherit;
    }

    .btn-save:hover {
      background: hsl(222.2 84% 4.9% / 0.9);
    }

    .editable-text {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .editable-text textarea {
      width: 100%;
      min-height: 20rem;
      padding: 0.75rem;
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.375rem;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 0.875rem;
      line-height: 1.5;
      resize: vertical;
      background-color: white !important;
      background: white !important;
      color: black !important;
      transition: border-color 0.2s ease;
      box-sizing: border-box;
      outline: none;
    }

    .editable-text textarea:focus {
      border-color: hsl(221.2 83.2% 53.3%);
      box-shadow: 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.2);
      background-color: white !important;
      background: white !important;
      color: black !important;
    }

    .editable-text textarea::placeholder {
      color: hsl(215.4 16.3% 46.9%);
    }

    .editable-table {
      display: block;
      margin-bottom: 1.5rem;
    }

    .table-editor {
      border: 1px solid hsl(214.3 31.8% 91.4%);
      border-radius: 0.375rem;
      overflow: auto;
      background: hsl(0 0% 100%);
      max-height: 400px;
      box-shadow: 0 1px 2px 0 hsl(0 0% 0% / 0.05);
    }

    .table-row {
      display: flex;
      background: hsl(0 0% 100%);
    }

    .table-row:nth-child(even) {
      background: hsl(210 40% 98%);
    }

    .table-cell-input {
      flex: 1;
      min-width: 120px;
      padding: 0.75rem;
      border: none;
      margin: 0;
      font-family: inherit;
      font-size: 0.875rem;
      background: transparent;
      color: hsl(222.2 84% 4.9%);
      transition: all 0.15s ease;
      box-sizing: border-box;
      outline: none;
    }

    .table-cell-input:not(:last-child) {
      border-right: 1px solid hsl(214.3 31.8% 91.4%);
    }

    .table-row:not(:last-child) .table-cell-input {
      border-bottom: 1px solid hsl(214.3 31.8% 91.4%);
    }

    .table-cell-input:focus {
      background: hsl(221.2 83.2% 53.3% / 0.05);
      box-shadow: inset 0 0 0 2px hsl(221.2 83.2% 53.3% / 0.2);
    }
  `;
}

