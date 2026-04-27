from celery import shared_task, chord
from django.db import transaction
from uploader.models import UploadedFile, ExtractedTableMapping
from uploader.constants import COMPLETED
from .core import init_vanna_adapter


@shared_task(soft_time_limit=300, time_limit=360)  # 5 min soft, 6 min hard
def train_vanna(table_name: str = None):
    try:
        vanna_client = init_vanna_adapter()
        if table_name is not None:
            vanna_client.train_on_table(table_name)
        else:
            vanna_client.train_on_db()
        return f"Training completed successfully for {table_name or 'entire DB'}."
    except Exception as e:
        # Return error string instead of raising so the chord callback still fires
        # and finalize_file_processing can mark the file as COMPLETED
        import traceback
        traceback.print_exc()
        print(f"⚠️ Vanna training failed for {table_name}: {e}")
        return f"Training FAILED for {table_name}: {e}"



@shared_task
def finalize_file_processing(chord_results, file_id: int):
    """
    Finalize file processing by updating status to COMPLETED.
    This task should be called after all Vanna training tasks complete.
    
    Args:
        chord_results: Results from the chord tasks (automatically passed by Celery)
        file_id: The ID of the file to finalize
    """        
    try:
        # Log any training failures (non-fatal, file still gets marked COMPLETED)
        if chord_results:
            for result in chord_results:
                if isinstance(result, str) and 'FAILED' in result:
                    print(f"⚠️ {result}")

        with transaction.atomic():
            file = UploadedFile.objects.select_for_update().get(id=file_id)
            
            table_count = ExtractedTableMapping.objects.filter(file=file).count()
            
            file.status = COMPLETED
            file.save()
        
        print(f"✅ File {file_id} finalized successfully with {table_count} tables.")
        return f"File {file_id} processing finalized successfully with {table_count} tables."
    except Exception as e:
        import traceback
        traceback.print_exc()
        # Last resort: still try to mark as COMPLETED so file doesn't stay stuck
        try:
            file = UploadedFile.objects.get(id=file_id)
            file.status = COMPLETED
            file.save()
            print(f"⚠️ File {file_id} marked COMPLETED despite finalization error: {e}")
        except Exception:
            print(f"❌ FATAL: Could not finalize file {file_id}: {e}")
        return f"File {file_id} finalization had errors: {e}"

