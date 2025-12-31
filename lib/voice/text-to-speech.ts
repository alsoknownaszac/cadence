import { SpeechOptions } from '../types/voice';
import { ElevenLabsClient, ElevenLabsConfig } from './elevenlabs-client';

export class TextToSpeechService {
  private elevenLabsClient: ElevenLabsClient | null = null;
  private isElevenLabsAvailable = false;

  constructor(elevenLabsConfig?: ElevenLabsConfig) {
    if (elevenLabsConfig?.apiKey) {
      this.elevenLabsClient = new ElevenLabsClient(elevenLabsConfig);
      this.testElevenLabsConnection();
    }
  }

  private async testElevenLabsConnection(): Promise<void> {
    if (!this.elevenLabsClient) return;

    try {
      this.isElevenLabsAvailable = await this.elevenLabsClient.testConnection();
    } catch (error) {
      console.warn('ElevenLabs not available, falling back to browser TTS:', error);
      this.isElevenLabsAvailable = false;
    }
  }

  private validateResponseLength(text: string): void {
    // Count sentences (simple approach - split by . ! ?)
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length > 2) {
      throw new Error('Response exceeds maximum length of 2 sentences');
    }
  }

  async speak(text: string, options?: SpeechOptions): Promise<void> {
    // Always validate response length
    this.validateResponseLength(text);

    // Try ElevenLabs first if available
    if (this.isElevenLabsAvailable && this.elevenLabsClient) {
      try {
        return await this.speakWithElevenLabs(text, options);
      } catch (error) {
        console.warn('ElevenLabs TTS failed, falling back to browser TTS:', error);
        // Fall through to browser TTS
      }
    }

    // Fallback to browser TTS
    return await this.speakWithBrowserAPI(text, options);
  }

  private async speakWithElevenLabs(text: string, options?: SpeechOptions): Promise<void> {
    if (!this.elevenLabsClient) {
      throw new Error('ElevenLabs client not initialized');
    }

    try {
      const audioBuffer = await this.elevenLabsClient.synthesizeSpeech(text, options);
      await this.playAudioBuffer(audioBuffer);
    } catch (error) {
      throw new Error(`ElevenLabs TTS error: ${error}`);
    }
  }

  private async playAudioBuffer(audioBuffer: ArrayBuffer): Promise<void> {
    return new Promise((resolve, reject) => {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      audioContext.decodeAudioData(
        audioBuffer,
        (buffer) => {
          const source = audioContext.createBufferSource();
          source.buffer = buffer;
          source.connect(audioContext.destination);
          
          source.onended = () => resolve();
          source.start(0);
        },
        (error) => reject(new Error(`Audio decode error: ${error}`))
      );
    });
  }

  private async speakWithBrowserAPI(text: string, options?: SpeechOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!('speechSynthesis' in window)) {
        reject(new Error('Speech synthesis not supported'));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      
      // Apply calm, neutral voice settings optimized for brief responses
      utterance.rate = options?.rate || 0.9; // Slightly slower for clarity
      utterance.pitch = options?.pitch || 0.8; // Lower pitch for calm tone
      utterance.volume = options?.volume || 0.8;

      // Try to select a neutral voice
      const voices = window.speechSynthesis.getVoices();
      const neutralVoice = voices.find(voice => 
        voice.lang.startsWith('en') && 
        (voice.name.toLowerCase().includes('natural') || 
         voice.name.toLowerCase().includes('neural') ||
         voice.name.toLowerCase().includes('enhanced'))
      ) || voices.find(voice => voice.lang.startsWith('en'));

      if (neutralVoice) {
        utterance.voice = neutralVoice;
      }

      utterance.onend = () => resolve();
      utterance.onerror = (error) => reject(new Error(`Browser TTS error: ${error.error}`));

      window.speechSynthesis.speak(utterance);
    });
  }

  // Check if ElevenLabs is available
  isElevenLabsEnabled(): boolean {
    return this.isElevenLabsAvailable;
  }

  // Check if any TTS is available
  isTTSSupported(): boolean {
    return this.isElevenLabsAvailable || ('speechSynthesis' in window);
  }

  // Stop any ongoing speech
  stop(): void {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}