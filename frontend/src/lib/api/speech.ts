// Speech-to-Text API using OpenAI Whisper

// Direct OpenAI Whisper API call
async function transcribeWithWhisper(audioBlob: Blob): Promise<string> {
	try {
		// Get API key from environment variable
		const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
		
		// Debug logging
		console.log('Environment check:', {
			hasApiKey: !!OPENAI_API_KEY,
			apiKeyLength: OPENAI_API_KEY ? OPENAI_API_KEY.length : 0,
			allEnvVars: import.meta.env
		});
		
		// Validate API key exists
		if (!OPENAI_API_KEY) {
			console.error('OpenAI API key missing from environment');
			throw new Error('OpenAI API key not configured. Please add VITE_OPENAI_API_KEY to your .env file.');
		}

		console.log('Starting Whisper transcription...');
		
		const formData = new FormData();
		formData.append('file', audioBlob, 'audio.webm');
		formData.append('model', 'whisper-1');
		formData.append('language', 'en');
		
		// Direct client-side call to OpenAI Whisper (frontend-only flow)
	console.log('Calling OpenAI Whisper directly from client (frontend-only)');

	const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
		method: 'POST',
		headers: {
			'Authorization': `Bearer ${OPENAI_API_KEY}`,
		},
		body: formData
	});

	console.log('Whisper API response status:', response.status);
	if (!response.ok) {
		const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
		console.error('Whisper API error:', errorData);
		throw new Error(`OpenAI API Error: ${errorData.error?.message || response.statusText}`);
	}

	const result = await response.json();
	console.log('Whisper transcription result:', result);
	return result.text || '';
	} catch (error) {
		console.error('Transcription error:', error);
		throw new Error('Failed to transcribe audio. Please try again.');
	}
}

export const speechApi = {
	/**
	 * Transcribe audio blob to text using OpenAI Whisper
	 */
	async transcribe(audioBlob: Blob): Promise<string> {
		return await transcribeWithWhisper(audioBlob);
	}
};
