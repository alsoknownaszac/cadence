'use client';

import React, { useState, useCallback } from 'react';
import { ClarificationEngine, ClarificationSession } from '@/lib/intent/clarification-engine';
import { IntentAnalysis } from '@/lib/types/intent';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { MessageCircle, CheckCircle, XCircle } from 'lucide-react';

interface IntentProcessorProps {
  onIntentClarified: (finalAction: string, originalText: string) => void;
  onIntentRejected: (originalText: string) => void;
  speechService?: {
    speak: (text: string) => Promise<void>;
  };
}

export function IntentProcessor({ 
  onIntentClarified, 
  onIntentRejected, 
  speechService 
}: IntentProcessorProps) {
  const [clarificationEngine] = useState(() => new ClarificationEngine());
  const [activeSession, setActiveSession] = useState<ClarificationSession | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const processTranscript = useCallback(async (transcript: string) => {
    setIsProcessing(true);
    
    try {
      // Check if we have an active clarification session
      const currentSession = clarificationEngine.getActiveSession();
      
      if (currentSession) {
        // This is a clarification response
        const updatedSession = clarificationEngine.processClarificationResponse(
          currentSession.id, 
          transcript
        );
        
        if (updatedSession.finalAction) {
          // Clarification complete
          setActiveSession(null);
          onIntentClarified(updatedSession.finalAction, updatedSession.originalText);
          
          // Speak confirmation
          if (speechService) {
            await speechService.speak("I'll remember that.");
          }
        }
      } else {
        // Process new transcript
        const result = clarificationEngine.processText(transcript);
        
        if (result.needsClarification && result.session) {
          // Need clarification
          setActiveSession(result.session);
          
          // Speak the clarification question
          if (speechService) {
            await speechService.speak(result.session.clarificationQuestion);
          }
        } else if (result.analysis.hasIntent && result.analysis.isComplete) {
          // Intent is complete, no clarification needed
          onIntentClarified(transcript, transcript);
          
          if (speechService) {
            await speechService.speak("I'll remember that.");
          }
        }
        // If no intent detected, do nothing (maintain silence)
      }
    } catch (error) {
      console.error('Error processing intent:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [clarificationEngine, onIntentClarified, speechService]);

  const handleConfirmIntent = useCallback(async () => {
    if (!activeSession) return;

    try {
      // Use the suggested action if available
      const finalAction = activeSession.originalAnalysis.suggestedAction || activeSession.originalText;
      
      setActiveSession(null);
      onIntentClarified(finalAction, activeSession.originalText);
      
      if (speechService) {
        await speechService.speak("I'll remember that.");
      }
    } catch (error) {
      console.error('Error confirming intent:', error);
    }
  }, [activeSession, onIntentClarified, speechService]);

  const handleRejectIntent = useCallback(async () => {
    if (!activeSession) return;

    try {
      onIntentRejected(activeSession.originalText);
      setActiveSession(null);
      
      if (speechService) {
        await speechService.speak("Okay, I won't remember that.");
      }
    } catch (error) {
      console.error('Error rejecting intent:', error);
    }
  }, [activeSession, onIntentRejected, speechService]);

  if (!activeSession) {
    return null; // No UI when not clarifying
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5" />
          Need Clarification
        </CardTitle>
        <CardDescription>
          I need more information about your intention.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertDescription>
            <strong>You said:</strong> "{activeSession.originalText}"
          </AlertDescription>
        </Alert>

        <div className="p-3 bg-muted rounded-lg">
          <p className="text-sm font-medium">{activeSession.clarificationQuestion}</p>
        </div>

        {activeSession.originalAnalysis.suggestedAction && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Or I can remember this:
            </p>
            <Alert>
              <AlertDescription>
                <strong>Suggested:</strong> {activeSession.originalAnalysis.suggestedAction}
              </AlertDescription>
            </Alert>
            
            <div className="flex gap-2">
              <Button 
                onClick={handleConfirmIntent}
                disabled={isProcessing}
                className="flex-1"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Yes, remember this
              </Button>
              <Button 
                variant="outline"
                onClick={handleRejectIntent}
                disabled={isProcessing}
              >
                <XCircle className="h-4 w-4 mr-2" />
                No
              </Button>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-center">
          Speak your response or use the buttons above
        </p>
      </CardContent>
    </Card>
  );
}

// Export the processor function for use in parent components
export const useIntentProcessor = (
  onIntentClarified: (finalAction: string, originalText: string) => void,
  onIntentRejected: (originalText: string) => void,
  speechService?: { speak: (text: string) => Promise<void> }
) => {
  const [clarificationEngine] = useState(() => new ClarificationEngine());
  
  return useCallback(async (transcript: string) => {
    try {
      const currentSession = clarificationEngine.getActiveSession();
      
      if (currentSession) {
        const updatedSession = clarificationEngine.processClarificationResponse(
          currentSession.id, 
          transcript
        );
        
        if (updatedSession.finalAction) {
          onIntentClarified(updatedSession.finalAction, updatedSession.originalText);
          if (speechService) {
            await speechService.speak("I'll remember that.");
          }
        }
      } else {
        const result = clarificationEngine.processText(transcript);
        
        if (result.needsClarification && result.session) {
          if (speechService) {
            await speechService.speak(result.session.clarificationQuestion);
          }
          return result.session;
        } else if (result.analysis.hasIntent && result.analysis.isComplete) {
          onIntentClarified(transcript, transcript);
          if (speechService) {
            await speechService.speak("I'll remember that.");
          }
        }
      }
    } catch (error) {
      console.error('Error processing intent:', error);
    }
    return null;
  }, [clarificationEngine, onIntentClarified, onIntentRejected, speechService]);
};