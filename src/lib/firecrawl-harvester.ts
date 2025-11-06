import FirecrawlApp from '@mendable/firecrawl-js';
import { InsuranceLead } from './types';

export interface FirecrawlHarvestResult {
  success: boolean;
  leadsFound: number;
  leadsAdded: number;
  duplicatesSkipped: number;
  errors: string[];
  totalUrlsScraped: number;
  urlsFailed: number;
  executionTime: number;
  extractedLeads?: InsuranceLead[]; // Include extracted leads even if not saved (for preview)
}

export interface FirecrawlTestResult {
  success: boolean;
  url: string;
  content: string | null;
  emails: string[];
  name: string | null;
  phone: string | null;
  city: string | null;
  errors: string[];
  metadata?: {
    title?: string;
    description?: string;
    author?: string;
    datePublished?: string;
  };
}

export class FirecrawlHarvester {
  private firecrawl: FirecrawlApp;
  private apiKey: string;
  private rateLimitDelay: number = 1500; // 1.5 seconds between requests

  // Forums and platforms to scrape with Firecrawl (comprehensive list)
  private targetForums = [
    'insuredforum.com',
    'insurance-forums.com',
    'insurance.forum',
    'healthinsurance.forum',
    'myfico.com',
    'creditboards.com',
    'city-data.com',
    'insurancejournal.com',
    'topix.com',
    'bogleheads.org',
    'walletpop.com',
  ];

  // Social platforms (may work with Firecrawl stealth mode)
  private socialPlatforms = [
    'reddit.com',
    'quora.com',
    'facebook.com/groups', // Only groups, not individual pages
  ];

  constructor(apiKey: string) {
    // Initialize Firecrawl with API key - ensure it starts with 'fc-'
    const formattedApiKey = apiKey.startsWith('fc-') ? apiKey : `fc-${apiKey}`;
    this.apiKey = formattedApiKey;
    this.firecrawl = new FirecrawlApp({ apiKey: formattedApiKey });
  }

  /**
   * Test scraping a single URL with Firecrawl
   */
  async testScrapeUrl(url: string, retries: number = 2): Promise<FirecrawlTestResult> {
    const errors: string[] = [];
    const startTime = Date.now();

    // Retry logic for handling timeouts
    for (let attempt = 0; attempt <= retries; attempt++) {
      let timeoutId: NodeJS.Timeout | null = null;
      
      try {
        // Use Firecrawl scrape API with enhanced options
        // Note: The method is 'scrape' not 'scrapeUrl'
        const scrapePromise = this.firecrawl.scrape(url, {
          formats: ['markdown', 'html'],
          onlyMainContent: true, // Focus on main content, not headers/footers
          waitFor: 3000, // Wait 3 seconds for JavaScript to load
        });

        // Wrap with timeout using Promise.race (120 seconds = 2 minutes)
        const timeoutPromise = new Promise((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(new Error('Scraping timeout: Request took longer than 120 seconds'));
          }, 120000);
        });

        const result = await Promise.race([
          scrapePromise,
          timeoutPromise,
        ]) as any;

        // Clear timeout if scrape succeeded
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

      // Check for errors in response
      if (!result || result.error) {
        errors.push(result?.error || 'Failed to scrape URL');
        return {
          success: false,
          url,
          content: null,
          emails: [],
          name: null,
          phone: null,
          city: null,
          errors,
        };
      }

      // Extract content (prefer markdown for cleaner text, fallback to HTML)
      // Firecrawl response structure: { data: { markdown, html, metadata } }
      const data = result.data || result;
      const content = data.markdown || data.html || '';
      
      // Extract emails
      const emails = this.extractEmails(content);
      
      // Extract name
      const metadata = data.metadata || result.metadata || {};
      const name = this.extractName(content, metadata.title || '');
      
      // Extract phone
      const phone = this.extractPhone(content);
      
      // Extract city/location
      const city = this.extractCity(content);

      return {
        success: true,
        url,
        content: content.substring(0, 5000), // Limit content for display
        emails,
        name,
        phone,
        city,
        errors,
        metadata: {
          title: metadata.title,
          description: metadata.description,
          author: metadata.author,
          datePublished: metadata.publishedTime || metadata.datePublished,
        },
      };
      } catch (error: any) {
        // Clean up timeout on error
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

        const errorMessage = error.message || 'Unknown error occurred';
        
        // Check if it's a timeout error
        if (errorMessage.includes('timeout') || errorMessage.includes('Timeout') || errorMessage.includes('exceeded')) {
          if (attempt < retries) {
            errors.push(`Attempt ${attempt + 1} failed with timeout. Retrying in ${2 * (attempt + 1)} seconds...`);
            // Wait before retry (exponential backoff)
            await this.delay(2000 * (attempt + 1));
            continue; // Retry
          } else {
            errors.push(`All ${retries + 1} attempts timed out. The website may be too slow, blocked, or Firecrawl service is experiencing issues.`);
          }
        } else {
          // For non-timeout errors, don't retry unless it's a network error
          if (errorMessage.includes('ECONNRESET') || errorMessage.includes('network') || errorMessage.includes('fetch')) {
            if (attempt < retries) {
              errors.push(`Attempt ${attempt + 1} failed with network error. Retrying...`);
              await this.delay(2000 * (attempt + 1));
              continue;
            }
          }
          errors.push(errorMessage);
          break;
        }
      }
    }

    // If we get here, all retries failed
    return {
      success: false,
      url,
      content: null,
      emails: [],
      name: null,
      phone: null,
      city: null,
      errors,
    };
  }

  /**
   * Harvest leads V2 using Firecrawl Search API + Extract API
   * This uses Firecrawl's native Search API to find relevant discussions,
   * then uses AI-powered Extract API to extract structured lead data
   * 
   * MVP: Limited to reduce Firecrawl API costs and resource usage
   */
  async harvestV2(
    keywords: string[],
    maxResultsPerKeyword: number = 5, // Reduced from 10 to 5 for MVP
    maxKeywords: number = 3 // Limit to 3 keywords max for MVP
  ): Promise<FirecrawlHarvestResult> {
    const result: FirecrawlHarvestResult = {
      success: true,
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      totalUrlsScraped: 0,
      urlsFailed: 0,
      executionTime: 0,
    };

    const startTime = Date.now();
    const allLeads: InsuranceLead[] = [];
    const seenEmails = new Set<string>();

    // MVP: Limit number of keywords to reduce costs
    const limitedKeywords = keywords.slice(0, maxKeywords);
    if (keywords.length > maxKeywords) {
      result.errors.push(`⚠️ MVP Mode: Limited to ${maxKeywords} keywords (was ${keywords.length}). Remaining keywords skipped to reduce Firecrawl API costs.`);
    }

    try {
      for (const keyword of limitedKeywords) {
        try {
          // Step 1: Use Firecrawl Search API to find relevant discussions
          // Reduce to 1 query per keyword to avoid rate limits
          const searchQueries = this.generateSearchQueries(keyword);
          
          // Use only the first (most relevant) query per keyword to avoid rate limits
          const searchQuery = searchQueries[0];
          
          if (!searchQuery) {
            result.errors.push(`No search query generated for keyword: ${keyword}`);
            continue;
          }

          try {
            // Use Firecrawl's Search API via direct HTTP call with retry logic
            const searchResult = await this.callFirecrawlSearchAPI(searchQuery, maxResultsPerKeyword);

            if (!searchResult || !searchResult.data) {
              result.errors.push(`No search results for query: ${searchQuery}`);
              // Add delay before next keyword to respect rate limits
              await this.delay(3000);
              continue;
            }

            // Handle different response formats
            const results = searchResult.data.results || searchResult.data || [];
            const urls = results.map((r: any) => r.url || r.link || r).filter(Boolean);
            
            if (urls.length === 0) {
              result.errors.push(`No URLs found for query: ${searchQuery}`);
              await this.delay(3000);
              continue;
            }

            // Step 2: Extract structured data from each URL using Extract API
            for (const url of urls.slice(0, maxResultsPerKeyword)) {
              try {
                result.totalUrlsScraped++;

                // Use Extract API with schema to get structured data
                const extractedData = await this.extractLeadData(url, keyword);

                if (!extractedData || !extractedData.success) {
                  result.urlsFailed++;
                  if (extractedData?.errors) {
                    result.errors.push(...extractedData.errors);
                  }
                  continue;
                }

                // Process extracted leads
                for (const lead of extractedData.leads || []) {
                  // Deduplication
                  if (seenEmails.has(lead.email.toLowerCase())) {
                    result.duplicatesSkipped++;
                    continue;
                  }

                  seenEmails.add(lead.email.toLowerCase());
                  allLeads.push(lead);
                  result.leadsFound++;
                }

                // Rate limiting between extractions
                await this.delay(this.rateLimitDelay);
              } catch (urlError: any) {
                result.urlsFailed++;
                result.errors.push(`Error processing ${url}: ${urlError.message}`);
              }
            }

            // Delay between keywords to respect rate limits (3 seconds minimum)
            await this.delay(3000);
          } catch (searchError: any) {
            result.errors.push(`Search query "${searchQuery}" failed: ${searchError.message}`);
            // Add delay even on error to avoid hammering the API
            await this.delay(3000);
          }
        } catch (keywordError: any) {
          result.errors.push(`Error processing keyword "${keyword}": ${keywordError.message}`);
        }
      }

      // Step 3: Save leads to Firestore
      for (const lead of allLeads) {
        try {
          let isDuplicate = false;
          try {
            isDuplicate = await this.isDuplicateLead(lead.email);
          } catch (dupCheckError: any) {
            console.warn(`Could not check duplicate for ${lead.email}:`, dupCheckError.message);
          }

          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          try {
            await this.saveLead(lead);
            result.leadsAdded++;
          } catch (saveError: any) {
            if (saveError.message?.includes('PERMISSION_DENIED') || saveError.message?.includes('permission denied')) {
              result.errors.push(`⚠️ Skipped saving ${lead.email}: Firestore permission denied.`);
              continue;
            }
            result.errors.push(`Failed to save lead ${lead.email}: ${saveError.message}`);
          }
        } catch (leadError: any) {
          result.errors.push(`Error processing lead ${lead.email}: ${leadError.message}`);
        }
      }

      result.executionTime = Date.now() - startTime;
      result.success = result.leadsFound > 0 || (result.errors.length === 0 && result.leadsAdded > 0);
      result.extractedLeads = allLeads;

      if (result.leadsFound > 0 && result.leadsAdded === 0) {
        result.errors.push(`ℹ️ Found ${result.leadsFound} leads but none were saved. This is likely a Firestore permissions issue.`);
      }

      return result;
    } catch (error: any) {
      result.success = false;
      result.errors.push(`Harvest failed: ${error.message}`);
      result.executionTime = Date.now() - startTime;
      return result;
    }
  }

  /**
   * Call Firecrawl Search API via HTTP with rate limiting and retry logic
   */
  private async callFirecrawlSearchAPI(query: string, limit: number = 10, retries: number = 3): Promise<any> {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch('https://api.firecrawl.dev/v1/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            query: query,
            limit: limit,
          }),
        });

        // Handle rate limiting (429)
        if (response.status === 429) {
          const errorData = await response.json().catch(() => ({}));
          const retryAfter = this.extractRetryAfter(errorData);
          
          if (attempt < retries && retryAfter > 0) {
            // Wait for the specified time before retrying
            await this.delay(retryAfter * 1000);
            continue;
          }
          
          throw new Error(`Rate limit exceeded. Please wait before trying again.`);
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Firecrawl Search API error: ${response.status} ${response.statusText} - ${errorText}`);
        }

        const data = await response.json();
        return data;
      } catch (error: any) {
        // If it's the last attempt or not a rate limit error, throw
        if (attempt === retries || !error.message?.includes('Rate limit')) {
          throw new Error(`Failed to call Firecrawl Search API: ${error.message}`);
        }
        // For rate limit errors, continue to retry
        await this.delay(2000 * (attempt + 1)); // Exponential backoff
      }
    }
    
    throw new Error('Failed to call Firecrawl Search API after retries');
  }

  /**
   * Extract retry-after time from rate limit error response
   */
  private extractRetryAfter(errorData: any): number {
    if (errorData?.error) {
      // Try to extract time from error message like "please retry after 23s"
      const match = errorData.error.match(/retry after (\d+)s/i);
      if (match) {
        return parseInt(match[1], 10);
      }
    }
    return 30; // Default 30 seconds if can't parse
  }

  /**
   * Generate search queries for insurance discussions
   * Returns queries without quotes to avoid format issues
   */
  private generateSearchQueries(keyword: string): string[] {
    const locationMatch = keyword.match(/\b(Orlando|Kissimmee|Davenport|Winter Haven|Lakeland|Florida|Central Florida)\b/i);
    const location = locationMatch ? locationMatch[1] : '';
    
    // Remove quotes from queries - Firecrawl Search API handles them differently
    // Use simpler, more direct queries
    const queries = [
      // Pattern 1: Direct forum searches (most effective)
      `${keyword} forum discussion`,
      `${keyword} forum post`,
      
      // Pattern 2: Q&A sites
      `${keyword} reddit`,
      `${keyword} quora`,
    ];

    // Add location-specific queries if location found
    if (location) {
      queries.push(
        `${keyword} ${location} forum`,
        `${keyword} ${location} discussion`,
      );
    }

    return queries;
  }

  /**
   * Extract lead data from URL using Firecrawl Extract API
   * Falls back to scrape() method if Extract API fails (token limits, 503 errors, etc.)
   */
  private async extractLeadData(url: string, keyword: string): Promise<{
    success: boolean;
    leads: InsuranceLead[];
    errors: string[];
  }> {
    const errors: string[] = [];
    const leads: InsuranceLead[] = [];

    // Skip URLs that are known to fail (social media main pages, auth-required pages)
    if (this.shouldSkipUrl(url)) {
      errors.push(`Skipped ${url}: Social media/auth-required page (Extract API likely to fail)`);
      return { success: false, leads: [], errors };
    }

    try {
      // Define schema for extracting structured data
      const extractSchema = {
        type: 'object',
        properties: {
          users: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                username: { type: 'string', description: 'Username or name of the person discussing insurance' },
                email: { type: 'string', description: 'Email address if mentioned in the discussion' },
                comment: { type: 'string', description: 'The full comment or post text' },
                phone: { type: 'string', description: 'Phone number if mentioned' },
                location: { type: 'string', description: 'Location or city mentioned' },
                datePosted: { type: 'string', description: 'Date the post was made' },
              },
              required: ['username'],
            },
          },
        },
        required: ['users'],
      };

      // Try Extract API first (AI-powered, costs tokens)
      let extractResult: any = null;
      try {
        extractResult = await this.firecrawl.extract({
          url: url,
          schema: extractSchema,
          prompt: `Extract information about people discussing or searching for insurance. 
          Look for:
          - Usernames or names of people discussing insurance
          - Email addresses they share for contact
          - Phone numbers if mentioned
          - Their location or city
          - The full text of their comments/posts about insurance
          - Date when the post was made
          
          Only extract real contact information from people who are discussing insurance, not business listings or corporate pages.
          Focus on individuals who are asking questions, seeking advice, or discussing their insurance needs.`,
        }) as any;
      } catch (extractError: any) {
        // If Extract API fails (token limits, 503 errors, etc.), fall back to scrape
        const errorMsg = extractError.message || extractError.toString();
        if (errorMsg.includes('Insufficient tokens') || 
            errorMsg.includes('503') || 
            errorMsg.includes('Service Unavailable') ||
            errorMsg.includes('token')) {
          errors.push(`Extract API failed (${errorMsg.substring(0, 100)}), falling back to scrape method...`);
          return await this.extractLeadDataWithScrape(url, keyword, errors);
        }
        throw extractError; // Re-throw if it's a different error
      }

      if (!extractResult || !extractResult.data) {
        errors.push(`No data extracted from ${url}, trying scrape fallback...`);
        return await this.extractLeadDataWithScrape(url, keyword, errors);
      }

      // Process extracted users into leads
      const extractedData = extractResult.data;
      const users = extractedData.users || [];

      for (const user of users) {
        // Only create lead if email is present
        if (!user.email || !this.isValidEmail(user.email)) {
          continue;
        }

        // Skip business emails
        const businessEmailPattern = /^(info|contact|sales|hello|support|service|admin|webmaster|noreply)@/i;
        if (businessEmailPattern.test(user.email)) {
          continue;
        }

        // Skip social platform placeholder emails
        const emailDomain = user.email.split('@')[1]?.toLowerCase();
        const socialDomains = ['facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 'linkedin.com'];
        if (emailDomain && socialDomains.some(domain => emailDomain.includes(domain))) {
          continue;
        }

        // Determine intent from comment text
        const commentText = (user.comment || '').toLowerCase();
        const intentTag = this.determineIntentTag(commentText);

        const lead: InsuranceLead = {
          id: this.generateLeadId(user.email, keyword),
          name: user.username || 'Unknown',
          email: user.email.toLowerCase(),
          phone: user.phone,
          city: user.location || this.extractCityFromKeyword(keyword) || 'Central Florida',
          source: this.determineSource(url),
          sourceUrl: url,
          keyword,
          intentTag,
          dateFound: new Date().toISOString(),
          status: 'New',
        };

        leads.push(lead);
      }

      return { success: true, leads, errors };
    } catch (error: any) {
      // If Extract API completely fails, try scrape fallback
      const errorMsg = error.message || error.toString();
      if (errorMsg.includes('Insufficient tokens') || 
          errorMsg.includes('503') || 
          errorMsg.includes('Service Unavailable')) {
        errors.push(`Extract API failed: ${errorMsg.substring(0, 100)}, trying scrape fallback...`);
        return await this.extractLeadDataWithScrape(url, keyword, errors);
      }
      
      errors.push(`Extraction failed for ${url}: ${error.message}`);
      return { success: false, leads: [], errors };
    }
  }

  /**
   * Fallback: Extract lead data using scrape method (like V1, cheaper, no tokens)
   */
  private async extractLeadDataWithScrape(url: string, keyword: string, errors: string[]): Promise<{
    success: boolean;
    leads: InsuranceLead[];
    errors: string[];
  }> {
    const leads: InsuranceLead[] = [];

    try {
      // Use scrape method (like V1) - cheaper, no tokens required
      const scrapeResult = await this.testScrapeUrl(url);
      
      if (!scrapeResult.success || !scrapeResult.content) {
        errors.push(`Scrape fallback failed for ${url}`);
        return { success: false, leads: [], errors };
      }

      // Extract leads from scraped content (same method as V1)
      const extractedLeads = this.extractLeadsFromContent(scrapeResult, keyword, url);

      for (const lead of extractedLeads) {
        leads.push(lead);
      }

      return { success: leads.length > 0, leads, errors };
    } catch (error: any) {
      errors.push(`Scrape fallback failed for ${url}: ${error.message}`);
      return { success: false, leads: [], errors };
    }
  }

  /**
   * Check if URL should be skipped (known to fail with Extract API)
   */
  private shouldSkipUrl(url: string): boolean {
    const skipPatterns = [
      // Social media main pages (require auth)
      /facebook\.com\/groups\/[^/]+\/?$/,
      /reddit\.com\/r\/[^/]+\/?$/,
      /reddit\.com\/r\/[^/]+\/$/,
      // Generic pages that likely require auth
      /facebook\.com\/groups\/[^/]+\/posts\/$/,
    ];

    return skipPatterns.some(pattern => pattern.test(url));
  }

  /**
   * Extract city from keyword (helper method)
   */
  private extractCityFromKeyword(keyword: string): string | null {
    const cities = [
      'Orlando', 'Kissimmee', 'Davenport', 'Winter Haven', 'Lakeland',
      'Tampa', 'Miami', 'Jacksonville', 'Florida', 'Central Florida'
    ];

    const keywordLower = keyword.toLowerCase();
    for (const city of cities) {
      if (keywordLower.includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Harvest leads using Google Custom Search + Firecrawl scraping
   * This combines Google's search capabilities with Firecrawl's advanced scraping
   */
  async harvestWithFirecrawl(
    keywords: string[],
    googleApiKey: string,
    googleSearchEngineId: string,
    maxUrlsPerKeyword: number = 10
  ): Promise<FirecrawlHarvestResult> {
    const result: FirecrawlHarvestResult = {
      success: true,
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      totalUrlsScraped: 0,
      urlsFailed: 0,
      executionTime: 0,
    };

    const startTime = Date.now();
    const allLeads: InsuranceLead[] = [];
    const seenEmails = new Set<string>();

    try {
      for (const keyword of keywords) {
        try {
          // Step 1: Use Google Custom Search to find relevant URLs
          const searchUrls = await this.searchWithGoogle(
            keyword,
            googleApiKey,
            googleSearchEngineId,
            maxUrlsPerKeyword
          );

          if (searchUrls.length === 0) {
            result.errors.push(`No URLs found for keyword: ${keyword}`);
            continue;
          }

          // Step 2: Scrape each URL with Firecrawl
          for (const url of searchUrls.slice(0, maxUrlsPerKeyword)) {
            try {
              result.totalUrlsScraped++;
              
              const scrapeResult = await this.testScrapeUrl(url);
              
              if (!scrapeResult.success || scrapeResult.errors.length > 0) {
                result.urlsFailed++;
                result.errors.push(`Failed to scrape ${url}: ${scrapeResult.errors.join(', ')}`);
                continue;
              }

              // Step 3: Extract leads from scraped content
              const leads = this.extractLeadsFromContent(
                scrapeResult,
                keyword,
                url
              );

              for (const lead of leads) {
                // Deduplication
                if (seenEmails.has(lead.email.toLowerCase())) {
                  result.duplicatesSkipped++;
                  continue;
                }

                seenEmails.add(lead.email.toLowerCase());
                allLeads.push(lead);
                result.leadsFound++;
              }

              // Rate limiting
              await this.delay(this.rateLimitDelay);
            } catch (urlError: any) {
              result.urlsFailed++;
              result.errors.push(`Error processing ${url}: ${urlError.message}`);
            }
          }

          // Delay between keywords
          await this.delay(2000);
        } catch (keywordError: any) {
          result.errors.push(`Error processing keyword "${keyword}": ${keywordError.message}`);
        }
      }

      // Step 4: Save leads to Firestore
      // Note: If Firestore permissions aren't configured, leads are still extracted but not saved
      for (const lead of allLeads) {
        try {
          // Check for duplicates in database (skip check if it fails - continue anyway)
          let isDuplicate = false;
          try {
            isDuplicate = await this.isDuplicateLead(lead.email);
          } catch (dupCheckError: any) {
            // Skip duplicate check if it fails (might be permission issue)
            console.warn(`Could not check duplicate for ${lead.email}:`, dupCheckError.message);
          }

          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          try {
            await this.saveLead(lead);
            result.leadsAdded++;
          } catch (saveError: any) {
            // If permission denied, just warn but don't fail the entire harvest
            if (saveError.message?.includes('PERMISSION_DENIED') || saveError.message?.includes('permission denied')) {
              result.errors.push(`⚠️ Skipped saving ${lead.email}: Firestore permission denied. Leads extracted but not saved. Deploy Firestore rules to enable saving.`);
              // Continue processing other leads
              continue;
            }
            // For other errors, still log but continue
            result.errors.push(`Failed to save lead ${lead.email}: ${saveError.message}`);
          }
        } catch (leadError: any) {
          result.errors.push(`Error processing lead ${lead.email}: ${leadError.message}`);
        }
      }

      result.executionTime = Date.now() - startTime;
      // Consider harvest successful if we found leads, even if saving failed (permissions issue)
      result.success = result.leadsFound > 0 || (result.errors.length === 0 && result.leadsAdded > 0);

      // Include extracted leads in response (even if not saved) so user can see what was found
      result.extractedLeads = allLeads;

      // Add summary message if leads were found but not saved
      if (result.leadsFound > 0 && result.leadsAdded === 0) {
        result.errors.push(`ℹ️ Found ${result.leadsFound} leads but none were saved. This is likely a Firestore permissions issue. Leads are included in response for preview. Deploy updated Firestore rules to enable saving.`);
      }

      return result;
    } catch (error: any) {
      result.success = false;
      result.errors.push(`Harvest failed: ${error.message}`);
      result.executionTime = Date.now() - startTime;
      return result;
    }
  }

  /**
   * Search Google Custom Search API to find URLs
   */
  private async searchWithGoogle(
    keyword: string,
    apiKey: string,
    searchEngineId: string,
    maxResults: number = 10
  ): Promise<string[]> {
    const urls: string[] = [];
    
    try {
      // Build comprehensive search queries for forums (multiple strategies)
      // Strategy 1: Site-specific searches with email patterns
      const forumQueries = this.targetForums.slice(0, 5).map(forum => 
        `site:${forum} ${keyword} (email OR contact OR "@gmail" OR "reach me at" OR "contact me at")`
      );

      // Strategy 2: Broad search across forums (if site-specific fails)
      const broadQueries = [
        `${keyword} insurance forum email`,
        `${keyword} insurance discussion contact`,
        `"${keyword}" insurance forum "@gmail"`,
      ];

      // Execute forum-specific searches first
      for (const query of forumQueries) {
        try {
          const url = new URL('https://www.googleapis.com/customsearch/v1');
          url.searchParams.set('key', apiKey);
          url.searchParams.set('cx', searchEngineId);
          url.searchParams.set('q', query);
          url.searchParams.set('num', '10');

          const response = await fetch(url.toString());
          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error(`Google search failed for "${query}":`, response.status, errorData);
            continue;
          }

          const data = await response.json();
          if (data.items && Array.isArray(data.items)) {
            for (const item of data.items) {
              if (item.link && !urls.includes(item.link)) {
                urls.push(item.link);
              }
            }
          }

          await this.delay(500); // Rate limit between Google searches
        } catch (searchError: any) {
          console.error(`Google search error for query "${query}":`, searchError.message);
        }
      }

      // If no results from forum-specific searches, try broad searches
      if (urls.length === 0) {
        for (const query of broadQueries.slice(0, 2)) {
          try {
            const url = new URL('https://www.googleapis.com/customsearch/v1');
            url.searchParams.set('key', apiKey);
            url.searchParams.set('cx', searchEngineId);
            url.searchParams.set('q', query);
            url.searchParams.set('num', '10');

            const response = await fetch(url.toString());
            if (!response.ok) continue;

            const data = await response.json();
            if (data.items && Array.isArray(data.items)) {
              for (const item of data.items) {
                // Filter to only include our target forums
                const itemUrl = item.link || '';
                const isTargetForum = this.targetForums.some(forum => itemUrl.includes(forum));
                
                if (itemUrl && isTargetForum && !urls.includes(itemUrl)) {
                  urls.push(itemUrl);
                }
              }
            }

            await this.delay(500);
          } catch (searchError: any) {
            console.error(`Broad search error for "${query}":`, searchError.message);
          }
        }
      }
    } catch (error: any) {
      console.error('Google search error:', error.message);
    }

    return urls.slice(0, maxResults);
  }

  /**
   * Extract emails from content using comprehensive patterns
   */
  private extractEmails(content: string): string[] {
    const emails: string[] = [];
    
    // Primary pattern with word boundaries
    const primaryPattern = /\b[\w.-]+?@[\w.-]+\.[A-Za-z]{2,}\b/g;
    const matches = content.matchAll(primaryPattern);
    
    for (const match of matches) {
      const email = match[0].toLowerCase().trim();
      
      // Validate email
      if (this.isValidEmail(email) && !emails.includes(email)) {
        emails.push(email);
      }
    }

    return emails;
  }

  /**
   * Extract name from content
   */
  private extractName(content: string, fallbackTitle: string): string | null {
    // Try multiple patterns
    const namePatterns = [
      /(?:contact|email|reach|call|from|posted by|author)[\s:]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /(?:name|user|member)[\s:]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/m, // Start of line with capitalized name
    ];

    for (const pattern of namePatterns) {
      const match = content.match(pattern);
      if (match && match[1]) {
        const name = match[1].trim();
        // Validate it's not too long (probably not a name if > 50 chars)
        if (name.length > 3 && name.length < 50 && !name.includes('@')) {
          return name;
        }
      }
    }

    // Try extracting from title
    if (fallbackTitle) {
      const titleMatch = fallbackTitle.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/);
      if (titleMatch && titleMatch[1]) {
        return titleMatch[1].trim();
      }
    }

    return null;
  }

  /**
   * Extract phone number from content
   */
  private extractPhone(content: string): string | null {
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\+\d{1,2}\s?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
    ];

    for (const pattern of phonePatterns) {
      const matches = content.matchAll(pattern);
      for (const match of matches) {
        const phone = match[1].trim();
        // Basic validation - should be 10+ digits
        const digits = phone.replace(/\D/g, '');
        if (digits.length >= 10 && digits.length <= 15) {
          return phone;
        }
      }
    }

    return null;
  }

  /**
   * Extract city/location from content
   */
  private extractCity(content: string): string | null {
    const cities = [
      'Orlando', 'Kissimmee', 'Davenport', 'Winter Haven', 'Lakeland',
      'Tampa', 'Miami', 'Jacksonville', 'Florida', 'Central Florida'
    ];

    const contentLower = content.toLowerCase();
    
    for (const city of cities) {
      if (contentLower.includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Extract leads from scraped content
   */
  private extractLeadsFromContent(
    scrapeResult: FirecrawlTestResult,
    keyword: string,
    sourceUrl: string
  ): InsuranceLead[] {
    const leads: InsuranceLead[] = [];

    // Use emails found in content
    for (const email of scrapeResult.emails) {
      // Skip business/placeholder emails
      if (!this.isValidEmail(email)) continue;
      
      const businessEmailPattern = /^(info|contact|sales|hello|support|service|admin|webmaster|noreply)@/i;
      if (businessEmailPattern.test(email)) continue;

      // Skip social platform domains
      const emailDomain = email.split('@')[1]?.toLowerCase();
      const socialDomains = ['facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 'linkedin.com'];
      if (emailDomain && socialDomains.some(domain => emailDomain.includes(domain))) {
        continue;
      }

      // Determine intent tag from content
      const contentLower = scrapeResult.content?.toLowerCase() || '';
      const intentTag = this.determineIntentTag(contentLower);

      const lead: InsuranceLead = {
        id: this.generateLeadId(email, keyword),
        name: scrapeResult.name || 'Unknown',
        email,
        phone: scrapeResult.phone,
        city: scrapeResult.city || 'Central Florida',
        source: this.determineSource(sourceUrl),
        sourceUrl,
        keyword,
        intentTag,
        dateFound: new Date().toISOString(),
        status: 'New',
      };

      leads.push(lead);
    }

    return leads;
  }

  /**
   * Determine intent tag from content
   */
  private determineIntentTag(content: string): string {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('need') || lowerContent.includes('looking for') || lowerContent.includes('want to buy')) {
      return 'high intent';
    }
    if (lowerContent.includes('quote') || lowerContent.includes('compare') || lowerContent.includes('shopping')) {
      return 'comparing options';
    }
    if (lowerContent.includes('question') || lowerContent.includes('help') || lowerContent.includes('advice')) {
      return 'seeking information';
    }
    
    return 'general interest';
  }

  /**
   * Determine source from URL
   */
  private determineSource(url: string): string {
    if (url.includes('reddit.com')) return 'Reddit';
    if (url.includes('quora.com')) return 'Quora';
    if (url.includes('facebook.com')) return 'Facebook';
    if (url.includes('insuredforum.com')) return 'Insured Forum';
    if (url.includes('insurance-forums.com')) return 'Insurance Forums';
    if (url.includes('myfico.com')) return 'MyFICO';
    if (url.includes('creditboards.com')) return 'CreditBoards';
    if (url.includes('city-data.com')) return 'City-Data';
    if (url.includes('bogleheads.org')) return 'Bogleheads';
    return 'Web Search';
  }

  /**
   * Generate unique lead ID
   */
  private generateLeadId(email: string, keyword: string): string {
    const cleanEmail = email.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30);
    const timestamp = Date.now();
    return `${cleanEmail}_${cleanKeyword}_${timestamp}`;
  }

  /**
   * Validate email
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return false;
    
    // Reject invalid domains
    const invalidDomains = ['example.com', 'placeholder', 'test.com', 'sample.com'];
    if (invalidDomains.some(domain => email.includes(domain))) return false;
    
    // Reject social platform domains
    const socialPlatformDomains = [
      'facebook.com', 'reddit.com', 'quora.com', 'twitter.com',
      'linkedin.com', 'instagram.com', 'pinterest.com'
    ];
    const emailDomain = email.split('@')[1]?.toLowerCase();
    if (emailDomain && socialPlatformDomains.some(domain => 
      emailDomain === domain || emailDomain.startsWith(domain.replace('.com', ''))
    )) {
      return false;
    }
    
    return true;
  }

  /**
   * Check if lead is duplicate (by email)
   */
  private async isDuplicateLead(email: string): Promise<boolean> {
    try {
      const { db } = await import('@/firebase/config');
      const { collection, query, where, getDocs } = await import('firebase/firestore');
      
      const leadsRef = collection(db, 'insuranceLeads');
      const q = query(leadsRef, where('email', '==', email.toLowerCase()));
      const snapshot = await getDocs(q);
      
      return !snapshot.empty;
    } catch (error: any) {
      console.error('Error checking duplicate:', error.message);
      return false; // If check fails, allow saving (better than losing leads)
    }
  }

  /**
   * Save lead to Firestore
   */
  private async saveLead(lead: InsuranceLead): Promise<void> {
    try {
      const { db } = await import('@/firebase/config');
      const { collection, doc, setDoc } = await import('firebase/firestore');
      
      const leadsRef = collection(db, 'insuranceLeads');
      await setDoc(doc(leadsRef, lead.id), lead);
    } catch (error: any) {
      console.error('Error saving lead:', error.message);
      throw error;
    }
  }

  /**
   * Delay helper for rate limiting
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

