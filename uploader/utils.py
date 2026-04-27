import pandas as pd
from django.conf import settings
from qdrant_adapter.qdrant_adapter import init_connection
from sqlalchemy import text
from litellm import completion
import traceback    
import json

def target_finder(json_data, target_ref: str) -> dict:
    """
    Find the target reference in the JSON data.
    The target_ref will be in the format #/path/to/target, and the function will search for it recursively.

    Args:
        json_data (dict): The JSON data to search.
        target_ref (str): The target reference to find.

    Returns:
        dict: The found target reference or None if not found.
    """
    split_ref = target_ref.lstrip("#").split("/")
    current_data = json_data
    for key in split_ref:
        if key == "":
            continue  # Skip empty strings from leading slash
        elif isinstance(current_data, dict) and key in current_data:
            current_data = current_data[key]
        elif (
            isinstance(current_data, list)
            and key.isdigit()
            and int(key) < len(current_data)
        ):
            current_data = current_data[int(key)]
        else:
            # Path not found - return None
            return None

    return current_data


def update_data_in_target(json_data, target_ref: str, new_data: dict) -> dict:
    """
    Update the data in the target reference within the JSON data.

    Args:
        json_data (dict): The JSON data to update.
        target_ref (str): The target reference to update.
        new_data (dict): The new data to set at the target reference.

    Returns:
        dict: The updated JSON data.
    """
    split_ref = target_ref.lstrip("#").split("/")
    current_data = json_data
    for key in split_ref[:-1]:
        if isinstance(current_data, dict) and key in current_data:
            current_data = current_data[key]
        elif (
            isinstance(current_data, list)
            and key.isdigit()
            and int(key) < len(current_data)
        ):
            current_data = current_data[int(key)]
        elif key == "":
            current_data = json_data  # Target reference not found, return original JSON
        else:
            return json_data  # If the path is invalid, return original JSON

    # Set the new data at the target reference
    last_key = split_ref[-1]
    if isinstance(current_data, dict):
        current_data[last_key] = new_data
    elif (
        isinstance(current_data, list)
        and last_key.isdigit()
        and int(last_key) < len(current_data)
    ):
        current_data[int(last_key)] = new_data

    return json_data


def update_table_header(json_data, target_ref: str, source_ref: str) -> dict:
    """
    DEPRECATED: Use merge_tables() instead.
    This function is kept for backward compatibility only.
    
    Update the table header in the JSON data based on the source reference.

    Args:
        json_data (dict): The JSON data to update.
        target_ref (str): The target reference to update.
        source_ref (str): The source reference to copy from.

    Returns:
        dict: The updated JSON data.
    """
    # Redirect to new merge_tables function
    result = merge_tables(json_data, target_ref, source_ref)
    if result.get("success"):
        return result.get("json_data", json_data)
    return json_data


def merge_tables(json_data, target_ref: str, source_ref: str) -> dict:
    """
    Merge data rows from source table to target table with validation.
    
    This function:
    1. Validates that both tables have the same number of columns
    2. Copies ALL data rows from source to target (ignoring header markers)
    3. Deletes the source table after successful merge
    4. Returns success/error status
    
    Args:
        json_data (dict): The JSON data containing tables.
        target_ref (str): The target table reference (e.g., "#/tables/0").
        source_ref (str): The source table reference (e.g., "#/tables/1").

    Returns:
        dict: {
            "success": bool,
            "json_data": dict (if success),
            "error": str (if failed),
            "message": str,
            "rows_merged": int (if success),
            "target_cols": int (if column mismatch),
            "source_cols": int (if column mismatch)
        }
    """
    target_data = target_finder(json_data, target_ref)
    source_data = target_finder(json_data, source_ref)

    # Validate tables exist
    if target_data is None:
        return {
            "success": False,
            "message": f"Target table not found: {target_ref}"
        }
    
    if source_data is None:
        return {
            "success": False,
            "message": f"Source table not found: {source_ref}"
        }

    # Validate table structure
    if "data" not in target_data or "grid" not in target_data["data"]:
        return {
            "success": False,
            "message": "Target table has invalid structure"
        }
    
    if "data" not in source_data or "grid" not in source_data["data"]:
        return {
            "success": False,
            "message": "Source table has invalid structure"
        }

    # Get column counts
    target_cols = target_data["data"].get("num_cols", 0)
    source_cols = source_data["data"].get("num_cols", 0)

    # Validate column count match
    if target_cols != source_cols:
        return {
            "success": False,
            "message": f"Cannot merge: Target has {target_cols} columns, source has {source_cols} columns. Please adjust before merging."
        }

    # Collect all data rows from source (copy ALL rows regardless of header flag)
    rows_to_merge = []
    current_target_row_count = target_data["data"].get("num_rows", 0)
    
    for row in source_data["data"]["grid"]:
        if len(row) > 0:
            # Create a copy of the row and update row indices
            new_row = []
            for cell in row:
                new_cell = cell.copy()
                # Update row offset indices to append to target table
                new_cell["start_row_offset_idx"] = current_target_row_count + len(rows_to_merge)
                new_cell["end_row_offset_idx"] = current_target_row_count + len(rows_to_merge) + 1
                # Treat all copied rows as data (not headers)
                new_cell["column_header"] = False
                new_row.append(new_cell)
            rows_to_merge.append(new_row)

    # Append rows to target table
    target_data["data"]["grid"].extend(rows_to_merge)
    target_data["data"]["num_rows"] = target_data["data"].get("num_rows", 0) + len(rows_to_merge)

    # Update the target table in JSON
    updated_json = update_data_in_target(json_data, target_ref, target_data)

    # Delete the source table from JSON and update all references
    # Extract table index from source_ref (e.g., "#/tables/1" -> 1)
    try:
        source_table_index = int(source_ref.split("/")[-1])
        if "tables" in updated_json and isinstance(updated_json["tables"], list):
            if 0 <= source_table_index < len(updated_json["tables"]):
                # Remove the source table
                del updated_json["tables"][source_table_index]
                
                # Update all table self_ref and parent references after the deleted one
                for i in range(source_table_index, len(updated_json["tables"])):
                    table = updated_json["tables"][i]
                    table["self_ref"] = f"#/tables/{i}"
                    
                    # Update parent references in table if they exist
                    if "parent" in table and isinstance(table["parent"], dict) and "$ref" in table["parent"]:
                        parent_ref = table["parent"]["$ref"]
                        if parent_ref.startswith("#/tables/"):
                            parent_idx = int(parent_ref.split("/")[-1])
                            if parent_idx > source_table_index:
                                table["parent"]["$ref"] = f"#/tables/{parent_idx - 1}"
                    
                    # Update parent references in table children (table_cells, etc.)
                    if "data" in table:
                        data = table["data"]
                        # Update table_cells parent references
                        if "table_cells" in data and isinstance(data["table_cells"], list):
                            for cell in data["table_cells"]:
                                if "parent" in cell and isinstance(cell["parent"], dict) and "$ref" in cell["parent"]:
                                    parent_ref = cell["parent"]["$ref"]
                                    if parent_ref.startswith("#/tables/"):
                                        parent_idx = int(parent_ref.split("/")[-1])
                                        if parent_idx == i + 1:  # This cell's parent is the current table (before update)
                                            cell["parent"]["$ref"] = f"#/tables/{i}"
                                        elif parent_idx > source_table_index:
                                            cell["parent"]["$ref"] = f"#/tables/{parent_idx - 1}"
                
                # Update body.children to remove the deleted table reference
                # and update subsequent table references
                if "body" in updated_json and "children" in updated_json["body"]:
                    updated_children = []
                    for child in updated_json["body"]["children"]:
                        if isinstance(child, dict) and "$ref" in child:
                            ref = child["$ref"]
                            # Skip the deleted table reference
                            if ref == source_ref:
                                continue
                            # Update table references that come after the deleted one
                            if ref.startswith("#/tables/"):
                                table_idx = int(ref.split("/")[-1])
                                if table_idx > source_table_index:
                                    # Decrement the index
                                    new_ref = f"#/tables/{table_idx - 1}"
                                    updated_children.append({"$ref": new_ref})
                                else:
                                    updated_children.append(child)
                            else:
                                updated_children.append(child)
                        else:
                            updated_children.append(child)
                    
                    updated_json["body"]["children"] = updated_children
                
                # Update furniture.children as well (headers/footers)
                if "furniture" in updated_json and "children" in updated_json["furniture"]:
                    updated_furniture = []
                    for child in updated_json["furniture"]["children"]:
                        if isinstance(child, dict) and "$ref" in child:
                            ref = child["$ref"]
                            # Skip the deleted table reference
                            if ref == source_ref:
                                continue
                            # Update table references that come after the deleted one
                            if ref.startswith("#/tables/"):
                                table_idx = int(ref.split("/")[-1])
                                if table_idx > source_table_index:
                                    # Decrement the index
                                    new_ref = f"#/tables/{table_idx - 1}"
                                    updated_furniture.append({"$ref": new_ref})
                                else:
                                    updated_furniture.append(child)
                            else:
                                updated_furniture.append(child)
                        else:
                            updated_furniture.append(child)
                    
                    updated_json["furniture"]["children"] = updated_furniture
                
                # Update parent references in ALL document elements (texts, pictures, etc.)
                element_types = ['texts', 'pictures', 'key_value_items', 'sections', 'groups']
                for element_type in element_types:
                    if element_type in updated_json and isinstance(updated_json[element_type], list):
                        for i, element in enumerate(updated_json[element_type]):
                            if isinstance(element, dict) and 'parent' in element:
                                parent_obj = element['parent']
                                if isinstance(parent_obj, dict) and '$ref' in parent_obj:
                                    parent_ref = parent_obj['$ref']
                                    if parent_ref.startswith('#/tables/'):
                                        parent_table_idx = int(parent_ref.split('/')[-1])
                                        # If parent is the deleted table, this is an error
                                        if parent_table_idx == source_table_index:
                                            # Point to the target table instead
                                            target_table_idx = int(target_ref.split('/')[-1])
                                            element['parent']['$ref'] = f"#/tables/{target_table_idx}"
                                        # If parent is after deleted table, decrement the index
                                        elif parent_table_idx > source_table_index:
                                            new_parent_ref = f"#/tables/{parent_table_idx - 1}"
                                            element['parent']['$ref'] = new_parent_ref
    except (ValueError, IndexError, KeyError) as e:
        logger.error(f"Error updating references after merge: {str(e)}")

    return {
        "success": True,
        "json_data": updated_json,
        "message": f"Merged {len(rows_to_merge)} rows successfully",
        "source_table_index": source_table_index,  # Return the deleted table index for mapping cleanup
        "rows_merged": len(rows_to_merge)
    }


def remove_table_header(json_data, target_ref: str) -> dict:
    """
    Remove the table header from the JSON data at the specified target reference.

    Args:
        json_data (dict): The JSON data to update.
        target_ref (str): The target reference to remove the header from.

    Returns:
        dict: The updated JSON data with the header removed.
    """
    target_data = target_finder(json_data, target_ref)

    if target_data is not None and "data" in target_data and "grid" in target_data["data"]:
        # Assuming the first row is the header
        if len(target_data["data"]["grid"]) > 0:
            is_column_header = target_data["data"]["grid"][0].get("column_header", False)
            if is_column_header:
                del target_data["data"]["grid"][0]  # Remove the first row

        updated_json = update_data_in_target(json_data, target_ref, target_data)
        return updated_json

    return json_data


def validate_target_ref(json_data, target_ref: str) -> bool:
    """
    Validate the target reference format.

    Args:
        target_ref (str): The target reference to validate.

    Returns:
        bool: True if valid, False otherwise.
    """
    split_ref = target_ref.lstrip("#").split("/")
    current_data = json_data
    for key in split_ref[:-1]:
        if isinstance(current_data, dict) and key in current_data:
            current_data = current_data[key]
        elif (
            isinstance(current_data, list)
            and key.isdigit()
            and int(key) < len(current_data)
        ):
            current_data = current_data[int(key)]
        elif key == "":
            current_data = json_data  # Target reference not found, return original JSON
        else:
            return False  # If the path is invalid, return original JSON
    return True


def is_duplicate_column_name(columns: list) -> bool:
    """Check if there are duplicate column names."""
    if not columns:
        return False
    seen = set()
    for col in columns:
        if col in seen:
            print(f"🔧 Duplicate column name found: {col}")
            return True
        seen.add(col)
    return False


def export_to_dataframe(table_json: dict) -> pd.DataFrame:
    """Export the table as a Pandas DataFrame."""
    print(
        f"🔧 STARTING DataFrame export for table with "
        f"{table_json['data']['num_rows']} rows and {table_json['data']['num_cols']} columns"
    )

    if table_json["data"]["num_rows"] == 0 or table_json["data"]["num_cols"] == 0:
        print("❌ Empty table - returning empty DataFrame")
        return pd.DataFrame()

    # Count how many rows are column headers
    num_headers = 0
    for i, row in enumerate(table_json["data"]["grid"]):
        if len(row) == 0:
            raise RuntimeError(
                f"Invalid table. {len(row)=} but {table_json['data']['num_cols']=}."
            )

        if row[0].get("column_header", False):
            num_headers += 1
        else:
            break

    print(f"🔧 Found {num_headers} header rows")

    # Create the column names from all col_headers
    columns = None
    if num_headers > 0:
        columns = ["" for _ in range(table_json["data"]["num_cols"])]
        for i in range(num_headers):
            for j, cell in enumerate(table_json["data"]["grid"][i]):
                col_name = cell["text"]
                if columns[j] != "":
                    col_name = f".{col_name}"
                columns[j] += col_name
        print(f"🔧 Column headers created: {columns}")
    else:
        # Set first row as columns if no header rows are marked
        columns = [cell["text"] for cell in table_json["data"]["grid"][0]]
        num_headers = 1  # Treat first row as header
        print(
            f"🔧 No header rows marked. Using first row as columns: {columns}"
        )

    i = num_headers
    max_rows = len(table_json["data"]["grid"])
    max_iterations = min(5, max_rows - num_headers)  # Limit to 5 additional rows or available rows
    iteration_count = 0
    
    while is_duplicate_column_name(columns) and iteration_count < max_iterations and i < max_rows:
        print(f"🔧 Duplicate column names detected. Attempting to resolve using row {i}...")
        for j, cell in enumerate(table_json["data"]["grid"][i]):
            col_name = cell["text"]
            if columns[j] != "":
                col_name = f".{col_name}"
            columns[j] += col_name
        i += 1
        iteration_count += 1
        print(f"🔧 Updated column headers: {columns}")
    
    # If still duplicates exist after using available rows, add numeric suffixes
    if is_duplicate_column_name(columns):
        print(f"⚠️ Still have duplicate columns after using {iteration_count} rows. Adding numeric suffixes...")
        seen = {}
        for idx, col in enumerate(columns):
            if col in seen:
                seen[col] += 1
                columns[idx] = f"{col}_duplicate_{seen[col]}"
            else:
                seen[col] = 0
        print(f"🔧 Final column headers with numeric suffixes: {columns}")

    # Create table data
    table_data = [
        [cell["text"] for cell in row] for row in table_json["data"]["grid"][num_headers:]
    ]

    print(f"🔧 Extracted {len(table_data)} data rows")
    if len(table_data) > 0:
        print(f"🔧 Sample data row: {table_data[0][:5]}...")  # Show first 5 cells of first row

    # Create DataFrame
    df = pd.DataFrame(table_data, columns=columns)

    print(f"✅ DataFrame created successfully: Shape {df.shape}")
    return df


def delete_file_from_qdrant(file_id: int) -> bool:
    """
    Delete file-related data from Qdrant collections.
    
    Args:
        file_id (int): The ID of the uploaded file to delete from Qdrant
        
    Returns:
        bool: True if deletion was successful, False otherwise
    """
    try:
        from qdrant_client.models import Filter, FieldCondition, MatchValue
        
        client = init_connection()
        
        # List of collections to delete from
        collections = [
            settings.QDRANT_COLLECTION_NAME,
            settings.QDRANT_TABLE_COLLECTION_NAME,
            settings.QDRANT_SUMMARY_COLLECTION_NAME,
        ]
        
        for collection in collections:
            try:
                client.delete(
                    collection_name=collection,
                    points_selector=Filter(
                        must=[
                            FieldCondition(
                                key="file_id",
                                match=MatchValue(value=file_id)
                            )
                        ]
                    )
                )
            except Exception as e:
                print(f"Warning: Failed to delete from collection {collection}: {e}")
        
        return True
        
    except Exception as e:
        return False


def delete_tables_from_postgres(table_names: list) -> bool:
    """
    Delete tables from the FILE_TABLE_POSTGRES_DB database.
    
    Args:
        table_names (list): List of table names to delete
        
    Returns:
        bool: True if all deletions were successful, False otherwise
    """
    if not table_names:
        return True
        
    try:
        engine = settings.SQLALCHEMY_ENGINE
        
        with engine.connect() as connection:
            for table_name in table_names:
                # Use parameterized query to prevent SQL injection
                # Note: Table names cannot be parameterized, so we validate the name format
                if not table_name.replace('_', '').replace('-', '').isalnum():
                    continue
                    
                drop_query = text(f"DROP TABLE IF EXISTS {table_name} CASCADE")
                connection.execute(drop_query)
            
            connection.commit()
        
        return True
        
    except Exception as e:
        return False


def cleanup_file_data(file_id: int, table_names: list) -> dict:
    """
    Clean up all file-related data from Qdrant and PostgreSQL.
    
    Args:
        file_id (int): The ID of the uploaded file
        table_names (list): List of table names to delete from PostgreSQL
        
    Returns:
        dict: Status of cleanup operations
    """
    results = {
        'qdrant_deleted': False,
        'postgres_deleted': False,
        'errors': []
    }
    
    # Delete from Qdrant
    try:
        results['qdrant_deleted'] = delete_file_from_qdrant(file_id)
        if not results['qdrant_deleted']:
            results['errors'].append(f"Failed to delete file_id {file_id} from Qdrant")
    except Exception as e:
        results['errors'].append(f"Qdrant deletion error: {str(e)}")
    
    # Delete tables from PostgreSQL
    try:
        results['postgres_deleted'] = delete_tables_from_postgres(table_names)
        if not results['postgres_deleted']:
            results['errors'].append(f"Failed to delete tables {table_names} from PostgreSQL")
    except Exception as e:
        results['errors'].append(f"PostgreSQL deletion error: {str(e)}")
    
    return results


def validate_table_structure(table_data: dict) -> dict:
    """
    Validate table structure integrity.
    
    Args:
        table_data (dict): The table data to validate.
        
    Returns:
        dict: {"valid": bool, "error": str (if invalid)}
    """
    if "data" not in table_data:
        return {"valid": False, "error": "Missing 'data' field"}
    
    data = table_data["data"]
    
    if "grid" not in data:
        return {"valid": False, "error": "Missing 'grid' field"}
    
    if "num_rows" not in data or "num_cols" not in data:
        return {"valid": False, "error": "Missing 'num_rows' or 'num_cols' field"}
    
    num_rows = data["num_rows"]
    num_cols = data["num_cols"]
    grid = data["grid"]
    
    # Check row count
    if len(grid) != num_rows:
        return {
            "valid": False,
            "error": f"Grid has {len(grid)} rows but num_rows is {num_rows}"
        }
    
    # Check each row has correct column count
    for i, row in enumerate(grid):
        if len(row) != num_cols:
            return {
                "valid": False,
                "error": f"Row {i} has {len(row)} cells but num_cols is {num_cols}"
            }
    
    return {"valid": True}


def add_row_to_table(json_data, table_ref: str, position: str = "bottom", row_index: int = None) -> dict:
    """
    Add a new row to a table at the specified position.
    
    Args:
        json_data (dict): The JSON data containing the table.
        table_ref (str): The table reference (e.g., "#/tables/0").
        position (str): Where to add the row - "top", "bottom", or "at_index".
        row_index (int): The index where to insert (used when position="at_index").
        
    Returns:
        dict: {"success": bool, "json_data": dict, "message": str}
    """
    table_data = target_finder(json_data, table_ref)
    
    if table_data is None:
        return {"success": False, "message": f"Table not found: {table_ref}"}
    
    # Validate table structure
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    num_cols = table_data["data"]["num_cols"]
    num_rows = table_data["data"]["num_rows"]
    
    # Determine insertion index
    if position == "top":
        insert_index = 0
    elif position == "bottom":
        insert_index = num_rows
    elif position == "at_index":
        if row_index is None or row_index < 0 or row_index > num_rows:
            return {"success": False, "message": f"Invalid row index: {row_index}"}
        insert_index = row_index
    else:
        return {"success": False, "message": f"Invalid position: {position}"}
    
    # Create new row with empty cells
    new_row = []
    for col_index in range(num_cols):
        new_row.append({
            "text": "",
            "start_row_offset_idx": insert_index,
            "end_row_offset_idx": insert_index + 1,
            "start_col_offset_idx": col_index,
            "end_col_offset_idx": col_index + 1,
            "bbox": None,
            "row_span": 1,
            "col_span": 1,
            "column_header": False,
            "row_header": False,
            "row_section": False
        })
    
    # Insert the new row
    table_data["data"]["grid"].insert(insert_index, new_row)
    table_data["data"]["num_rows"] += 1
    
    # Update row indices for all rows after the insertion point
    for i in range(insert_index + 1, len(table_data["data"]["grid"])):
        for cell in table_data["data"]["grid"][i]:
            cell["start_row_offset_idx"] = i
            cell["end_row_offset_idx"] = i + 1
    
    # Validate updated structure
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    # Update the JSON
    updated_json = update_data_in_target(json_data, table_ref, table_data)
    
    return {"success": True, "json_data": updated_json, "message": f"Row added at position {insert_index}"}


def add_column_to_table(json_data, table_ref: str, position: str = "right", col_index: int = None) -> dict:
    """Add a new column to a table."""
    table_data = target_finder(json_data, table_ref)
    
    if table_data is None:
        return {"success": False, "message": f"Table not found: {table_ref}"}
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    num_cols = table_data["data"]["num_cols"]
    
    if position == "left":
        insert_index = 0
    elif position == "right":
        insert_index = num_cols
    elif position == "at_index":
        if col_index is None or col_index < 0 or col_index > num_cols:
            return {"success": False, "message": f"Invalid column index: {col_index}"}
        insert_index = col_index
    else:
        return {"success": False, "message": f"Invalid position: {position}"}
    
    for row_index, row in enumerate(table_data["data"]["grid"]):
        new_cell = {
            "text": "",
            "start_row_offset_idx": row_index,
            "end_row_offset_idx": row_index + 1,
            "start_col_offset_idx": insert_index,
            "end_col_offset_idx": insert_index + 1,
            "bbox": None,
            "row_span": 1,
            "col_span": 1,
            "column_header": False,
            "row_header": False,
            "row_section": False
        }
        row.insert(insert_index, new_cell)
    
    table_data["data"]["num_cols"] += 1
    
    for row in table_data["data"]["grid"]:
        for j in range(insert_index + 1, len(row)):
            row[j]["start_col_offset_idx"] = j
            row[j]["end_col_offset_idx"] = j + 1
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    updated_json = update_data_in_target(json_data, table_ref, table_data)
    
    return {"success": True, "json_data": updated_json, "message": f"Column added at position {insert_index}"}


def delete_row_from_table(json_data, table_ref: str, row_index: int) -> dict:
    """Delete a row from a table."""
    table_data = target_finder(json_data, table_ref)
    
    if table_data is None:
        return {"success": False, "message": f"Table not found: {table_ref}"}
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    num_rows = table_data["data"]["num_rows"]
    
    if row_index < 0 or row_index >= num_rows:
        return {"success": False, "message": f"Invalid row index: {row_index}"}
    
    if num_rows <= 1:
        return {"success": False, "message": "Cannot delete the last row"}
    
    del table_data["data"]["grid"][row_index]
    table_data["data"]["num_rows"] -= 1
    
    for i in range(row_index, len(table_data["data"]["grid"])):
        for cell in table_data["data"]["grid"][i]:
            cell["start_row_offset_idx"] = i
            cell["end_row_offset_idx"] = i + 1
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    updated_json = update_data_in_target(json_data, table_ref, table_data)
    
    return {"success": True, "json_data": updated_json, "message": f"Row {row_index} deleted"}


def delete_column_from_table(json_data, table_ref: str, col_index: int) -> dict:
    """Delete a column from a table."""
    table_data = target_finder(json_data, table_ref)
    
    if table_data is None:
        return {"success": False, "message": f"Table not found: {table_ref}"}
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    num_cols = table_data["data"]["num_cols"]
    
    if col_index < 0 or col_index >= num_cols:
        return {"success": False, "message": f"Invalid column index: {col_index}"}
    
    if num_cols <= 1:
        return {"success": False, "message": "Cannot delete the last column"}
    
    for row in table_data["data"]["grid"]:
        del row[col_index]
    
    table_data["data"]["num_cols"] -= 1
    
    for row in table_data["data"]["grid"]:
        for j in range(col_index, len(row)):
            row[j]["start_col_offset_idx"] = j
            row[j]["end_col_offset_idx"] = j + 1
    
    validation = validate_table_structure(table_data)
    if not validation["valid"]:
        return {"success": False, "message": validation["error"]}
    
    updated_json = update_data_in_target(json_data, table_ref, table_data)
    
    return {"success": True, "json_data": updated_json, "message": f"Column {col_index} deleted"}


def generate_table_metadata_with_llm(df: pd.DataFrame, original_columns: list, existing_caption: str = "") -> dict:
    """
    Generate comprehensive table metadata using LLM with function calling.
    Returns caption, PostgreSQL-compliant column names, and summary in one call.
    
    Args:
        df: DataFrame with the table data
        original_columns: List of original full column names
    
    Returns:
        dict: {
            'caption': str,
            'column_names': list of dicts with 'original' and 'postgres_name',
            'summary': str
        }
    """
    
    try:
        # Identify which columns need shortening (>63 BYTES for PostgreSQL)
        # PostgreSQL NAMEDATALEN is 63 bytes + 1 null terminator
        long_columns = [col for col in original_columns if len(col.encode('utf-8')) > 63]
        
        # Load the appropriate prompt template based on LLM type
        # OpenAI supports structured outputs, Ollama needs simpler JSON prompting
        if settings.LLM_TYPE == "openai":
            prompt_file_path = settings.LLM_PROMPT_FOLDER + "/table_caption_prompt.json"
        else:
            # Use simpler prompt for Ollama/other providers
            prompt_file_path = settings.LLM_PROMPT_FOLDER + "/table_caption_prompt_simple.json"
        
        with open(prompt_file_path, "r") as prompt_file:
            prompt_config = json.loads(prompt_file.read())
            messages = prompt_config.get("messages", [])
            response_format = prompt_config.get("response_format", None)
        
        # Prepare table data for the prompt
        df_temp = df.copy()
        # Use original columns for display
        if len(original_columns) == len(df_temp.columns):
            df_temp.columns = original_columns
        
        # Format the user message with actual data
        # Only ask LLM to shorten columns that exceed the limit
        if messages and len(messages) > 1:
            if long_columns:
                columns_info = f"All columns: {', '.join(original_columns)}\n\nColumns needing shortening (>63 chars): {', '.join(long_columns)}"
            else:
                columns_info = f"All columns: {', '.join(original_columns)}\n\n(All columns are within 63 char limit - generate postgres_name same as original)"

            messages[-1]["content"] = messages[-1]["content"].replace(
                "{original_columns}", columns_info
            ).replace(
                "{table_data}", df_temp.head(10).to_markdown(index=False)
            )
        
        # Generate metadata using LLM
        # Note: json_schema is only supported by OpenAI models (gpt-4o, etc.)
        if settings.LLM_TYPE == "ollama":
            # Ollama doesn't support json_schema, use text mode and rely on prompt
            response = completion(
                model=settings.LLM_LITELLM_MODEL_NAME,
                base_url=settings.LLM_API_URL,
                messages=messages,
                timeout=180,  # 3 minute timeout to prevent hanging
            )
        elif settings.LLM_TYPE == "openai":
            # OpenAI supports structured outputs with json_schema
            response = completion(
                model=settings.LLM_LITELLM_MODEL_NAME,
                base_url=settings.LLM_API_URL,
                messages=messages,
                api_key=settings.LLM_API_KEY,
                api_version=settings.LLM_API_VERSION,
                response_format=response_format,  # Use full json_schema
            )
        
        # Parse the response
        content = response.choices[0].message.content.strip()
        if not content:
            raise ValueError("LLM returned empty response")
        metadata = json.loads(content)
        
        # Validate the response structure
        if not all(key in metadata for key in ['caption', 'column_names', 'summary']):
            raise ValueError("LLM response missing required fields")
        
        # Build final column mappings
        # For columns <=63 BYTES: use original name
        # For columns >63 BYTES: use LLM-generated name
        llm_col_map = {item['original']: item['postgres_name'] for item in metadata['column_names']}
        final_column_mappings = []
        
        for orig_col in original_columns:
            col_bytes = len(orig_col.encode('utf-8'))
            if col_bytes <= 63:
                # Column is fine, keep it
                final_column_mappings.append({
                    'original': orig_col,
                    'postgres_name': orig_col
                })
            else:
                # Column is too long, use LLM-generated name or fallback
                postgres_name = llm_col_map.get(orig_col, orig_col[:63])
                # Ensure the postgres_name is also within byte limit
                if len(postgres_name.encode('utf-8')) > 63:
                    # Truncate by bytes, not chars
                    postgres_name = postgres_name.encode('utf-8')[:63].decode('utf-8', errors='ignore')
                final_column_mappings.append({
                    'original': orig_col,
                    'postgres_name': postgres_name
                })
        
        metadata['column_names'] = final_column_mappings        
        return metadata
        
    except Exception as e:
        traceback.print_exc()
        
        # Fallback: generate basic metadata
        return {
            'caption': f"Table with {len(df)} rows and {len(original_columns)} columns",
            'column_names': [
                {
                    'original': col,
                    'postgres_name': col.encode('utf-8')[:63].decode('utf-8', errors='ignore') if len(col.encode('utf-8')) > 63 else col
                }
                for col in original_columns
            ],
            'summary': f"Data table containing {len(original_columns)} columns and {len(df)} rows of information."
        }
