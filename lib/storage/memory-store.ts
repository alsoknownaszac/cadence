import { MemoryStore, StoredIntention, IntentionRecord, DismissalRecord } from '../types/intent';
import { SimpleEncryption } from './encryption';

export class LocalMemoryStore implements MemoryStore {
  private static readonly INTENTIONS_KEY = 'voice_companion_intentions';
  private static readonly BACKUP_KEY = 'voice_companion_intentions_backup';

  async storeIntention(intention: StoredIntention): Promise<string> {
    try {
      const intentions = await this.getAllIntentions();
      
      // Generate ID if not provided
      if (!intention.id) {
        intention.id = this.generateId();
      }

      // Create full intention record
      const record: IntentionRecord = {
        id: intention.id,
        originalTranscript: intention.originalText,
        clarifiedAction: intention.clarifiedAction,
        contextTriggers: intention.contextTriggers,
        metadata: {
          createdAt: intention.createdAt,
          dismissalHistory: [],
          completionStatus: 'pending'
        },
        settings: {
          confidenceThreshold: intention.confidenceThreshold,
          priority: 'medium'
        }
      };

      intentions.push(intention);
      await this.saveIntentions(intentions);
      
      return intention.id;
    } catch (error) {
      throw new Error(`Failed to store intention: ${error}`);
    }
  }

  async retrieveIntentions(contextTriggers: string[]): Promise<StoredIntention[]> {
    try {
      const allIntentions = await this.getAllIntentions();
      
      if (contextTriggers.length === 0) {
        return allIntentions;
      }

      // Filter intentions that match any of the context triggers
      return allIntentions.filter(intention => {
        return intention.contextTriggers.some(trigger =>
          contextTriggers.some(contextTrigger =>
            this.matchesTrigger(trigger, contextTrigger)
          )
        );
      });
    } catch (error) {
      console.error('Failed to retrieve intentions:', error);
      return [];
    }
  }

  async updateIntention(id: string, updates: Partial<StoredIntention>): Promise<void> {
    try {
      const intentions = await this.getAllIntentions();
      const index = intentions.findIndex(intention => intention.id === id);
      
      if (index === -1) {
        throw new Error(`Intention with id ${id} not found`);
      }

      // Update the intention
      intentions[index] = { ...intentions[index], ...updates };
      await this.saveIntentions(intentions);
    } catch (error) {
      throw new Error(`Failed to update intention: ${error}`);
    }
  }

  async deleteIntention(id: string): Promise<void> {
    try {
      const intentions = await this.getAllIntentions();
      const filteredIntentions = intentions.filter(intention => intention.id !== id);
      
      if (filteredIntentions.length === intentions.length) {
        throw new Error(`Intention with id ${id} not found`);
      }

      await this.saveIntentions(filteredIntentions);
    } catch (error) {
      throw new Error(`Failed to delete intention: ${error}`);
    }
  }

  async getAllIntentions(): Promise<StoredIntention[]> {
    if (typeof window === 'undefined') {
      return [];
    }
    
    try {
      const encryptedData = localStorage.getItem(LocalMemoryStore.INTENTIONS_KEY);
      
      if (!encryptedData) {
        return [];
      }

      const decryptedData = SimpleEncryption.decrypt(encryptedData);
      if (!decryptedData) {
        console.warn('Failed to decrypt intentions data');
        return [];
      }

      const parsed = JSON.parse(decryptedData);
      
      // Convert date strings back to Date objects
      return parsed.map((intention: any) => ({
        ...intention,
        createdAt: new Date(intention.createdAt),
        lastTriggered: intention.lastTriggered ? new Date(intention.lastTriggered) : undefined
      }));
    } catch (error) {
      console.error('Failed to load intentions:', error);
      return [];
    }
  }

  // Add dismissal record to an intention
  async addDismissal(intentionId: string, context: string, reason?: DismissalRecord['reason']): Promise<void> {
    try {
      const intentions = await this.getAllIntentions();
      const intention = intentions.find(i => i.id === intentionId);
      
      if (!intention) {
        throw new Error(`Intention with id ${intentionId} not found`);
      }

      // Increment dismissal count
      intention.dismissalCount = (intention.dismissalCount || 0) + 1;

      await this.updateIntention(intentionId, { dismissalCount: intention.dismissalCount });
    } catch (error) {
      throw new Error(`Failed to add dismissal: ${error}`);
    }
  }

  // Mark intention as completed
  async markCompleted(intentionId: string): Promise<void> {
    await this.updateIntention(intentionId, { isCompleted: true });
  }

  // Get intentions that haven't been dismissed too many times
  async getActiveIntentions(maxDismissals: number = 2): Promise<StoredIntention[]> {
    const allIntentions = await this.getAllIntentions();
    return allIntentions.filter(intention => 
      !intention.isCompleted && 
      (intention.dismissalCount || 0) < maxDismissals
    );
  }

  // Backup and restore functionality
  async createBackup(): Promise<string> {
    if (typeof window === 'undefined') {
      throw new Error('Backup creation not available during SSR');
    }
    
    const intentions = await this.getAllIntentions();
    const backup = {
      timestamp: new Date().toISOString(),
      intentions,
      version: '1.0'
    };
    
    const backupData = JSON.stringify(backup);
    localStorage.setItem(LocalMemoryStore.BACKUP_KEY, SimpleEncryption.encrypt(backupData));
    
    return backupData;
  }

  async restoreFromBackup(backupData: string): Promise<void> {
    try {
      const backup = JSON.parse(backupData);
      
      if (!backup.intentions || !Array.isArray(backup.intentions)) {
        throw new Error('Invalid backup format');
      }

      await this.saveIntentions(backup.intentions);
    } catch (error) {
      throw new Error(`Failed to restore backup: ${error}`);
    }
  }

  // Clear all data (for privacy)
  async clearAllData(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }
    
    localStorage.removeItem(LocalMemoryStore.INTENTIONS_KEY);
    localStorage.removeItem(LocalMemoryStore.BACKUP_KEY);
  }

  private async saveIntentions(intentions: StoredIntention[]): Promise<void> {
    if (typeof window === 'undefined') {
      throw new Error('Cannot save intentions during SSR');
    }
    
    try {
      const dataToStore = JSON.stringify(intentions);
      const encryptedData = SimpleEncryption.encrypt(dataToStore);
      localStorage.setItem(LocalMemoryStore.INTENTIONS_KEY, encryptedData);
    } catch (error) {
      throw new Error(`Failed to save intentions: ${error}`);
    }
  }

  private matchesTrigger(storedTrigger: string, contextTrigger: string): boolean {
    // Simple fuzzy matching for context triggers
    const stored = storedTrigger.toLowerCase().trim();
    const context = contextTrigger.toLowerCase().trim();
    
    // Exact match
    if (stored === context) return true;
    
    // Contains match
    if (stored.includes(context) || context.includes(stored)) return true;
    
    // Word-based matching
    const storedWords = stored.split(/\s+/);
    const contextWords = context.split(/\s+/);
    
    const commonWords = storedWords.filter(word => 
      contextWords.some(contextWord => 
        word.includes(contextWord) || contextWord.includes(word)
      )
    );
    
    // Match if at least 50% of words overlap
    return commonWords.length >= Math.min(storedWords.length, contextWords.length) * 0.5;
  }

  private generateId(): string {
    return `intention_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}