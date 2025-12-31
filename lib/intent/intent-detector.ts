import { IntentAnalysis, Entity, IntentDetectionEngine } from '../types/intent';

export class IntentDetector implements IntentDetectionEngine {
  private incompletePatterns = [
    // Incomplete action patterns
    /\b(i need to|i should|i have to|i want to|i'm going to|i'll|i will)\s+(.+?)(?:\s+but|$)/i,
    /\b(remind me to|don't forget to|make sure i)\s+(.+)/i,
    /\b(later i|tomorrow i|next week i|when i)\s+(.+)/i,
    
    // Vague intentions
    /\b(i should probably|i might|maybe i|i think i)\s+(.+)/i,
    /\b(at some point|eventually|soon)\s+(.+)/i,
    
    // Conditional intentions
    /\b(if i|when i|after i|before i)\s+(.+)/i,
    
    // Incomplete thoughts
    /\b(i was thinking|i was planning|i meant to)\s+(.+)/i,
    /\b(oh yeah|oh right|i almost forgot)\s+(.+)/i
  ];

  private completePatterns = [
    // Completed actions
    /\b(i did|i finished|i completed|i already)\s+(.+)/i,
    /\b(done with|finished with|completed)\s+(.+)/i,
    
    // Statements of fact
    /\b(i am|i'm|this is|that is)\s+(.+)/i,
    /\b(the weather|today|yesterday|right now)\s+(.+)/i,
    
    // Questions
    /^(what|when|where|why|how|who)\s+(.+)\?/i,
    /(.+)\?$/
  ];

  private actionKeywords = [
    'call', 'email', 'text', 'message', 'contact', 'reach out',
    'buy', 'purchase', 'get', 'pick up', 'grab',
    'schedule', 'book', 'arrange', 'plan', 'organize',
    'finish', 'complete', 'work on', 'start', 'begin',
    'review', 'check', 'look at', 'read', 'study',
    'clean', 'organize', 'fix', 'repair', 'update'
  ];

  private entityPatterns = {
    person: /\b(mom|dad|john|sarah|mike|lisa|dr\.\s*\w+|mr\.\s*\w+|mrs\.\s*\w+)\b/i,
    place: /\b(home|office|store|bank|gym|hospital|school|work)\b/i,
    time: /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|night|later|soon)\b/i,
    object: /\b(car|phone|computer|laptop|book|document|report|email|message)\b/i
  };

  analyzeText(transcript: string): IntentAnalysis {
    const cleanText = transcript.trim().toLowerCase();
    
    // Check for incomplete patterns first
    const hasIncompletePattern = this.incompletePatterns.some(pattern => pattern.test(cleanText));
    const hasCompletePattern = this.completePatterns.some(pattern => pattern.test(cleanText));
    
    // Extract entities
    const entities = this.extractEntities(cleanText);
    
    // Determine intent type
    const intentType = this.determineIntentType(cleanText);
    
    // Check if it has action keywords
    const hasActionKeywords = this.actionKeywords.some(keyword => 
      cleanText.includes(keyword.toLowerCase())
    );

    // Calculate confidence based on various factors
    let confidence = 0.5; // Base confidence
    
    if (hasIncompletePattern) confidence += 0.3;
    if (hasActionKeywords) confidence += 0.2;
    if (entities.length > 0) confidence += 0.1 * entities.length;
    if (cleanText.length > 10) confidence += 0.1;
    
    confidence = Math.min(confidence, 1.0);

    // Determine if intention is complete
    const isComplete = hasCompletePattern || 
                      (!hasIncompletePattern && intentType === 'question') ||
                      (!hasIncompletePattern && !hasActionKeywords);

    // Generate suggested action if incomplete
    let suggestedAction: string | undefined;
    if (!isComplete && hasActionKeywords) {
      suggestedAction = this.generateSuggestedAction(cleanText, entities);
    }

    return {
      hasIntent: hasIncompletePattern || hasActionKeywords || entities.length > 0,
      confidence,
      intentType,
      entities,
      isComplete,
      suggestedAction
    };
  }

  isIntentionIncomplete(analysis: IntentAnalysis): boolean {
    return analysis.hasIntent && !analysis.isComplete;
  }

  generateClarificationQuestion(analysis: IntentAnalysis): string {
    const { entities, intentType, suggestedAction } = analysis;
    
    // If we have a suggested action, ask for confirmation
    if (suggestedAction) {
      return `Do you want me to remind you to ${suggestedAction}?`;
    }

    // Generate questions based on missing information
    const hasPerson = entities.some(e => e.type === 'person');
    const hasTime = entities.some(e => e.type === 'time');
    const hasAction = entities.some(e => e.type === 'action');

    if (!hasAction) {
      return "What specifically do you want to do?";
    }

    if (!hasTime) {
      return "When do you want to do this?";
    }

    if (!hasPerson && intentType === 'action') {
      return "Who is this related to?";
    }

    // Default clarification
    return "Can you be more specific about what you want to accomplish?";
  }

  private extractEntities(text: string): Entity[] {
    const entities: Entity[] = [];

    // Extract different types of entities
    Object.entries(this.entityPatterns).forEach(([type, pattern]) => {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => {
          entities.push({
            type: type as Entity['type'],
            value: match.trim(),
            confidence: 0.8
          });
        });
      }
    });

    // Extract action entities
    this.actionKeywords.forEach(keyword => {
      if (text.includes(keyword.toLowerCase())) {
        entities.push({
          type: 'action',
          value: keyword,
          confidence: 0.9
        });
      }
    });

    return entities;
  }

  private determineIntentType(text: string): IntentAnalysis['intentType'] {
    if (text.includes('?')) return 'question';
    
    const hasActionKeywords = this.actionKeywords.some(keyword => 
      text.includes(keyword.toLowerCase())
    );
    
    if (hasActionKeywords) return 'action';
    
    const reminderKeywords = ['remind', 'remember', 'don\'t forget'];
    if (reminderKeywords.some(keyword => text.includes(keyword))) {
      return 'reminder';
    }
    
    return 'statement';
  }

  private generateSuggestedAction(text: string, entities: Entity[]): string {
    // Extract the main action and context
    const actionEntity = entities.find(e => e.type === 'action');
    const personEntity = entities.find(e => e.type === 'person');
    const timeEntity = entities.find(e => e.type === 'time');
    const objectEntity = entities.find(e => e.type === 'object');

    let action = actionEntity?.value || 'do something';
    
    // Build a more complete action description
    let suggestion = action;
    
    if (objectEntity) {
      suggestion += ` ${objectEntity.value}`;
    }
    
    if (personEntity) {
      suggestion += ` with ${personEntity.value}`;
    }
    
    if (timeEntity) {
      suggestion += ` ${timeEntity.value}`;
    }

    return suggestion;
  }
}