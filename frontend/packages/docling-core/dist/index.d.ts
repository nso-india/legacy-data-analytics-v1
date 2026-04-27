/**
/* This file was automatically generated from pydantic models by running pydantic2ts.
/* Do not modify it by hand - just update the pydantic models and then re-run the script
*/
/**
 * CoordOrigin.
 */
type CoordOrigin = "TOPLEFT" | "BOTTOMLEFT";
/**
 * ContentLayer.
 */
type ContentLayer = "body" | "furniture";
/**
 * CodeLanguageLabel.
 */
type CodeLanguageLabel = "Ada" | "Awk" | "Bash" | "bc" | "C" | "C#" | "C++" | "CMake" | "COBOL" | "CSS" | "Ceylon" | "Clojure" | "Crystal" | "Cuda" | "Cython" | "D" | "Dart" | "dc" | "Dockerfile" | "Elixir" | "Erlang" | "FORTRAN" | "Forth" | "Go" | "HTML" | "Haskell" | "Haxe" | "Java" | "JavaScript" | "Julia" | "Kotlin" | "Lisp" | "Lua" | "Matlab" | "MoonScript" | "Nim" | "OCaml" | "ObjectiveC" | "Octave" | "PHP" | "Pascal" | "Perl" | "Prolog" | "Python" | "Racket" | "Ruby" | "Rust" | "SML" | "SQL" | "Scala" | "Scheme" | "Swift" | "TypeScript" | "unknown" | "VisualBasic" | "XML" | "YAML";
/**
 * ContentLayer.
 */
type ContentLayer1 = "body" | "furniture";
/**
 * DocItemLabel.
 */
type DocItemLabel = "caption" | "chart" | "footnote" | "formula" | "list_item" | "page_footer" | "page_header" | "picture" | "section_header" | "table" | "text" | "title" | "document_index" | "code" | "checkbox_selected" | "checkbox_unselected" | "form" | "key_value_region" | "paragraph" | "reference";
/**
 * ContentLayer.
 */
type ContentLayer2 = "body" | "furniture";
/**
 * GroupLabel.
 */
type GroupLabel = "unspecified" | "list" | "ordered_list" | "chapter" | "section" | "sheet" | "slide" | "form_area" | "key_value_area" | "comment_section" | "inline";
/**
 * ContentLayer.
 */
type ContentLayer3 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer4 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer5 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer6 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer7 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer8 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer9 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer10 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer11 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer12 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer13 = "body" | "furniture";
/**
 * GraphCellLabel.
 */
type GraphCellLabel = "unspecified" | "key" | "value" | "checkbox";
/**
 * GraphLinkLabel.
 */
type GraphLinkLabel = "unspecified" | "to_value" | "to_key" | "to_parent" | "to_child";
/**
 * ContentLayer.
 */
type ContentLayer14 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer15 = "body" | "furniture";
/**
 * ContentLayer.
 */
type ContentLayer16 = "body" | "furniture";
/**
 * BoundingBox.
 */
interface BoundingBox {
    l: number;
    t: number;
    r: number;
    b: number;
    coord_origin?: CoordOrigin;
}
/**
 * CodeItem.
 */
interface CodeItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer;
    label?: "code";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
    code_language?: CodeLanguageLabel;
}
/**
 * RefItem.
 */
interface RefItem {
    $ref: string;
}
/**
 * ProvenanceItem.
 */
interface ProvenanceItem {
    page_no: number;
    bbox: BoundingBox;
    /**
     * @minItems 2
     * @maxItems 2
     */
    charspan: [unknown, unknown];
}
/**
 * Formatting.
 */
interface Formatting {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    strikethrough?: boolean;
}
/**
 * ImageRef.
 */
interface ImageRef {
    mimetype: string;
    dpi: number;
    size: Size;
    uri: string;
}
/**
 * Size.
 */
interface Size {
    width?: number;
    height?: number;
}
/**
 * DocItem.
 */
interface DocItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer1;
    label: DocItemLabel;
    prov?: ProvenanceItem[];
}
/**
 * DoclingDocument.
 */
interface DoclingDocument {
    schema_name?: "DoclingDocument";
    version?: string;
    name: string;
    origin?: DocumentOrigin | null;
    furniture?: GroupItem;
    body?: GroupItem1;
    groups?: (OrderedList | UnorderedList | InlineGroup | GroupItem2)[];
    texts?: (TitleItem | SectionHeaderItem | ListItem | CodeItem | FormulaItem | TextItem)[];
    pictures?: PictureItem[];
    tables?: TableItem[];
    key_value_items?: KeyValueItem[];
    form_items?: FormItem[];
    pages?: {
        [k: string]: PageItem;
    };
}
/**
 * FileSource.
 */
interface DocumentOrigin {
    mimetype: string;
    binary_hash: number;
    filename: string;
    uri?: string | null;
}
/**
 * @deprecated
 * GroupItem.
 */
interface GroupItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer2;
    name?: string;
    label?: GroupLabel;
}
/**
 * GroupItem.
 */
interface GroupItem1 {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer2;
    name?: string;
    label?: GroupLabel;
}
/**
 * OrderedList.
 */
interface OrderedList {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer3;
    name?: string;
    label?: "ordered_list";
}
/**
 * UnorderedList.
 */
interface UnorderedList {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer4;
    name?: string;
    label?: "list";
}
/**
 * InlineGroup.
 */
interface InlineGroup {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer5;
    name?: string;
    label?: "inline";
}
/**
 * GroupItem.
 */
interface GroupItem2 {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer2;
    name?: string;
    label?: GroupLabel;
}
/**
 * TitleItem.
 */
interface TitleItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer6;
    label?: "title";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
}
/**
 * SectionItem.
 */
interface SectionHeaderItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer7;
    label?: "section_header";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
    level?: number;
}
/**
 * SectionItem.
 */
interface ListItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer8;
    label?: "list_item";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
    enumerated?: boolean;
    marker?: string;
}
/**
 * FormulaItem.
 */
interface FormulaItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer9;
    label?: "formula";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
}
/**
 * TextItem.
 */
interface TextItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer10;
    label: "caption" | "checkbox_selected" | "checkbox_unselected" | "footnote" | "page_footer" | "page_header" | "paragraph" | "reference" | "text";
    prov?: ProvenanceItem[];
    orig: string;
    text: string;
    formatting?: Formatting | null;
    hyperlink?: string | null;
}
/**
 * PictureItem.
 */
interface PictureItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer11;
    label?: "picture" | "chart";
    prov?: ProvenanceItem[];
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
    annotations?: (PictureClassificationData | PictureDescriptionData | PictureMoleculeData | PictureMiscData | PictureTabularChartData | PictureLineChartData | PictureBarChartData | PictureStackedBarChartData | PicturePieChartData | PictureScatterChartData)[];
}
/**
 * PictureClassificationData.
 */
interface PictureClassificationData {
    kind?: "classification";
    provenance: string;
    predicted_classes: PictureClassificationClass[];
}
/**
 * PictureClassificationData.
 */
interface PictureClassificationClass {
    class_name: string;
    confidence: number;
}
/**
 * PictureDescriptionData.
 */
interface PictureDescriptionData {
    kind?: "description";
    text: string;
    provenance: string;
}
/**
 * PictureMoleculeData.
 */
interface PictureMoleculeData {
    kind?: "molecule_data";
    smi: string;
    confidence: number;
    class_name: string;
    segmentation: [unknown, unknown][];
    provenance: string;
}
/**
 * PictureMiscData.
 */
interface PictureMiscData {
    kind?: "misc";
    content: {
        [k: string]: unknown;
    };
}
/**
 * Base class for picture chart data.
 *
 * Attributes:
 *     title (str): The title of the chart.
 *     chart_data (TableData): Chart data in the table format.
 */
interface PictureTabularChartData {
    title: string;
    kind?: "tabular_chart_data";
    chart_data: TableData;
}
/**
 * BaseTableData.
 */
interface TableData {
    table_cells?: TableCell[];
    num_rows?: number;
    num_cols?: number;
    /**
     * grid.
     */
    grid: TableCell[][];
}
/**
 * TableCell.
 */
interface TableCell {
    bbox?: BoundingBox | null;
    row_span?: number;
    col_span?: number;
    start_row_offset_idx: number;
    end_row_offset_idx: number;
    start_col_offset_idx: number;
    end_col_offset_idx: number;
    text: string;
    column_header?: boolean;
    row_header?: boolean;
    row_section?: boolean;
}
/**
 * Represents data of a line chart.
 *
 * Attributes:
 *     kind (Literal["line_chart_data"]): The type of the chart.
 *     x_axis_label (str): The label for the x-axis.
 *     y_axis_label (str): The label for the y-axis.
 *     lines (List[ChartLine]): A list of lines in the chart.
 */
interface PictureLineChartData {
    title: string;
    kind?: "line_chart_data";
    x_axis_label: string;
    y_axis_label: string;
    lines: ChartLine[];
}
/**
 * Represents a line in a line chart.
 *
 * Attributes:
 *     label (str): The label for the line.
 *     values (List[Tuple[float, float]]): A list of (x, y) coordinate pairs
 *         representing the line's data points.
 */
interface ChartLine {
    label: string;
    values: [unknown, unknown][];
}
/**
 * Represents data of a bar chart.
 *
 * Attributes:
 *     kind (Literal["bar_chart_data"]): The type of the chart.
 *     x_axis_label (str): The label for the x-axis.
 *     y_axis_label (str): The label for the y-axis.
 *     bars (List[ChartBar]): A list of bars in the chart.
 */
interface PictureBarChartData {
    title: string;
    kind?: "bar_chart_data";
    x_axis_label: string;
    y_axis_label: string;
    bars: ChartBar[];
}
/**
 * Represents a bar in a bar chart.
 *
 * Attributes:
 *     label (str): The label for the bar.
 *     values (float): The value associated with the bar.
 */
interface ChartBar {
    label: string;
    values: number;
}
/**
 * Represents data of a stacked bar chart.
 *
 * Attributes:
 *     kind (Literal["stacked_bar_chart_data"]): The type of the chart.
 *     x_axis_label (str): The label for the x-axis.
 *     y_axis_label (str): The label for the y-axis.
 *     stacked_bars (List[ChartStackedBar]): A list of stacked bars in the chart.
 */
interface PictureStackedBarChartData {
    title: string;
    kind?: "stacked_bar_chart_data";
    x_axis_label: string;
    y_axis_label: string;
    stacked_bars: ChartStackedBar[];
}
/**
 * Represents a stacked bar in a stacked bar chart.
 *
 * Attributes:
 *     label (List[str]): The labels for the stacked bars. Multiple values are stored
 *         in cases where the chart is "double stacked," meaning bars are stacked both
 *         horizontally and vertically.
 *     values (List[Tuple[str, int]]): A list of values representing different segments
 *         of the stacked bar along with their label.
 */
interface ChartStackedBar {
    label: string[];
    values: [unknown, unknown][];
}
/**
 * Represents data of a pie chart.
 *
 * Attributes:
 *     kind (Literal["pie_chart_data"]): The type of the chart.
 *     slices (List[ChartSlice]): A list of slices in the pie chart.
 */
interface PicturePieChartData {
    title: string;
    kind?: "pie_chart_data";
    slices: ChartSlice[];
}
/**
 * Represents a slice in a pie chart.
 *
 * Attributes:
 *     label (str): The label for the slice.
 *     value (float): The value represented by the slice.
 */
interface ChartSlice {
    label: string;
    value: number;
}
/**
 * Represents data of a scatter chart.
 *
 * Attributes:
 *     kind (Literal["scatter_chart_data"]): The type of the chart.
 *     x_axis_label (str): The label for the x-axis.
 *     y_axis_label (str): The label for the y-axis.
 *     points (List[ChartPoint]): A list of points in the scatter chart.
 */
interface PictureScatterChartData {
    title: string;
    kind?: "scatter_chart_data";
    x_axis_label: string;
    y_axis_label: string;
    points: ChartPoint[];
}
/**
 * Represents a point in a scatter chart.
 *
 * Attributes:
 *     value (Tuple[float, float]): A (x, y) coordinate pair representing a point in a
 *         chart.
 */
interface ChartPoint {
    /**
     * @minItems 2
     * @maxItems 2
     */
    value: [unknown, unknown];
}
/**
 * TableItem.
 */
interface TableItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer12;
    label?: "document_index" | "table";
    prov?: ProvenanceItem[];
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
    data: TableData;
}
/**
 * KeyValueItem.
 */
interface KeyValueItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer13;
    label?: "key_value_region";
    prov?: ProvenanceItem[];
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
    graph: GraphData;
}
/**
 * GraphData.
 */
interface GraphData {
    cells?: GraphCell[];
    links?: GraphLink[];
}
/**
 * GraphCell.
 */
interface GraphCell {
    label: GraphCellLabel;
    cell_id: number;
    text: string;
    orig: string;
    prov?: ProvenanceItem | null;
    item_ref?: RefItem | null;
}
/**
 * GraphLink.
 */
interface GraphLink {
    label: GraphLinkLabel;
    source_cell_id: number;
    target_cell_id: number;
}
/**
 * FormItem.
 */
interface FormItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer14;
    label?: "form";
    prov?: ProvenanceItem[];
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
    graph: GraphData;
}
/**
 * PageItem.
 */
interface PageItem {
    size: Size;
    image?: ImageRef | null;
    page_no: number;
}
/**
 * FloatingItem.
 */
interface FloatingItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer15;
    label: DocItemLabel;
    prov?: ProvenanceItem[];
    captions?: RefItem[];
    references?: RefItem[];
    footnotes?: RefItem[];
    image?: ImageRef | null;
}
/**
 * NodeItem.
 */
interface NodeItem {
    self_ref: string;
    parent?: RefItem | null;
    children?: RefItem[];
    content_layer?: ContentLayer16;
}
/**
 * BasePictureData.
 */
interface BasePictureData {
    kind: string;
}
/**
 * Base class for picture chart data.
 *
 * Attributes:
 *     title (str): The title of the chart.
 */
interface PictureChartData {
    title: string;
}

/**
 * DocItem sub-type discrimination functions.
 */
declare const isDoclingDocItem: {
    CodeItem: (item: object) => item is CodeItem;
    ListItem: (item: object) => item is ListItem;
    PictureItem: (item: object) => item is PictureItem;
    SectionHeaderItem: (item: object) => item is SectionHeaderItem;
    TableItem: (item: object) => item is TableItem;
    TextItem: (item: object) => item is TextItem;
};
type PictureAnnotation = NonNullable<PictureItem['annotations']>[number];
/**
 * DocItem annotation type discrimination functions.
 */
declare const isDoclingAnnotation: {
    PictureBarChart: (item: PictureAnnotation) => item is PictureBarChartData;
    PictureClassification: (item: PictureAnnotation) => item is PictureClassificationData;
    PictureDescription: (item: PictureAnnotation) => item is PictureDescriptionData;
    PictureMisc: (item: PictureAnnotation) => item is PictureMiscData;
    PictureMolecule: (item: PictureAnnotation) => item is PictureMoleculeData;
    PictureLineChart: (item: PictureAnnotation) => item is PictureLineChartData;
    PicturePieChart: (item: PictureAnnotation) => item is PicturePieChartData;
    PictureScatterChart: (item: PictureAnnotation) => item is PictureScatterChartData;
    PictureStackedBarChart: (item: PictureAnnotation) => item is PictureStackedBarChartData;
};
/**
 * Docling type discrimination functions.
 */
declare const isDocling: {
    CodeItem: (item: object) => item is CodeItem;
    ListItem: (item: object) => item is ListItem;
    PictureItem: (item: object) => item is PictureItem;
    SectionHeaderItem: (item: object) => item is SectionHeaderItem;
    TableItem: (item: object) => item is TableItem;
    TextItem: (item: object) => item is TextItem;
    PictureBarChart: (item: PictureAnnotation) => item is PictureBarChartData;
    PictureClassification: (item: PictureAnnotation) => item is PictureClassificationData;
    PictureDescription: (item: PictureAnnotation) => item is PictureDescriptionData;
    PictureMisc: (item: PictureAnnotation) => item is PictureMiscData;
    PictureMolecule: (item: PictureAnnotation) => item is PictureMoleculeData;
    PictureLineChart: (item: PictureAnnotation) => item is PictureLineChartData;
    PicturePieChart: (item: PictureAnnotation) => item is PicturePieChartData;
    PictureScatterChart: (item: PictureAnnotation) => item is PictureScatterChartData;
    PictureStackedBarChart: (item: PictureAnnotation) => item is PictureStackedBarChartData;
    DocItem(item: object): item is DocItem;
    Document(item: object): item is DoclingDocument;
    GroupItem(item: object): item is GroupItem;
    NodeItem(item: object): item is NodeItem;
};

/**
 * Generates the parsed items of a document by traversing through its hierarchy in reading order.
 */
declare function iterateDocumentItems(doc?: DoclingDocument, options?: {
    root?: NodeItem;
    withGroups?: boolean;
    traversePictures?: boolean;
    pageNo?: number;
}): Generator<[NodeItem, number]>;
/**
 * Resolve a given item reference, within a given document, to its full document item.
 */
declare function resolveDocumentItem(doc: DoclingDocument, item: RefItem): NodeItem;

export { type BasePictureData, type BoundingBox, type ChartBar, type ChartLine, type ChartPoint, type ChartSlice, type ChartStackedBar, type CodeItem, type CodeLanguageLabel, type ContentLayer, type ContentLayer1, type ContentLayer10, type ContentLayer11, type ContentLayer12, type ContentLayer13, type ContentLayer14, type ContentLayer15, type ContentLayer16, type ContentLayer2, type ContentLayer3, type ContentLayer4, type ContentLayer5, type ContentLayer6, type ContentLayer7, type ContentLayer8, type ContentLayer9, type CoordOrigin, type DocItem, type DocItemLabel, type DoclingDocument, type DocumentOrigin, type FloatingItem, type FormItem, type Formatting, type FormulaItem, type GraphCell, type GraphCellLabel, type GraphData, type GraphLink, type GraphLinkLabel, type GroupItem, type GroupItem1, type GroupItem2, type GroupLabel, type ImageRef, type InlineGroup, type KeyValueItem, type ListItem, type NodeItem, type OrderedList, type PageItem, type PictureBarChartData, type PictureChartData, type PictureClassificationClass, type PictureClassificationData, type PictureDescriptionData, type PictureItem, type PictureLineChartData, type PictureMiscData, type PictureMoleculeData, type PicturePieChartData, type PictureScatterChartData, type PictureStackedBarChartData, type PictureTabularChartData, type ProvenanceItem, type RefItem, type SectionHeaderItem, type Size, type TableCell, type TableData, type TableItem, type TextItem, type TitleItem, type UnorderedList, isDocling, isDoclingAnnotation, isDoclingDocItem, iterateDocumentItems, resolveDocumentItem };
