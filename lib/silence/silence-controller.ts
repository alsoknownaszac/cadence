export interface SilenceConfig {
  globalSilenceMode: boolean;
  lowConfidenceThreshold: number;
  timeBasedInterruptionsEnabled: boolean;
  unsolicitedAdviceEnabled: boolean;
  contextualSilenceEnabled: boolean;
  silenceHours: { start: number; end: number } | null; // 24-hour format
}

export interface SilenceReason {
  type: 'global_silence' | 'low_confidence' | 'no_context' | 'time_based_disabled' | 'unsolicited_advice' | 'quiet_hours';
  message: string;
}

export class SilenceController {
  private static readonly STORAGE_KEY = 'voice_companion_silence_config';
  
  private config: SilenceConfig = {
    globalSilenceMode: false,
    lowConfidenceThreshold: 0.5,
    timeBasedInterruptionsEnabled: false,
    unsolicitedAdviceEnabled: false,
    contextualSilenceEnabled: true,
    silenceHours: null
  };

  constructor() {
    this.loadConfig();
  }

  // Main method to check if the system should remain silent
  shouldRemainSilent(
    confidence: number,
    hasRelevantContext: boolean,
    isTimeBasedTrigger: boolean = false,
    isUnsolicitedAdvice: boolean = false
  ): { silent: boolean; reason?: SilenceReason } {
    
    // Check global silence mode
    if (this.config.globalSilenceMode) {
      return {
        silent: true,
        reason: {
          type: 'global_silence',
          message: 'Global silence mode is enabled'
        }
      };
    }

    // Check quiet hours
    if (this.isInQuietHours()) {
      return {
        silent: true,
        reason: {
          type: 'quiet_hours',
          message: 'Currently in quiet hours'
        }
      };
    }

    // Check if time-based interruptions are disabled
    if (isTimeBasedTrigger && !this.config.timeBasedInterruptionsEnabled) {
      return {
        silent: true,
        reason: {
          type: 'time_based_disabled',
          message: 'Time-based interruptions are disabled'
        }
      };
    }

    // Check if unsolicited advice is disabled
    if (isUnsolicitedAdvice && !this.config.unsolicitedAdviceEnabled) {
      return {
        silent: true,
        reason: {
          type: 'unsolicited_advice',
          message: 'Unsolicited advice is disabled'
        }
      };
    }

    // Check confidence threshold (err on the side of silence)
    if (confidence < this.config.lowConfidenceThreshold) {
      return {
        silent: true,
        reason: {
          type: 'low_confidence',
          message: `Confidence ${Math.round(confidence * 100)}% below threshold ${Math.round(this.config.lowConfidenceThreshold * 100)}%`
        }
      };
    }

    // Check contextual silence
    if (this.config.contextualSilenceEnabled && !hasRelevantContext) {
      return {
        silent: true,
        reason: {
          type: 'no_context',
          message: 'No relevant context detected'
        }
      };
    }

    return { silent: false };
  }

  // Enable/disable global silence mode
  setGlobalSilence(enabled: boolean): void {
    this.config.globalSilenceMode = enabled;
    this.saveConfig();
  }

  // Set confidence threshold for silence
  setConfidenceThreshold(threshold: number): void {
    this.config.lowConfidenceThreshold = Math.max(0, Math.min(1, threshold));
    this.saveConfig();
  }

  // Enable/disable time-based interruptions
  setTimeBasedInterruptions(enabled: boolean): void {
    this.config.timeBasedInterruptionsEnabled = enabled;
    this.saveConfig();
  }

  // Enable/disable unsolicited advice
  setUnsolicitedAdvice(enabled: boolean): void {
    this.config.unsolicitedAdviceEnabled = enabled;
    this.saveConfig();
  }

  // Enable/disable contextual silence
  setContextualSilence(enabled: boolean): void {
    this.config.contextualSilenceEnabled = enabled;
    this.saveConfig();
  }

  // Set quiet hours (24-hour format)
  setQuietHours(start: number | null, end: number | null): void {
    if (start !== null && end !== null) {
      this.config.silenceHours = { start, end };
    } else {
      this.config.silenceHours = null;
    }
    this.saveConfig();
  }

  // Get current configuration
  getConfig(): SilenceConfig {
    return { ...this.config };
  }

  // Update configuration
  updateConfig(updates: Partial<SilenceConfig>): void {
    this.config = { ...this.config, ...updates };
    this.saveConfig();
  }

  // Check if currently in quiet hours
  private isInQuietHours(): boolean {
    if (!this.config.silenceHours) return false;

    const now = new Date();
    const currentHour = now.getHours();
    const { start, end } = this.config.silenceHours;

    // Handle overnight quiet hours (e.g., 22:00 to 06:00)
    if (start > end) {
      return currentHour >= start || currentHour < end;
    }
    
    // Handle same-day quiet hours (e.g., 12:00 to 14:00)
    return currentHour >= start && currentHour < end;
  }

  // Validate if input contains context triggers
  hasRelevantContext(input: string): boolean {
    const contextPatterns = [
      /\b(i'm about to|i'm going to|i'm planning to|i'm ready to)\b/i,
      /\b(i'm (at|in|heading to|going to))\s+(the\s+)?(office|work|home|store|gym|hospital|school|bank|car)\b/i,
      /\b(i'm (with|meeting|calling|texting|emailing))\s+\w+/i,
      /\b(it's time to|time for|now i need to)\b/i,
      /\b(i'm doing|i'm working on|i'm handling)\b/i
    ];

    return contextPatterns.some(pattern => pattern.test(input.toLowerCase()));
  }

  // Check if input is requesting unsolicited advice
  isUnsolicitedAdvice(input: string, hasExplicitRequest: boolean): boolean {
    // If user explicitly asked for advice, it's not unsolicited
    if (hasExplicitRequest) return false;

    // Check for advice-giving patterns in system responses
    const advicePatterns = [
      /\b(you should|you might want to|i suggest|i recommend|consider)\b/i,
      /\b(it would be better|you could try|have you thought about)\b/i,
      /\b(my advice|i think you should|perhaps you should)\b/i
    ];

    return advicePatterns.some(pattern => pattern.test(input.toLowerCase()));
  }

  // Get silence statistics
  getStats(): {
    globalSilenceEnabled: boolean;
    confidenceThreshold: number;
    timeBasedEnabled: boolean;
    unsolicitedAdviceEnabled: boolean;
    contextualSilenceEnabled: boolean;
    inQuietHours: boolean;
    quietHoursSet: boolean;
  } {
    return {
      globalSilenceEnabled: this.config.globalSilenceMode,
      confidenceThreshold: this.config.lowConfidenceThreshold,
      timeBasedEnabled: this.config.timeBasedInterruptionsEnabled,
      unsolicitedAdviceEnabled: this.config.unsolicitedAdviceEnabled,
      contextualSilenceEnabled: this.config.contextualSilenceEnabled,
      inQuietHours: this.isInQuietHours(),
      quietHoursSet: this.config.silenceHours !== null
    };
  }

  // Export configuration for backup
  exportConfig(): string {
    return JSON.stringify({
      config: this.config,
      exportDate: new Date().toISOString()
    }, null, 2);
  }

  // Import configuration from backup
  importConfig(jsonData: string): void {
    try {
      const data = JSON.parse(jsonData);
      if (data.config) {
        this.config = { ...this.config, ...data.config };
        this.saveConfig();
      }
    } catch (error) {
      throw new Error(`Failed to import silence configuration: ${error}`);
    }
  }

  // Reset to default configuration
  resetToDefaults(): void {
    this.config = {
      globalSilenceMode: false,
      lowConfidenceThreshold: 0.5,
      timeBasedInterruptionsEnabled: false,
      unsolicitedAdviceEnabled: false,
      contextualSilenceEnabled: true,
      silenceHours: null
    };
    this.saveConfig();
  }

  private saveConfig(): void {
    if (typeof window === 'undefined') return;
    
    try {
      localStorage.setItem(SilenceController.STORAGE_KEY, JSON.stringify(this.config));
    } catch (error) {
      console.warn('Failed to save silence configuration:', error);
    }
  }

  private loadConfig(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const stored = localStorage.getItem(SilenceController.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.config = { ...this.config, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load silence configuration:', error);
    }
  }
}