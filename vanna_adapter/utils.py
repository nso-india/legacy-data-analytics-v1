from typing import List, Dict
from uploader.models import ExtractedTableMapping
from qdrant_adapter.qdrant_adapter import init_connection
from django.conf import settings


def extract_file_ids_from_documents(documents: List[Dict]) -> List[str]:
    file_ids = []
    for doc in documents:
        payload = doc.get("payload", {})
        metadata = doc.get("metadata", {})
        
        file_id = payload.get("file_id") or metadata.get("file_id")
        if file_id:
            file_ids.append(str(file_id))
    
    return list(set(file_ids))


def get_table_names_from_file_ids(file_ids: List[str]) -> List[str]:
    if not file_ids:
        return []
    
    try:
        numeric_ids = []
        for fid in file_ids:
            try:
                numeric_ids.append(int(fid))
            except (ValueError, TypeError):
                continue
        
        if not numeric_ids:
            return []
        
        table_mappings = ExtractedTableMapping.objects.filter(
            file__id__in=numeric_ids
        )
        
        table_names = ["-".join([table.table_name, table.caption_text]) for table in table_mappings]
        return table_names
        
    except Exception:
        return []


def get_table_names_from_table_catalog(file_ids: List[str], prompt: str, limit: int = None, use_refinement: bool = True) -> List[str]:
    """3-Stage table retrieval with refinement.
    
    Stage B: Get ALL tables from files (via ExtractedTableMapping)
    Stage C: Refine using table_catalog semantic search
    
    Args:
        file_ids: List of file IDs to filter tables by
        prompt: User's query text for semantic search refinement
        limit: Maximum number of tables to return after refinement (default from settings)
        use_refinement: If True, refine ALL tables using table_catalog; if False, return ALL tables
    
    Returns:
        List of table names with captions in format "table_name-caption"
    """
    if not file_ids:
        return []
    
    if limit is None:
        limit = settings.QDRANT_TABLE_QUERY_LIMIT
    
    try:
        # STAGE B: Get ALL tables from files
        print(f"\n🔍 STAGE B: Getting ALL tables from files {file_ids}")
        all_tables = get_table_names_from_file_ids(file_ids)
        print(f"📊 Found {len(all_tables)} total tables from files")
        
        # If no refinement needed or no tables found, return all
        if not use_refinement or not all_tables:
            return all_tables
        
        # STAGE C: Refine using table_catalog semantic search
        print(f"\n🔍 STAGE C: Refining tables using semantic search on query: '{prompt[:50]}...'")
        
        qdrant_client = init_connection()
        
        # Convert file_ids to numeric for filtering
        numeric_ids = []
        for fid in file_ids:
            try:
                numeric_ids.append(int(fid))
            except (ValueError, TypeError):
                continue
        
        if not numeric_ids:
            return all_tables
        
        # Query table_catalog with file_id filter to get top-K relevant tables
        # Qdrant filter format: use 'must' with 'match' for filtering
        from qdrant_client.models import Filter, FieldCondition, MatchAny
        
        qdrant_filter = Filter(
            must=[
                FieldCondition(
                    key="file_id",
                    match=MatchAny(any=numeric_ids)
                )
            ]
        )
        
        table_hits = qdrant_client.query(
            collection_name=settings.QDRANT_TABLE_COLLECTION_NAME,
            query_text=prompt,
            limit=limit,
            query_filter=qdrant_filter,
        )
        
        if not table_hits:
            return all_tables
        
        # Extract table names with captions from refined results
        refined_table_names = []
        for hit in table_hits:
            # Handle both payload and metadata structures
            data = hit.payload if hasattr(hit, 'payload') else hit.metadata
            table_name = data.get('table_name', '')
            caption = data.get('caption_text', '')
            
            if table_name:
                formatted_name = f"{table_name}-{caption}" if caption else table_name
                refined_table_names.append(formatted_name)
        
        print(f"✅ Refined to {len(refined_table_names)} most relevant tables (from {len(all_tables)} total)")
        return refined_table_names
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return get_table_names_from_file_ids(file_ids)