'use client';

import React, { useState, useCallback } from 'react';
import { ResurfacingService, ResurfacingResult } from '@/lib/context/resurfacing-service';
import { IntentionService } from '@/lib/services/intention-service';
import { StoredIntention } from '@/lib/types/intent';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Bell, X, Check, Clock } from 'lucide-react';

interface ResurfacingHandlerProps {
  intentionService: IntentionService;
  speechService?: {
    speak: (text: string) => Promise<void>;
  };
  onIntentionCompleted?: (intention: StoredIntention) => void;
  onIntentionDismissed?: (intention: StoredIntention) => void;
}

export function ResurfacingHandler({
  intentionService,
  speechService,
  onIntentionCompleted,
  onIntentionDismissed
}: ResurfacingHandlerProps) {
  const [resurfacingService] = useState(() => new ResurfacingService(intentionService));
  const [activeReminder, setActiveReminder] = useState<{
    intention: StoredIntention;
    reminderText: string;
    confidence: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Process user input to check for resurfacing opportunities
  const processInput = useCallback(async (userInput: string): Promise<boolean> => {
    try {
      const result = await resurfacingService.checkForResurfacing(userInput);
      
      if (result.shouldInterrupt && result.intention && result.reminderText) {
        // Show the reminder
        setActiveReminder({
          intention: result.intention,
          reminderText: result.reminderText,
          confidence: result.confidence
        });

        // Speak the reminder if speech service is available
        if (speechService) {
          await speechService.speak(result.reminderText);
        }

        return true; // Interrupted
      }

      return false; // No interruption
    } catch (error) {
      console.error('Error processing resurfacing:', error);
      return false;
    }
  }, [resurfacingService, speechService]);

  const handleDismiss = useCallback(async (reason?: string) => {
    if (!activeReminder) return;

    setIsProcessing(true);
    try {
      await resurfacingService.handleDismissal(
        activeReminder.intention.id,
        reason || 'user_dismissed'
      );

      onIntentionDismissed?.(activeReminder.intention);
      
      if (speechService) {
        await speechService.speak("Okay, I won't remind you about that right now.");
      }
    } catch (error) {
      console.error('Error dismissing reminder:', error);
    } finally {
      setActiveReminder(null);
      setIsProcessing(false);
    }
  }, [activeReminder, resurfacingService, onIntentionDismissed, speechService]);

  const handleComplete = useCallback(async () => {
    if (!activeReminder) return;

    setIsProcessing(true);
    try {
      await resurfacingService.handleCompletion(activeReminder.intention.id);
      
      onIntentionCompleted?.(activeReminder.intention);
      
      if (speechService) {
        await speechService.speak("Great! I've marked that as completed.");
      }
    } catch (error) {
      console.error('Error completing intention:', error);
    } finally {
      setActiveReminder(null);
      setIsProcessing(false);
    }
  }, [activeReminder, resurfacingService, onIntentionCompleted, speechService]);

  const handleNotNow = useCallback(() => {
    handleDismiss('not_now');
  }, [handleDismiss]);

  if (!activeReminder) {
    return null; // No UI when not showing a reminder
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm">
      <Card className="border-2 border-blue-200 bg-blue-50 dark:bg-blue-950 dark:border-blue-800">
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <Bell className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm text-blue-900 dark:text-blue-100">
                  {activeReminder.reminderText}
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  Original: "{activeReminder.intention.originalText}"
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                <Clock className="h-3 w-3 mr-1" />
                {Math.round(activeReminder.confidence * 100)}% match
              </Badge>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={handleComplete}
                disabled={isProcessing}
                className="flex-1"
              >
                <Check className="h-3 w-3 mr-1" />
                Done
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleNotNow}
                disabled={isProcessing}
              >
                Not now
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDismiss('not_relevant')}
                disabled={isProcessing}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Say "not now" or "dismiss" to hide this reminder
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Hook for using resurfacing functionality
export const useResurfacing = (
  intentionService: IntentionService,
  speechService?: { speak: (text: string) => Promise<void> }
) => {
  const [resurfacingService] = useState(() => new ResurfacingService(intentionService));

  const checkForResurfacing = useCallback(async (userInput: string): Promise<ResurfacingResult> => {
    return await resurfacingService.checkForResurfacing(userInput);
  }, [resurfacingService]);

  const handleDismissal = useCallback(async (intentionId: string, context: string) => {
    await resurfacingService.handleDismissal(intentionId, context);
  }, [resurfacingService]);

  const handleCompletion = useCallback(async (intentionId: string) => {
    await resurfacingService.handleCompletion(intentionId);
  }, [resurfacingService]);

  const setSilenceMode = useCallback((enabled: boolean) => {
    resurfacingService.setSilenceMode(enabled);
  }, [resurfacingService]);

  return {
    checkForResurfacing,
    handleDismissal,
    handleCompletion,
    setSilenceMode,
    resurfacingService
  };
};