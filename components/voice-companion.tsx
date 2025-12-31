'use client';

import { useState, useCallback, useEffect } from 'react';
import { VoiceInterface } from './voice/voice-interface';
import { useIntentProcessor } from './intent/intent-processor';
import { ResurfacingHandler, useResurfacing } from './context/resurfacing-handler';
import { ConfirmationDialog, useConfirmationDialog } from './memory/confirmation-dialog';
import { IntentionManager } from './memory/intention-manager';
import { ElevenLabsConfig } from './voice/elevenlabs-config';
import { PrivacySilenceSettings } from './settings/privacy-silence-settings';
import { DismissalManager } from './learning/dismissal-manager';
import { ErrorHandler } from '@/lib/error/error-handler';
import { DismissalTracker } from '@/lib/learning/dismissal-tracker';
import { ErrorMonitor } from './error/error-monitor';
import { PrivacyIndicator } from './privacy-indicator';

import { IntentionService } from '@/lib/services/intention-service';
import { SpeechRecognitionService } from '@/lib/voice/speech-recognition';
import { SilenceController } from '@/lib/silence/silence-controller';
import { PrivacyController } from '@/lib/privacy/privacy-controller';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Mic, 
  Brain, 
  Settings, 
  Shield, 
  MessageCircle,
  Activity,
  Info
} from 'lucide-react';

export function VoiceCompanion() {
  // Track if component has mounted (client-side only)
  const [isMounted, setIsMounted] = useState(false);
  
  // Core services - initialized only on client side
  const [intentionService, setIntentionService] = useState<IntentionService | null>(null);
  const [speechService, setSpeechService] = useState<SpeechRecognitionService | null>(null);
  const [silenceController, setSilenceController] = useState<SilenceController | null>(null);
  const [privacyController, setPrivacyController] = useState<PrivacyController | null>(null);
  const [errorHandler, setErrorHandler] = useState<ErrorHandler | null>(null);
  const [dismissalTracker, setDismissalTracker] = useState<DismissalTracker | null>(null);

  // UI state
  const [isListening, setIsListening] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [systemStatus, setSystemStatus] = useState<'idle' | 'listening' | 'processing' | 'speaking'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('companion');

  // Set mounted flag on client side
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Auto-clear errors after 5 seconds
  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Hooks
  const { confirmationState, showConfirmation } = useConfirmationDialog();
  
  // Create stable fallback objects to prevent re-renders
  const fallbackResurfacingHook = useCallback(() => ({
    checkForResurfacing: async () => ({ shouldInterrupt: false, confidence: 0 }),
    handleDismissal: () => {},
    handleCompletion: () => {}
  }), []);
  
  // Only use resurfacing if intentionService is available
  const resurfacingHook = intentionService ? useResurfacing(
    intentionService,
    speechService ? { speak: speechService.speak.bind(speechService) } : undefined
  ) : fallbackResurfacingHook();
  
  const { checkForResurfacing } = resurfacingHook;

  // Initialize services only on client side
  useEffect(() => {
    // Only initialize on client side
    if (typeof window !== 'undefined') {
      setErrorHandler(new ErrorHandler());
      setSilenceController(new SilenceController());
      setPrivacyController(new PrivacyController());
      setIntentionService(new IntentionService());
      setDismissalTracker(new DismissalTracker());
    }
  }, []);

  // Don't render anything until mounted on client side
  if (!isMounted) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto p-4 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Brain className="h-8 w-8 text-primary" />
                <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-gray-500" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">Whisper</h1>
                <p className="text-sm text-muted-foreground">Loading...</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Badge variant="secondary">Initializing</Badge>
            </div>
          </div>
          
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <Brain className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
              <p className="text-muted-foreground">Initializing voice services...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Initialize speech service
  useEffect(() => {
    if (!errorHandler) return; // Wait for error handler to be initialized
    
    const initializeSpeechService = async () => {
      try {
        const service = new SpeechRecognitionService();
        setSpeechService(service);

        // We'll set the onSpeechResult handler in a separate effect
        service.onSpeechError = (error) => {
          // Don't show errors for 'aborted' - it's usually normal operation
          if (error.error === 'aborted') {
            setSystemStatus('idle');
            setIsListening(false);
            return;
          }

          const errorReport = errorHandler.handleSpeechRecognitionError(error, {
            operation: 'speech_recognition',
            additionalData: { isListening }
          });
          
          setError(errorReport.recoveryAction || error.message || 'Speech recognition error');
          setSystemStatus('idle');
          setIsListening(false);
        };

        // Test speech recognition availability
        if (!service.isRecognitionSupported()) {
          setError('Speech recognition not supported in this browser');
        }
      } catch (error) {
        errorHandler.handleGenericError(
          error instanceof Error ? error : new Error('Failed to initialize speech service'),
          {
            component: 'VoiceCompanion',
            operation: 'initialization',
            timestamp: new Date()
          },
          'critical'
        );
        setError('Failed to initialize voice services');
      }
    };

    initializeSpeechService();

    return () => {
      if (speechService) {
        speechService.stopListening();
      }
      if (intentionService) {
        intentionService.destroy();
      }
    };
  }, [errorHandler]);

  // Process transcript through intent and resurfacing systems
  const processTranscript = useIntentProcessor(
    useCallback((finalAction: string, originalText: string) => {
      if (!intentionService || !speechService) return;
      
      // Show confirmation dialog
      const contextTriggers = intentionService.requestConfirmation(originalText, finalAction);
      
      showConfirmation(
        originalText,
        finalAction,
        [], // Context triggers will be generated by the service
        async () => {
          if (!intentionService || !speechService) return;
          
          try {
            await intentionService.confirmIntention(contextTriggers);
            await speechService.speak("I'll remember that.");
          } catch (error) {
            setError('Failed to store intention');
          }
        },
        async () => {
          if (!intentionService || !speechService) return;
          
          intentionService.declineIntention(contextTriggers);
          await speechService.speak("Okay, I won't remember that.");
        }
      );
    }, [intentionService, speechService, showConfirmation]),
    useCallback((originalText: string) => {
      // Handle rejection
      console.log('Intention rejected:', originalText);
    }, []),
    speechService ? { speak: speechService.speak.bind(speechService) } : undefined
  );

  // Handle multiple intents sequentially - defined before handleTranscript to avoid circular dependency
  const handleMultipleIntents = useCallback(async () => {
    if (!intentionService || !errorHandler) return;
    
    try {
      const queueStatus = intentionService.getIntentionQueueStatus();
      
      if (queueStatus.currentlyProcessing) {
        // Already processing an intent
        return;
      }

      const nextIntent = intentionService.getNextIntentionToProcess();
      if (!nextIntent) {
        return;
      }

      // Process the next intent
      await processTranscript(nextIntent.originalText);
      
      // Mark as processed
      intentionService.markIntentionProcessed(nextIntent.id, true);
      
      // Continue with next intent if any
      setTimeout(() => handleMultipleIntents(), 1000); // Small delay between intents
      
    } catch (error) {
      errorHandler.handleIntentProcessingError(error, {
        operation: 'multi_intent_processing'
      });
    }
  }, [intentionService, errorHandler, processTranscript]);

  const handleTranscript = useCallback(async (transcript: string) => {
    if (!privacyController || !silenceController || !intentionService || !errorHandler) {
      console.warn('Services not initialized yet');
      return;
    }

    setCurrentTranscript(transcript);
    setSystemStatus('processing');

    try {
      // Validate privacy compliance
      const privacyCheck = privacyController.checkPrivacyCompliance({
        type: 'processing',
        data: transcript
      });

      if (!privacyCheck.allowed) {
        setError(`Privacy violation: ${privacyCheck.reason}`);
        setSystemStatus('idle');
        return;
      }

      // Check silence controller first
      const silenceCheck = silenceController.shouldRemainSilent(
        0.8, // Assume high confidence for user input
        silenceController.hasRelevantContext(transcript)
      );

      if (silenceCheck.silent) {
        console.log('Remaining silent:', silenceCheck.reason?.message);
        setSystemStatus('idle');
        return;
      }

      // Check for multi-intent processing
      const multiIntentResult = intentionService.processMultipleIntents(transcript);
      
      if (multiIntentResult.requiresSequentialProcessing) {
        // Handle multiple intents sequentially
        await handleMultipleIntents();
        return;
      }

      // Check for resurfacing first
      const resurfacingResult = await checkForResurfacing(transcript);
      
      if (resurfacingResult.shouldInterrupt) {
        // Resurfacing will handle the UI and speech
        setSystemStatus('speaking');
        return;
      }

      // Process through intent system
      await processTranscript(transcript);
      
    } catch (error) {
      const errorReport = errorHandler.handleIntentProcessingError(error, {
        operation: 'transcript_processing',
        additionalData: { transcript }
      });
      
      setError(errorReport.recoveryAction || 'Failed to process your input');
    } finally {
      setSystemStatus('idle');
    }
  }, [
    privacyController, 
    silenceController, 
    intentionService, 
    errorHandler, 
    checkForResurfacing, 
    processTranscript
  ]); // Simplified dependencies

  // Update speech service when handleTranscript changes
  useEffect(() => {
    if (speechService) {
      speechService.onSpeechResult = handleTranscript;
    }
  }, [speechService, handleTranscript]);

  const getStatusColor = () => {
    switch (systemStatus) {
      case 'listening': return 'bg-blue-500';
      case 'processing': return 'bg-yellow-500';
      case 'speaking': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = () => {
    switch (systemStatus) {
      case 'listening': return 'Listening...';
      case 'processing': return 'Processing...';
      case 'speaking': return 'Speaking...';
      default: return 'Ready';
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Brain className="h-8 w-8 text-primary" />
              <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full ${getStatusColor()}`} />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Whisper</h1>
              <p className="text-sm text-muted-foreground">{getStatusText()}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {privacyController && <PrivacyIndicator privacyController={privacyController} />}
            <Badge variant={isListening ? "default" : "secondary"}>
              {isListening ? "Active" : "Standby"}
            </Badge>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Main Interface */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="companion">
              <Mic className="h-4 w-4 mr-2" />
              Companion
            </TabsTrigger>
            <TabsTrigger value="intentions">
              <Brain className="h-4 w-4 mr-2" />
              Intentions
            </TabsTrigger>
            <TabsTrigger value="learning">
              <Activity className="h-4 w-4 mr-2" />
              Learning
            </TabsTrigger>
            <TabsTrigger value="settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
            <TabsTrigger value="about">
              <Info className="h-4 w-4 mr-2" />
              About
            </TabsTrigger>
          </TabsList>

          <TabsContent value="companion" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5" />
                  Voice Interface
                </CardTitle>
                <CardDescription>
                  Speak naturally about your intentions. The system will help clarify and remember them.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VoiceInterface
                  onTranscript={handleTranscript}
                  onError={setError}
                  disabled={systemStatus === 'processing' || systemStatus === 'speaking'}
                />
                
                {currentTranscript && (
                  <div className="mt-4 p-3 bg-muted rounded-lg">
                    <p className="text-sm font-medium">Last heard:</p>
                    <p className="text-sm text-muted-foreground">"{currentTranscript}"</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <ElevenLabsConfig onConfigChange={() => {
              // Reinitialize speech service when ElevenLabs config changes
              if (speechService) {
                speechService.stopListening();
                const newService = new SpeechRecognitionService();
                setSpeechService(newService);
                newService.onSpeechResult = handleTranscript;
                newService.onSpeechError = (error) => {
                  // Don't show errors for 'aborted' - it's usually normal operation
                  if (error.error === 'aborted') {
                    setSystemStatus('idle');
                    setIsListening(false);
                    return;
                  }

                  setError(error.message || 'Speech recognition error');
                  setSystemStatus('idle');
                  setIsListening(false);
                };
              }
            }} />
          </TabsContent>

          <TabsContent value="intentions" className="space-y-6">
            <IntentionManager
              onIntentionDeleted={(id) => console.log('Deleted intention:', id)}
              onIntentionCompleted={(id) => console.log('Completed intention:', id)}
            />
          </TabsContent>

          <TabsContent value="learning" className="space-y-6">
            {dismissalTracker && (
              <DismissalManager
                dismissalTracker={dismissalTracker}
                onSettingsChange={(learningEnabled) => {
                  console.log('Learning enabled:', learningEnabled);
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            {silenceController && privacyController && (
              <PrivacySilenceSettings
                silenceController={silenceController}
                privacyController={privacyController}
                onSettingsChange={(type, config) => {
                  console.log(`${type} settings changed:`, config);
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="about" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>About Whisper</CardTitle>
                <CardDescription>
                  A privacy-focused assistant that helps you clarify and remember unfinished intentions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="font-medium">Core Features</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Voice-first interaction</li>
                      <li>• Intent clarification</li>
                      <li>• Contextual resurfacing</li>
                      <li>• Privacy protection</li>
                      <li>• Dismissal learning</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-medium">Privacy Principles</h3>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Local data storage only</li>
                      <li>• Encrypted intention data</li>
                      <li>• No external transmission</li>
                      <li>• User-controlled retention</li>
                      <li>• Silence as default</li>
                    </ul>
                  </div>
                </div>
                
                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertDescription>
                    All your intention data is stored locally on your device and encrypted for privacy. 
                    The system is designed to prioritize silence and only interrupt when highly relevant.
                  </AlertDescription>
                </Alert>

                {/* Error Statistics */}
                <div className="pt-4 border-t">
                  <h3 className="font-medium mb-2">System Health</h3>
                  {errorHandler && <ErrorMonitor errorHandler={errorHandler} />}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Confirmation Dialog */}
        {confirmationState && (
          <ConfirmationDialog
            originalText={confirmationState.originalText}
            clarifiedAction={confirmationState.clarifiedAction}
            contextTriggers={confirmationState.contextTriggers}
            onConfirm={confirmationState.onConfirm}
            onDecline={confirmationState.onDecline}
            isVisible={confirmationState.isVisible}
            autoConfirmTimeout={10} // Auto-confirm after 10 seconds
          />
        )}

        {/* Resurfacing Handler */}
        {intentionService && (
          <ResurfacingHandler
            intentionService={intentionService}
            speechService={speechService ? { speak: speechService.speak.bind(speechService) } : undefined}
            onIntentionCompleted={(intention) => {
              console.log('Intention completed via resurfacing:', intention);
            }}
            onIntentionDismissed={(intention) => {
              console.log('Intention dismissed via resurfacing:', intention);
            }}
          />
        )}
      </div>
    </div>
  );
}