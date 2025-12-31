import { IntentAnalysis, Entity } from '../types/intent';
import { IntentDetector } from './intent-detector';

export interface MultiIntentResult {
  primaryIntent: IntentAnalysis;
  additionalIntents: IntentAnalysis[];
  processingOrder: number[];
  totalIntents: number;
}

export interface IntentQueue {
  id: string;
  intent: IntentAnalysis;
  originalText: string;
  priority: number;
  createdAt: Date;
  processed: boolean;
}

export class MultiIntentHandler {
  private intentDetector: IntentDetector;
  private intentQueue: IntentQueue[] = [];
  private currentlyProcessing: string | null = null;

  constructor() {
    this.intentDetector = new IntentDetector();
  }

  // Analyze text for multiple intentions and return processing strategy
  analyzeMultipleIntents(text: string): MultiIntentResult {
    const sentences = this.splitIntoSentences(text);
    const intents: IntentAnalysis[] = [];

    // Analyze each sentence for intentions
    for (const sentence of sentences) {
      const analysis = this.intentDetector.analyzeText(sentence);
      if (analysis.hasIntent) {
        intents.push(analysis);
      }
    }

    if (intents.length === 0) {
      // No intents found, create a single analysis for the whole text
      const singleAnalysis = this.intentDetector.analyzeText(text);
      return {
        primaryIntent: singleAnalysis,
        additionalIntents: [],
        processingOrder: [0],
        totalIntents: singleAnalysis.hasIntent ? 1 : 0
      };
    }

    if (intents.length === 1) {
      // Single intent found
      return {
        primaryIntent: intents[0],
        additionalIntents: [],
        processingOrder: [0],
        totalIntents: 1
      };
    }

    // Multiple intents found - prioritize them
    const prioritizedIntents = this.prioritizeIntents(intents);
    const processingOrder = prioritizedIntents.map((_, index) => index);

    return {
      primaryIntent: prioritizedIntents[0],
      additionalIntents: prioritizedIntents.slice(1),
      processingOrder,
      totalIntents: prioritizedIntents.length
    };
  }

  // Queue multiple intents for sequential processing
  queueIntents(text: string): { queuedCount: number; primaryQueueId: string | null } {
    const multiIntentResult = this.analyzeMultipleIntents(text);
    
    if (multiIntentResult.totalIntents === 0) {
      return { queuedCount: 0, primaryQueueId: null };
    }

    let primaryQueueId: string | null = null;
    let queuedCount = 0;

    // Queue primary intent first
    const primaryId = this.addToQueue(
      multiIntentResult.primaryIntent,
      this.extractTextForIntent(text, multiIntentResult.primaryIntent),
      1 // Highest priority
    );
    primaryQueueId = primaryId;
    queuedCount++;

    // Queue additional intents with lower priority
    for (let i = 0; i < multiIntentResult.additionalIntents.length; i++) {
      const intent = multiIntentResult.additionalIntents[i];
      this.addToQueue(
        intent,
        this.extractTextForIntent(text, intent),
        2 + i // Lower priority
      );
      queuedCount++;
    }

    return { queuedCount, primaryQueueId };
  }

  // Get the next intent to process (single intent processing)
  getNextIntentToProcess(): IntentQueue | null {
    if (this.currentlyProcessing) {
      return null; // Already processing something
    }

    // Find the highest priority unprocessed intent
    const unprocessed = this.intentQueue
      .filter(item => !item.processed)
      .sort((a, b) => a.priority - b.priority);

    if (unprocessed.length === 0) {
      return null;
    }

    const nextIntent = unprocessed[0];
    this.currentlyProcessing = nextIntent.id;
    return nextIntent;
  }

  // Mark an intent as processed
  markIntentProcessed(queueId: string, success: boolean = true): void {
    const intent = this.intentQueue.find(item => item.id === queueId);
    if (intent) {
      intent.processed = true;
      
      if (this.currentlyProcessing === queueId) {
        this.currentlyProcessing = null;
      }
    }
  }

  // Get queue status
  getQueueStatus(): {
    totalQueued: number;
    processed: number;
    remaining: number;
    currentlyProcessing: IntentQueue | null;
    nextInQueue: IntentQueue | null;
  } {
    const processed = this.intentQueue.filter(item => item.processed).length;
    const remaining = this.intentQueue.length - processed;
    
    const currentlyProcessing = this.currentlyProcessing ? 
      this.intentQueue.find(item => item.id === this.currentlyProcessing) || null : null;
    
    const nextInQueue = this.getNextIntentToProcess();

    return {
      totalQueued: this.intentQueue.length,
      processed,
      remaining,
      currentlyProcessing,
      nextInQueue
    };
  }

  // Clear processed intents from queue
  clearProcessedIntents(): number {
    const beforeCount = this.intentQueue.length;
    this.intentQueue = this.intentQueue.filter(item => !item.processed);
    return beforeCount - this.intentQueue.length;
  }

  // Clear all intents from queue
  clearAllIntents(): void {
    this.intentQueue = [];
    this.currentlyProcessing = null;
  }

  // Check if currently processing any intent
  isProcessing(): boolean {
    return this.currentlyProcessing !== null;
  }

  // Get all queued intents
  getAllQueuedIntents(): IntentQueue[] {
    return [...this.intentQueue];
  }

  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting - could be improved with more sophisticated NLP
    const sentences = text
      .split(/[.!?]+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);

    // If no sentence delimiters found, try splitting on conjunctions
    if (sentences.length === 1) {
      const conjunctionSplit = text
        .split(/\b(and|but|also|then|after that|next|plus)\b/i)
        .map(s => s.trim())
        .filter(s => s.length > 0 && !/^(and|but|also|then|after that|next|plus)$/i.test(s));
      
      if (conjunctionSplit.length > 1) {
        return conjunctionSplit;
      }
    }

    return sentences.length > 0 ? sentences : [text];
  }

  private prioritizeIntents(intents: IntentAnalysis[]): IntentAnalysis[] {
    return intents.sort((a, b) => {
      // Prioritize by confidence first
      if (a.confidence !== b.confidence) {
        return b.confidence - a.confidence;
      }

      // Then by intent type (actions > reminders > statements > questions)
      const typeOrder = { action: 1, reminder: 2, statement: 3, question: 4 };
      const aOrder = typeOrder[a.intentType] || 5;
      const bOrder = typeOrder[b.intentType] || 5;
      
      if (aOrder !== bOrder) {
        return aOrder - bOrder;
      }

      // Finally by completeness (incomplete intents need clarification first)
      if (a.isComplete !== b.isComplete) {
        return a.isComplete ? 1 : -1;
      }

      return 0;
    });
  }

  private extractTextForIntent(originalText: string, intent: IntentAnalysis): string {
    // For now, return the original text
    // In a more sophisticated implementation, we could try to extract
    // the specific part of the text that corresponds to this intent
    return originalText;
  }

  private addToQueue(intent: IntentAnalysis, text: string, priority: number): string {
    const queueItem: IntentQueue = {
      id: this.generateQueueId(),
      intent,
      originalText: text,
      priority,
      createdAt: new Date(),
      processed: false
    };

    this.intentQueue.push(queueItem);
    return queueItem.id;
  }

  private generateQueueId(): string {
    return `intent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}