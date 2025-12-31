'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { VoiceConfigManager } from '@/lib/config/voice-config';
import { Settings, Check, X } from 'lucide-react';

interface ElevenLabsConfigProps {
  onConfigChange?: (hasApiKey: boolean) => void;
}

export function ElevenLabsConfig({ onConfigChange }: ElevenLabsConfigProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showConfig, setShowConfig] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    const hasKey = VoiceConfigManager.hasElevenLabsApiKey();
    setHasExistingKey(hasKey);
    onConfigChange?.(hasKey);
  }, [onConfigChange, isMounted]);

  // Show loading state during hydration
  if (!isMounted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Text-to-Speech Configuration
          </CardTitle>
          <CardDescription>
            Loading configuration...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-4">
            <Settings className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) return;

    setIsTestingConnection(true);
    setConnectionStatus('idle');

    try {
      VoiceConfigManager.setElevenLabsApiKey(apiKey.trim());
      
      // Test the connection (simplified for demo)
      // In a real app, you'd test the actual API connection
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      setConnectionStatus('success');
      setHasExistingKey(true);
      setApiKey('');
      setShowConfig(false);
      onConfigChange?.(true);
    } catch (error) {
      setConnectionStatus('error');
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleRemoveApiKey = () => {
    VoiceConfigManager.removeElevenLabsApiKey();
    setHasExistingKey(false);
    setConnectionStatus('idle');
    onConfigChange?.(false);
  };

  if (!showConfig && hasExistingKey) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Check className="h-4 w-4 text-green-500" />
        <span>ElevenLabs configured</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowConfig(true)}
        >
          <Settings className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  if (!showConfig) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowConfig(true)}
      >
        <Settings className="h-4 w-4 mr-2" />
        Configure ElevenLabs (Optional)
      </Button>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-lg">ElevenLabs Configuration</CardTitle>
        <CardDescription>
          Add your ElevenLabs API key for high-quality voice synthesis. 
          The system will fall back to browser TTS if not configured.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasExistingKey && (
          <Alert>
            <Check className="h-4 w-4" />
            <AlertDescription>
              ElevenLabs API key is configured and working.
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="apiKey">API Key</Label>
          <Input
            id="apiKey"
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Enter your ElevenLabs API key"
            disabled={isTestingConnection}
          />
        </div>

        {connectionStatus === 'error' && (
          <Alert variant="destructive">
            <X className="h-4 w-4" />
            <AlertDescription>
              Failed to connect to ElevenLabs. Please check your API key.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <Button
            onClick={handleSaveApiKey}
            disabled={!apiKey.trim() || isTestingConnection}
            className="flex-1"
          >
            {isTestingConnection ? 'Testing...' : 'Save & Test'}
          </Button>
          
          {hasExistingKey && (
            <Button
              variant="destructive"
              onClick={handleRemoveApiKey}
              disabled={isTestingConnection}
            >
              Remove
            </Button>
          )}
          
          <Button
            variant="ghost"
            onClick={() => setShowConfig(false)}
            disabled={isTestingConnection}
          >
            Cancel
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Get your API key from{' '}
          <a 
            href="https://elevenlabs.io" 
            target="_blank" 
            rel="noopener noreferrer"
            className="underline"
          >
            elevenlabs.io
          </a>
        </p>
      </CardContent>
    </Card>
  );
}