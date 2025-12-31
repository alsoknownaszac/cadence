import { IntentAnalysis, Entity } from '../types/intent';
import { IntentDetector } from './intent-detector';

export interface ClarificationSession {
  id: string;
  originalText: string;
  originalAnalysis: IntentAnalysis;
  clarificationQuestion: string;
  clarificationResponse?: string;
  finalAction?: string;
  isComplete: boolean;
  createdAt: Date;
}

export class ClarificationEngine {
  private intentDetector: IntentDetector;
  private activeSessions: Map<string, ClarificationSession> = new Map();

  constructor() {
    this.intentDetector = new IntentDetector();
  }

  // Start a clarification session for an incomplete intent
  startClarification(originalText: string): ClarificationSession {
    const analysis = this.intentDetector.analyzeText(originalText);
    
    if (!this.intentDetector.isIntentionIncomplete(analysis)) {
      throw new Error('Intent is already complete, no clarification needed');
    }

    const sessionId = this.generateSessionId();
    const clarificationQuestion = this.intentDetector.generateClarificationQuestion(analysis);

    const session: ClarificationSession = {
      id: sessionId,
      originalText,
      originalAnalysis: analysis,
      clarificationQuestion,
      isComplete: false,
      createdAt: new Date()
    };

    this.activeSessions.set(sessionId, session);
    return session;
  }

  // Process clarification response and generate final action
  processClarificationResponse(sessionId: string, response: string): ClarificationSession {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error('Clarification session not found');
    }

    if (session.isComplete) {
      throw new Error('Clarification session already complete');
    }

    // Analyze the clarification response
    const responseAnalysis = this.intentDetector.analyzeText(response);
    
    // Combine original intent with clarification to create final action
    const finalAction = this.combineIntentWithClarification(
      session.originalAnalysis,
      responseAnalysis,
      session.originalText,
      response
    );

    // Update session
    session.clarificationResponse = response;
    session.finalAction = finalAction;
    session.isComplete = true;

    return session;
  }

  // Get active clarification session (if any)
  getActiveSession(): ClarificationSession | null {
    // For simplicity, return the most recent session
    // In a real app, you might want to handle multiple concurrent sessions
    const sessions = Array.from(this.activeSessions.values());
    return sessions.find(s => !s.isComplete) || null;
  }

  // Clear completed sessions
  clearCompletedSessions(): void {
    for (const [id, session] of this.activeSessions.entries()) {
      if (session.isComplete) {
        this.activeSessions.delete(id);
      }
    }
  }

  // Check if we need clarification for a given text
  needsClarification(text: string): boolean {
    const analysis = this.intentDetector.analyzeText(text);
    return this.intentDetector.isIntentionIncomplete(analysis);
  }

  // Process text that might need clarification
  processText(text: string): { needsClarification: boolean; session?: ClarificationSession; analysis: IntentAnalysis } {
    const analysis = this.intentDetector.analyzeText(text);
    
    if (this.intentDetector.isIntentionIncomplete(analysis)) {
      const session = this.startClarification(text);
      return {
        needsClarification: true,
        session,
        analysis
      };
    }

    return {
      needsClarification: false,
      analysis
    };
  }

  private combineIntentWithClarification(
    originalAnalysis: IntentAnalysis,
    clarificationAnalysis: IntentAnalysis,
    originalText: string,
    clarificationText: string
  ): string {
    // Preserve the original intent while incorporating clarification details
    const originalIntent = this.extractMainIntent(originalText);
    const clarificationDetails = this.extractClarificationDetails(clarificationText, clarificationAnalysis);

    // Combine entities from both analyses
    const allEntities = [...originalAnalysis.entities, ...clarificationAnalysis.entities];
    const uniqueEntities = this.deduplicateEntities(allEntities);

    // Build final action description
    let finalAction = originalIntent;

    // Add clarification details
    if (clarificationDetails) {
      finalAction = this.mergeIntentWithDetails(originalIntent, clarificationDetails, uniqueEntities);
    }

    return finalAction;
  }

  private extractMainIntent(text: string): string {
    // Extract the core action from the original text
    const cleanText = text.trim().toLowerCase();
    
    // Remove filler words and extract the main action
    const fillerWords = ['i need to', 'i should', 'i have to', 'i want to', 'i\'m going to', 'i\'ll', 'i will', 'remind me to'];
    
    let intent = cleanText;
    for (const filler of fillerWords) {
      intent = intent.replace(new RegExp(`\\b${filler}\\b`, 'gi'), '').trim();
    }

    return intent || text;
  }

  private extractClarificationDetails(text: string, analysis: IntentAnalysis): string {
    // Extract specific details from clarification response
    const entities = analysis.entities;
    
    // If it's a simple yes/no response, return empty
    if (/^(yes|no|yeah|nah|sure|okay|ok)$/i.test(text.trim())) {
      return '';
    }

    return text.trim();
  }

  private deduplicateEntities(entities: Entity[]): Entity[] {
    const seen = new Set<string>();
    return entities.filter(entity => {
      const key = `${entity.type}:${entity.value.toLowerCase()}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private mergeIntentWithDetails(intent: string, details: string, entities: Entity[]): string {
    // Create a coherent action description
    let merged = intent;

    // Add time information if provided
    const timeEntity = entities.find(e => e.type === 'time');
    if (timeEntity && !merged.includes(timeEntity.value)) {
      merged += ` ${timeEntity.value}`;
    }

    // Add person information if provided
    const personEntity = entities.find(e => e.type === 'person');
    if (personEntity && !merged.includes(personEntity.value)) {
      merged += ` with ${personEntity.value}`;
    }

    // Add additional details if they don't duplicate existing information
    if (details && !merged.toLowerCase().includes(details.toLowerCase())) {
      merged += ` - ${details}`;
    }

    return merged.trim();
  }

  private generateSessionId(): string {
    return `clarification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}