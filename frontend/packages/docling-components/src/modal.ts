import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

@customElement('docling-modal')
export class DoclingModal extends LitElement {
  @property({ type: String }) targetRef = '';
  @property({ type: Object }) originalItem = {};
  @property({ type: Boolean }) isOpen = false;
  @property({ type: Boolean }) saving = false;

  @state() private editedContent = '';
  @state() private isEditing = false;

  static styles = css`
    :host {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.3s ease, visibility 0.3s ease;
    }

    :host([open]) {
      opacity: 1;
      visibility: visible;
    }

    .modal-content {
      background: white;
      border-radius: 8px;
      padding: 24px;
      max-width: 600px;
      width: 90%;
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e5e7eb;
    }

    .modal-title {
      font-size: 18px;
      font-weight: 600;
      color: #111827;
    }

    .close-button {
      background: none;
      border: none;
      font-size: 24px;
      cursor: pointer;
      color: #6b7280;
      padding: 4px;
      border-radius: 4px;
    }

    .close-button:hover {
      background: #f3f4f6;
      color: #111827;
    }

    .content-area {
      margin-bottom: 20px;
    }

    .content-label {
      display: block;
      font-weight: 500;
      color: #374151;
      margin-bottom: 8px;
    }

    .content-textarea {
      width: 100%;
      min-height: 120px;
      padding: 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-family: inherit;
      font-size: 14px;
      line-height: 1.5;
      resize: vertical;
    }

    .content-textarea:focus {
      outline: none;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    @keyframes spin {
      100% {
        transform: rotate(360deg);
      }
    }

    .saving-spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid #3b82f6;
      border-bottom-color: transparent;
      border-radius: 50%;
      margin-right: 4px;
      animation: spin 1s linear infinite;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    // Listen for click events to close modal when clicking outside
    this.addEventListener('click', this.handleBackdropClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('click', this.handleBackdropClick);
  }

  private handleBackdropClick = (e: Event) => {
    if (e.target === this) {
      this.closeModal();
    }
  };

  openModal(targetRef: string, originalItem: any) {
    console.log('=== MODAL OPENING ===');
    console.log('targetRef:', targetRef);
    console.log('originalItem:', originalItem);
    
    this.targetRef = targetRef;
    this.originalItem = originalItem;
    this.editedContent = originalItem?.text || '';
    this.isOpen = true;
    this.setAttribute('open', '');
    
    // Focus on textarea after modal opens
    this.updateComplete.then(() => {
      const textarea = this.shadowRoot?.querySelector('.content-textarea') as HTMLTextAreaElement;
      if (textarea) {
        textarea.focus();
        textarea.select();
      }
    });
  }

  closeModal() {
    console.log('=== MODAL CLOSING ===');
    this.isOpen = false;
    this.removeAttribute('open');
    this.editedContent = '';
    this.targetRef = '';
    this.originalItem = {};
  }

  private autosaveTimeout?: ReturnType<typeof setTimeout>;
  private handleContentChange = (e: Event) => {
    const target = e.target as HTMLTextAreaElement;
    this.editedContent = target.value;
    // Debounce autosave
    if (this.autosaveTimeout) clearTimeout(this.autosaveTimeout);
    this.autosaveTimeout = setTimeout(() => {
      if (typeof this.originalItem?.text !== 'undefined') {
        const targetRef = `${this.targetRef}/text`;
        const newData = this.editedContent; // send as string, not object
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
    }, 500);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      this.closeModal();
    }
  };

  render() {
    const isTextEdit = typeof this.originalItem?.text !== 'undefined';
    return html`
      <div class="modal-content" @click=${(e: Event) => e.stopPropagation()}>
        <div class="modal-header" style="display: flex; align-items: center; gap: 0.5rem;">
          <h3 class="modal-title">Edit Content</h3>
          ${this.saving
            ? html`<span style="display: flex; align-items: center; font-size: 0.95em; color: #888; margin-left: 8px;">
                <span class="saving-spinner"></span>
                Saving...
              </span>`
            : null}
          <button class="close-button" @click=${this.closeModal}>×</button>
        </div>
        <div class="content-area">
          <textarea
            class="content-textarea"
            .value=${this.editedContent}
            @input=${this.handleContentChange}
            @keydown=${this.handleKeyDown}
            placeholder="Enter your content here..."
          ></textarea>
        </div>
        <!-- Removed save and cancel buttons - auto-save only -->
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'docling-modal': DoclingModal;
  }

  interface Window {
    doclingModalCallback?: (targetRef: string, modifications: any) => void;
  }
}