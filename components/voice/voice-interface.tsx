'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { SpeechRecognitionService } from '@/lib/voice/speech-recognition';
import { TextInputFallback } from './text-input-fallback';
import { Button } from '@/components/ui/button';
import { Mic, MicOff, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface VoiceInterfaceProps {
  onTranscript: (text: string) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
}

export function VoiceInterface({ onTranscript, onError, disabled = false }: VoiceInterfaceProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [speechService, setSpeechService] = useState<SpeechRecognitionService | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Initialize speech recognition service
  useEffect(() => {
    if (!isMounted) return;
    
    const service = new SpeechRecognitionService();
    setSpeechService(service);
    setIsSupported(service.isRecognitionSupported());

    // Set up event handlers
    service.onSpeechResult = (transcript: string) => {
      onTranscript(transcript);
    };

    service.onSpeechError = (speechError) => {
      const errorMessage = speechError.message || `Speech error: ${speechError.error}`;
      setError(errorMessage);
      onError?.(errorMessage);
      setIsListening(false);
    };

    return () => {
      service.stopListening();
    };
  }, [onTranscript, onError, isMounted]);

  // Show loading state during hydration
  if (!isMounted) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-center">
          <Button disabled size="lg" className="rounded-full w-16 h-16">
            <Mic className="h-6 w-6" />
          </Button>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          Initializing voice interface...
        </p>
      </div>
    );
  }

  const startListening = useCallback(async () => {
    if (!speechService || disabled) return;

    try {
      setError(null);
      await speechService.startListening();
      setIsListening(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start listening';
      setError(errorMessage);
      onError?.(errorMessage);
    }
  }, [speechService, disabled, onError]);

  const stopListening = useCallback(() => {
    if (!speechService) return;

    speechService.stopListening();
    setIsListening(false);
  }, [speechService]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const handleTextInput = useCallback((text: string) => {
    onTranscript(text);
  }, [onTranscript]);

  // If speech recognition is not supported, show text input fallback
  if (!isSupported) {
    return (
      <div className="space-y-4">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Voice input is not supported in your browser. Using text input instead.
          </AlertDescription>
        </Alert>
        <TextInputFallback 
          onTextSubmit={handleTextInput}
          disabled={disabled}
          placeholder="Type your intention here..."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      
      <div className="flex flex-col items-center space-y-4">
        <Button
          onClick={toggleListening}
          disabled={disabled}
          size="lg"
          variant={isListening ? "destructive" : "default"}
          className="rounded-full w-16 h-16"
        >
          {isListening ? (
            <MicOff className="h-6 w-6" />
          ) : (
            <Mic className="h-6 w-6" />
          )}
        </Button>
        
        <div className="text-center">
          <p className="text-sm text-muted-foreground">
            {isListening ? 'Listening... Click to stop' : 'Click to start voice input'}
          </p>
          {isListening && (
            <div className="mt-2">
              <div className="animate-pulse flex space-x-1 justify-center">
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fallback text input for when voice fails */}
      <div className="pt-4 border-t">
        <TextInputFallback 
          onTextSubmit={handleTextInput}
          disabled={disabled}
          placeholder="Or type your intention here..."
        />
      </div>
    </div>
  );
}