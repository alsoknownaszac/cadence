import { VoiceConfig } from '../types/voice';
import { ElevenLabsConfig } from '../voice/elevenlabs-client';

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  speechRecognition: {
    continuous: true,
    interimResults: true,
    language: 'en-US',
    maxAlternatives: 1
  },
  textToSpeech: {
    provider: 'browser', // Default to browser, upgrade to elevenlabs if API key available
    stability: 0.5,
    similarityBoost: 0.5,
    style: 0.2
  }
};

export class VoiceConfigManager {
  private static readonly ELEVENLABS_API_KEY = 'ELEVENLABS_API_KEY';
  private static readonly VOICE_CONFIG_KEY = 'voice_config';

  static getElevenLabsConfig(): ElevenLabsConfig | null {
    // In a real app, this would come from environment variables or secure storage
    // For demo purposes, we'll check localStorage (not recommended for production)
    const apiKey = localStorage.getItem(this.ELEVENLABS_API_KEY) || 
                   process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;

    if (!apiKey) {
      return null;
    }

    return {
      apiKey,
      stability: 0.5,
      similarityBoost: 0.5,
      style: 0.2
    };
  }

  static setElevenLabsApiKey(apiKey: string): void {
    localStorage.setItem(this.ELEVENLABS_API_KEY, apiKey);
  }

  static removeElevenLabsApiKey(): void {
    localStorage.removeItem(this.ELEVENLABS_API_KEY);
  }

  static getVoiceConfig(): VoiceConfig {
    try {
      const stored = localStorage.getItem(this.VOICE_CONFIG_KEY);
      if (stored) {
        return { ...DEFAULT_VOICE_CONFIG, ...JSON.parse(stored) };
      }
    } catch (error) {
      console.warn('Failed to load voice config from storage:', error);
    }
    return DEFAULT_VOICE_CONFIG;
  }

  static saveVoiceConfig(config: Partial<VoiceConfig>): void {
    try {
      const currentConfig = this.getVoiceConfig();
      const updatedConfig = { ...currentConfig, ...config };
      localStorage.setItem(this.VOICE_CONFIG_KEY, JSON.stringify(updatedConfig));
    } catch (error) {
      console.warn('Failed to save voice config:', error);
    }
  }

  static hasElevenLabsApiKey(): boolean {
    return !!this.getElevenLabsConfig()?.apiKey;
  }
}