// Core voice processing types and interfaces

export interface SpeechOptions {
  voice?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
}

export interface VoiceInterface {
  startListening(): Promise<void>;
  stopListening(): void;
  speak(text: string, options?: SpeechOptions): Promise<void>;
  onSpeechResult: (transcript: string) => void;
  onSpeechError: (error: SpeechRecognitionError) => void;
}

export interface VoiceConfig {
  speechRecognition: {
    continuous: boolean;
    interimResults: boolean;
    language: string;
    maxAlternatives: number;
  };
  textToSpeech: {
    provider: 'elevenlabs' | 'browser';
    voiceId?: string;
    stability?: number;
    similarityBoost?: number;
    style?: number;
  };
}

// Browser compatibility types
declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

export interface SpeechRecognitionError {
  error: string;
  message?: string;
}

export interface SpeechRecognitionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
}