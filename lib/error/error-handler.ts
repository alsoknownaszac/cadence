export interface ErrorContext {
  component: string;
  operation: string;
  timestamp: Date;
  userAgent?: string;
  additionalData?: any;
}

export interface ErrorReport {
  id: string;
  error: Error;
  context: ErrorContext;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recovered: boolean;
  recoveryAction?: string;
}

export class ErrorHandler {
  private static readonly MAX_ERROR_REPORTS = 100;
  private static readonly STORAGE_KEY = 'voice_companion_error_reports';
  
  private errorReports: ErrorReport[] = [];
  private errorListeners: ((report: ErrorReport) => void)[] = [];

  constructor() {
    this.loadErrorReports();
    this.setupGlobalErrorHandling();
  }

  // Handle different types of errors
  handleSpeechRecognitionError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Speech Recognition: ${error.error || error.message || 'Unknown error'}`),
      {
        component: 'SpeechRecognition',
        operation: 'voice_input',
        ...context
      },
      this.getSpeechErrorSeverity(error.error)
    );

    // Attempt recovery
    const recoveryAction = this.attemptSpeechRecognitionRecovery(error);
    if (recoveryAction) {
      errorReport.recovered = true;
      errorReport.recoveryAction = recoveryAction;
    }

    this.recordError(errorReport);
    return errorReport;
  }

  handleTextToSpeechError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Text-to-Speech: ${error.message || 'Unknown TTS error'}`),
      {
        component: 'TextToSpeech',
        operation: 'voice_output',
        ...context
      },
      'medium'
    );

    // Attempt recovery
    const recoveryAction = this.attemptTTSRecovery(error);
    if (recoveryAction) {
      errorReport.recovered = true;
      errorReport.recoveryAction = recoveryAction;
    }

    this.recordError(errorReport);
    return errorReport;
  }

  handleIntentProcessingError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Intent Processing: ${error.message || 'Unknown processing error'}`),
      {
        component: 'IntentProcessor',
        operation: 'intent_analysis',
        ...context
      },
      'high'
    );

    // Intent processing errors are usually recoverable
    errorReport.recovered = true;
    errorReport.recoveryAction = 'Fallback to basic text processing';

    this.recordError(errorReport);
    return errorReport;
  }

  handleStorageError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Storage: ${error.message || 'Unknown storage error'}`),
      {
        component: 'MemoryStore',
        operation: 'data_persistence',
        ...context
      },
      'critical'
    );

    // Attempt storage recovery
    const recoveryAction = this.attemptStorageRecovery(error);
    if (recoveryAction) {
      errorReport.recovered = true;
      errorReport.recoveryAction = recoveryAction;
    }

    this.recordError(errorReport);
    return errorReport;
  }

  handleNetworkError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Network: ${error.message || 'Network connection failed'}`),
      {
        component: 'NetworkService',
        operation: 'api_request',
        ...context
      },
      'medium'
    );

    // Network errors often recover automatically
    errorReport.recovered = true;
    errorReport.recoveryAction = 'Fallback to local processing';

    this.recordError(errorReport);
    return errorReport;
  }

  handleMicrophonePermissionError(error: any, context?: Partial<ErrorContext>): ErrorReport {
    const errorReport = this.createErrorReport(
      new Error(`Microphone Permission: ${error.message || 'Permission denied'}`),
      {
        component: 'VoiceInterface',
        operation: 'microphone_access',
        ...context
      },
      'high'
    );

    // Permission errors require user action
    errorReport.recovered = false;
    errorReport.recoveryAction = 'User must grant microphone permission';

    this.recordError(errorReport);
    return errorReport;
  }

  // Generic error handler
  handleGenericError(error: Error, context: ErrorContext, severity: ErrorReport['severity'] = 'medium'): ErrorReport {
    const errorReport = this.createErrorReport(error, context, severity);
    this.recordError(errorReport);
    return errorReport;
  }

  // Get error statistics
  getErrorStats(): {
    totalErrors: number;
    errorsByComponent: Map<string, number>;
    errorsBySeverity: Map<string, number>;
    recentErrors: ErrorReport[];
    recoveryRate: number;
  } {
    const errorsByComponent = new Map<string, number>();
    const errorsBySeverity = new Map<string, number>();
    let recoveredCount = 0;

    for (const report of this.errorReports) {
      // Count by component
      const componentCount = errorsByComponent.get(report.context.component) || 0;
      errorsByComponent.set(report.context.component, componentCount + 1);

      // Count by severity
      const severityCount = errorsBySeverity.get(report.severity) || 0;
      errorsBySeverity.set(report.severity, severityCount + 1);

      // Count recovered errors
      if (report.recovered) {
        recoveredCount++;
      }
    }

    const recoveryRate = this.errorReports.length > 0 ? recoveredCount / this.errorReports.length : 0;

    return {
      totalErrors: this.errorReports.length,
      errorsByComponent,
      errorsBySeverity,
      recentErrors: this.errorReports.slice(0, 10),
      recoveryRate
    };
  }

  // Add error listener
  addErrorListener(listener: (report: ErrorReport) => void): void {
    this.errorListeners.push(listener);
  }

  // Remove error listener
  removeErrorListener(listener: (report: ErrorReport) => void): void {
    const index = this.errorListeners.indexOf(listener);
    if (index > -1) {
      this.errorListeners.splice(index, 1);
    }
  }

  // Clear error reports
  clearErrorReports(): void {
    this.errorReports = [];
    this.saveErrorReports();
  }

  // Export error reports
  exportErrorReports(): string {
    return JSON.stringify({
      reports: this.errorReports,
      exportDate: new Date().toISOString(),
      stats: this.getErrorStats()
    }, null, 2);
  }

  private createErrorReport(
    error: Error, 
    context: Partial<ErrorContext>, 
    severity: ErrorReport['severity']
  ): ErrorReport {
    return {
      id: this.generateErrorId(),
      error,
      context: {
        component: 'Unknown',
        operation: 'unknown',
        timestamp: new Date(),
        userAgent: navigator.userAgent,
        ...context
      },
      severity,
      recovered: false
    };
  }

  private recordError(report: ErrorReport): void {
    this.errorReports.unshift(report);
    
    // Keep only recent errors
    if (this.errorReports.length > ErrorHandler.MAX_ERROR_REPORTS) {
      this.errorReports = this.errorReports.slice(0, ErrorHandler.MAX_ERROR_REPORTS);
    }

    this.saveErrorReports();
    this.notifyErrorListeners(report);
  }

  private notifyErrorListeners(report: ErrorReport): void {
    for (const listener of this.errorListeners) {
      try {
        listener(report);
      } catch (error) {
        console.error('Error in error listener:', error);
      }
    }
  }

  private getSpeechErrorSeverity(errorType: string): ErrorReport['severity'] {
    switch (errorType) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'critical';
      case 'network':
      case 'audio-capture':
        return 'high';
      case 'no-speech':
      case 'aborted':
        return 'low';
      default:
        return 'medium';
    }
  }

  private attemptSpeechRecognitionRecovery(error: any): string | null {
    switch (error.error) {
      case 'not-allowed':
        return 'Request microphone permission';
      case 'network':
        return 'Check internet connection and retry';
      case 'audio-capture':
        return 'Check microphone connection';
      case 'no-speech':
        return 'No recovery needed - user can try speaking again';
      case 'aborted':
        return 'Restart speech recognition';
      default:
        return 'Restart speech recognition service';
    }
  }

  private attemptTTSRecovery(error: any): string | null {
    if (error.message?.includes('ElevenLabs')) {
      return 'Fallback to browser text-to-speech';
    }
    if (error.message?.includes('network')) {
      return 'Retry with local TTS';
    }
    return 'Use alternative speech synthesis';
  }

  private attemptStorageRecovery(error: any): string | null {
    if (error.message?.includes('quota')) {
      return 'Clear old data to free storage space';
    }
    if (error.message?.includes('decrypt')) {
      return 'Reset encryption key';
    }
    return 'Reinitialize storage system';
  }

  private setupGlobalErrorHandling(): void {
    if (typeof window === 'undefined') return;
    
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleGenericError(
        new Error(`Unhandled Promise Rejection: ${event.reason}`),
        {
          component: 'Global',
          operation: 'promise_rejection',
          timestamp: new Date(),
          additionalData: { reason: event.reason }
        },
        'high'
      );
    });

    // Handle global errors
    window.addEventListener('error', (event) => {
      this.handleGenericError(
        event.error || new Error(event.message),
        {
          component: 'Global',
          operation: 'javascript_error',
          timestamp: new Date(),
          additionalData: {
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno
          }
        },
        'medium'
      );
    });
  }

  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private saveErrorReports(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const data = {
        reports: this.errorReports.map(report => ({
          ...report,
          error: {
            message: report.error.message,
            stack: report.error.stack,
            name: report.error.name
          }
        }))
      };
      localStorage.setItem(ErrorHandler.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save error reports:', error);
    }
  }

  private loadErrorReports(): void {
    if (typeof window === 'undefined') return;
    
    try {
      const stored = localStorage.getItem(ErrorHandler.STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this.errorReports = data.reports.map((report: any) => ({
          ...report,
          error: new Error(report.error.message),
          context: {
            ...report.context,
            timestamp: new Date(report.context.timestamp)
          }
        }));
      }
    } catch (error) {
      console.warn('Failed to load error reports:', error);
      this.errorReports = [];
    }
  }
}