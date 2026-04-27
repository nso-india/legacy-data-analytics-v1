import { WEBUI_API_BASE_URL } from '$lib/constants';

export interface TableSearchResult {
	table_name: string;
	pdf_file_name: string;
	pdf_url: string;
	caption: string;
	summary: string;
}

export interface TableSearchResponse {
	tables: TableSearchResult[];
	total_tables_found: number;
}

export interface TotalTablesResponse {
	total_tables_indexed: number;
	message: string;
}

export async function searchTables(prompt: string): Promise<TableSearchResponse> {
	try {
		const response = await fetch(`${WEBUI_API_BASE_URL}/search-tables/`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ prompt }),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = await response.json();
		return data;
	} catch (error) {
		console.error('Error searching tables:', error);
		throw error;
	}
}

export async function downloadTableDump(tableName: string): Promise<void> {
	try {
		const token = localStorage.getItem('access_token');
		const response = await fetch(`${WEBUI_API_BASE_URL}/sql-dump/`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				...(token && { 'Authorization': `Bearer ${token}` })
			},
			body: JSON.stringify({ table_name: tableName }),
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		// Create a download link
		const blob = await response.blob();
		const url = window.URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `${tableName}_dump.sql`;
		document.body.appendChild(a);
		a.click();
		window.URL.revokeObjectURL(url);
		document.body.removeChild(a);
	} catch (error) {
		console.error('Error downloading table dump:', error);
		throw error;
	}
}

export interface PaginatedTableResponse {
	tables: TableSearchResult[];
	total_tables_found: number;
	total_pages: number;
	page: number;
	page_size: number;
}

export async function listAllTables(page = 1, pageSize = 10): Promise<PaginatedTableResponse> {
	try {
		const response = await fetch(
			`${WEBUI_API_BASE_URL}/list-all-tables/?page=${page}&page_size=${pageSize}`,
			{ method: 'GET', headers: { 'Content-Type': 'application/json' } }
		);
		if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
		return await response.json();
	} catch (error) {
		console.error('Error listing all tables:', error);
		throw error;
	}
}

export async function getTotalTablesIndexed(): Promise<TotalTablesResponse> {
	try {
		const response = await fetch(`${WEBUI_API_BASE_URL}/total-tables-indexed/`, {
			method: 'GET',
			headers: {
				'Content-Type': 'application/json',
			},
		});

		if (!response.ok) {
			throw new Error(`HTTP error! status: ${response.status}`);
		}

		const data = await response.json();
		return data;
	} catch (error) {
		console.error('Error fetching total tables indexed:', error);
		throw error;
	}
}