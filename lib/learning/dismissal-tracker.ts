import { DismissalRecord } from '../types/intent';

export interface DismissalPattern {
  contextType: string;
  triggerPhrase: string;
  dismissalCount: number;
  lastDismissed: Date;
  confidenceReduction: number;
}

export interface DismissalStats {
  totalDismissals: number;
  patternsByContext: Map<string, DismissalPattern[]>;
  recentDismissals: DismissalRecord[];
  learningEnabled: boolean;
}

export class DismissalTracker {
  private static readonly STORAGE_KEY = 'voice_companion_dismissal_patterns';
  private static readonly MAX_RECENT_DISMISSALS = 50;
  private static readonly CONFIDENCE_REDUCTION_RATE = 0.1;
  private static readonly MAX_CONFIDENCE_REDUCTION = 0.5;

  private patterns: Map<string, DismissalPattern> = new Map();
  private recentDismissals: DismissalRecord[] = [];
  private learningEnabled = true;

  constructor() {
    this.loadFromStorage();
  }

  // Record a dismissal and update patterns
  recordDismissal(
    intentionId: string,
    context: string,
    contextType: string = 'general',
    triggerPhrase: string = '',
    reason?: DismissalRecord['reason']
  ): void {
    if (!this.learningEnabled) return;

    // Record the dismissal
    const dismissalRecord: DismissalRecord = {
      timestamp: new Date(),
      context,
      reason
    };

    this.recentDismissals.unshift(dismissalRecord);
    
    // Keep only recent dismissals
    if (this.recentDismissals.length > DismissalTracker.MAX_RECENT_DISMISSALS) {
      this.recentDismissals = this.recentDismissals.slice(0, DismissalTracker.MAX_RECENT_DISMISSALS);
    }

    // Update or create pattern
    const patternKey = this.generatePatternKey(contextType, triggerPhrase);
    const existingPattern = this.patterns.get(patternKey);

    if (existingPattern) {
      existingPattern.dismissalCount++;
      existingPattern.lastDismissed = new Date();
      existingPattern.confidenceReduction = Math.min(
        existingPattern.confidenceReduction + DismissalTracker.CONFIDENCE_REDUCTION_RATE,
        DismissalTracker.MAX_CONFIDENCE_REDUCTION
      );
    } else {
      this.patterns.set(patternKey, {
        contextType,
        triggerPhrase,
        dismissalCount: 1,
        lastDismissed: new Date(),
        confidenceReduction: DismissalTracker.CONFIDENCE_REDUCTION_RATE
      });
    }

    this.saveToStorage();
  }

  // Get confidence reduction for a specific context and trigger
  getConfidenceReduction(contextType: string, triggerPhrase: string): number {
    const patternKey = this.generatePatternKey(contextType, triggerPhrase);
    const pattern = this.patterns.get(patternKey);
    
    if (!pattern) return 0;

    // Apply time decay - reduce the penalty over time
    const daysSinceLastDismissal = this.getDaysSince(pattern.lastDismissed);
    const timeDecayFactor = Math.max(0.1, 1 - (daysSinceLastDismissal * 0.1)); // 10% decay per day
    
    return pattern.confidenceReduction * timeDecayFactor;
  }

  // Check if a context/trigger combination should be suppressed
  shouldSuppressInterruption(
    contextType: string, 
    triggerPhrase: string, 
    baseConfidence: number
  ): boolean {
    const reduction = this.getConfidenceReduction(contextType, triggerPhrase);
    const adjustedConfidence = baseConfidence - reduction;
    
    // Suppress if confidence drops below threshold
    return adjustedConfidence < 0.5;
  }

  // Get dismissal statistics
  getStats(): DismissalStats {
    const patternsByContext = new Map<string, DismissalPattern[]>();
    
    for (const pattern of this.patterns.values()) {
      if (!patternsByContext.has(pattern.contextType)) {
        patternsByContext.set(pattern.contextType, []);
      }
      patternsByContext.get(pattern.contextType)!.push(pattern);
    }

    return {
      totalDismissals: this.recentDismissals.length,
      patternsByContext,
      recentDismissals: [...this.recentDismissals],
      learningEnabled: this.learningEnabled
    };
  }

  // Get patterns for a specific context type
  getPatternsForContext(contextType: string): DismissalPattern[] {
    return Array.from(this.patterns.values()).filter(
      pattern => pattern.contextType === contextType
    );
  }

  // Check if "Not now" phrase is detected
  isNotNowPhrase(input: string): boolean {
    const notNowPatterns = [
      /\b(not now|later|maybe later|not right now)\b/i,
      /\b(in a bit|in a while|give me a minute)\b/i,
      /\b(busy right now|can't right now|not a good time)\b/i,
      /\b(remind me later|ask me later|try again later)\b/i
    ];

    const cleanInput = input.trim().toLowerCase();
    return notNowPatterns.some(pattern => pattern.test(cleanInput));
  }

  // Check for other dismissal phrases
  isDismissalPhrase(input: string): { isDismissal: boolean; reason?: DismissalRecord['reason'] } {
    const cleanInput = input.trim().toLowerCase();

    // "Not now" type dismissals
    if (this.isNotNowPhrase(input)) {
      return { isDismissal: true, reason: 'wrong_time' };
    }

    // Direct dismissal patterns
    const dismissalPatterns = [
      { pattern: /\b(dismiss|ignore|skip|cancel|stop)\b/i, reason: 'not_relevant' as const },
      { pattern: /\b(no thanks|no thank you|nope|nah)\b/i, reason: 'not_relevant' as const },
      { pattern: /\b(already did|already done|completed|finished)\b/i, reason: 'completed' as const },
      { pattern: /\b(don't need|not needed|not necessary)\b/i, reason: 'not_relevant' as const }
    ];

    for (const { pattern, reason } of dismissalPatterns) {
      if (pattern.test(cleanInput)) {
        return { isDismissal: true, reason };
      }
    }

    return { isDismissal: false };
  }

  // Enable or disable learning
  setLearningEnabled(enabled: boolean): void {
    this.learningEnabled = enabled;
    this.saveToStorage();
  }

  // Clear all patterns (reset learning)
  clearPatterns(): void {
    this.patterns.clear();
    this.recentDismissals = [];
    this.saveToStorage();
  }

  // Clear old patterns (cleanup)
  clearOldPatterns(maxAgeInDays: number = 30): void {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - maxAgeInDays);

    for (const [key, pattern] of this.patterns.entries()) {
      if (pattern.lastDismissed < cutoffDate) {
        this.patterns.delete(key);
      }
    }

    this.saveToStorage();
  }

  // Export patterns for backup
  exportPatterns(): string {
    const data = {
      patterns: Array.from(this.patterns.entries()),
      recentDismissals: this.recentDismissals,
      learningEnabled: this.learningEnabled,
      exportDate: new Date().toISOString()
    };

    return JSON.stringify(data, null, 2);
  }

  // Import patterns from backup
  importPatterns(jsonData: string): void {
    try {
      const data = JSON.parse(jsonData);
      
      if (data.patterns && Array.isArray(data.patterns)) {
        this.patterns = new Map(data.patterns);
      }
      
      if (data.recentDismissals && Array.isArray(data.recentDismissals)) {
        this.recentDismissals = data.recentDismissals.map((record: any) => ({
          ...record,
          timestamp: new Date(record.timestamp)
        }));
      }
      
      if (typeof data.learningEnabled === 'boolean') {
        this.learningEnabled = data.learningEnabled;
      }

      this.saveToStorage();
    } catch (error) {
      throw new Error(`Failed to import patterns: ${error}`);
    }
  }

  private generatePatternKey(contextType: string, triggerPhrase: string): string {
    return `${contextType}:${triggerPhrase.toLowerCase().trim()}`;
  }

  private getDaysSince(date: Date): number {
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  private saveToStorage(): void {
    if (typeof window === 'undefined') {
      return;
    }
    
    try {
      const data = {
        patterns: Array.from(this.patterns.entries()),
        recentDismissals: this.recentDismissals,
        learningEnabled: this.learningEnabled
      };

      localStorage.setItem(DismissalTracker.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save dismissal patterns:', error);
    }
  }

  private loadFromStorage(): void {
    if (typeof window === 'undefined') {
      return;
    }
    
    try {
      const stored = localStorage.getItem(DismissalTracker.STORAGE_KEY);
      if (!stored) return;

      const data = JSON.parse(stored);
      
      if (data.patterns && Array.isArray(data.patterns)) {
        this.patterns = new Map(data.patterns);
      }
      
      if (data.recentDismissals && Array.isArray(data.recentDismissals)) {
        this.recentDismissals = data.recentDismissals.map((record: any) => ({
          ...record,
          timestamp: new Date(record.timestamp)
        }));
      }
      
      if (typeof data.learningEnabled === 'boolean') {
        this.learningEnabled = data.learningEnabled;
      }
    } catch (error) {
      console.warn('Failed to load dismissal patterns:', error);
    }
  }
}