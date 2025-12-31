// Intent processing types and interfaces

export interface Entity {
  type: 'person' | 'place' | 'time' | 'object' | 'action';
  value: string;
  confidence: number;
}

export interface IntentAnalysis {
  hasIntent: boolean;
  confidence: number;
  intentType: 'action' | 'reminder' | 'question' | 'statement';
  entities: Entity[];
  isComplete: boolean;
  suggestedAction?: string;
}

export interface IntentDetectionEngine {
  analyzeText(transcript: string): IntentAnalysis;
  isIntentionIncomplete(analysis: IntentAnalysis): boolean;
  generateClarificationQuestion(analysis: IntentAnalysis): string;
}

export interface StoredIntention {
  id: string;
  originalText: string;
  clarifiedAction: string;
  contextTriggers: string[];
  createdAt: Date;
  lastTriggered?: Date;
  dismissalCount: number;
  isCompleted: boolean;
  confidenceThreshold: number;
}

export interface DismissalRecord {
  timestamp: Date;
  context: string;
  reason?: 'not_relevant' | 'wrong_time' | 'completed' | 'other';
}

export interface IntentionRecord {
  id: string;
  userId?: string;
  originalTranscript: string;
  clarifiedAction: string;
  contextTriggers: string[];
  metadata: {
    createdAt: Date;
    lastAccessed?: Date;
    dismissalHistory: DismissalRecord[];
    completionStatus: 'pending' | 'completed' | 'expired';
  };
  settings: {
    confidenceThreshold: number;
    expirationDate?: Date;
    priority: 'low' | 'medium' | 'high';
  };
}

export interface MemoryStore {
  storeIntention(intention: StoredIntention): Promise<string>;
  retrieveIntentions(contextTriggers: string[]): Promise<StoredIntention[]>;
  updateIntention(id: string, updates: Partial<StoredIntention>): Promise<void>;
  deleteIntention(id: string): Promise<void>;
  getAllIntentions(): Promise<StoredIntention[]>;
}

export interface ContextAnalysis {
  triggers: string[];
  confidence: number;
  contextType: 'location' | 'activity' | 'person' | 'time' | 'general';
}

export interface MatchResult {
  intention: StoredIntention;
  matchConfidence: number;
  shouldInterrupt: boolean;
}

export interface ContextMatcher {
  analyzeContext(currentInput: string): ContextAnalysis;
  findMatchingIntentions(context: ContextAnalysis): MatchResult[];
  updateDismissalPattern(intentionId: string, context: string): void;
}