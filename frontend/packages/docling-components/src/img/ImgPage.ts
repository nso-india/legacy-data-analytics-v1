import {
  DocItem,
  isDoclingDocItem,
  PageItem,
  ProvenanceItem,
} from '@docling/docling-core';
import { css, html, LitElement, nothing, svg } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { normalBbox } from '../item';
import { ItemOverlay, ItemTooltip, ItemModal } from '../item/ItemView';
import { ImgTrace } from './ImgTrace';

@customElement('docling-img-page')
export class ImgPage extends LitElement {
  @property({ type: Object })
  page?: PageItem;

  @property({ type: Array })
  items?: DocItem[];

  @property({ type: Boolean })
  pagenumbers: boolean = false;

  @property({ type: Boolean })
  contenttags: boolean = false;

  @property()
  itemPart?: (page: PageItem, item: DocItem) => string;

  @property()
  itemStyle?: (page: PageItem, item: DocItem) => string;

  @property()
  onClickItem?: (ev: MouseEvent, page: PageItem, item?: DocItem) => void;

  @property({ type: Boolean })
  backdrop?: boolean;

  @property({ type: Object })
  overlay?: ItemOverlay;

  @property({ type: Object })
  tooltip?: ItemTooltip;

  @property({ type: Object })
  modal?: ItemModal;

  @property({ type: Object })
  trace?: ImgTrace;

  // Analyze content types on this page
  private getContentTypes(): string[] {
    if (!this.items || !this.page) return [];
    
    const contentTypes = new Set<string>();
    const pageNo = this.page.page_no;
    
    this.items.forEach(item => {
      const hasProvOnPage = item.prov?.some(p => p.page_no === pageNo);
      if (hasProvOnPage) {
        if (isDoclingDocItem.TextItem(item)) {
          contentTypes.add('text');
        } else if (isDoclingDocItem.TableItem(item)) {
          contentTypes.add('table');
        } else if (isDoclingDocItem.PictureItem(item)) {
          contentTypes.add('picture');
        }
      }
    });
    
    return Array.from(contentTypes);
  }

  render() {
    if (this.page?.image) {
      const { image, size, page_no } = this.page;
      const { width = 1, height = 1 } = size;

      const handleClick =
        this.onClickItem && this.page
          ? (e: MouseEvent, item?: DocItem) =>
              this.onClickItem?.(e, this.page!, item)
          : undefined;

      return html`
        <div class="page" @onclick=${(e: MouseEvent) => handleClick?.(e)}>
          <!-- page-ref tag removed as requested -->
          <svg
            class="base"
            width=${image.size.width}
            viewBox="0 0 ${width} ${height}"
          >
            ${this.backdrop
              ? svg`
                <image
                  class="backdrop"
                  href=${image.uri}
                  width=${width}
                  height=${height}
                />

                <clippath id="clip-page-${page_no}">
                  ${this.items?.map(item => {
                    const prov = item.prov?.find(p => p.page_no === page_no);

                    if (prov) {
                      const { l, r, t, b } = normalBbox(prov.bbox, this.page!);

                      return svg`<rect
                        x=${l}
                        y=${t}
                        width=${r - l}
                        height=${b - t}
                      />`;
                    }
                  })}
                </clippath>
              `
              : nothing}

            <image
              id="image"
              href=${image.uri}
              clip-path="url(#clip-page-${page_no})"
              width=${width}
              height=${height}
            />

            ${(() => {
              // Collect all tag positions and info
              const tagHeight = 14; // Increased from 9 for more vertical padding
              const tagPadX = 2;
              const tagPadY = 3; // Increased from 1 for more vertical padding
              const tagGap = 2;
              const tagInfos: Array<{r: number, t: number, label: string, type: string, item: DocItem, prov: ProvenanceItem, l: number, b: number, extra: string}> = [];
              (this.items ?? [])
                .filter(item => isDoclingDocItem.TableItem(item)) // Only process table items
                .forEach(item => {
                (item.prov ?? [])
                  .filter(p => p.page_no === page_no)
                  .forEach(prov => {
                    const { l, r, t, b } = normalBbox(prov.bbox, this.page!);
                    const type = 'table'; // Since we're only processing tables now
                    const extra = this.itemPart ? ' ' + this.itemPart(this.page!, item) : '';
                    
                    // Generate label - use table_name for tables in view mode, self_ref for edit mode
                    let label = '';
                    // Check if we're in edit mode
                    const isEditMode = window.location.pathname.includes('/edit');
                    const tableName = (item as any).table_name;
                    
                    if (!isEditMode && tableName) {
                      // View mode: use table_name if available
                      label = tableName;
                    } else {
                      // Edit mode or no table_name: use self_ref
                      label = item.self_ref ? `#${item.self_ref.replace(/^#\//, '')}` : (type ? `#${type}` : '');
                    }
                    tagInfos.push({r, t, label, type, item, prov, l, b, extra});
                  });
              });
              // Sort by y (t) then x (r) for consistent stacking
              tagInfos.sort((a, b) => a.t - b.t || a.r - b.r);
              // Assign vertical offsets to avoid overlap for tags that are close
              const placed: Array<{r: number, t: number, offset: number}> = [];
              const threshold = tagHeight + tagGap; // minimum vertical gap
              tagInfos.forEach(info => {
                // Find all already placed tags that are close in x (r) and y (t)
                let offset = 0;
                for (const p of placed) {
                  if (Math.abs(info.r - p.r) < 20 && Math.abs(info.t - (p.t + p.offset)) < threshold) {
                    offset = Math.max(offset, p.offset + threshold);
                  }
                }
                placed.push({r: info.r, t: info.t, offset});
                info.offset = offset;
              });
              // Render overlays and tags with vertical separation
              return tagInfos.map(info => {
                const {l, r, t, b, label, type, item, prov, extra, offset} = info;
                const tagWidth = label.length * 6 + tagPadX * 2;
                // Position tag at the top center of the table instead of right side
                let tagX = l + (r - l) / 2 - tagWidth / 2; // Center horizontally over the table
                let tagY = t - tagHeight - 4; // Position above the table with some gap
                
                // Ensure tag stays within bounds
                if (tagX < 0) tagX = 2;
                if (tagY < 0) tagY = 2;
                
                // Use theme color #295887
                const themeColor = '#295887';
                return svg`
                  ${this.layOver(item, prov)}
                  <rect
                    part=${`item${type ? ' ' + type : ''}${extra}`}
                    style=${this.itemStyle?.(this.page!, item)}
                    x=${l}
                    y=${t}
                    width=${r - l}
                    height=${b - t}
                    vector-effect="non-scaling-stroke"
                    @click=${(e: MouseEvent) => {
                      e.stopPropagation();
                      const isClickableItem =
                        isDoclingDocItem.TextItem(item) ||
                        isDoclingDocItem.TableItem(item);
                      if (isClickableItem && this.modal?.canDrawItem(item)) {
                        this.attachModal(item, prov);
                      } else if (handleClick) {
                        handleClick(e, item);
                      }
                    }}
                    @mouseenter=${(e: MouseEvent) => {
                      const bounds = (
                        e.currentTarget as HTMLDivElement
                      ).getBoundingClientRect();
                      const areas = [
                        bounds.top * window.innerWidth,
                        (window.innerWidth - bounds.right) * window.innerHeight,
                        (window.innerHeight - bounds.bottom) * window.innerWidth,
                        bounds.left * window.innerHeight,
                      ];
                      const maxArea = Math.max(...areas);
                      const quadrant = areas.findIndex(a => a === maxArea);
                      this.attachTooltip(item, prov, bounds, quadrant);
                    }}
                    @mouseleave=${() => this.removeTooltip()}
                  />
                  <g part="item-label ${type}">
                    <rect
                      class="tag-background"
                      x=${tagX}
                      y=${tagY}
                      rx="4" ry="4"
                      width="${tagWidth}"
                      height="${tagHeight}"
                      fill="#295887"
                      fill-opacity="1"
                      stroke="none"
                      style="fill: #295887 !important; fill-opacity: 1 !important; stroke: none !important; stroke-width: 0 !important; cursor: default !important; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.15));"
                    />
                    <text
                      x=${tagX + tagPadX}
                      y=${tagY + tagHeight/2 + 3}
                      font-size="9"
                      fill="white"
                      font-weight="500"
                      font-family="monospace, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
                      style="pointer-events:none;user-select:none;"
                    >${label}</text>
                  </g>
                `;
              });
            })()}
          </svg>

          ${this.renderTrace()}
          ${this.pagenumbers
            ? html`<header
                  part="page-number-top"
                  class="page-number-top"
                  title="Page ${page_no}"
                >
                  ${page_no}
                </header>

                <header
                  part="page-number-bottom"
                  class="page-number-bottom"
                  title="Page ${page_no}"
                >
                  ${page_no}
                </header>`
            : nothing}
            
          ${this.contenttags
            ? html`<div
                part="content-tags-sidebar"
                class="content-tags-sidebar"
                title="Content Types"
              >
                ${this.getContentTypes().map(type => {
                  // Shadcn-style subtle colors
                  const styles = {
                    text: { variant: 'default', label: 'Text' },
                    table: { variant: 'secondary', label: 'Table' },
                    picture: { variant: 'outline', label: 'Image' },
                  };
                  const style = styles[type as keyof typeof styles] || { variant: 'default', label: type };
                  return html`<span
                    class="content-tag content-tag-${type} content-tag-${style.variant}"
                    part="content-tag content-tag-${type}"
                  >
                    ${style.label}
                  </span>`;
                })}
              </div>`
            : nothing}
        </div>
      `;
    } else {
      // Show helpful message for documents without page images (e.g., Excel files)
      return html`
        <div class="no-page-image-container" style="
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 400px;
          padding: 3rem 2rem;
          background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
          border-radius: 8px;
          margin: 1rem;
        ">
          <div style="
            background: white;
            padding: 2.5rem;
            border-radius: 12px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            max-width: 500px;
            text-align: center;
          ">
            <h3 style="
              font-size: 1.25rem;
              font-weight: 600;
              color: #1f2937;
              margin-bottom: 1rem;
            ">Document Processing Required</h3>
            <p style="
              color: #6b7280;
              margin-bottom: 1.5rem;
              line-height: 1.6;
            ">
              This document (Excel or spreadsheet) doesn't have page images. 
              Please approve the document to extract and process the tables for viewing and editing.
            </p>
            <div style="
              background: #eff6ff;
              border-left: 4px solid #3b82f6;
              padding: 1rem;
              border-radius: 4px;
              text-align: left;
              font-size: 0.875rem;
              color: #1e40af;
            ">
              <strong style="display: block; margin-bottom: 0.5rem;">Next Steps:</strong>
              <ol style="margin: 0; padding-left: 1.25rem;">
                <li style="margin-bottom: 0.5rem;">Review any AI-suggested corrections in the right sidebar</li>
                <li style="margin-bottom: 0.5rem;">Make necessary edits to table data</li>
                <li>Click the <strong>"Approve Document"</strong> button to finalize processing</li>
              </ol>
            </div>
          </div>
        </div>
      `;
    }
  }

  private layOver(item: DocItem, prov: ProvenanceItem) {
    if (this.overlay?.canDrawItem(item)) {
      const clone = this.overlay.cloneNode(true) as ItemOverlay;
      clone.item = item;
      clone.page = this.page;
      clone.prov = prov;

      const { l, r, t, b } = normalBbox(prov.bbox, this.page!);
      const overlayClass = isDoclingDocItem.PictureItem(item)
        ? 'softOverlay'
        : 'hardOverlay';

      return svg`<foreignObject part="overlay" class=${overlayClass} x=${l} y=${t} width=${r - l} height=${b - t}>${clone}</foreignObject>`;
    }
  }

  private attachTooltip(
    item: DocItem,
    prov: ProvenanceItem,
    bounds: DOMRect,
    quadrant: number
  ) {
    if (this.tooltip?.canDrawItem(item)) {
      const clone = this.tooltip.cloneNode(true) as ItemTooltip;
      clone.id = 'tooltip';
      clone.setAttribute('part', 'tooltip');
      clone.className = 'tooltip';
      clone.setAttribute(
        'style',
        `
        ${
          quadrant === 1
            ? `left: ${bounds.right}px`
            : quadrant === 3
              ? `right: ${window.outerWidth - bounds.left}px`
              : `left: calc(${bounds.left}px - 2rem)`
        };
        ${
          quadrant === 0
            ? `bottom: ${window.innerHeight - bounds.top}px`
            : quadrant === 2
              ? `top: ${bounds.bottom}px`
              : `top: calc(${bounds.top}px - 2rem)`
        };
        max-width: ${2 * Math.max(prov.bbox.r - prov.bbox.l, 200)}px;
        `
      );
      clone.item = item;
      clone.page = this.page!;

      this.renderRoot.appendChild(clone);
    }
  }

  private removeTooltip() {
    this.renderRoot.querySelector('#tooltip')?.remove();
  }

  private attachModal(item: DocItem, prov: ProvenanceItem) {
    if (this.modal?.canDrawItem(item)) {
      // Remove any existing modal
      this.removeModal();
      
      const clone = this.modal.cloneNode(true) as ItemModal;
      clone.id = 'modal';
      clone.setAttribute('part', 'modal');
      clone.isOpen = true;
      clone.item = item;
      clone.page = this.page!;
      clone.prov = prov;
      
      // Set up save and close callbacks
      clone.onSave = (item: DocItem, modifiedContent: any) => {
        console.log('Modal save callback - Item:', item.self_ref);
        console.log('Modified content:', modifiedContent);
        // You can emit a custom event here or call a parent callback
        this.dispatchEvent(new CustomEvent('item-modified', {
          detail: { item, modifiedContent },
          bubbles: true
        }));
      };
      
      clone.onClose = () => {
        this.removeModal();
      };

      // Append to document body to ensure it's on top
      document.body.appendChild(clone);
    }
  }

  private removeModal() {
    const existingModal = document.getElementById('modal');
    if (existingModal) {
      existingModal.remove();
    }
  }

  private renderTrace() {
    if (this.trace) {
      const clone = this.trace.cloneNode(true) as ImgTrace;
      clone.page = this.page;
      clone.items = this.items;
      return clone;
    }
  }

  static styles = [
    super.styles ?? [],
    css`
      .page {
        position: relative;
        width: fit-content;
        color: black;
      }
      .page-ref {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 10;
        display: inline-block;
        padding: 1px 6px;
        background-color: #f5f5ff;
        border-radius: 4px;
        font-size: 0.7em;
        font-family: monospace;
        color: #4a4aff;
        border: 1px solid #e0e0ff;
        white-space: nowrap;
        margin: 2px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
      }
      .base {
        max-width: 100%;
      }
      svg:not(.base) {
        position: absolute;
        inset: 0;
      }
      .backdrop {
        opacity: 0.3;
      }
      .page-number-top,
      .page-number-bottom {
        position: absolute;
        left: 0;
        width: fit-content;
        padding: 0 0.25rem;
        font-size: 0.75rem;
        line-height: 1rem;
        color: rgb(120, 120, 120);
        mix-blend-mode: difference;
      }
      .page-number-top {
        top: 0;
      }
      .page-number-bottom {
        bottom: 0;
      }
      .content-tags-sidebar {
        position: absolute;
        left: 0;
        bottom: 0;
        display: flex;
        justify-content: flex-start;
        gap: 0.25rem;
        padding: 0.5rem;
        pointer-events: none;
      }
      /* Shadcn-style content tag variants */
      .content-tag {
        display: inline-flex;
        align-items: center;
        font-size: 0.75rem;
        font-weight: 500;
        padding: 0.125rem 0.5rem;
        border-radius: 0.375rem;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        line-height: 1.25rem;
        transition: all 0.2s ease-in-out;
        white-space: nowrap;
      }
      /* Default variant - subtle gray */
      .content-tag-default {
        background-color: hsl(210 40% 4%);
        color: hsl(210 40% 98%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
      }
      /* Secondary variant - muted */
      .content-tag-secondary {
        background-color: hsl(210 40% 96%);
        color: hsl(222.2 84% 4.9%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
      }
      /* Outline variant - border only */
      .content-tag-outline {
        background-color: transparent;
        color: hsl(222.2 84% 4.9%);
        border: 1px solid hsl(214.3 31.8% 91.4%);
        backdrop-filter: blur(8px);
        background-color: hsla(0, 0%, 100%, 0.8);
      }
      rect {
        fill: blue;
        fill-opacity: 0.0001;
        stroke: grey;
        stroke-width: 1px;
        stroke-dasharray: 1;
        cursor: pointer;
      }
      rect.tag-background {
        fill: #295887 !important;
        fill-opacity: 1 !important;
        stroke: none !important;
        stroke-width: 0 !important;
        stroke-dasharray: none !important;
        cursor: default !important;
      }
      rect:hover {
        fill-opacity: 0.1;
        stroke: blue;
      }
      rect.tag-background:hover {
        fill: #295887 !important;
        fill-opacity: 1 !important;
        stroke: none !important;
      }
      rect:target {
        stroke: blue;
        stroke-width: 3px;
        stroke-dasharray: none;
      }
      .hardOverlay,
      .softOverlay {
        font-size: 62.5%;
        background-color: white;
      }
      .softOverlay {
        opacity: 0.9;
      }
      .tooltip {
        position: fixed;
        z-index: 100;
        padding: 1rem;
        margin: 1rem;
        background: white;
        border: 1px solid rgb(230, 230, 230);
        box-shadow: 0 0.5rem 1rem 0 rgba(0, 0, 0, 0.2);
      }
    `,
  ];
}
