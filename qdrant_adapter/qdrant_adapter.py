from qdrant_client import QdrantClient
from django.conf import settings

# Global cache for Qdrant client - prevents repeated model downloads
_qdrant_client_cache = None


def init_connection() -> QdrantClient:
    """
    Initialize the Qdrant client connection using settings from Django.
    Uses a singleton pattern to cache the client and prevent repeated model downloads.
    """
    global _qdrant_client_cache
    
    if _qdrant_client_cache is not None:
        return _qdrant_client_cache
    
    if not settings.QDRANT_URL or not settings.QDRANT_API_KEY:
        raise ValueError("Qdrant URL and API Key must be set in Django settings.")
    
    qdrant_client = QdrantClient(
        url=settings.QDRANT_URL,
        api_key=settings.QDRANT_API_KEY,
    )
    qdrant_client.set_model(
        settings.QDRANT_EMBEDDING_MODEL, 
        cuda=settings.QDRANT_GPU_ENABLED, 
        cache_dir=settings.QDRANT_CACHE_DIR
    )
    
    # Cache the client for reuse
    _qdrant_client_cache = qdrant_client
    return qdrant_client

