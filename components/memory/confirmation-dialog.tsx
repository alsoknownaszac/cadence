'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Brain, Check, X, Clock } from 'lucide-react';

interface ConfirmationDialogProps {
  originalText: string;
  clarifiedAction: string;
  contextTriggers: string[];
  onConfirm: () => void;
  onDecline: () => void;
  isVisible: boolean;
  autoConfirmTimeout?: number; // Optional auto-confirm after X seconds
}

export function ConfirmationDialog({
  originalText,
  clarifiedAction,
  contextTriggers,
  onConfirm,
  onDecline,
  isVisible,
  autoConfirmTimeout
}: ConfirmationDialogProps) {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!isVisible || !autoConfirmTimeout) return;

    setTimeLeft(autoConfirmTimeout);
    
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          onConfirm(); // Auto-confirm when timer reaches 0
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isVisible, autoConfirmTimeout, onConfirm]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            I'll remember that
          </CardTitle>
          <CardDescription>
            Confirm that you want me to store this intention.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertDescription>
              <div className="space-y-2">
                <div>
                  <strong>You said:</strong>
                  <p className="text-sm text-muted-foreground mt-1">"{originalText}"</p>
                </div>
                
                <div>
                  <strong>I understood:</strong>
                  <p className="text-sm font-medium mt-1">{clarifiedAction}</p>
                </div>
              </div>
            </AlertDescription>
          </Alert>

          {contextTriggers.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">I'll remind you when you say:</p>
              <div className="flex flex-wrap gap-1">
                {contextTriggers.map((trigger, index) => (
                  <Badge key={index} variant="secondary" className="text-xs">
                    "{trigger}"
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {timeLeft !== null && (
            <Alert>
              <Clock className="h-4 w-4" />
              <AlertDescription>
                Auto-confirming in {timeLeft} seconds...
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button 
              onClick={onConfirm}
              className="flex-1"
              variant="default"
            >
              <Check className="h-4 w-4 mr-2" />
              Yes, remember this
            </Button>
            <Button 
              onClick={onDecline}
              variant="outline"
            >
              <X className="h-4 w-4 mr-2" />
              No
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            Your data is stored locally and encrypted for privacy.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// Hook for managing confirmation state
export const useConfirmationDialog = () => {
  const [confirmationState, setConfirmationState] = useState<{
    isVisible: boolean;
    originalText: string;
    clarifiedAction: string;
    contextTriggers: string[];
    onConfirm: () => void;
    onDecline: () => void;
  } | null>(null);

  const showConfirmation = (
    originalText: string,
    clarifiedAction: string,
    contextTriggers: string[],
    onConfirm: () => void,
    onDecline: () => void
  ) => {
    setConfirmationState({
      isVisible: true,
      originalText,
      clarifiedAction,
      contextTriggers,
      onConfirm: () => {
        onConfirm();
        setConfirmationState(null);
      },
      onDecline: () => {
        onDecline();
        setConfirmationState(null);
      }
    });
  };

  const hideConfirmation = () => {
    setConfirmationState(null);
  };

  return {
    confirmationState,
    showConfirmation,
    hideConfirmation
  };
};