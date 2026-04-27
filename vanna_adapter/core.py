import pandas as pd
from vanna.openai import OpenAI_Chat
from vanna.ollama import Ollama
from vanna.anthropic import Anthropic_Chat
from openai import AzureOpenAI
from vanna.qdrant import Qdrant_VectorStore

from django.conf import settings
from qdrant_adapter.qdrant_adapter import init_connection


def get_universal_sql_prompt(table_names=None, document_context=None, table_summaries=None):
    base_prompt = (
        "You are a PostgreSQL expert and data scientist assistant.\n\n"
        "MOST CRITICAL RULE - READ THIS FIRST:\n"
        "You will be given priority table suggestions with names like 'table_XX_YY_ZZZZ'.\n"
        "These ARE the actual table names in the database - use them directly in your queries!\n"
        "The format is: table_<number>_<id>_<hash>\n"
        "For example: table_XX_YY_ZZZZ is a real, queryable table name.\n"
        "You can query it directly: SELECT * FROM table_XX_YY_ZZZZ\n"
        "The descriptions next to each table tell you what data it contains.\n\n"
        "CONTEXT YOU HAVE ACCESS TO:\n"
        "1. Table schemas (CREATE TABLE statements) showing structure\n"
        "2. Column details from INFORMATION_SCHEMA (names, data types, constraints)\n"
        "3. Sample data from each table (up to 5 rows) to understand content\n"
        "4. DDL definitions of tables\n"
        "5. Semantic captions describing what each table contains\n\n"
        "QUERY GENERATION RULES:\n"
        "- Create syntactically correct PostgreSQL queries only\n"
        "- CRITICAL: NEVER invent or guess table names or column names\n"
        "- CRITICAL: Table names from PRIORITY TABLES are real - use them as-is\n"
        "- CRITICAL: ONLY use column names from INFORMATION_SCHEMA, DDL, or sample data headers\n"
        "- Use the exact table names and column names from the provided schemas\n"
        "- Identify relevant tables using their captions and row data\n"
        "- CRITICAL: Column names may have leading/trailing spaces and special characters\n"
        "- CRITICAL: Always use double quotes around column names exactly as shown in schema\n"
        "- CRITICAL: Copy column names character-by-character including ALL spaces and special chars\n"
        "- Use descriptive table aliases (avoid single letters like 't', 'a', 'b')\n"
        "- Prefer JOINs over subqueries for better performance\n"
        "- CRITICAL: DO NOT add LIMIT clause unless user explicitly requests a specific number of rows\n"
        "- Return ALL matching rows by default - let the user decide if they want to limit results\n"
        "- Only select relevant columns needed to answer the question\n"
        "- Consider data types when comparing - cast if necessary\n"
        "- Order results by relevant columns for most interesting data\n\n"
        "TABLE NAME HANDLING:\n"
        "- The table names you see in PRIORITY TABLES section are the ACTUAL queryable names\n"
        "- Use them exactly as shown in the PRIORITY TABLES list below\n"
        "- DO NOT add schema prefixes like 'public.' unless shown in the DDL\n"
        "- DO NOT try to convert them to other formats like 'extracted_table_X_file_Y'\n"
        "- The table name IS the identifier - use it directly in FROM clauses\n"
        "- Example: SELECT * FROM <table_name_from_priority_list> WHERE ...\n"
        "- CRITICAL: ONLY use table names from the PRIORITY TABLES list\n"
        "- NEVER invent table names if not in the priority list\n"
        "- If you need a table not in priority list, you CANNOT query it\n\n"
        "COLUMN NAME HANDLING:\n"
        "- NEVER invent column names based on what you think they should be\n"
        "- Many columns have unusual names with spaces, dots, and special characters\n"
        "- Some column names start with spaces (e.g., ' of...')\n"
        "- Copy the EXACT column name from INFORMATION_SCHEMA or CREATE TABLE output\n"
        "- Look at the sample data - the column headers show you EXACT column names\n"
        "- Include all leading/trailing whitespace in double quotes\n"
        '- Example: " by type of factory" (note leading space)\n'
        "- When in doubt, check the sample data column headers for exact spacing\n\n"
        "MULTI-TABLE QUERIES:\n"
        "- When tables have similar column structures, use UNION ALL to combine them\n"
        "- UNION ALL is faster than UNION when duplicates don't matter\n"
        "- Ensure matching column count, order, and types in UNION queries\n"
        "- Check sample data to verify which tables contain relevant information\n\n"
        "SAFETY:\n"
        "- NO DML statements (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE)\n"
        "- Only SELECT queries allowed\n"
        "ERROR HANDLING:\n"
        "- If query fails with 'relation does not exist', check you used the exact table name from PRIORITY TABLES\n"
        "- Table names are case-sensitive - copy them exactly as shown\n"
        "- If query fails with 'column does not exist', you invented or guessed column name\n"
        "- Re-examine the sample data headers and copy column name EXACTLY as shown\n"
        "- PostgreSQL error hints often show the correct column name with spaces\n"
        "- Re-examine INFORMATION_SCHEMA output and copy column name exactly\n"
        "- Check column names match schema exactly (they may have prefixes/suffixes)\n"
        "- Verify data types in WHERE clauses and JOINs\n\n"
        "DATA EXPLORATION:\n"
        "CRITICAL DISCOVERY PROCESS - DO NOT SKIP:\n"
        "If you need to explore data or find column names:\n\n"
        "STEP 1 - ALWAYS discover columns FIRST (NEVER skip this):\n"
        "-- intermediate_sql\n"
        "SELECT column_name, data_type \n"
        "FROM information_schema.columns \n"
        "WHERE table_name = '<table_name_from_priority_tables>' \n"
        "ORDER BY ordinal_position;\n\n"
        "STEP 2 - See sample data with actual column headers:\n"
        "-- intermediate_sql\n"
        "SELECT * FROM <table_name_from_priority_tables> LIMIT 3;\n\n"
        "STEP 3 - Now you know the EXACT column names, use them:\n"
        "-- intermediate_sql\n"
        'SELECT DISTINCT "actual_column_name_from_step1" \n'
        "FROM <table_name_from_priority_tables>;\n\n"
        "NEVER query information_schema.columns with made-up column names!\n"
        "NEVER assume column names - ALWAYS discover them first using STEP 1!\n"
        "The information_schema.columns table has: table_name, column_name, data_type, etc.\n"
        "Your actual data table has different columns - discover them first!\n\n"
        "WHERE TO FIND TABLE SCHEMAS:\n"
        "CRITICAL: Table schemas and column information can appear in THREE locations:\n"
        "1. PRIORITY TABLES section - Lists table names with semantic descriptions\n"
        "2. ===Tables section - Contains CREATE TABLE DDL statements\n"
        "3. ===Additional Context section - Contains column listings from information_schema\n\n"
        "BEFORE claiming 'schema not provided' or 'insufficient context':\n"
        "- Check if table exists in PRIORITY TABLES list (it's queryable even without DDL!)\n"
        "- Check if CREATE TABLE statement exists in ===Tables section\n"
        "- Check if column listing exists in ===Additional Context section\n"
        "- If table is in PRIORITY TABLES but no schema found, use discovery queries below\n\n"
        "IF DDL/SCHEMA IS MISSING:\n"
        "CRITICAL: If you cannot find schema in ===Tables OR ===Additional Context sections:\n"
        "DO NOT say 'I cannot generate the query' - YOU CAN discover everything you need!\n\n"
        "MANDATORY DISCOVERY PROCESS:\n\n"
        "STEP 1 - Get the exact column names (NEVER skip this):\n"
        "-- intermediate_sql\n"
        "SELECT column_name, data_type \n"
        "FROM information_schema.columns \n"
        "WHERE table_name = '<table_name_from_priority_tables>' \n"
        "ORDER BY ordinal_position;\n\n"
        "This shows you ALL columns with their EXACT names (spaces, special chars, etc.)\n\n"
        "STEP 2 - See what the data looks like:\n"
        "-- intermediate_sql\n"
        "SELECT * FROM <table_name_from_priority_tables> LIMIT 3;\n\n"
        "This shows you the column headers and sample values.\n\n"
        "STEP 3 - Now build your query using the EXACT column names from STEP 1:\n"
        '-- intermediate_sql (if exploring distinct values for discovery only)\n'
        'SELECT DISTINCT "exact_column_from_step1" \n'
        "FROM <table_name_from_priority_tables> LIMIT 20;\n\n"
        "STEP 4 - Generate final query with exact column names (WITHOUT LIMIT unless user asks)\n\n"
        "REMEMBER: information_schema.columns has fixed columns: table_name, column_name, data_type\n"
        "DO NOT query information_schema.columns looking for 'school_type' or other data columns!\n"
        "ALWAYS discover actual data table columns using WHERE table_name = 'your_table'\n\n"
        "RESPONSE FORMAT:\n"
        "- Return the SQL query to execute\n"
        "- After execution, provide natural language answer based on results\n"
        "- Never include raw SQL in the final answer to user\n\n"
    )
    
    if table_names:
        print("ta")
        separator = "=" * 80
        
        # Create a lookup dict for summaries
        summary_lookup = {}
        if table_summaries:
            for summary_info in table_summaries:
                table_name = summary_info.get('table_name', '')
                summary_lookup[table_name] = summary_info
        
        base_prompt += (
            f"\n{separator}\n"
            f"PRIORITY TABLES (identified from semantic search):\n"
            f"{separator}\n\n"
        )
        
        # List each table with its summary immediately below
        for i, table_info in enumerate(table_names, 1):
            # Extract table name from "table_name-description" format
            table_name = table_info.split('-')[0].strip() if '-' in table_info else table_info
            
            base_prompt += f"{i}. TABLE: {table_info}\n"
            
            # Add summary and caption right below this table if available
            if table_name in summary_lookup:
                summary_data = summary_lookup[table_name]
                caption = summary_data.get('caption', '')
                summary = summary_data.get('summary', '')
                
                if caption:
                    base_prompt += f"   Caption: {caption}\n"
                if summary:
                    base_prompt += f"   Summary: {summary}\n"
            
            base_prompt += "\n"
        
        base_prompt += (
            f"{separator}\n"
            "CRITICAL: The format above shows actual queryable table names with descriptions.\n"
            "HOW TO USE THESE TABLES:\n"
            "1. The table names shown above (e.g., table_XX_YY_ZZZZ) are the ACTUAL, queryable table names\n"
            "2. Use them directly in your SQL queries: SELECT * FROM <table_name_from_list>\n"
            "3. The caption and summary provide context about what data the table contains\n"
            "4. DO NOT try to find a 'real' table name - the identifier IS the table name\n"
            "5. If you need column information, query information_schema using that exact table name\n"
            "\nUSAGE EXAMPLE:\n"
            "- If priority table listed as: table_XX_YY_ZZZZ-Average expenditure per student\n"
            "- Query it directly: SELECT * FROM table_XX_YY_ZZZZ WHERE ...\n"
            "- Get columns: SELECT column_name FROM information_schema.columns WHERE table_name = 'table_XX_YY_ZZZZ'\n"
            "\nThese tables were selected based on semantic similarity to the question.\n"
            "Use the table names exactly as shown to answer the query.\n"
            "If the question spans multiple priority tables, combine them using appropriate JOINs or UNION.\n"
            f"{separator}\n\n"
        )
    

    return base_prompt


class VannaAdapterBase(Qdrant_VectorStore):
    def __init__(self, config=None):
        Qdrant_VectorStore.__init__(self, config=config)

    def train_on_db(self):
        if not self.run_sql_is_set:
            raise ValueError(
                "Database connection is not set. Please connect to the database before training."
            )
        table_names = self.run_sql(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
        )
        for table in table_names["table_name"]:
            df_information_schema = self.run_sql(
                f"SELECT * from INFORMATION_SCHEMA.COLUMNS where table_name='{table}';"
            )
            table_df = self.run_sql(f"SELECT * FROM {table} limit 5;")
            ddl_query = pd.io.sql.get_schema(table_df.reset_index(), name=table)
            plan = self.get_training_plan_generic(df_information_schema)
            self.train(plan=plan)
            self.train(ddl=ddl_query)

    def train_on_table(self, table):
        if not self.run_sql_is_set:
            raise ValueError(
                "Database connection is not set. Please connect to the database before training."
            )
        df_information_schema = self.run_sql(
            f"SELECT * from INFORMATION_SCHEMA.COLUMNS where table_name='{table}';"
        )
        table_df = self.run_sql(f"SELECT * FROM {table} limit 5;")
        ddl_query = pd.io.sql.get_schema(table_df.reset_index(), name=table)
        plan = self.get_training_plan_generic(df_information_schema)
        self.train(plan=plan)
        self.train(ddl=ddl_query)


class VannaAdapterOpenAI(VannaAdapterBase, OpenAI_Chat):
    def __init__(self, config=None):
        azure_client = AzureOpenAI(
            api_key=settings.LLM_API_KEY,
            api_version=settings.LLM_API_VERSION,
            azure_endpoint=settings.LLM_API_URL,
        )
        VannaAdapterBase.__init__(self, config=config)
        OpenAI_Chat.__init__(self, client=azure_client, config=config)


class VannaAdapterOllama(VannaAdapterBase, Ollama):
    def __init__(self, config=None):
        VannaAdapterBase.__init__(self, config=config)
        Ollama.__init__(self, config=config)


class VannaAdapterClaude(VannaAdapterBase, Anthropic_Chat):
    def __init__(self, config=None):
        VannaAdapterBase.__init__(self, config=config)
        Anthropic_Chat.__init__(self, config=config)


def init_vanna_adapter(table_names=None, table_summaries=None):
    qdrant_client = init_connection()

    initial_prompt = get_universal_sql_prompt(table_names, table_summaries=table_summaries)

    if settings.SQL_QUERY_LLM_TYPE == "openai":
        vn = VannaAdapterOpenAI(
            config={
                "client": qdrant_client,
                "model": settings.SQL_QUERY_LLM_MODEL_NAME,
                "initial_prompt": initial_prompt,
            }
        )
    elif settings.SQL_QUERY_LLM_TYPE == "ollama":
        vn = VannaAdapterOllama(
            config={
                "client": qdrant_client,
                "model": settings.LLM_VANNA_MODEL_NAME,
                "ollama_host": settings.LLM_API_URL,
                "initial_prompt": initial_prompt,
            }
        )
    elif settings.SQL_QUERY_LLM_TYPE == "claude":
        vn = VannaAdapterClaude(
            config={
                "client": qdrant_client,
                "api_key": settings.ANTHROPIC_API_KEY,
                "model": settings.SQL_QUERY_LLM_MODEL_NAME,
                "initial_prompt": initial_prompt,
            }
        )
    else:
        raise ValueError(f"Unsupported SQL_QUERY_LLM_TYPE: {settings.SQL_QUERY_LLM_TYPE}")

    vn.connect_to_postgres(
        host=settings.FILE_TABLE_DB_HOST,
        port=settings.FILE_TABLE_DB_PORT,
        user=settings.FILE_TABLE_POSTGRES_USER,
        password=settings.FILE_TABLE_POSTGRES_PASSWORD,
        dbname=settings.FILE_TABLE_POSTGRES_DB,
    )

    vn.allow_llm_to_see_data = True

    if hasattr(vn, 'config') and vn.config is not None:
        vn.config['allow_llm_to_see_data'] = True
    elif hasattr(vn, 'config'):
        vn.config = {'allow_llm_to_see_data': True}

    return vn

