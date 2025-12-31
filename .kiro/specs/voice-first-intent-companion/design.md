# Design Document

## Overview

The Voice-First Intent Companion is a React-based web application that processes natural speech to identify unfinished intentions, clarifies them into concrete actions, and resurfaces them contextually. The system uses browser-native Web Speech API for speech recognition and ElevenLabs API for high-quality text-to-speech output, prioritizing minimal interruption and user privacy.

## Architecture

The application follows a modular architecture with clear separation between voice processing, intent management, and user interface components:

```mermaid
graph TB
    A[Voice Input] --> B[Speech Recognition]
    B --> C[Intent Detection Engine]
    C --> D[Clarification Engine]
    D --> E[Memory Store]
    E --> F[Context Matcher]
    F --> G[Voice Output]
    G --> H[User Interface]
    
    I[User Context Input] --> F
    J[Dismissal Tracker] --> F
```

### Core Components

1. **Voice Interface Layer**: Handles speech-to-text and text-to-speech
2. **Intent Processing Layer**: Detects, clarifies, and stores user intentions
3. **Context Matching Layer**: Monitors for relevant contexts and triggers reminders
4. **Storage Layer**: Persists user intentions and preferences
5. **UI Layer**: Provides visual feedback and controls

## Components and Interfaces

### VoiceInterface Component
```typescript
interface VoiceInterface {
  startListening(): Promise<void>
  stopListening(): void
  speak(text: string, options?: SpeechOptions): Promise<void>
  onSpeechResult: (transcript: string) => void
  onSpeechError: (error: SpeechRecognitionError) => void
}

interface SpeechOptions {
  voice?: string
  rate?: number
  pitch?: number
  volume?: number
}
```

### IntentDetectionEngine Component
```typescript
interface IntentDetectionEngine {
  analyzeText(transcript: string): IntentAnalysis
  isIntentionIncomplete(analysis: IntentAnalysis): boolean
  generateClarificationQuestion(analysis: IntentAnalysis): string
}

interface IntentAnalysis {
  hasIntent: boolean
  confidence: number
  intentType: 'action' | 'reminder' | 'question' | 'statement'
  entities: Entity[]
  isComplete: boolean
  suggestedAction?: string
}

interface Entity {
  type: 'person' | 'place' | 'time' | 'object' | 'action'
  value: string
  confidence: number
}
```

### MemoryStore Component
```typescript
interface MemoryStore {
  storeIntention(intention: StoredIntention): Promise<string>
  retrieveIntentions(contextTriggers: string[]): Promise<StoredIntention[]>
  updateIntention(id: string, updates: Partial<StoredIntention>): Promise<void>
  deleteIntention(id: string): Promise<void>
  getAllIntentions(): Promise<StoredIntention[]>
}

interface StoredIntention {
  id: string
  originalText: string
  clarifiedAction: string
  contextTriggers: string[]
  createdAt: Date
  lastTriggered?: Date
  dismissalCount: number
  isCompleted: boolean
  confidenceThreshold: number
}
```

### ContextMatcher Component
```typescript
interface ContextMatcher {
  analyzeContext(currentInput: string): ContextAnalysis
  findMatchingIntentions(context: ContextAnalysis): MatchResult[]
  updateDismissalPattern(intentionId: string, context: string): void
}

interface ContextAnalysis {
  triggers: string[]
  confidence: number
  contextType: 'location' | 'activity' | 'person' | 'time' | 'general'
}

interface MatchResult {
  intention: StoredIntention
  matchConfidence: number
  shouldInterrupt: boolean
}
```

## Data Models

### Intent Storage Schema
```typescript
interface IntentionRecord {
  id: string
  userId?: string
  originalTranscript: string
  clarifiedAction: string
  contextTriggers: string[]
  metadata: {
    createdAt: Date
    lastAccessed?: Date
    dismissalHistory: DismissalRecord[]
    completionStatus: 'pending' | 'completed' | 'expired'
  }
  settings: {
    confidenceThreshold: number
    expirationDate?: Date
    priority: 'low' | 'medium' | 'high'
  }
}

interface DismissalRecord {
  timestamp: Date
  context: string
  reason?: 'not_relevant' | 'wrong_time' | 'completed' | 'other'
}
```

### Voice Configuration
```typescript
interface VoiceConfig {
  speechRecognition: {
    continuous: boolean
    interimResults: boolean
    language: string
    maxAlternatives: number
  }
  textToSpeech: {
    provider: 'elevenlabs' | 'browser'
    voiceId?: string
    stability?: number
    similarityBoost?: number
    style?: number
  }
}
```

## Implementation Technology Stack

### Speech Recognition
- **Primary**: Web Speech API (SpeechRecognition)
- **Browser Support**: Chrome, Edge, Safari (with webkit prefix)
- **Fallback**: Manual text input for unsupported browsers
- **Configuration**: Continuous listening with interim results

### Text-to-Speech
- **Primary**: ElevenLabs API for high-quality, natural voice output
- **Fallback**: Browser SpeechSynthesis API
- **Voice Selection**: Calm, neutral voice optimized for brief responses
- **Streaming**: Real-time audio streaming for immediate response

### Intent Processing
- **Library**: Custom implementation using NLP.js for entity extraction
- **Approach**: Rule-based pattern matching combined with keyword analysis
- **Context Detection**: Phrase pattern matching for "I'm about to..." triggers
- **Confidence Scoring**: Weighted scoring based on entity completeness

### Data Storage
- **Primary**: Browser localStorage for client-side persistence
- **Backup**: IndexedDB for larger datasets and offline capability
- **Encryption**: Client-side encryption for sensitive intention data
- **Sync**: Optional cloud sync (future enhancement)

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Converting EARS to Properties

Based on the prework analysis, I'll convert the testable acceptance criteria into universally quantified properties, consolidating redundant ones:

**Property 1: Intent Detection Accuracy**
*For any* speech input containing an unfinished intention, the system should correctly identify it as incomplete and distinguish it from complete statements
**Validates: Requirements 1.1**

**Property 2: Single Clarification Response**
*For any* vague or unclear intention, the system should respond with exactly one clarifying question, never zero or multiple questions
**Validates: Requirements 1.2**

**Property 3: Clarification to Action Conversion**
*For any* user clarification response, the system should convert it into exactly one concrete next action while preserving the original intent
**Validates: Requirements 1.3, 1.4**

**Property 4: Single Intent Processing**
*For any* input containing multiple intentions, the system should focus on and process exactly one intention at a time
**Validates: Requirements 1.5**

**Property 5: Storage Confirmation Requirement**
*For any* intention processing, the system should never store data without explicit user confirmation, and should always request confirmation before storing
**Validates: Requirements 2.2, 2.5, 8.1**

**Property 6: Confirmed Storage Persistence**
*For any* user-confirmed intention, the system should store it with associated context keywords and trigger phrases
**Validates: Requirements 2.3, 6.1, 6.2**

**Property 7: Declined Storage Prevention**
*For any* user-declined intention, the system should discard it completely without any storage or persistence
**Validates: Requirements 2.4**

**Property 8: Context Trigger Matching**
*For any* context trigger phrase (like "I'm about to..."), the system should check stored intentions and match them based on context keywords
**Validates: Requirements 3.1, 6.3**

**Property 9: High-Confidence Interruption**
*For any* stored intention with high-confidence context match, the system should interrupt with a brief reminder
**Validates: Requirements 3.2**

**Property 10: Response Length Limits**
*For any* system response, it should contain at most two sentences, and reminders should be exactly one sentence
**Validates: Requirements 3.3, 4.4**

**Property 11: Universal Dismissal Availability**
*For any* system interruption, dismissal options should always be provided and immediately accepted when used
**Validates: Requirements 3.4, 7.1, 7.2**

**Property 12: Dismissal Learning**
*For any* context type dismissed twice, the system should reduce future interruption confidence scores for similar contexts
**Validates: Requirements 3.5, 7.3, 7.4**

**Property 13: Voice-Only Interaction**
*For any* core system functionality, it should be accessible through voice input and provide voice output without requiring visual or keyboard interaction
**Validates: Requirements 4.1, 4.2**

**Property 14: Contextual Silence**
*For any* system state without relevant context triggers, the system should remain silent and not provide unsolicited speech
**Validates: Requirements 5.1, 5.2**

**Property 15: No Time-Based Interruptions**
*For any* system operation, interruptions should only occur based on context triggers, never on time-based schedules unless explicitly requested
**Validates: Requirements 5.3**

**Property 16: Low-Confidence Silence**
*For any* situation with uncertain relevance or low confidence scores, the system should choose silence over interruption
**Validates: Requirements 5.4**

**Property 17: Data Persistence Until Dismissal**
*For any* stored intention, it should remain in memory until explicitly dismissed, expired, or marked as completed
**Validates: Requirements 6.4, 6.5**

**Property 18: Privacy Protection**
*For any* personal intention data, the system should not transmit or share it externally, keeping all data local
**Validates: Requirements 8.4**

## Error Handling

### Speech Recognition Errors
- **Network Issues**: Graceful fallback to text input when speech recognition fails
- **Microphone Access**: Clear user prompts for microphone permissions
- **Noise Interference**: Confidence thresholds to filter out unclear speech
- **Browser Compatibility**: Feature detection and fallback strategies

### Intent Processing Errors
- **Ambiguous Input**: Request clarification rather than making assumptions
- **Processing Failures**: Inform user of processing issues and offer retry
- **Context Mismatches**: Allow manual dismissal of incorrect suggestions
- **Storage Failures**: Notify user and attempt recovery

### Voice Output Errors
- **API Failures**: Fallback to browser text-to-speech
- **Network Issues**: Queue messages for retry when connection restored
- **Audio Playback**: Handle browser audio policy restrictions

## Testing Strategy

### Dual Testing Approach
The system requires both unit tests and property-based tests for comprehensive coverage:

**Unit Tests** focus on:
- Specific examples of intent detection and clarification
- Edge cases like empty input, very long speech, or unclear audio
- Integration points between voice interface and intent processing
- Error conditions and fallback behaviors
- Specific dismissal phrases like "Not now"

**Property-Based Tests** focus on:
- Universal properties that hold across all valid inputs
- Comprehensive input coverage through randomization
- Intent detection accuracy across diverse speech patterns
- Storage and retrieval consistency
- Context matching reliability

### Property-Based Testing Configuration
- **Library**: fast-check for TypeScript property-based testing
- **Iterations**: Minimum 100 iterations per property test
- **Test Tags**: Each property test must reference its design document property
- **Tag Format**: **Feature: voice-first-intent-companion, Property {number}: {property_text}**

### Test Data Generation
- **Speech Patterns**: Generate diverse incomplete and complete intention statements
- **Context Triggers**: Create varied "I'm about to..." and similar phrases
- **Dismissal Scenarios**: Test different dismissal patterns and frequencies
- **Edge Cases**: Empty inputs, very long inputs, ambiguous statements
- **Error Conditions**: Network failures, permission denials, processing errors

### Integration Testing
- **Voice Pipeline**: End-to-end testing of speech-to-text to intent processing
- **Storage Persistence**: Verify data survives browser sessions
- **Context Matching**: Test real-world context trigger scenarios
- **Privacy Compliance**: Verify no data leakage or external transmission