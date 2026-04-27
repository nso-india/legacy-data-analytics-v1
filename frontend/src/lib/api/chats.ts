import { REMOTE_BACKEND_HOST } from '$lib/constants';

// Constants
const WEBUI_API_BASE_URL = typeof window !== 'undefined' 
	? `https://${REMOTE_BACKEND_HOST}/api`
	: `http://web:8002/api`;

// Helper function for API requests
async function apiRequest(endpoint: string, options: RequestInit = {}) {
	const token = localStorage.getItem('access_token');
	const headers = {
		'Content-Type': 'application/json',
		...(token && { 'Authorization': `Bearer ${token}` }),
		...options.headers
	};

	const response = await fetch(`${WEBUI_API_BASE_URL}${endpoint}`, {
		...options,
		headers
	});

	if (!response.ok) {
		const error = await response.json().catch(() => ({ detail: 'Request failed' }));
		throw new Error(error.detail || error.message || 'API request failed');
	}

	return response.json();
}

export interface Chat {
	id: number;
	title: string;
	mode?: string;
	created_at: string;
	updated_at: string;
	message_count: number;
	last_message?: {
		id: number;
		role: 'user' | 'assistant';
		content: string;
		created_at: string;
	} | null;
}

export interface ChatMessage {
	id: number;
	role: 'user' | 'assistant';
	content: string;
	created_at: string;
}

export class ChatsAPI {
	/**
	 * Get chats for the current user
	 */
	static async getUserChats(): Promise<Chat[]> {
		return apiRequest('/chat/chats/');
	}

	/**
	 * Get chats for a specific user (admin/staff only)
	 */
	static async getUserChatsById(userId: number): Promise<Chat[]> {
		return apiRequest(`/chat/chats/?user=${userId}`);
	}

	/**
	 * Get messages for a specific chat
	 */
	static async getChatMessages(chatId: number, userId?: number): Promise<ChatMessage[]> {
		const endpoint = userId 
			? `/chat/chats/${chatId}/messages/?user=${userId}`
			: `/chat/chats/${chatId}/messages/`;
		return apiRequest(endpoint);
	}

	/**
	 * Delete a chat
	 */
	static async deleteChat(chatId: number): Promise<{ message: string }> {
		return apiRequest(`/chat/chats/${chatId}/delete/`, {
			method: 'DELETE'
		});
	}

	/**
	 * Create a new chat
	 */
	static async createChat(title: string): Promise<Chat> {
		return apiRequest('/chat/chats/', {
			method: 'POST',
			body: JSON.stringify({ title })
		});
	}

	/**
	 * Create a chat with selected tables
	 */
	static async createChatWithTables(tableNames: string[]): Promise<{ chat_id: number; chat: Chat; message: string }> {
		return apiRequest('/chat/chats/create-with-selected-tables/', {
			method: 'POST',
			body: JSON.stringify({ table_names: tableNames })
		});
	}
}
