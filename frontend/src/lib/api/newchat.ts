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

	// Handle 204 No Content responses (like DELETE operations)
	if (response.status === 204) {
		return null;
	}

	// For responses with content, parse as JSON
	const contentType = response.headers.get('content-type');
	if (contentType && contentType.indexOf('application/json') !== -1) {
		return response.json();
	}
	
	// For non-JSON responses, return the text
	return response.text();
}

// New Chat API for WebSocket-based backend
export const newChatApi = {
	// Get all chats for the current user
	async getChats() {
		try {
			const chats = await apiRequest('/chat/chats/', {
				method: 'GET'
			});
			
			// Filter out any chats that might cause frontend errors
			return (chats || []).filter((chat: any) => {
				try {
					// Basic validation of chat structure
					return chat && typeof chat.id === 'number';
				} catch (error) {
					console.warn('Filtering out invalid chat:', chat?.id, error);
					return false;
				}
			});
		} catch (error) {
			console.error('Error fetching chats:', error);
			// Return empty array instead of throwing to prevent app crash
			return [];
		}
	},

	// Get single chat with details (including snapshots)
	async getChatDetails(chatId: number) {
		try {
			return await apiRequest(`/chat/chats/${chatId}/`, {
				method: 'GET'
			});
		} catch (error) {
			console.error('Error fetching chat details:', error);
			throw error;
		}
	},

	// Create a new chat
	async createChat(title: string) {
		return apiRequest('/chat/chats/', {
			method: 'POST',
			body: JSON.stringify({ title })
		});
	},

	// Get messages for a specific chat
	async getMessages(chatId: number) {
		try {
			const messages = await apiRequest(`/chat/chats/${chatId}/messages/`, {
				method: 'GET'
			});
			
			// Filter out any messages that might cause frontend errors
			return (messages || []).filter((message: any) => {
				try {
					// Basic validation - ensure we have required fields
					if (!message || typeof message.id === 'undefined' || !message.role) {
						return false;
					}
					
					// Try to process content safely
					if (typeof message.content === 'string') {
						return true;
					} else if (message.content && typeof message.content === 'object') {
						return true;
					}
					
					return false;
				} catch (error) {
					console.warn('Filtering out invalid message:', message?.id, error);
					return false;
				}
			});
		} catch (error) {
			console.error('Error fetching messages:', error);
			// Return empty array instead of throwing to prevent app crash
			return [];
		}
	},

	// Delete a chat
	async deleteChat(chatId: number) {
		return apiRequest(`/chat/chats/${chatId}/delete/`, {
			method: 'DELETE'
		});
	},
	async createTableSpecificChat(messageId: number, title: string = 'Table Chat') {
		try {
			const response = await apiRequest('/chat/chats/create-table-specific/', {
				method: 'POST',
				body: JSON.stringify({
					message_id: messageId,
					title
				})
			});
			return response;
		} catch (error) {
			console.error('Error creating table-specific chat:', error);
			throw error;
		}
	},

	// Get available languages
	async getLanguages() {
		try {
			return await apiRequest('/chat/languages/', {
				method: 'GET'
			});
		} catch (error) {
			console.error('Error fetching languages:', error);
			return [];
		}
	}
};

// WebSocket connection helper for new backend
export class NewChatWebSocket {
	private ws: WebSocket | null = null;
	private roomName: string;
	private onMessage: (data: any) => void;
	private onStatusChange: (status: 'connecting' | 'connected' | 'disconnected') => void;

	constructor(
		roomName: string,
		onMessage: (data: any) => void,
		onStatusChange: (status: 'connecting' | 'connected' | 'disconnected') => void
	) {
		this.roomName = roomName;
		this.onMessage = onMessage;
		this.onStatusChange = onStatusChange;
	}

	connect() {
		const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
		const wsUrl = `${wsProtocol}//${window.location.host}/ws/chat/${this.roomName}/`;
		
		this.onStatusChange('connecting');
		this.ws = new WebSocket(wsUrl);

		this.ws.onopen = () => {
			this.onStatusChange('connected');
		};

		this.ws.onmessage = (event) => {
			const data = JSON.parse(event.data);
			this.onMessage(data);
		};

		this.ws.onclose = () => {
			this.onStatusChange('disconnected');
			// Auto-reconnect after 3 seconds
			setTimeout(() => this.connect(), 3000);
		};

		this.ws.onerror = (error) => {
			console.error('WebSocket error:', error);
			this.onStatusChange('disconnected');
		};
	}

	sendMessage(content: string, chatId?: number | null) {
		if (this.ws && this.ws.readyState === WebSocket.OPEN) {
			this.ws.send(JSON.stringify({
				message: content,
				chat_id: chatId
			}));
		}
	}

	disconnect() {
		if (this.ws) {
			this.ws.close();
		}
	}

	get isConnected() {
		return this.ws && this.ws.readyState === WebSocket.OPEN;
	}
}
