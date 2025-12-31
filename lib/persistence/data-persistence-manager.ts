import { LocalMemoryStore } from '../storage/memory-store';
import { StoredIntention, IntentionRecord } from '../types/intent';

export interface PersistenceConfig {
  autoSaveInterval: number; // milliseconds
  backupInterval: number; // milliseconds
  maxBackups: number;
  defaultExpirationDays: number;
  autoCleanupEnabled: boolean;
}

export interface PersistenceStats {
  totalIntentions: number;
  activeIntentions: number;
  completedIntentions: number;
  expiredIntentions: number;
  lastBackup: Date | null;
  lastCleanup: Date | null;
  storageSize: number; // approximate size in bytes
}

export class DataPersistenceManager {
  private static readonly CONFIG_KEY = 'voice_companion_persistence_config';
  private static readonly STATS_KEY = 'voice_companion_persistence_stats';
  
  private memoryStore: LocalMemoryStore;
  private config: PersistenceConfig;
  private autoSaveTimer: NodeJS.Timeout | null = null;
  private backupTimer: NodeJS.Timeout | null = null;

  constructor(memoryStore: LocalMemoryStore, config?: Partial<PersistenceConfig>) {
    this.memoryStore = memoryStore;
    this.config = {
      autoSaveInterval: 30000, // 30 seconds
      backupInterval: 300000, // 5 minutes
      maxBackups: 5,
      defaultExpirationDays: 30,
      autoCleanupEnabled: true,
      ...config
    };

    this.loadConfig();
    this.startAutoSave();
    this.startAutoBackup();
  }

  // Start the persistence manager
  start(): void {
    this.startAutoSave();
    this.startAutoBackup();
    
    if (this.config.autoCleanupEnabled) {
      this.performCleanup();
    }
  }

  // Stop the persistence manager
  stop(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
      this.backupTimer = null;
    }
  }

  // Mark intention as completed
  async markIntentionCompleted(intentionId: string): Promise<void> {
    try {
      await this.memoryStore.markCompleted(intentionId);
      this.updateStats();
    } catch (error) {
      throw new Error(`Failed to mark intention as completed: ${error}`);
    }
  }

  // Set expiration date for an intention
  async setIntentionExpiration(intentionId: string, expirationDate: Date): Promise<void> {
    try {
      const intentions = await this.memoryStore.getAllIntentions();
      const intention = intentions.find(i => i.id === intentionId);
      
      if (!intention) {
        throw new Error(`Intention with id ${intentionId} not found`);
      }

      // Update the intention with expiration date
      // Note: This requires extending the StoredIntention interface to include expiration
      await this.memoryStore.updateIntention(intentionId, {
        // We'll store expiration in a custom field for now
        ...intention,
        // Add expiration handling here when interface is extended
      });
      
      this.updateStats();
    } catch (error) {
      throw new Error(`Failed to set intention expiration: ${error}`);
    }
  }

  // Check and expire old intentions
  async expireOldIntentions(): Promise<{ expiredCount: number; errors: string[] }> {
    const errors: string[] = [];
    let expiredCount = 0;

    try {
      const intentions = await this.memoryStore.getAllIntentions();
      const now = new Date();
      const defaultExpirationMs = this.config.defaultExpirationDays * 24 * 60 * 60 * 1000;

      for (const intention of intentions) {
        if (intention.isCompleted) continue;

        // Check if intention has expired
        const createdAt = new Date(intention.createdAt);
        const ageMs = now.getTime() - createdAt.getTime();
        
        if (ageMs > defaultExpirationMs) {
          try {
            // Mark as completed rather than deleting
            await this.memoryStore.markCompleted(intention.id);
            expiredCount++;
          } catch (error) {
            errors.push(`Failed to expire intention ${intention.id}: ${error}`);
          }
        }
      }

      this.updateStats();
    } catch (error) {
      errors.push(`Failed to check for expired intentions: ${error}`);
    }

    return { expiredCount, errors };
  }

  // Perform cleanup of old data
  async performCleanup(): Promise<{ 
    expiredIntentions: number; 
    cleanedBackups: number; 
    errors: string[] 
  }> {
    const errors: string[] = [];
    
    // Expire old intentions
    const expirationResult = await this.expireOldIntentions();
    errors.push(...expirationResult.errors);

    // Clean old backups
    const cleanedBackups = this.cleanOldBackups();

    // Update last cleanup time
    this.updateStats();

    return {
      expiredIntentions: expirationResult.expiredCount,
      cleanedBackups,
      errors
    };
  }

  // Create a backup of all data
  async createBackup(): Promise<string> {
    if (typeof window === 'undefined') {
      throw new Error('Backup creation not available during SSR');
    }
    
    try {
      const backup = await this.memoryStore.createBackup();
      
      // Store backup with timestamp
      const backupKey = `backup_${Date.now()}`;
      localStorage.setItem(backupKey, backup);
      
      // Update backup list
      this.updateBackupList(backupKey);
      this.updateStats();
      
      return backupKey;
    } catch (error) {
      throw new Error(`Failed to create backup: ${error}`);
    }
  }

  // Restore from a backup
  async restoreFromBackup(backupKey: string): Promise<void> {
    if (typeof window === 'undefined') {
      throw new Error('Backup restoration not available during SSR');
    }
    
    try {
      const backupData = localStorage.getItem(backupKey);
      if (!backupData) {
        throw new Error(`Backup ${backupKey} not found`);
      }

      await this.memoryStore.restoreFromBackup(backupData);
      this.updateStats();
    } catch (error) {
      throw new Error(`Failed to restore from backup: ${error}`);
    }
  }

  // Get list of available backups
  getAvailableBackups(): { key: string; timestamp: Date; size: number }[] {
    if (typeof window === 'undefined') {
      return [];
    }
    
    const backups: { key: string; timestamp: Date; size: number }[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('backup_')) {
        const data = localStorage.getItem(key);
        if (data) {
          const timestamp = new Date(parseInt(key.replace('backup_', '')));
          backups.push({
            key,
            timestamp,
            size: data.length
          });
        }
      }
    }

    return backups.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // Get persistence statistics
  async getStats(): Promise<PersistenceStats> {
    const intentions = await this.memoryStore.getAllIntentions();
    const activeIntentions = intentions.filter(i => !i.isCompleted);
    const completedIntentions = intentions.filter(i => i.isCompleted);
    
    // Calculate expired intentions (completed due to age)
    const now = new Date();
    const defaultExpirationMs = this.config.defaultExpirationDays * 24 * 60 * 60 * 1000;
    const expiredIntentions = completedIntentions.filter(i => {
      const ageMs = now.getTime() - new Date(i.createdAt).getTime();
      return ageMs > defaultExpirationMs;
    });

    // Estimate storage size
    const storageSize = this.estimateStorageSize();

    const storedStats = this.getStoredStats();

    return {
      totalIntentions: intentions.length,
      activeIntentions: activeIntentions.length,
      completedIntentions: completedIntentions.length,
      expiredIntentions: expiredIntentions.length,
      lastBackup: storedStats.lastBackup,
      lastCleanup: storedStats.lastCleanup,
      storageSize
    };
  }

  // Update configuration
  updateConfig(updates: Partial<PersistenceConfig>): void {
    this.config = { ...this.config, ...updates };
    this.saveConfig();
    
    // Restart timers with new intervals
    this.stop();
    this.start();
  }

  // Get current configuration
  getConfig(): PersistenceConfig {
    return { ...this.config };
  }

  private startAutoSave(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
    }

    this.autoSaveTimer = setInterval(() => {
      // Auto-save is handled by the memory store itself
      // This could trigger additional persistence operations if needed
      this.updateStats();
    }, this.config.autoSaveInterval);
  }

  private startAutoBackup(): void {
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
    }

    this.backupTimer = setInterval(async () => {
      try {
        await this.createBackup();
      } catch (error) {
        console.warn('Auto-backup failed:', error);
      }
    }, this.config.backupInterval);
  }

  private updateBackupList(newBackupKey: string): void {
    const backups = this.getAvailableBackups();
    
    // Remove old backups if we exceed the limit
    if (backups.length > this.config.maxBackups) {
      const toRemove = backups.slice(this.config.maxBackups);
      toRemove.forEach(backup => {
        localStorage.removeItem(backup.key);
      });
    }
  }

  private cleanOldBackups(): number {
    if (typeof window === 'undefined') {
      return 0;
    }
    
    const backups = this.getAvailableBackups();
    let cleaned = 0;

    if (backups.length > this.config.maxBackups) {
      const toRemove = backups.slice(this.config.maxBackups);
      toRemove.forEach(backup => {
        localStorage.removeItem(backup.key);
        cleaned++;
      });
    }

    return cleaned;
  }

  private estimateStorageSize(): number {
    if (typeof window === 'undefined') {
      return 0;
    }
    
    let totalSize = 0;
    
    // Estimate size of all localStorage items related to the app
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('voice_companion_')) {
        const data = localStorage.getItem(key);
        if (data) {
          totalSize += data.length;
        }
      }
    }

    return totalSize;
  }

  private updateStats(): void {
    if (typeof window === 'undefined') {
      return;
    }
    
    const stats = {
      lastBackup: new Date(),
      lastCleanup: new Date()
    };
    
    localStorage.setItem(DataPersistenceManager.STATS_KEY, JSON.stringify(stats));
  }

  private getStoredStats(): { lastBackup: Date | null; lastCleanup: Date | null } {
    if (typeof window === 'undefined') {
      return { lastBackup: null, lastCleanup: null };
    }
    
    try {
      const stored = localStorage.getItem(DataPersistenceManager.STATS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          lastBackup: parsed.lastBackup ? new Date(parsed.lastBackup) : null,
          lastCleanup: parsed.lastCleanup ? new Date(parsed.lastCleanup) : null
        };
      }
    } catch (error) {
      console.warn('Failed to load persistence stats:', error);
    }

    return { lastBackup: null, lastCleanup: null };
  }

  private saveConfig(): void {
    if (typeof window === 'undefined') {
      return;
    }
    
    try {
      localStorage.setItem(DataPersistenceManager.CONFIG_KEY, JSON.stringify(this.config));
    } catch (error) {
      console.warn('Failed to save persistence configuration:', error);
    }
  }

  private loadConfig(): void {
    if (typeof window === 'undefined') {
      return;
    }
    
    try {
      const stored = localStorage.getItem(DataPersistenceManager.CONFIG_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.config = { ...this.config, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load persistence configuration:', error);
    }
  }
}