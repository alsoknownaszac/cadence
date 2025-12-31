import { ContextMatcher, ContextAnalysis, MatchResult, StoredIntention } from '../types/intent';

export class ContextMatcherService implements ContextMatcher {
  private contextPatterns = {
    // Activity-based context triggers
    activity: [
      /\b(i'm about to|i'm going to|i'm planning to|i'm ready to)\s+(.+)/i,
      /\b(i'm starting to|i'm beginning to|i'm getting ready to)\s+(.+)/i,
      /\b(time to|ready to|about to)\s+(.+)/i
    ],
    
    // Location-based context triggers
    location: [
      /\b(i'm (at|in|heading to|going to))\s+(the\s+)?(office|work|home|store|gym|hospital|school|bank|car)\b/i,
      /\b(i'm (arriving at|leaving|at))\s+(.+)/i,
      /\b(i'm here at|i've arrived at|i'm now at)\s+(.+)/i
    ],
    
    // Person-based context triggers
    person: [
      /\b(i'm (with|meeting|calling|texting|emailing))\s+(.+)/i,
      /\b(i'm about to (call|text|email|meet))\s+(.+)/i,
      /\b(talking to|speaking with|meeting with)\s+(.+)/i
    ],
    
    // Time-based context triggers
    time: [
      /\b(it's time to|time for|now i need to)\s+(.+)/i,
      /\b(this (morning|afternoon|evening)|today|tomorrow)\s+(.+)/i,
      /\b(right now|currently|at the moment)\s+(.+)/i
    ],
    
    // General context triggers
    general: [
      /\b(i'm doing|i'm working on|i'm handling)\s+(.+)/i,
      /\b(let me|i should|i need to)\s+(.+)/i,
      /\b(don't forget|remember to|make sure to)\s+(.+)/i
    ]
  };

  private dismissalPatterns = [
    /\b(not now|later|maybe later|not right now)\b/i,
    /\b(dismiss|ignore|skip|cancel)\b/i,
    /\b(no thanks|no thank you|nope|nah)\b/i
  ];

  analyzeContext(currentInput: string): ContextAnalysis {
    const cleanInput = currentInput.trim().toLowerCase();
    const triggers: string[] = [];
    let contextType: ContextAnalysis['contextType'] = 'general';
    let confidence = 0;

    // Check each context pattern type
    for (const [type, patterns] of Object.entries(this.contextPatterns)) {
      for (const pattern of patterns) {
        const match = cleanInput.match(pattern);
        if (match) {
          // Extract the trigger phrase
          const triggerPhrase = match[0];
          triggers.push(triggerPhrase);
          
          // Set context type based on first match
          if (confidence === 0) {
            contextType = type as ContextAnalysis['contextType'];
          }
          
          confidence += 0.3;
          
          // Extract additional context from the matched groups
          if (match[2]) {
            triggers.push(match[2].trim());
          }
          if (match[3]) {
            triggers.push(match[3].trim());
          }
        }
      }
    }

    // Add the full input as a potential trigger
    if (triggers.length > 0) {
      triggers.push(cleanInput);
    }

    // Normalize confidence
    confidence = Math.min(confidence, 1.0);

    return {
      triggers: [...new Set(triggers)], // Remove duplicates
      confidence,
      contextType
    };
  }

  findMatchingIntentions(context: ContextAnalysis): MatchResult[] {
    // This method will be called with stored intentions from the service layer
    // For now, return empty array - will be implemented in the service layer
    return [];
  }

  updateDismissalPattern(intentionId: string, context: string): void {
    // Store dismissal patterns for learning
    // This will be implemented in conjunction with the memory store
    console.log(`Updating dismissal pattern for ${intentionId} with context: ${context}`);
  }

  // Check if input contains dismissal phrases
  isDismissal(input: string): boolean {
    const cleanInput = input.trim().toLowerCase();
    return this.dismissalPatterns.some(pattern => pattern.test(cleanInput));
  }

  // Calculate match confidence between context triggers and stored intention triggers
  calculateMatchConfidence(contextTriggers: string[], intentionTriggers: string[]): number {
    if (contextTriggers.length === 0 || intentionTriggers.length === 0) {
      return 0;
    }

    let totalMatches = 0;
    let maxPossibleMatches = 0;

    for (const contextTrigger of contextTriggers) {
      maxPossibleMatches++;
      
      for (const intentionTrigger of intentionTriggers) {
        const matchScore = this.calculateTriggerSimilarity(contextTrigger, intentionTrigger);
        if (matchScore > 0.5) { // Threshold for considering it a match
          totalMatches += matchScore;
          break; // Only count the best match for this context trigger
        }
      }
    }

    return maxPossibleMatches > 0 ? totalMatches / maxPossibleMatches : 0;
  }

  // Calculate similarity between two trigger phrases
  private calculateTriggerSimilarity(trigger1: string, trigger2: string): number {
    const t1 = trigger1.toLowerCase().trim();
    const t2 = trigger2.toLowerCase().trim();

    // Exact match
    if (t1 === t2) return 1.0;

    // Contains match
    if (t1.includes(t2) || t2.includes(t1)) return 0.8;

    // Word-based similarity
    const words1 = t1.split(/\s+/);
    const words2 = t2.split(/\s+/);
    
    const commonWords = words1.filter(word1 =>
      words2.some(word2 => 
        word1.includes(word2) || 
        word2.includes(word1) ||
        this.areWordsSimilar(word1, word2)
      )
    );

    const similarity = commonWords.length / Math.max(words1.length, words2.length);
    
    // Apply threshold
    return similarity > 0.3 ? similarity : 0;
  }

  // Check if two words are similar (simple approach)
  private areWordsSimilar(word1: string, word2: string): boolean {
    // Handle common variations
    const variations: { [key: string]: string[] } = {
      'call': ['calling', 'phone', 'ring'],
      'email': ['emailing', 'mail', 'message'],
      'text': ['texting', 'message', 'sms'],
      'meet': ['meeting', 'appointment', 'see'],
      'buy': ['buying', 'purchase', 'get', 'pick up'],
      'work': ['working', 'office', 'job'],
      'home': ['house', 'place'],
      'gym': ['exercise', 'workout', 'fitness'],
      'store': ['shop', 'shopping', 'market'],
      'car': ['drive', 'driving', 'vehicle']
    };

    // Check if words are variations of each other
    for (const [base, vars] of Object.entries(variations)) {
      if ((word1 === base && vars.includes(word2)) ||
          (word2 === base && vars.includes(word1)) ||
          (vars.includes(word1) && vars.includes(word2))) {
        return true;
      }
    }

    // Simple edit distance for short words
    if (word1.length <= 4 && word2.length <= 4) {
      return this.levenshteinDistance(word1, word2) <= 1;
    }

    return false;
  }

  // Simple Levenshtein distance calculation
  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // deletion
          matrix[j - 1][i] + 1,     // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  // Extract key phrases from context for better matching
  extractKeyPhrases(text: string): string[] {
    const cleanText = text.toLowerCase().trim();
    const phrases: string[] = [];

    // Extract action phrases
    const actionPatterns = [
      /\b(call|email|text|message|meet|buy|get|pick up|work on|finish|complete)\s+(.+?)(?:\s|$)/g,
      /\b(go to|head to|visit|see)\s+(.+?)(?:\s|$)/g
    ];

    for (const pattern of actionPatterns) {
      let match;
      while ((match = pattern.exec(cleanText)) !== null) {
        phrases.push(match[0].trim());
      }
    }

    // Extract location phrases
    const locationPattern = /\b(at|in|to)\s+(the\s+)?(office|work|home|store|gym|hospital|school|bank|car)\b/g;
    let locationMatch;
    while ((locationMatch = locationPattern.exec(cleanText)) !== null) {
      phrases.push(locationMatch[0].trim());
    }

    return phrases;
  }
}