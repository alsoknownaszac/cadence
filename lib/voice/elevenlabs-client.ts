import { SpeechOptions } from '../types/voice';

export interface ElevenLabsConfig {
  apiKey: string;
  voiceId?: string;
  stability?: number;
  similarityBoost?: number;
  style?: number;
}

export class ElevenLabsClient {
  private apiKey: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';
  private defaultVoiceId = 'pNInz6obpgDQGcFmaJgB'; // Adam voice - calm and neutral

  constructor(config: ElevenLabsConfig) {
    this.apiKey = config.apiKey;
  }

  private validateResponseLength(text: string): void {
    // Count sentences (simple approach - split by . ! ?)
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length > 2) {
      throw new Error('Response exceeds maximum length of 2 sentences');
    }
  }

  async synthesizeSpeech(
    text: string, 
    options?: SpeechOptions & { voiceId?: string; stability?: number; similarityBoost?: number }
  ): Promise<ArrayBuffer> {
    // Validate response length before processing
    this.validateResponseLength(text);

    const voiceId = options?.voiceId || this.defaultVoiceId;
    
    const requestBody = {
      text,
      model_id: 'eleven_monolingual_v1',
      voice_settings: {
        stability: options?.stability || 0.5, // Calm, stable voice
        similarity_boost: options?.similarityBoost || 0.5,
        style: 0.2, // Neutral style
        use_speaker_boost: true
      }
    };

    const response = await fetch(`${this.baseUrl}/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': this.apiKey
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.status} ${response.statusText}`);
    }

    return await response.arrayBuffer();
  }

  async getVoices(): Promise<any[]> {
    const response = await fetch(`${this.baseUrl}/voices`, {
      headers: {
        'xi-api-key': this.apiKey
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch voices: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.voices || [];
  }

  // Test API connection
  async testConnection(): Promise<boolean> {
    try {
      await this.getVoices();
      return true;
    } catch (error) {
      console.error('ElevenLabs connection test failed:', error);
      return false;
    }
  }
}