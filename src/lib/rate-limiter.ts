/**
 * @fileOverview Rate limiting utility for API calls with exponential backoff.
 * 
 * Prevents hitting API rate limits and implements retry logic.
 */

export interface RateLimitConfig {
  maxRequests: number;
  timeWindow: number; // in milliseconds
  backoffMultiplier: number;
  maxRetries: number;
}

export class RateLimiter {
  private requests: number[] = [];
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  /**
   * Check if we can make a request now
   */
  canMakeRequest(): boolean {
    const now = Date.now();
    const windowStart = now - this.config.timeWindow;
    
    // Remove old requests outside the time window
    this.requests = this.requests.filter(timestamp => timestamp > windowStart);
    
    return this.requests.length < this.config.maxRequests;
  }

  /**
   * Record a request timestamp
   */
  recordRequest(): void {
    this.requests.push(Date.now());
  }

  /**
   * Get delay until next request is allowed
   */
  getDelayUntilNextRequest(): number {
    if (this.canMakeRequest()) return 0;
    
    const oldestRequest = Math.min(...this.requests);
    const windowStart = oldestRequest + this.config.timeWindow;
    return Math.max(0, windowStart - Date.now());
  }

  /**
   * Wait until we can make a request
   */
  async waitForAvailability(): Promise<void> {
    const delay = this.getDelayUntilNextRequest();
    if (delay > 0) {
      await this.delay(delay);
    }
  }

  /**
   * Execute a function with rate limiting
   */
  async executeWithRateLimit<T>(
    fn: () => Promise<T>,
    retryCount: number = 0
  ): Promise<T> {
    try {
      await this.waitForAvailability();
      this.recordRequest();
      return await fn();
    } catch (error: any) {
      // Check if it's a rate limit error or network timeout
      if ((this.isRateLimitError(error) || this.isNetworkError(error)) && retryCount < this.config.maxRetries) {
        const backoffDelay = this.calculateBackoffDelay(retryCount);
        console.log(`Retrying after ${backoffDelay}ms (attempt ${retryCount + 1}/${this.config.maxRetries})`);
        await this.delay(backoffDelay);
        return this.executeWithRateLimit(fn, retryCount + 1);
      }
      throw error;
    }
  }

  /**
   * Check if error is rate limit related
   */
  private isRateLimitError(error: any): boolean {
    if (error?.status === 429) return true;
    if (error?.message?.toLowerCase().includes('rate limit')) return true;
    if (error?.message?.toLowerCase().includes('quota exceeded')) return true;
    return false;
  }

  /**
   * Check if error is network related (timeout, connection issues)
   */
  private isNetworkError(error: any): boolean {
    if (error?.code === 'ETIMEDOUT') return true;
    if (error?.message?.toLowerCase().includes('timeout')) return true;
    if (error?.message?.toLowerCase().includes('network')) return true;
    if (error?.message?.toLowerCase().includes('fetch failed')) return true;
    return false;
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoffDelay(retryCount: number): number {
    return Math.min(
      1000 * Math.pow(this.config.backoffMultiplier, retryCount),
      30000 // Max 30 seconds
    );
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Pre-configured rate limiters for common APIs
 */
export const GoogleSearchRateLimiter = new RateLimiter({
  maxRequests: 100, // Free tier limit per day
  timeWindow: 24 * 60 * 60 * 1000, // 24 hours
  backoffMultiplier: 2,
  maxRetries: 3
});

export const GeminiRateLimiter = new RateLimiter({
  maxRequests: 1000, // Approximate per minute
  timeWindow: 60 * 1000, // 1 minute
  backoffMultiplier: 2,
  maxRetries: 3
});

export const GeneralAPIRateLimiter = new RateLimiter({
  maxRequests: 10,
  timeWindow: 60 * 1000, // 1 minute
  backoffMultiplier: 2,
  maxRetries: 3
});
