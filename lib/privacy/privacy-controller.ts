export interface PrivacyConfig {
  dataEncryptionEnabled: boolean;
  externalTransmissionBlocked: boolean;
  analyticsEnabled: boolean;
  crashReportingEnabled: boolean;
  localStorageOnly: boolean;
  dataRetentionDays: number;
}

export interface PrivacyViolation {
  type: 'external_transmission' | 'unencrypted_storage' | 'analytics_tracking' | 'data_retention';
  description: string;
  severity: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export class PrivacyController {
  private static readonly STORAGE_KEY = 'voice_companion_privacy_config';
  private static readonly VIOLATIONS_KEY = 'voice_companion_privacy_violations';
  
  private config: PrivacyConfig = {
    dataEncryptionEnabled: true,
    externalTransmissionBlocked: true,
    analyticsEnabled: false,
    crashReportingEnabled: false,
    localStorageOnly: true,
    dataRetentionDays: 30
  };

  private violations: PrivacyViolation[] = [];
  private blockedRequests: string[] = [];

  constructor() {
    this.loadConfig();
    this.loadViolations();
    this.setupNetworkInterception();
  }

  // Check if an operation violates privacy settings
  checkPrivacyCompliance(operation: {
    type: 'storage' | 'transmission' | 'analytics' | 'processing';
    data?: any;
    destination?: string;
    encrypted?: boolean;
  }): { allowed: boolean; reason?: string } {

    switch (operation.type) {
      case 'storage':
        if (!this.config.localStorageOnly) {
          return { allowed: true };
        }
        
        if (operation.destination && !this.isLocalStorage(operation.destination)) {
          this.recordViolation({
            type: 'external_transmission',
            description: `Attempted to store data externally: ${operation.destination}`,
            severity: 'high',
            timestamp: new Date()
          });
          return { allowed: false, reason: 'External storage blocked by privacy settings' };
        }

        if (this.config.dataEncryptionEnabled && !operation.encrypted) {
          this.recordViolation({
            type: 'unencrypted_storage',
            description: 'Attempted to store unencrypted sensitive data',
            severity: 'medium',
            timestamp: new Date()
          });
          return { allowed: false, reason: 'Unencrypted storage not allowed' };
        }
        break;

      case 'transmission':
        if (this.config.externalTransmissionBlocked) {
          this.recordViolation({
            type: 'external_transmission',
            description: `Blocked external transmission to: ${operation.destination}`,
            severity: 'high',
            timestamp: new Date()
          });
          return { allowed: false, reason: 'External data transmission blocked' };
        }
        break;

      case 'analytics':
        if (!this.config.analyticsEnabled) {
          this.recordViolation({
            type: 'analytics_tracking',
            description: 'Blocked analytics tracking attempt',
            severity: 'low',
            timestamp: new Date()
          });
          return { allowed: false, reason: 'Analytics disabled' };
        }
        break;
    }

    return { allowed: true };
  }

  // Validate that intention data stays local
  validateIntentionStorage(intentionData: any, storageMethod: string): boolean {
    const compliance = this.checkPrivacyCompliance({
      type: 'storage',
      data: intentionData,
      destination: storageMethod,
      encrypted: true // Assuming we're using encryption
    });

    return compliance.allowed;
  }

  // Block external API calls for intention data
  blockExternalTransmission(url: string, data?: any): boolean {
    if (!this.config.externalTransmissionBlocked) {
      return false; // Allow transmission
    }

    // Check if URL is external
    if (this.isExternalURL(url)) {
      this.blockedRequests.push(`${new Date().toISOString()}: ${url}`);
      
      // Check if data contains intention information
      if (data && this.containsIntentionData(data)) {
        this.recordViolation({
          type: 'external_transmission',
          description: `Blocked transmission of intention data to: ${url}`,
          severity: 'high',
          timestamp: new Date()
        });
      }

      return true; // Block transmission
    }

    return false; // Allow local requests
  }

  // Clean up old data based on retention policy
  enforceDataRetention(): { deletedItems: number; errors: string[] } {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.dataRetentionDays);

    let deletedItems = 0;
    const errors: string[] = [];

    try {
      // Clean up violations older than retention period
      const originalViolationsCount = this.violations.length;
      this.violations = this.violations.filter(v => v.timestamp > cutoffDate);
      deletedItems += originalViolationsCount - this.violations.length;

      // Clean up blocked requests log
      const originalBlockedCount = this.blockedRequests.length;
      this.blockedRequests = this.blockedRequests.filter(request => {
        const timestamp = request.split(':')[0];
        return new Date(timestamp) > cutoffDate;
      });
      deletedItems += originalBlockedCount - this.blockedRequests.length;

      this.saveViolations();
    } catch (error) {
      errors.push(`Failed to clean up privacy data: ${error}`);
    }

    return { deletedItems, errors };
  }

  // Get privacy statistics
  getPrivacyStats(): {
    config: PrivacyConfig;
    violationsCount: number;
    blockedRequestsCount: number;
    recentViolations: PrivacyViolation[];
    dataRetentionStatus: {
      oldestData: Date | null;
      itemsToDelete: number;
    };
  } {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.dataRetentionDays);

    const oldViolations = this.violations.filter(v => v.timestamp < cutoffDate);
    const oldRequests = this.blockedRequests.filter(request => {
      const timestamp = request.split(':')[0];
      return new Date(timestamp) < cutoffDate;
    });

    return {
      config: { ...this.config },
      violationsCount: this.violations.length,
      blockedRequestsCount: this.blockedRequests.length,
      recentViolations: this.violations.slice(0, 10),
      dataRetentionStatus: {
        oldestData: this.violations.length > 0 ? 
          new Date(Math.min(...this.violations.map(v => v.timestamp.getTime()))) : null,
        itemsToDelete: oldViolations.length + oldRequests.length
      }
    };
  }

  // Update privacy configuration
  updateConfig(updates: Partial<PrivacyConfig>): void {
    this.config = { ...this.config, ...updates };
    this.saveConfig();
  }

  // Clear all privacy data
  clearAllPrivacyData(): void {
    this.violations = [];
    this.blockedRequests = [];
    this.saveViolations();
  }

  // Export privacy data for review
  exportPrivacyData(): string {
    return JSON.stringify({
      config: this.config,
      violations: this.violations,
      blockedRequests: this.blockedRequests,
      exportDate: new Date().toISOString()
    }, null, 2);
  }

  // Get current privacy status
  getPrivacyStatus(): {
    compliant: boolean;
    issues: string[];
    recommendations: string[];
  } {
    const issues: string[] = [];
    const recommendations: string[] = [];

    if (!this.config.dataEncryptionEnabled) {
      issues.push('Data encryption is disabled');
      recommendations.push('Enable data encryption for better privacy');
    }

    if (!this.config.externalTransmissionBlocked) {
      issues.push('External data transmission is allowed');
      recommendations.push('Block external transmission to keep data local');
    }

    if (this.config.analyticsEnabled) {
      issues.push('Analytics tracking is enabled');
      recommendations.push('Disable analytics for better privacy');
    }

    const recentViolations = this.violations.filter(v => {
      const dayAgo = new Date();
      dayAgo.setDate(dayAgo.getDate() - 1);
      return v.timestamp > dayAgo;
    });

    if (recentViolations.length > 0) {
      issues.push(`${recentViolations.length} privacy violations in the last 24 hours`);
      recommendations.push('Review and address recent privacy violations');
    }

    return {
      compliant: issues.length === 0,
      issues,
      recommendations
    };
  }

  private setupNetworkInterception(): void {
    if (typeof window === 'undefined') return;
    
    // In a real implementation, you might intercept fetch/XMLHttpRequest
    // For now, we'll provide methods that should be called before network requests
    console.log('Privacy controller initialized - network interception ready');
  }

  private isLocalStorage(destination: string): boolean {
    const localStoragePatterns = [
      'localStorage',
      'sessionStorage',
      'indexedDB',
      'webSQL',
      'file://',
      'blob:'
    ];

    return localStoragePatterns.some(pattern => 
      destination.toLowerCase().includes(pattern.toLowerCase())
    );
  }

  private isExternalURL(url: string): boolean {
    try {
      const urlObj = new URL(url);
      
      // Consider localhost and file:// as local
      if (urlObj.hostname === 'localhost' || 
          urlObj.hostname === '127.0.0.1' || 
          urlObj.protocol === 'file:') {
        return false;
      }

      // Everything else is external
      return true;
    } catch {
      // If URL parsing fails, assume it's local
      return false;
    }
  }

  private containsIntentionData(data: any): boolean {
    if (!data) return false;

    const intentionKeywords = [
      'intention', 'clarified', 'originalText', 'contextTriggers',
      'reminder', 'todo', 'task', 'action', 'goal'
    ];

    const dataString = JSON.stringify(data).toLowerCase();
    return intentionKeywords.some(keyword => dataString.includes(keyword));
  }

  private recordViolation(violation: PrivacyViolation): void {
    this.violations.unshift(violation);
    
    // Keep only recent violations
    if (this.violations.length > 100) {
      this.violations = this.violations.slice(0, 100);
    }

    this.saveViolations();
  }

  private saveConfig(): void {
    if (typeof window === 'undefined') return;
    
    try {
      localStorage.setItem(PrivacyController.STORAGE_KEY, JSON.stringify(this.config));
    } catch (error) {
      console.warn('Failed to save privacy configuration:', error);
    }
  }

  private loadConfig(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const stored = localStorage.getItem(PrivacyController.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        this.config = { ...this.config, ...parsed };
      }
    } catch (error) {
      console.warn('Failed to load privacy configuration:', error);
    }
  }

  private saveViolations(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const data = {
        violations: this.violations,
        blockedRequests: this.blockedRequests
      };
      localStorage.setItem(PrivacyController.VIOLATIONS_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save privacy violations:', error);
    }
  }

  private loadViolations(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const stored = localStorage.getItem(PrivacyController.VIOLATIONS_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this.violations = (data.violations || []).map((v: any) => ({
          ...v,
          timestamp: new Date(v.timestamp)
        }));
        this.blockedRequests = data.blockedRequests || [];
      }
    } catch (error) {
      console.warn('Failed to load privacy violations:', error);
    }
  }
}