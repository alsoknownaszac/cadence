// Simple client-side encryption for sensitive intention data
// Note: This is basic encryption for privacy, not security against determined attackers

export class SimpleEncryption {
  private static readonly ENCRYPTION_KEY = 'voice_companion_key';

  // Simple XOR encryption (for demo purposes)
  static encrypt(text: string): string {
    const key = this.getOrCreateKey();
    let encrypted = '';
    
    for (let i = 0; i < text.length; i++) {
      const charCode = text.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      encrypted += String.fromCharCode(charCode);
    }
    
    return btoa(encrypted); // Base64 encode
  }

  static decrypt(encryptedText: string): string {
    try {
      const key = this.getOrCreateKey();
      const encrypted = atob(encryptedText); // Base64 decode
      let decrypted = '';
      
      for (let i = 0; i < encrypted.length; i++) {
        const charCode = encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length);
        decrypted += String.fromCharCode(charCode);
      }
      
      return decrypted;
    } catch (error) {
      console.error('Decryption failed:', error);
      return '';
    }
  }

  private static getOrCreateKey(): string {
    let key = localStorage.getItem(this.ENCRYPTION_KEY);
    
    if (!key) {
      // Generate a simple key based on browser fingerprint
      key = this.generateKey();
      localStorage.setItem(this.ENCRYPTION_KEY, key);
    }
    
    return key;
  }

  private static generateKey(): string {
    // Generate a simple key (not cryptographically secure)
    const userAgent = navigator.userAgent;
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36);
    
    return btoa(userAgent + timestamp + random).substring(0, 32);
  }

  // Check if data appears to be encrypted
  static isEncrypted(data: string): boolean {
    try {
      // Try to base64 decode - encrypted data should be base64
      atob(data);
      return true;
    } catch {
      return false;
    }
  }
}