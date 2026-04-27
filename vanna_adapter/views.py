import json
import io
from typing import List, Dict
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from django.conf import settings
from qdrant_adapter.qdrant_adapter import init_connection
from .core import init_vanna_adapter, get_universal_sql_prompt
from .utils import extract_file_ids_from_documents, get_table_names_from_table_catalog
from uploader.models import ExtractedTableMapping

class QueryEnhancedView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        prompt = request.data.get("prompt", "")
        if not prompt:
            return Response({"error": "Prompt is required"}, status=400)
        
        documents_data = []
        table_names = []
        table_summaries = []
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
                
                # Fetch summaries for the identified tables
                if table_names:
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
            print(f"Error fetching table data: {e}")
            pass
        
        vn = init_vanna_adapter(table_names=table_names, table_summaries=table_summaries)
        
        vn_response = vn.ask(prompt, allow_llm_to_see_data=True)
        if not vn_response:
            return Response({"error": "No response from Vanna"}, status=404)
            
        text, df, fig = vn_response
        if df is not None:
            df = df.to_json(orient="records")
        if fig is not None:
            buf = io.StringIO()
            fig.write_html(buf)
            buf.seek(0)
            figure = buf.getvalue()
        else:
            figure = None
            
        return Response({
            "text": text,
            "dataframe": df,
            "figure": figure,
            "table_names_identified": table_names,
            "documents_relevance": documents_data,
        }, status=201)


class SearchTablesView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        prompt = request.data.get("prompt", "")
        if not prompt:
            return Response({"error": "Prompt is required"}, status=400)
        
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
                table_names = get_table_names_from_table_catalog(file_ids, prompt, limit=settings.QDRANT_QUERY_LIMIT)
                
                # No need to limit further, as limit is already applied
                
                # Fetch summaries and file info for the identified tables
                if table_names:
                    # Extract just the table names from "table_name-description" format
                    table_name_list = [tn.split('-')[0].strip() for tn in table_names]
                    mappings = ExtractedTableMapping.objects.filter(
                        table_name__in=table_name_list
                    ).select_related('file').values(
                        'table_name', 'caption_text', 'summary_text', 
                        'file__file_name', 'file__file'
                    )
                    
                    tables_data = []
                    for m in mappings:
                        file_url = f"{settings.MEDIA_URL}{m['file__file']}"
                        tables_data.append({
                            'table_name': m['table_name'],
                            'pdf_file_name': m['file__file_name'],
                            'pdf_url': file_url,
                            'caption': m.get('caption_text', ''),
                            'summary': m.get('summary_text', '')
                        })
                    
                    return Response({
                        "tables": tables_data,
                        "total_tables_found": len(table_names)
                    }, status=200)
                else:
                    return Response({"tables": [], "total_tables_found": 0}, status=200)
            else:
                return Response({"tables": [], "total_tables_found": 0}, status=200)
        except Exception as e:
            print(f"Error fetching table data: {e}")
            return Response({"error": str(e)}, status=500)

