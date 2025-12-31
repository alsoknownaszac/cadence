import { ContextMatcherService } from './context-matcher';
import { IntentionService } from '../services/intention-service';
import { DismissalTracker } from '../learning/dismissal-tracker';
import { StoredIntention, MatchResult } from '../types/intent';

export interface ResurfacingResult {
  shouldInterrupt: boolean;
  intention?: StoredIntention;
  reminderText?: string;
  confidence: number;
}

export interface ResurfacingConfig {
  minConfidenceThreshold: number;
  maxDismissalsBeforeReduction: number;
  confidenceReductionFactor: number;
  silenceMode: boolean;
}

export class ResurfacingService {
  private contextMatcher: ContextMatcherService;
  private intentionService: IntentionService;
  private dismissalTracker: DismissalTracker;
  private config: ResurfacingConfig;
  private recentDismissals: Map<string, number> = new Map(); // intentionId -> timestamp

  constructor(
    intentionService: IntentionService,
    config: Partial<ResurfacingConfig> = {}
  ) {
    this.contextMatcher = new ContextMatcherService();
    this.intentionService = intentionService;
    this.dismissalTracker = new DismissalTracker();
    this.config = {
      minConfidenceThreshold: 0.7,
      maxDismissalsBeforeReduction: 2,
      confidenceReductionFactor: 0.5,
      silenceMode: false,
      ...config
    };
  }

  // Main method to check if we should resurface an intention
  async checkForResurfacing(userInput: string): Promise<ResurfacingResult> {
    // If in silence mode, don't interrupt
    if (this.config.silenceMode) {
      return { shouldInterrupt: false, confidence: 0 };
    }

    // Check if input is a dismissal using the dismissal tracker
    const dismissalCheck = this.dismissalTracker.isDismissalPhrase(userInput);
    if (dismissalCheck.isDismissal) {
      return { shouldInterrupt: false, confidence: 0 };
    }

    // Analyze the context
    const contextAnalysis = this.contextMatcher.analyzeContext(userInput);
    
    // If no context triggers detected, don't interrupt
    if (contextAnalysis.triggers.length === 0 || contextAnalysis.confidence < 0.3) {
      return { shouldInterrupt: false, confidence: 0 };
    }

    // Check if this context type should be suppressed based on dismissal patterns
    const mainTrigger = contextAnalysis.triggers[0] || '';
    if (this.dismissalTracker.shouldSuppressInterruption(
      contextAnalysis.contextType, 
      mainTrigger, 
      contextAnalysis.confidence
    )) {
      return { shouldInterrupt: false, confidence: 0 };
    }

    // Find matching intentions
    const matchingIntentions = await this.findMatchingIntentions(contextAnalysis.triggers);
    
    if (matchingIntentions.length === 0) {
      return { shouldInterrupt: false, confidence: 0 };
    }

    // Get the best match
    const bestMatch = this.selectBestMatch(matchingIntentions);
    
    if (!bestMatch || !this.shouldInterrupt(bestMatch)) {
      return { shouldInterrupt: false, confidence: bestMatch?.matchConfidence || 0 };
    }

    // Generate reminder text
    const reminderText = this.generateReminderText(bestMatch.intention);

    return {
      shouldInterrupt: true,
      intention: bestMatch.intention,
      reminderText,
      confidence: bestMatch.matchConfidence
    };
  }

  // Handle dismissal of a resurfaced intention
  async handleDismissal(intentionId: string, context: string, reason?: string): Promise<void> {
    // Record the dismissal in the intention service
    await this.intentionService.dismissIntention(intentionId, context);
    
    // Track recent dismissal for confidence reduction
    this.recentDismissals.set(intentionId, Date.now());
    
    // Record dismissal pattern for learning
    const contextAnalysis = this.contextMatcher.analyzeContext(context);
    const mainTrigger = contextAnalysis.triggers[0] || context;
    
    this.dismissalTracker.recordDismissal(
      intentionId,
      context,
      contextAnalysis.contextType,
      mainTrigger,
      reason as any
    );
  }

  // Handle completion of a resurfaced intention
  async handleCompletion(intentionId: string): Promise<void> {
    await this.intentionService.completeIntention(intentionId);
    
    // Remove from recent dismissals
    this.recentDismissals.delete(intentionId);
  }

  // Update configuration
  updateConfig(newConfig: Partial<ResurfacingConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  // Enable/disable silence mode
  setSilenceMode(enabled: boolean): void {
    this.config.silenceMode = enabled;
  }

  // Process dismissal phrases from user input
  processDismissalInput(userInput: string, activeIntentionId?: string): boolean {
    const dismissalCheck = this.dismissalTracker.isDismissalPhrase(userInput);
    
    if (dismissalCheck.isDismissal && activeIntentionId) {
      // Handle the dismissal
      this.handleDismissal(activeIntentionId, userInput, dismissalCheck.reason);
      return true;
    }

    return false;
  }

  // Get dismissal tracker for advanced operations
  getDismissalTracker(): DismissalTracker {
    return this.dismissalTracker;
  }

  private async findMatchingIntentions(contextTriggers: string[]): Promise<MatchResult[]> {
    // Get active intentions
    const activeIntentions = await this.intentionService.getActiveIntentions();
    
    const matches: MatchResult[] = [];

    for (const intention of activeIntentions) {
      const matchConfidence = this.contextMatcher.calculateMatchConfidence(
        contextTriggers,
        intention.contextTriggers
      );

      if (matchConfidence > 0) {
        // Apply dismissal penalty using the dismissal tracker
        const dismissalReduction = this.dismissalTracker.getConfidenceReduction(
          'general', // We'll use general for now, could be more specific
          intention.contextTriggers[0] || ''
        );
        
        const adjustedConfidence = Math.max(0, matchConfidence - dismissalReduction);
        
        matches.push({
          intention,
          matchConfidence: adjustedConfidence,
          shouldInterrupt: adjustedConfidence >= this.config.minConfidenceThreshold
        });
      }
    }

    return matches.sort((a, b) => b.matchConfidence - a.matchConfidence);
  }

  private selectBestMatch(matches: MatchResult[]): MatchResult | null {
    // Filter matches that meet the confidence threshold
    const validMatches = matches.filter(match => 
      match.matchConfidence >= this.config.minConfidenceThreshold
    );

    if (validMatches.length === 0) {
      return null;
    }

    // Return the highest confidence match
    return validMatches[0];
  }

  private shouldInterrupt(match: MatchResult): boolean {
    // Check if confidence meets threshold
    if (match.matchConfidence < this.config.minConfidenceThreshold) {
      return false;
    }

    // Check if intention was recently dismissed
    const recentDismissal = this.recentDismissals.get(match.intention.id);
    if (recentDismissal) {
      const timeSinceLastDismissal = Date.now() - recentDismissal;
      const cooldownPeriod = 5 * 60 * 1000; // 5 minutes
      
      if (timeSinceLastDismissal < cooldownPeriod) {
        return false;
      }
    }

    // Check dismissal count
    if (match.intention.dismissalCount >= this.config.maxDismissalsBeforeReduction) {
      // Require higher confidence for frequently dismissed intentions
      const requiredConfidence = this.config.minConfidenceThreshold + 0.2;
      return match.matchConfidence >= requiredConfidence;
    }

    return true;
  }

  private applyDismissalPenalty(intention: StoredIntention, baseConfidence: number): number {
    const dismissalCount = intention.dismissalCount || 0;
    
    if (dismissalCount === 0) {
      return baseConfidence;
    }

    // Reduce confidence based on dismissal count
    const penalty = Math.min(dismissalCount * 0.1, 0.4); // Max 40% penalty
    return Math.max(baseConfidence - penalty, 0);
  }

  private generateReminderText(intention: StoredIntention): string {
    // Generate a brief, one-sentence reminder
    const action = intention.clarifiedAction;
    
    // Keep it simple and direct
    const templates = [
      `Remember to ${action}.`,
      `Don't forget to ${action}.`,
      `You wanted to ${action}.`,
      `Time to ${action}?`
    ];

    // Choose template based on action type
    let template = templates[0]; // Default
    
    if (action.toLowerCase().includes('call') || action.toLowerCase().includes('contact')) {
      template = templates[1]; // "Don't forget to..."
    } else if (action.toLowerCase().includes('buy') || action.toLowerCase().includes('get')) {
      template = templates[2]; // "You wanted to..."
    } else if (action.toLowerCase().includes('meeting') || action.toLowerCase().includes('appointment')) {
      template = templates[3]; // "Time to...?"
    }

    return template.replace('${action}', action);
  }

  // Get statistics for debugging/monitoring
  getStats(): {
    totalIntentions: number;
    recentDismissals: number;
    dismissalStats: any;
    config: ResurfacingConfig;
  } {
    return {
      totalIntentions: 0, // Will be populated by calling service
      recentDismissals: this.recentDismissals.size,
      dismissalStats: this.dismissalTracker.getStats(),
      config: this.config
    };
  }

  // Clean up old dismissal records
  cleanupOldDismissals(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    for (const [intentionId, timestamp] of this.recentDismissals.entries()) {
      if (now - timestamp > maxAge) {
        this.recentDismissals.delete(intentionId);
      }
    }
  }
}