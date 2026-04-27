from channels.generic.websocket import WebsocketConsumer
import json
from .models import UploadedFile, Comment, ChangeLog
from .utils import (
    update_data_in_target, 
    update_table_header, 
    merge_tables,
    target_finder, 
    remove_table_header,
    add_row_to_table,
    add_column_to_table,
    delete_row_from_table,
    delete_column_from_table
)





class JsonUpdateConsumer(WebsocketConsumer):
    def connect(self):
        user = self.scope.get("user")
        if not user or user.is_anonymous:
            self.close()
        else:
            self.accept()
            self.send(text_data=json.dumps({"message": "Hello WebSocket!"}))

    def disconnect(self, close_code):
        pass

    def _log_change(
        self,
        uploaded_file,
        change_type,
        target_ref,
        old_data=None,
        new_data=None,
        source_ref=None,
        comment_id=None,
        additional_info=None
    ):
        """Helper method to log changes to the ChangeLog model"""
        user = self.scope.get("user")
        user_id = user.id if user and not user.is_anonymous else None
        
        ChangeLog.objects.create(
            file=uploaded_file,
            change_type=change_type,
            target_ref=target_ref,
            source_ref=source_ref,
            old_data=old_data,
            new_data=new_data,
            comment_id=comment_id,
            user_id=user_id,
            additional_info=additional_info
        )

    def receive(self, text_data):
        user = self.scope.get("user")
        if not user or user.is_anonymous:
            self.send(text_data=json.dumps({"error": "Authentication required"}))
            self.close()
            return

        data = json.loads(text_data)
        file_id = data.get("file_id")
        if not file_id:
            self.send(text_data=json.dumps({"error": "File ID is required"}))
            return

        try:
            uploaded_file = UploadedFile.objects.get(id=file_id)
        except UploadedFile.DoesNotExist:
            self.send(text_data=json.dumps({"error": "File not found"}))
            return

        update_type = data.get("type", "update")
        if update_type == "merge_table":
            # Prevent merges on spreadsheet files (view-only)
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads. Merge operation rejected."
                }))
                return

            source_ref = data.get("source_ref")
            if not source_ref:
                self.send(
                    text_data=json.dumps(
                        {"error": "Source reference is required for merge_table"}
                    )
                )
                return
            target_ref = data.get("target_ref")
            if not target_ref:
                self.send(
                    text_data=json.dumps(
                        {"error": "Target reference is required for merge_table"}
                    )
                )
                return
            docling_json = uploaded_file.docling_json
            if docling_json:
                # Get old data before update for logging
                old_target_data = target_finder(docling_json, target_ref)
                old_source_data = target_finder(docling_json, source_ref)
                
                # Use new merge_tables function with validation
                merge_result = merge_tables(docling_json, target_ref, source_ref)
                
                if merge_result.get("success"):
                    uploaded_file.docling_json = merge_result.get("json_data")
                    uploaded_file.save()                    
                    # Delete the ExtractedTableMapping for the source table
                    # to keep mappings in sync with the actual tables in docling_json
                    source_table_index = merge_result.get("source_table_index")
                    if source_table_index is not None:
                        from .models import ExtractedTableMapping
                        try:
                            # Get all mappings for this file, ordered by creation (matches table index)
                            mappings = list(ExtractedTableMapping.objects.filter(
                                file=uploaded_file
                            ).order_by('created_at'))
                            
                            # Delete the mapping at the source table index
                            if 0 <= source_table_index < len(mappings):
                                deleted_mapping = mappings[source_table_index]
                                deleted_mapping.delete()
                                print(f"✅ Deleted ExtractedTableMapping for merged source table at index {source_table_index}")
                            else:
                                print(f"WARNING: Source table index {source_table_index} out of range (0-{len(mappings)-1})")
                        except Exception as e:
                            print(f"ERROR deleting ExtractedTableMapping: {e}")
                            # Don't fail the merge operation if mapping deletion fails
                    
                    # Log the change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="merge_table",
                        target_ref=target_ref,
                        source_ref=source_ref,
                        old_data={"target": old_target_data, "source": old_source_data},
                        new_data=target_finder(merge_result.get("json_data"), target_ref)
                    )
                    
                    # Send success response
                    self.send(text_data=json.dumps({
                        "success": True,
                        "message": merge_result.get("message")
                    }))
                else:
                    # Send error response
                    self.send(text_data=json.dumps({
                        "success": False,
                        "message": merge_result.get("message")
                    }))
                return

        elif update_type == "update":
            # Prevent mutating updates for spreadsheet files (CSV/XLS/XLSX) - spreadsheets are view-only
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                # Reject all mutating updates for spreadsheets
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads."
                }))
                return

            target_ref = data.get("target_ref")
            if target_ref:
                docling_json = uploaded_file.docling_json
                if docling_json:
                    # Get old data before update for logging
                    old_data = target_finder(docling_json, target_ref)
                    new_data = data.get("new_data", {})
                    
                    # Check if this is a caption update
                    is_caption_update = data.get("is_caption_update", False)
                    table_ref = data.get("table_ref")
                    
                    if is_caption_update and table_ref:
                        # Update caption in ExtractedTableMapping database ONLY
                        # Skip docling_json update for performance (captions read from ExtractedTableMapping during approval)
                        from .models import ExtractedTableMapping
                        
                        # Find the table mapping by matching the table reference
                        # Tables are indexed in order, so we can match by self_ref
                        tables = docling_json.get("tables", [])
                        table_index = None
                        for idx, tbl in enumerate(tables):
                            if tbl.get("self_ref") == table_ref:
                                table_index = idx
                                break
                        
                        if table_index is not None:
                            # Get the specific mapping at this index (ordered by created_at)
                            mappings = list(ExtractedTableMapping.objects.filter(
                                file=uploaded_file
                            ).order_by('created_at'))
                            
                            if table_index < len(mappings):
                                mapping = mappings[table_index]
                                
                                old_caption = mapping.caption_text
                                mapping.caption_text = new_data if isinstance(new_data, str) else str(new_data)
                                mapping.save()
                                
                                # Log the change (for audit trail)
                                self._log_change(
                                    uploaded_file=uploaded_file,
                                    change_type="update",
                                    target_ref=target_ref,
                                    old_data=old_caption,
                                    new_data=new_data
                                )
                    else:
                        # For non-caption updates (cell edits, etc.), update docling_json
                        updated_json = update_data_in_target(
                            docling_json, target_ref, new_data
                        )
                        uploaded_file.docling_json = updated_json
                        uploaded_file.save()
                        
                        # Log the change
                        self._log_change(
                            uploaded_file=uploaded_file,
                            change_type="update",
                            target_ref=target_ref,
                            old_data=old_data,
                            new_data=new_data
                        )

        elif update_type == "comment":
            comment = data.get("comment_id")
            comment_status = data.get("status", "PENDING")
            if not comment:
                self.send(text_data=json.dumps({"error": "Comment is required"}))
                return
            try:
                comment_obj = Comment.objects.get(file=uploaded_file, id=comment)
            except Comment.DoesNotExist:
                self.send(text_data=json.dumps({"error": "Comment not found"}))
                return

            if comment_status == "REJECTED":
                comment_obj.status = "REJECTED"
                comment_obj.save()
                response = {"message": "Comment rejected", "success": True}
                self.send(text_data=json.dumps(response))
                return

            if comment_obj.comment_type == "EDIT":
                existing_content = target_finder(
                    uploaded_file.docling_json, comment_obj.target_ref
                )
                updated_json = update_data_in_target(
                    uploaded_file.docling_json,
                    comment_obj.target_ref,
                    comment_obj.comment,
                )
                uploaded_file.docling_json = updated_json
                uploaded_file.save()
                comment_obj.existing_text = existing_content
                comment_obj.status = "ACCEPTED"
                comment_obj.save()
                
                # Log the change
                self._log_change(
                    uploaded_file=uploaded_file,
                    change_type="comment_edit",
                    target_ref=comment_obj.target_ref or "",
                    old_data=existing_content,
                    new_data=comment_obj.comment,
                    comment_id=comment_obj.pk
                )
            elif comment_obj.comment_type == "REMOVE":
                existing_content = target_finder(
                    uploaded_file.docling_json, comment_obj.target_ref
                )
                updated_json = update_data_in_target(
                    uploaded_file.docling_json, comment_obj.target_ref, None
                )
                uploaded_file.docling_json = updated_json
                uploaded_file.save()
                comment_obj.existing_text = existing_content
                comment_obj.status = "ACCEPTED"
                comment_obj.save()
                
                # Log the change
                self._log_change(
                    uploaded_file=uploaded_file,
                    change_type="comment_remove",
                    target_ref=comment_obj.target_ref or "",
                    old_data=existing_content,
                    new_data=None,
                    comment_id=comment_obj.pk
                )
            elif comment_obj.comment_type == "TABLE_MERGE":
                source_ref = comment_obj.source_ref
                target_ref = comment_obj.target_ref
                if source_ref and target_ref:
                    docling_json = uploaded_file.docling_json
                    if docling_json:
                        # Get old data before update for logging
                        old_target_data = target_finder(docling_json, target_ref)
                        old_source_data = target_finder(docling_json, source_ref)
                        
                        updated_json = update_table_header(
                            docling_json, target_ref, source_ref
                        )
                        uploaded_file.docling_json = updated_json
                        uploaded_file.save()
                        comment_obj.status = "ACCEPTED"
                        comment_obj.save()
                        
                        # Log the change
                        self._log_change(
                            uploaded_file=uploaded_file,
                            change_type="comment_table_merge",
                            target_ref=target_ref,
                            source_ref=source_ref,
                            old_data={"target": old_target_data, "source": old_source_data},
                            new_data=target_finder(updated_json, target_ref),
                            comment_id=comment_obj.pk
                        )

        elif update_type == "add_row":
            # Prevent editing operations on spreadsheet files (view-only)
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads. Add row rejected."
                }))
                return

            table_ref = data.get("table_ref")
            position = data.get("position", "bottom")  # "top", "bottom", "at_index"
            row_index = data.get("row_index")
            
            
            if not table_ref:
                self.send(text_data=json.dumps({"error": "Table reference is required"}))
                return
            
            docling_json = uploaded_file.docling_json
            if docling_json:
                old_table_data = target_finder(docling_json, table_ref)
                
                result = add_row_to_table(docling_json, table_ref, position, row_index)
                
                if result.get("success"):
                    uploaded_file.docling_json = result.get("json_data")
                    uploaded_file.save()
                    
                    # Log the change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="add_row",
                        target_ref=table_ref,
                        old_data=old_table_data,
                        new_data=target_finder(result.get("json_data"), table_ref),
                        additional_info={"position": position, "row_index": row_index}
                    )
                    
                    updated_table_data = target_finder(result.get("json_data"), table_ref)
                    response_data = {
                        "success": True,
                        "message": result.get("message"),
                        "updated_table": updated_table_data,
                        "table_ref": table_ref
                    }
                    
                    self.send(text_data=json.dumps(response_data))
                else:
                    self.send(text_data=json.dumps({
                        "success": False,
                        "error": result.get("error"),
                        "message": result.get("message")
                    }))
                return

        elif update_type == "add_column":
            # Prevent editing operations on spreadsheet files (view-only)
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads. Add column rejected."
                }))
                return

            table_ref = data.get("table_ref")
            position = data.get("position", "right")  # "left", "right", "at_index"
            col_index = data.get("col_index")
            
            
            if not table_ref:
                self.send(text_data=json.dumps({"error": "Table reference is required"}))
                return
            
            docling_json = uploaded_file.docling_json
            if docling_json:
                old_table_data = target_finder(docling_json, table_ref)
                
                result = add_column_to_table(docling_json, table_ref, position, col_index)
                
                if result.get("success"):
                    uploaded_file.docling_json = result.get("json_data")
                    uploaded_file.save()
                    
                    # Log the change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="add_column",
                        target_ref=table_ref,
                        old_data=old_table_data,
                        new_data=target_finder(result.get("json_data"), table_ref),
                        additional_info={"position": position, "col_index": col_index}
                    )
                    
                    updated_table_data = target_finder(result.get("json_data"), table_ref)
                    response_data = {
                        "success": True,
                        "message": result.get("message"),
                        "updated_table": updated_table_data,
                        "table_ref": table_ref
                    }                    
                    self.send(text_data=json.dumps(response_data))
                else:
                    self.send(text_data=json.dumps({
                        "success": False,
                        "error": result.get("error"),
                        "message": result.get("message")
                    }))
                return

        elif update_type == "delete_row":
            # Prevent editing operations on spreadsheet files (view-only)
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads. Delete row rejected."
                }))
                return

            table_ref = data.get("table_ref")
            row_index = data.get("row_index")
            
            if not table_ref:
                self.send(text_data=json.dumps({"error": "Table reference is required"}))
                return
            
            if row_index is None:
                self.send(text_data=json.dumps({"error": "Row index is required"}))
                return
            
            docling_json = uploaded_file.docling_json
            if docling_json:
                old_table_data = target_finder(docling_json, table_ref)
                
                result = delete_row_from_table(docling_json, table_ref, row_index)
                
                if result.get("success"):
                    uploaded_file.docling_json = result.get("json_data")
                    uploaded_file.save()
                    
                    # Log the change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="delete_row",
                        target_ref=table_ref,
                        old_data=old_table_data,
                        new_data=target_finder(result.get("json_data"), table_ref),
                        additional_info={"row_index": row_index}
                    )
                    
                    self.send(text_data=json.dumps({
                        "success": True,
                        "message": result.get("message"),
                        "updated_table": target_finder(result.get("json_data"), table_ref),
                        "table_ref": table_ref
                    }))
                else:
                    self.send(text_data=json.dumps({
                        "success": False,
                        "error": result.get("error"),
                        "message": result.get("message")
                    }))
                return

        elif update_type == "delete_column":
            # Prevent editing operations on spreadsheet files (view-only)
            try:
                filename = (uploaded_file.file.name or "").lower()
            except Exception:
                filename = ""

            if filename.endswith((".csv", ".xlsx", ".xls")):
                self.send(text_data=json.dumps({
                    "success": False,
                    "message": "Edits are not allowed for spreadsheet uploads. Delete column rejected."
                }))
                return

            table_ref = data.get("table_ref")
            col_index = data.get("col_index")
            
            if not table_ref:
                self.send(text_data=json.dumps({"error": "Table reference is required"}))
                return
            
            if col_index is None:
                self.send(text_data=json.dumps({"error": "Column index is required"}))
                return
            
            docling_json = uploaded_file.docling_json
            if docling_json:
                old_table_data = target_finder(docling_json, table_ref)
                
                result = delete_column_from_table(docling_json, table_ref, col_index)
                
                if result.get("success"):
                    uploaded_file.docling_json = result.get("json_data")
                    uploaded_file.save()
                    
                    # Log the change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="delete_column",
                        target_ref=table_ref,
                        old_data=old_table_data,
                        new_data=target_finder(result.get("json_data"), table_ref),
                        additional_info={"col_index": col_index}
                    )
                    
                    self.send(text_data=json.dumps({
                        "success": True,
                        "message": result.get("message"),
                        "updated_table": target_finder(result.get("json_data"), table_ref),
                        "table_ref": table_ref
                    }))
                else:
                    self.send(text_data=json.dumps({
                        "success": False,
                        "error": result.get("error"),
                        "message": result.get("message")
                    }))
                return

        elif update_type == "comment_undo":
            comment_id = data.get("comment_id")
            if not comment_id:
                self.send(text_data=json.dumps({"error": "Comment ID is required"}))
                return
            try:
                comment_obj = Comment.objects.get(file=uploaded_file, id=comment_id)
                if comment_obj.status == "ACCEPTED":
                    old_data = None
                    new_data = None
                    
                    if comment_obj.comment_type == "EDIT":
                        old_data = target_finder(uploaded_file.docling_json, comment_obj.target_ref)
                        updated_json = update_data_in_target(
                            uploaded_file.docling_json,
                            comment_obj.target_ref,
                            comment_obj.existing_text,
                        )
                        uploaded_file.docling_json = updated_json
                        new_data = comment_obj.existing_text
                    elif comment_obj.comment_type == "REMOVE":
                        old_data = target_finder(uploaded_file.docling_json, comment_obj.target_ref)
                        updated_json = update_data_in_target(
                            uploaded_file.docling_json,
                            comment_obj.target_ref,
                            comment_obj.existing_text,
                        )
                        uploaded_file.docling_json = updated_json
                        new_data = comment_obj.existing_text
                    elif comment_obj.comment_type == "TABLE_MERGE":
                        old_data = target_finder(uploaded_file.docling_json, comment_obj.target_ref)
                        updated_json = remove_table_header(
                            uploaded_file.docling_json, comment_obj.target_ref
                        )
                        uploaded_file.docling_json = updated_json
                        new_data = target_finder(updated_json, comment_obj.target_ref)
                        
                    # Log the undo change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="comment_undo",
                        target_ref=comment_obj.target_ref or "",
                        old_data=old_data,
                        new_data=new_data,
                        comment_id=comment_obj.pk,
                        additional_info={"original_comment_type": comment_obj.comment_type}
                    )
                elif comment_obj.status == "REJECTED":
                    comment_obj.status = "PENDING"
                    
                    # Log the status change
                    self._log_change(
                        uploaded_file=uploaded_file,
                        change_type="comment_undo",
                        target_ref=comment_obj.target_ref or "",
                        old_data="REJECTED",
                        new_data="PENDING",
                        comment_id=comment_obj.pk,
                        additional_info={"action": "status_change"}
                    )
                else:
                    self.send(text_data=json.dumps({"error": "Invalid comment status"}))
                    return
                uploaded_file.save()
                comment_obj.save()
            except Comment.DoesNotExist:
                self.send(text_data=json.dumps({"error": "Comment not found"}))
                return

        # Build response
        response = {"message": "Update processed", "success": True}
        
        # Add caption update info if this was a caption update
        if update_type == "update":
            is_caption_update = data.get("is_caption_update", False)
            if is_caption_update:
                response["is_caption_update"] = True
                response["table_ref"] = data.get("table_ref")
                response["new_data"] = data.get("new_data")
        
        self.send(text_data=json.dumps(response))
