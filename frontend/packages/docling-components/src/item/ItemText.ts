import {
  isDoclingDocItem,
  PageItem,
  ProvenanceItem,
  TextItem,
} from '@docling/docling-core';
import { css, html, TemplateResult } from 'lit';
import { DoclingItemElement } from './ItemElement';
import { customDoclingItemElement, normalBbox } from '.';

@customDoclingItemElement('docling-item-text')
export class ItemText extends DoclingItemElement<TextItem> {
  renderItem(
    item: TextItem,
    page: PageItem,
    prov?: ProvenanceItem
  ): TemplateResult {
    const hClass = isDoclingDocItem.SectionHeaderItem(item) ? 'header' : '';
    const ref = item.self_ref ? `#${item.self_ref.replace(/^#\//, '')}` : '';

    // Derive appropriate font size for drawing in a specific provenance.
    if (prov) {
      const { l, r, t, b } = normalBbox(prov.bbox, page);
      const sizeApprox = Math.sqrt(((r - l) * (b - t)) / item.text.length);
      const size = Math.min(Math.floor(1.25 * sizeApprox), (b - t) / 1.25);

      const [tl, tu] = (prov.charspan as [number, number]) ?? [
        0,
        item.text.length,
      ];
      const text = item.text.substring(tl, tu);

      return html`
        <div class="item-container">
          <span class="item-ref">${ref}</span>
          <p
            class=${hClass}
            style="font-size: ${size}px; line-height: ${1.25 * size}px"
          >
            ${text}
          </p>
        </div>
      `;
    } else {
      return html`
        <div class="item-container">
          <span class="item-ref">${ref}</span>
          <p class=${hClass}>${item.text}</p>
        </div>
      `;
    }
  }

  canDrawItem(item: object): item is TextItem {
    return (
      isDoclingDocItem.TextItem(item) ||
      isDoclingDocItem.SectionHeaderItem(item) ||
      isDoclingDocItem.ListItem(item)
    );
  }

  static styles = [
    super.styles ?? [],
    css`
      .item-container {
        display: flex;
        align-items: flex-start;
        gap: 0.5em;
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
        margin: 2px 0;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        align-self: flex-start;
      }
      p {
        margin: 0;
        overflow-wrap: anywhere;
        font-size: 1rem;
        line-height: 1.25rem;
      }
      .header {
        font-weight: bold;
      }
    `,
  ];
}