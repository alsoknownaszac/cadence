import { VoiceInterface, SpeechOptions, SpeechRecognitionError, SpeechRecognitionResult } from '../types/voice';
import { TextToSpeechService } from './text-to-speech';
import { VoiceConfigManager } from '../config/voice-config';

export class SpeechRecognitionService implements VoiceInterface {
  private recognition: SpeechRecognition | null = null;
  private isListening = false;
  private isSupported = false;
  private ttsService: TextToSpeechService;

  public onSpeechResult: (transcript: string) => void = () => {};
  public onSpeechError: (error: SpeechRecognitionError) => void = () => {};

  constructor() {
    this.initializeSpeechRecognition();
    
    // Initialize TTS service with ElevenLabs config if available
    const elevenLabsConfig = VoiceConfigManager.getElevenLabsConfig();
    this.ttsService = new TextToSpeechService(elevenLabsConfig || undefined);
  }

  private initializeSpeechRecognition(): void {
    // Check for browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      this.isSupported = false;
      console.warn('Speech Recognition not supported in this browser');
      return;
    }

    this.isSupported = true;
    this.recognition = new SpeechRecognition();
    
    // Configure speech recognition
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';
    this.recognition.maxAlternatives = 1;

    // Set up event listeners
    this.recognition.onresult = this.handleSpeechResult.bind(this);
    this.recognition.onerror = this.handleSpeechError.bind(this);
    this.recognition.onend = this.handleSpeechEnd.bind(this);
    this.recognition.onstart = this.handleSpeechStart.bind(this);
  }

  private handleSpeechResult(event: SpeechRecognitionEvent): void {
    let finalTranscript = '';
    let interimTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = result[0].transcript;

      if (result.isFinal) {
        finalTranscript += transcript;
      } else {
        interimTranscript += transcript;
      }
    }

    // Only process final results to avoid processing incomplete speech
    if (finalTranscript.trim()) {
      this.onSpeechResult(finalTranscript.trim());
    }
  }

  private handleSpeechError(event: SpeechRecognitionErrorEvent): void {
    const error: SpeechRecognitionError = {
      error: event.error,
      message: event.message || `Speech recognition error: ${event.error}`
    };

    // Handle aborted errors more gracefully - they're usually not user-facing issues
    if (event.error === 'aborted') {
      // Aborted errors are usually caused by stopping/starting recognition
      // Don't treat this as a serious error, just update the listening state
      this.isListening = false;
      console.log('Speech recognition was aborted (normal operation)');
      return;
    }

    // For other errors, notify the error handler
    this.onSpeechError(error);
    this.isListening = false;
  }

  private handleSpeechStart(): void {
    this.isListening = true;
  }

  private handleSpeechEnd(): void {
    this.isListening = false;
  }

  public async startListening(): Promise<void> {
    if (!this.isSupported) {
      throw new Error('Speech recognition not supported in this browser');
    }

    if (!this.recognition) {
      throw new Error('Speech recognition not initialized');
    }

    if (this.isListening) {
      return;
    }

    try {
      this.recognition.start();
    } catch (error) {
      throw new Error(`Failed to start speech recognition: ${error}`);
    }
  }

  public stopListening(): void {
    if (!this.recognition || !this.isListening) {
      return;
    }

    this.recognition.stop();
    this.isListening = false;
  }

  public async speak(text: string, options?: SpeechOptions): Promise<void> {
    return await this.ttsService.speak(text, options);
  }

  private async speakWithBrowserAPI(text: string, options?: SpeechOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!('speechSynthesis' in window)) {
        reject(new Error('Speech synthesis not supported'));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      
      // Apply options if provided
      if (options) {
        if (options.rate) utterance.rate = options.rate;
        if (options.pitch) utterance.pitch = options.pitch;
        if (options.volume) utterance.volume = options.volume;
      }

      // Set calm, neutral voice settings
      utterance.rate = options?.rate || 0.9;
      utterance.pitch = options?.pitch || 0.8;
      utterance.volume = options?.volume || 0.8;

      utterance.onend = () => resolve();
      utterance.onerror = (error) => reject(error);

      window.speechSynthesis.speak(utterance);
    });
  }

  public isRecognitionSupported(): boolean {
    return this.isSupported;
  }

  public getListeningState(): boolean {
    return this.isListening;
  }

  public getTTSService(): TextToSpeechService {
    return this.ttsService;
  }

  public stopSpeaking(): void {
    this.ttsService.stop();
  }
}