import io
from django.conf import settings
from qdrant_adapter.qdrant_adapter import init_connection
from vanna_adapter.core import init_vanna_adapter
from uploader.models import ExtractedTableMapping
from vanna_adapter.utils import extract_file_ids_from_documents, get_table_names_from_table_catalog


def get_vanna_data(prompt):
    documents_data = []
    table_names = []
    try:
        qdrant_client = init_connection()
        documents = qdrant_client.query(
            collection_name=settings.QDRANT_COLLECTION_NAME,
            query_text=prompt,
            limit=min(100, settings.QDRANT_QUERY_LIMIT * 10),
        )

        if documents:
            documents_data = [item.model_dump() for item in documents]
            file_ids = extract_file_ids_from_documents(documents_data)
            # Use table-level retrieval from table_catalog (top-K relevant tables only)
            table_names = get_table_names_from_table_catalog(file_ids, prompt)
    except Exception:
        pass

    # Fetch table summaries from database
    table_summaries = []
    if table_names:
        try:
            # Extract just the table names from "table_name-description" format
            table_name_list = [tn.split('-')[0].strip() for tn in table_names]
            mappings = ExtractedTableMapping.objects.filter(
                table_name__in=table_name_list
            ).values('table_name', 'caption_text', 'summary_text')
            
            table_summaries = [
                {
                    'table_name': m['table_name'],
                    'caption': m.get('caption_text', ''),
                    'summary': m.get('summary_text', '')
                }
                for m in mappings
            ]
        except Exception as e:
            print(f"Error fetching table summaries: {e}")

    vn = init_vanna_adapter(table_names=table_names, table_summaries=table_summaries)

    vn_response = vn.ask(prompt, allow_llm_to_see_data=True)
    if not vn_response:
        return {}

    text, df, fig = vn_response
    if df is not None:
        df = df.to_markdown()
    if fig is not None:
        buf = io.StringIO()
        fig.write_html(buf)
        buf.seek(0)
        figure = fig.to_json()
    else:
        figure = None

    return {
        "text": text,
        "dataframe": df,
        "figure": figure,
        "table_names_identified": table_names,
        "documents_relevance": documents_data,
    }
