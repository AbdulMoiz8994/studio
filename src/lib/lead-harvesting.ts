/**
 * @fileOverview Lead harvesting system using Google Custom Search API.
 * 
 * Harvests publicly available leads from web searches using generated keywords.
 * Extracts contact information and stores in Firestore.
 */

import { collection, addDoc, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';
import type { InsuranceLead } from '@/lib/types';

interface GoogleSearchResult {
  title: string;
  link: string;
  snippet: string;
  displayLink: string;
}

interface GoogleSearchResponse {
  items?: GoogleSearchResult[];
  searchInformation: {
    totalResults: string;
  };
}

export interface LeadHarvestResult {
  leadsFound: number;
  leadsAdded: number;
  duplicatesSkipped: number;
  errors: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}

export interface TestExtractionResult {
  rawResponse: any;
  extractedLeads: InsuranceLead[];
  parseAttempts: number;
  errors: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}

export class LeadHarvester {
  private apiKey: string;
  private searchEngineId: string;
  private rateLimitDelay: number = 1000; // 1 second between requests

  // Platforms to search for individual users (forums, social media)
  private individualPlatforms = [
    { domain: 'reddit.com', name: 'Reddit' },
    { domain: 'quora.com', name: 'Quora' },
    { domain: 'facebook.com', name: 'Facebook' },
    { domain: 'twitter.com', name: 'Twitter' },
    { domain: 'linkedin.com', name: 'LinkedIn' },
    { domain: 'yahoo.com', name: 'Yahoo Answers' }, // Yahoo Answers archive
    { domain: 'answers.yahoo.com', name: 'Yahoo Answers' }
  ];

  // Reddit subreddits to target for insurance leads
  private redditSubreddits = [
    'r/Insurance',
    'r/personalfinance',
    'r/lifeinsurance',
    'r/FinancialPlanning',
    'r/FinancialIndependence',
    'r/AskReddit', // People ask insurance questions here
    'r/orlando', // Local Central Florida subreddit
    'r/florida'
  ];

  // Forums and discussion boards to search (where people discuss insurance and share contact info)
  private forumPlatforms = [
    // Insurance-specific forums (consumer-focused)
    { domain: 'insuredforum.com', name: 'Insured Forum' }, // Consumer insurance discussions, reviews
    { domain: 'insurance-forums.com', name: 'Insurance Forums' }, // Professional and consumer discussions
    { domain: 'insurance.forum', name: 'Insurance Forum' }, // General insurance forum
    { domain: 'healthinsurance.forum', name: 'Health Insurance Forum' }, // Health insurance discussions
    
    // Finance and personal finance forums (where people discuss insurance)
    { domain: 'myfico.com', name: 'MyFICO Forums' }, // Credit and financial discussions, often includes insurance
    { domain: 'creditboards.com', name: 'CreditBoards' }, // Financial discussions
    
    // Local and community forums
    { domain: 'city-data.com', name: 'City-Data Forums' }, // Local community discussions, insurance questions
    { domain: 'insurancejournal.com', name: 'Insurance Journal' }, // Insurance industry forum
    { domain: 'topix.com', name: 'Topix Forums' }, // Community discussions
    { domain: 'yelp.com', name: 'Yelp Discussions' }, // Reviews sometimes have contact info
    
    // Additional consumer finance platforms
    { domain: 'walletpop.com', name: 'WalletPop' }, // Personal finance discussions
    { domain: 'bogleheads.org', name: 'Bogleheads Forum' }, // Financial planning discussions (includes insurance)
  ];

  constructor(apiKey: string, searchEngineId: string) {
    this.apiKey = apiKey;
    this.searchEngineId = searchEngineId;
  }

  /**
   * Harvest leads using a batch of keywords (SMART VERSION - targets platforms)
   */
  async harvestLeads(keywords: string[]): Promise<LeadHarvestResult> {
    const result: LeadHarvestResult = {
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      quotaUsed: 0,
      quotaRemaining: 100
    };

    // PRIORITIZE: Only use top 10-15 high-intent keywords
    // Each keyword will be searched across multiple platforms
    const prioritizedKeywords = this.prioritizeKeywords(keywords).slice(0, 15);
    
    console.log(`Processing ${prioritizedKeywords.length} prioritized keywords across ${this.individualPlatforms.length} platforms`);

    // Process keywords one at a time, searching multiple platforms per keyword
    for (const keyword of prioritizedKeywords) {
      try {
        // Check quota before each batch of searches
        if (result.quotaUsed && result.quotaUsed >= 90) {
          result.errors.push(`Quota limit approaching. Stopping at ${result.quotaUsed}/100 searches.`);
          break;
        }

        // Enhanced search strategy:
        // 1. Reddit subreddit-specific searches (better targeting)
        // 2. Forum searches
        // 3. General platform searches

        // 1. Reddit subreddit searches (DISABLED - Reddit requires auth, doesn't expose emails)
        // Reddit is skipped in production harvest - keeping code for testing only
        /*
        if (result.quotaUsed && result.quotaUsed < 90) {
          try {
            const redditResults = await this.searchRedditSubreddits(keyword);
            const redditLeads = await this.extractLeadsEnhanced(redditResults, keyword, result.errors);
            
            result.leadsFound += redditLeads.length;
            result.quotaUsed = (result.quotaUsed || 0) + 1;
            result.quotaRemaining = 100 - result.quotaUsed;

            for (const lead of redditLeads) {
              const isDuplicate = await this.isDuplicateLead(lead.email);
              if (isDuplicate) {
                result.duplicatesSkipped++;
                continue;
              }

              await this.saveLead(lead);
              result.leadsAdded++;
            }
          } catch (redditError: any) {
            result.errors.push(`Reddit search for "${keyword}": ${redditError.message || redditError}`);
          }
        }
        */

        // 2. Forum searches (FOCUS: These are publicly accessible and users share real emails)
        if (result.quotaUsed && result.quotaUsed < 90) {
          try {
            const forumResults = await this.searchForums(keyword);
            const forumLeads = await this.extractLeadsEnhanced(forumResults, keyword, result.errors);
            
            result.leadsFound += forumLeads.length;
            result.quotaUsed = (result.quotaUsed || 0) + 1;
            result.quotaRemaining = 100 - result.quotaUsed;

            for (const lead of forumLeads) {
              const isDuplicate = await this.isDuplicateLead(lead.email);
              if (isDuplicate) {
                result.duplicatesSkipped++;
                continue;
              }

              await this.saveLead(lead);
              result.leadsAdded++;
            }
          } catch (forumError: any) {
            result.errors.push(`Forum search for "${keyword}": ${forumError.message || forumError}`);
          }
        }

        // 3. General platform searches (DISABLED: Social platforms waste quota - they require auth and don't expose emails)
        // Social platforms (Facebook, Reddit, Quora, Twitter, LinkedIn) are skipped because:
        // - They require authentication to view full content
        // - They don't expose user emails in search snippets
        // - Scraping fails due to login requirements
        // - Even if we find emails, they're placeholders (@facebook.com, @reddit.com)
        // Instead, we focus on forums which are publicly accessible and users share real emails
        
        // OPTIONAL: Uncomment below if you want to try social platforms (low success rate)
        /*
        const platformsToSearch = [
          this.individualPlatforms.find(p => p.domain === 'quora.com'),
          this.individualPlatforms.find(p => p.domain === 'facebook.com'),
          ...this.individualPlatforms.filter(p => p.domain !== 'reddit.com' && 
                                                    p.domain !== 'quora.com' && 
                                                    p.domain !== 'facebook.com')
        ].filter(Boolean) as Array<{ domain: string; name: string }>;

        for (const platform of platformsToSearch) {
          // Check quota before each platform search
          if (result.quotaUsed && result.quotaUsed >= 95) {
            result.errors.push(`Quota limit approaching. Stopping platform searches.`);
            break;
          }

          try {
            const searchResults = await this.searchKeywordOnPlatform(keyword, platform.domain);
            const leads = await this.extractLeadsEnhanced(searchResults, keyword, result.errors);
        
        result.leadsFound += leads.length;
        result.quotaUsed = (result.quotaUsed || 0) + 1;
        result.quotaRemaining = 100 - result.quotaUsed;

        for (const lead of leads) {
          const isDuplicate = await this.isDuplicateLead(lead.email);
          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          await this.saveLead(lead);
          result.leadsAdded++;
        }

            // Small delay between platform searches
        await this.delay(500);
          } catch (platformError: any) {
            // Log platform-specific errors but continue
            result.errors.push(`Platform ${platform.name} for "${keyword}": ${platformError.message || platformError}`);
          }
        }
        */

        // Delay between keyword batches
        await this.delay(1000);
      } catch (error: any) {
        // Handle quota exceeded gracefully
        if (error.message?.includes('429') || error.message?.includes('quota')) {
          result.errors.push(`Quota exceeded at keyword "${keyword}". Used ${result.quotaUsed || 0} searches.`);
          result.quotaUsed = 100;
          result.quotaRemaining = 0;
          break;
        }
        result.errors.push(`Keyword "${keyword}": ${error.message || error}`);
      }
    }

    return result;
  }

  /**
   * Prioritize keywords by intent (high-intent first)
   */
  private prioritizeKeywords(keywords: string[]): string[] {
    // High-intent keywords (people actively searching)
    const highIntentPatterns = [
      'quote', 'price', 'cost', 'rate', 'affordable', 'cheap', 
      'get', 'buy', 'purchase', 'apply', 'coverage now'
    ];

    // Medium-intent keywords
    const mediumIntentPatterns = [
      'agent', 'broker', 'company', 'compare', 'options', 'plans'
    ];

    const highIntent: string[] = [];
    const mediumIntent: string[] = [];
    const lowIntent: string[] = [];

    for (const keyword of keywords) {
      const keywordLower = keyword.toLowerCase();
      if (highIntentPatterns.some(pattern => keywordLower.includes(pattern))) {
        highIntent.push(keyword);
      } else if (mediumIntentPatterns.some(pattern => keywordLower.includes(pattern))) {
        mediumIntent.push(keyword);
      } else {
        lowIntent.push(keyword);
      }
    }

    // Return: high intent first, then medium, then low
    return [...highIntent, ...mediumIntent, ...lowIntent];
  }

  /**
   * Extract leads with enhanced parsing (async version)
   * Now includes page scraping for platforms where emails might be in full content
   */
  private async extractLeadsEnhanced(
    results: GoogleSearchResult[], 
    keyword: string,
    errors?: string[] // Optional errors array for detailed reporting
  ): Promise<InsuranceLead[]> {
    const leads: InsuranceLead[] = [];

    // Sort results to prioritize individual-looking results first
    // This ensures we process individual leads before business listings
    const sortedResults = [...results].sort((a, b) => {
      const aIsIndividual = this.looksLikeIndividual(a.title, a.snippet, a.link);
      const bIsIndividual = this.looksLikeIndividual(b.title, b.snippet, b.link);
      const aIsBusiness = this.isBusinessListing(a.title, a.snippet, a.displayLink);
      const bIsBusiness = this.isBusinessListing(b.title, b.snippet, b.displayLink);
      
      // Prioritize individuals over businesses
      if (aIsIndividual && !bIsIndividual) return -1;
      if (!aIsIndividual && bIsIndividual) return 1;
      if (!aIsBusiness && bIsBusiness) return -1;
      if (aIsBusiness && !bIsBusiness) return 1;
      
      return 0;
    });

    for (const result of sortedResults) {
      try {
        // Try enhanced extraction with page scraping
        const lead = await this.extractLeadWithPageScraping(result, keyword, errors);
        if (lead) {
          leads.push(lead);
          continue;
        }

        // Fallback to original parsing method
        const fallbackLead = await this.parseLeadEnhanced(result, keyword);
        if (fallbackLead) {
          leads.push(fallbackLead);
        }
      } catch (err: any) {
        // Continue with other results if one fails
        const errorMsg = `Failed to parse result from ${result.link}: ${err.message}`;
        console.error(errorMsg);
        if (errors) {
          errors.push(errorMsg);
        }
      }
    }

    return leads;
  }

  /**
   * Process a batch of keywords (legacy method - kept for backward compatibility)
   * New harvestLeads method doesn't use this anymore
   */
  private async processBatch(keywords: string[]): Promise<LeadHarvestResult> {
    const result: LeadHarvestResult = {
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: []
    };

    for (const keyword of keywords) {
      try {
        const searchResults = await this.searchKeyword(keyword);
        const leads = this.extractLeadsFromResults(searchResults, keyword);
        
        result.leadsFound += leads.length;

        for (const lead of leads) {
          const isDuplicate = await this.isDuplicateLead(lead.email);
          if (isDuplicate) {
            result.duplicatesSkipped++;
            continue;
          }

          await this.saveLead(lead);
          result.leadsAdded++;
        }

        // Small delay between keyword searches
        await this.delay(200);
      } catch (error: any) {
        result.errors.push(`Keyword "${keyword}": ${error.message || error}`);
      }
    }

    return result;
  }

  /**
   * Search for a keyword on a specific platform (Reddit, Quora, etc.)
   */
  private async searchKeywordOnPlatform(keyword: string, siteDomain: string): Promise<GoogleSearchResult[]> {
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', this.apiKey);
    url.searchParams.set('cx', this.searchEngineId);
    url.searchParams.set('q', keyword);
    url.searchParams.set('siteSearch', siteDomain); // Restrict to specific platform
    url.searchParams.set('num', '10'); // Max results per query

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      let errorMessage = `Search API error: ${response.status} ${response.statusText}`;
      
      if (response.status === 403) {
        errorMessage += '. This usually means: 1) Custom Search API is not enabled, 2) API key is invalid, or 3) API key has restrictions. Check Google Cloud Console.';
      } else if (response.status === 400) {
        errorMessage += '. This usually means the Search Engine ID is invalid. Check your GOOGLE_SEARCH_ENGINE_ID.';
      } else if (response.status === 429) {
        errorMessage += '. Quota exceeded. Daily limit of 100 queries reached.';
      }
      
      throw new Error(errorMessage);
    }

    const data: GoogleSearchResponse = await response.json();
    return data.items || [];
  }

  /**
   * Enhanced Reddit search - targets specific subreddits with email-focused Google dorks
   * NOTE: Reddit searches are DISABLED in harvest flow - they require auth and don't expose emails
   * This method is kept for testing purposes only
   */
  private async searchRedditSubreddits(keyword: string): Promise<GoogleSearchResult[]> {
    const allResults: GoogleSearchResult[] = [];
    
    // Extract location from keyword if present
    const locationMatch = keyword.match(/\b(Orlando|Kissimmee|Davenport|Winter Haven|Lakeland|Florida|Central Florida)\b/i);
    const location = locationMatch ? locationMatch[1] : '';
    
    // Search each subreddit individually with email-specific patterns
    for (const subreddit of this.redditSubreddits.slice(0, 5)) { // Limit to top 5 to save quota
      try {
        // Use targeted Google dorks for Reddit searches
        const emailSearchQueries = [
          // Pattern 1: Direct email mentions
          `site:reddit.com ${subreddit} ${keyword} ("@gmail.com" OR "@yahoo.com" OR "reach me at" OR "contact me at")`,
          // Pattern 2: Title-based search
          `site:reddit.com ${subreddit} intitle:insurance email ${location ? location : ''}`,
          // Pattern 3: Contact phrases
          `site:reddit.com ${subreddit} "${keyword}" ("email me" OR "PM me" OR "contact")`,
        ];
        
        // Execute top 2 queries per subreddit
        for (const searchQuery of emailSearchQueries.slice(0, 2)) {
          try {
            const results = await this.searchKeywordRaw(searchQuery);
            if (results.items) {
              allResults.push(...results.items);
            }
            await this.delay(300);
          } catch (queryError: any) {
            console.error(`Reddit query failed for ${subreddit}: ${queryError.message}`);
          }
        }
        
        // Small delay between subreddit searches
        await this.delay(300);
      } catch (error: any) {
        // Continue with other subreddits if one fails
        console.error(`Failed to search ${subreddit}:`, error.message);
      }
    }
    
    return allResults;
  }

  /**
   * Search forums for insurance-related discussions using targeted Google dorks
   * Uses email-specific search patterns to find posts where users share contact info
   */
  private async searchForums(keyword: string): Promise<GoogleSearchResult[]> {
    const allResults: GoogleSearchResult[] = [];
    
    // Extract location from keyword if present (e.g., "Orlando", "Kissimmee", "Florida")
    const locationMatch = keyword.match(/\b(Orlando|Kissimmee|Davenport|Winter Haven|Lakeland|Florida|Central Florida)\b/i);
    const location = locationMatch ? locationMatch[1] : '';
    
    // Enhanced email search patterns based on Google dorks best practices
    const emailSearchPatterns = [
      // Pattern 1: Direct email mentions in forum posts
      `"insurance forum" email "@gmail.com" ${location ? location : ''}`,
      // Pattern 2: Contact phrases
      `"reach me at" insurance forum ${location ? location : ''}`,
      `"contact me at" insurance ${location ? location : ''}`,
      `"email me" insurance ${location ? location : ''}`,
      // Pattern 3: Forum-specific searches with intitle
      `intitle:insurance intitle:forum email ${location ? location : ''}`,
      // Pattern 4: Site-specific with email patterns
      `${keyword} email OR contact OR "@gmail" OR "@yahoo" OR "@hotmail"`,
    ];
    
    // Search each forum with multiple targeted patterns
    for (const forum of this.forumPlatforms.slice(0, 5)) { // Increase to top 5 forums
      try {
        // Use site: operator for targeted forum search
        const forumQueries = [
          // Query 1: Site-specific with email keywords
          `site:${forum.domain} ${keyword} (email OR contact OR "@gmail" OR "reach me at" OR "contact me at")`,
          // Query 2: Forum title + email patterns
          `site:${forum.domain} intitle:insurance email ${location ? location : ''}`,
          // Query 3: Direct email mentions
          `site:${forum.domain} "${keyword}" "@gmail.com" OR "@yahoo.com"`,
        ];
        
        // Execute top 2 queries per forum (balance between coverage and quota)
        for (const query of forumQueries.slice(0, 2)) {
          try {
            const results = await this.searchKeywordOnPlatform(query, forum.domain);
            allResults.push(...results);
            
            // Rate limiting between queries
            await this.delay(300);
          } catch (queryError: any) {
            // Continue with next query if one fails
            console.error(`Query failed for ${forum.name}: ${queryError.message}`);
          }
        }
        
        await this.delay(500); // Delay between forums
      } catch (error: any) {
        console.error(`Failed to search ${forum.name}:`, error.message);
      }
    }
    
    // Also search general email patterns across all forums (broader search)
    try {
      const broadQuery = `"insurance forum" (email "@gmail.com" OR "reach me at" OR "contact me at") ${location ? location : keyword}`;
      const broadResults = await this.searchKeywordRaw(broadQuery);
      if (broadResults.items) {
        // Filter to only include forum domains we're interested in
        const forumDomains = this.forumPlatforms.map(f => f.domain);
        const filteredResults = broadResults.items.filter(item => 
          forumDomains.some(domain => item.link.includes(domain) || item.displayLink.includes(domain))
        );
        allResults.push(...filteredResults);
      }
    } catch (error: any) {
      console.error(`Broad forum search failed:`, error.message);
    }
    
    return allResults;
  }

  /**
   * Scrape full page content to extract emails from HTML
   * Uses server-side fetching (Next.js API routes)
   */
  private async scrapePageContent(url: string): Promise<string | null> {
    try {
      // Add user agent to avoid blocking
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        // Add timeout
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (!response.ok) {
        return null;
      }

      const html = await response.text();
      return html;
    } catch (error: any) {
      // Handle timeout, network errors, etc.
      console.error(`Failed to scrape ${url}:`, error.message);
      return null;
    }
  }

  /**
   * Extract emails from full HTML content (more comprehensive than snippet parsing)
   * Uses enhanced regex patterns based on industry best practices
   */
  private extractEmailsFromHTML(html: string): string[] {
    const emails: string[] = [];
    
    // Primary email pattern (word boundaries for better accuracy)
    // Pattern: \b[\w.-]+?@[\w.-]+\.[A-Za-z]{2,}\b
    // This matches: word.word@domain.com (with word boundaries)
    const primaryPattern = /\b[\w.-]+?@[\w.-]+\.[A-Za-z]{2,}\b/g;
    
    // Enhanced email patterns for HTML content
    const emailPatterns = [
      // Pattern 1: Standard email with word boundaries (most accurate)
      primaryPattern,
      // Pattern 2: Obfuscated formats [at] and [dot]
      /([a-zA-Z0-9._%+-]+\[at\][a-zA-Z0-9.-]+\[dot\][a-zA-Z]{2,})/g,
      // Pattern 3: Text obfuscated (space-separated)
      /([a-zA-Z0-9._%+-]+\s+at\s+[a-zA-Z0-9.-]+\s+dot\s+[a-zA-Z]{2,})/g,
      // Pattern 4: Standard email (fallback for edge cases)
      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g,
    ];

    for (const pattern of emailPatterns) {
      const matches = html.matchAll(pattern);
      for (const match of matches) {
        let email = match[1] || match[0]; // Support both capturing groups and full matches
        // Clean up obfuscated emails
        email = email
          .replace(/\[at\]/gi, '@')
          .replace(/\[dot\]/gi, '.')
          .replace(/\s+at\s+/gi, '@')
          .replace(/\s+dot\s+/gi, '.')
          .trim()
          .toLowerCase(); // Normalize to lowercase
        
        // Validate and deduplicate (using Set for O(1) lookup)
        if (this.isValidEmail(email) && !emails.includes(email)) {
          emails.push(email);
        }
      }
    }

    return emails;
  }

  /**
   * Enhanced extraction with page scraping fallback
   * If snippet doesn't contain email, try scraping the full page
   */
  private async extractLeadWithPageScraping(
    result: GoogleSearchResult, 
    keyword: string,
    errors?: string[] // Optional error array for test reporting
  ): Promise<InsuranceLead | null> {
    // First try quick snippet extraction (faster, no API cost)
    const quickExtract = this.parseFromSnippet(result.title, result.snippet, result.link, result.displayLink, keyword);
    if (quickExtract && quickExtract.email) {
      return quickExtract;
    }

    // If no email in snippet, scrape the full page (for forums/platforms where emails might be in full content)
    const platformsForScraping = [
      // Forums (most likely to have publicly accessible content with emails)
      'insuredforum.com', 'insurance-forums.com', 'insurance.forum', 'healthinsurance.forum',
      'myfico.com', 'creditboards.com', 'city-data.com', 'insurancejournal.com', 
      'topix.com', 'bogleheads.org',
      // Social platforms (may require auth, but worth trying)
      'reddit.com', 'quora.com', 'facebook.com'
    ];
    const shouldScrape = platformsForScraping.some(platform => 
      result.link.includes(platform) || result.displayLink.includes(platform)
    );

    if (shouldScrape) {
      try {
        const html = await this.scrapePageContent(result.link);
        
        if (!html) {
          // Many social platforms (Facebook, Reddit) require authentication to view full content
          // This is expected - we can only scrape publicly accessible pages
          if (errors && (result.link.includes('facebook.com') || result.link.includes('reddit.com'))) {
            // Don't add error for expected auth-required platforms
          } else if (errors) {
            errors.push(`Could not scrape ${result.displayLink} - may require authentication or is blocked`);
          }
          return null;
        }

        // Check if we got a login/blocked page instead of actual content
        const isBlockedPage = html.includes('login') && (html.includes('facebook.com') || html.includes('reddit.com')) ||
                              html.includes('Access Denied') ||
                              html.includes('403') ||
                              html.length < 1000; // Very short pages are likely redirects/blocks

        if (isBlockedPage) {
          if (errors) {
            errors.push(`${result.displayLink} requires authentication - cannot scrape protected content`);
          }
          return null;
        }

        const emails = this.extractEmailsFromHTML(html);
        
        // Log scraping results for debugging
        if (errors && emails.length === 0) {
          errors.push(`Scraped ${result.displayLink} but found no emails in content (${html.length} chars)`);
        }
        
        // Use first valid email found
        for (const email of emails) {
          // Reject business emails and placeholders
          if (!this.isValidEmail(email)) continue;
          
          const businessEmailPattern = /^(info|contact|sales|hello|support|service|admin|webmaster|noreply)@/i;
          if (businessEmailPattern.test(email)) continue;
          
          // Check domain
          const emailDomain = email.split('@')[1]?.toLowerCase();
          if (emailDomain && (emailDomain.includes('facebook') || emailDomain.includes('reddit') || 
                              emailDomain.includes('quora'))) continue;

          // Found a valid email! Create lead
          const name = this.extractNameFromContent(html, result.title) || 'Unknown';
          const phone = this.extractPhoneFromContent(html);
          const htmlLower = html.toLowerCase();
          const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(htmlLower);
          const intentTag = this.determineIntentTag(htmlLower);

          return {
            id: this.generateLeadId(email, keyword),
            name,
            email,
            phone,
            city: city || 'Central Florida',
            source: this.determineSource(result.displayLink),
            sourceUrl: result.link,
            keyword,
            intentTag,
            dateFound: new Date().toISOString(),
            status: 'New'
          };
        }

        // Rate limit delay after scraping
        await this.delay(1000);
      } catch (error: any) {
        const errorMsg = `Failed to scrape page ${result.link}: ${error.message}`;
        console.error(errorMsg);
        if (errors) {
          errors.push(errorMsg);
        }
      }
    }

    return null;
  }

  /**
   * Extract name from HTML content
   */
  private extractNameFromContent(html: string, fallbackTitle: string): string | null {
    // Try to find name patterns in HTML
    const namePatterns = [
      /(?:contact|email|reach)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i,
      /(?:from|by|posted by)\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/i,
      /<author[^>]*>([A-Z][a-z]+\s+[A-Z][a-z]+)<\/author>/i,
      /username[^>]*>([A-Z][a-z]+\s+[A-Z][a-z]+)</i,
    ];

    for (const pattern of namePatterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        const name = match[1].trim();
        // Reject if it looks like a business name
        if (!name.toLowerCase().includes('insurance') && 
            !name.toLowerCase().includes('agency') &&
            !name.toLowerCase().includes('company')) {
          return name;
        }
      }
    }

    // Fallback to title if it looks like a personal name
    const titleNameMatch = fallbackTitle.match(/^([A-Z][a-z]+\s+[A-Z][a-z]+)/);
    if (titleNameMatch && !fallbackTitle.toLowerCase().includes('insurance')) {
      return titleNameMatch[1];
    }

    return null;
  }

  /**
   * Extract phone from HTML content
   */
  private extractPhoneFromContent(html: string): string | undefined {
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\+\d{1,2}\s?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
    ];

    for (const pattern of phonePatterns) {
      const match = html.match(pattern);
      if (match) {
        return match[0].trim();
      }
    }

    return undefined;
  }

  /**
   * Search for a single keyword using Google Custom Search API (general search - deprecated in favor of platform-specific)
   * Returns full response for testing/debugging
   */
  async searchKeywordRaw(keyword: string, siteDomain?: string): Promise<{ response: GoogleSearchResponse; items: GoogleSearchResult[] }> {
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', this.apiKey);
    url.searchParams.set('cx', this.searchEngineId);
    url.searchParams.set('q', keyword);
    
    // If siteDomain provided, restrict search to that platform
    if (siteDomain) {
      url.searchParams.set('siteSearch', siteDomain);
    }
    
    url.searchParams.set('num', '10'); // Max results per query

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      let errorMessage = `Search API error: ${response.status} ${response.statusText}`;
      
      if (response.status === 403) {
        errorMessage += '. This usually means: 1) Custom Search API is not enabled, 2) API key is invalid, or 3) API key has restrictions. Check Google Cloud Console.';
      } else if (response.status === 400) {
        errorMessage += '. This usually means the Search Engine ID is invalid. Check your GOOGLE_SEARCH_ENGINE_ID.';
      } else if (response.status === 429) {
        errorMessage += '. Quota exceeded. Daily limit of 100 queries reached.';
      }
      
      throw new Error(errorMessage);
    }

    const data: GoogleSearchResponse = await response.json();
    return { response: data, items: data.items || [] };
  }

  /**
   * Search for a single keyword using Google Custom Search API (general search - deprecated)
   */
  private async searchKeyword(keyword: string): Promise<GoogleSearchResult[]> {
    const result = await this.searchKeywordRaw(keyword);
    return result.items;
  }

  /**
   * Test search and extraction with detailed output
   * Now includes Reddit subreddit searches, forum searches, and page scraping
   */
  async testSearchAndExtract(keyword: string): Promise<TestExtractionResult> {
    const errors: string[] = [];
    let rawResponse: any = null;
    let extractedLeads: InsuranceLead[] = [];
    let parseAttempts = 0;
    let quotaUsed = 0;

    try {
      const allItems: GoogleSearchResult[] = [];
      const platformResponses: any[] = [];

      // 1. Enhanced Reddit subreddit searches
      try {
        const redditResults = await this.searchRedditSubreddits(keyword);
        if (redditResults.length > 0) {
          allItems.push(...redditResults);
          quotaUsed++;
          platformResponses.push({
            platform: 'Reddit Subreddits',
            count: redditResults.length
          });
        }
      } catch (redditError: any) {
        errors.push(`Reddit subreddit search: ${redditError.message}`);
      }

      // 2. Forum searches
      try {
        const forumResults = await this.searchForums(keyword);
        if (forumResults.length > 0) {
          allItems.push(...forumResults);
          quotaUsed++;
          platformResponses.push({
            platform: 'Forums',
            count: forumResults.length
          });
        }
      } catch (forumError: any) {
        errors.push(`Forum search: ${forumError.message}`);
      }

      // 3. General platform searches (Reddit, Quora, Facebook)
      const platformsToSearch = [
        { domain: 'reddit.com', name: 'Reddit' },
        { domain: 'quora.com', name: 'Quora' },
        { domain: 'facebook.com', name: 'Facebook' },
      ];

      for (const platform of platformsToSearch) {
        try {
          const searchResult = await this.searchKeywordRaw(keyword, platform.domain);
          platformResponses.push({
            platform: platform.name,
            response: searchResult.response
          });
          
          if (searchResult.items && searchResult.items.length > 0) {
            allItems.push(...searchResult.items);
            quotaUsed++;
          }

          // Use first platform's response as the main rawResponse for UI
          if (!rawResponse && searchResult.response) {
            rawResponse = {
              ...searchResult.response,
              platform: platform.name,
              allPlatforms: platformResponses,
              searchStrategy: 'Enhanced (Reddit subreddits + Forums + Platforms)'
            };
          }
        } catch (platformError: any) {
          errors.push(`${platform.name}: ${platformError.message}`);
        }
      }

      // If no platform-specific results, do a general search as fallback
      if (allItems.length === 0) {
      const searchResult = await this.searchKeywordRaw(keyword);
      rawResponse = searchResult.response;
        allItems.push(...(searchResult.items || []));
        quotaUsed++;
      }

      parseAttempts = allItems.length;

      // Try enhanced extraction with page scraping for each result
      for (const item of allItems) {
        try {
          // Use enhanced extraction with page scraping (pass errors array for detailed reporting)
          const lead = await this.extractLeadWithPageScraping(item, keyword, errors);
          if (lead) {
            extractedLeads.push(lead);
            continue;
          }

          // Fallback to original parsing
          const fallbackLead = await this.parseLeadEnhanced(item, keyword);
          if (fallbackLead) {
            extractedLeads.push(fallbackLead);
          } else {
            // If no lead extracted, note why (for debugging)
            // Most social media posts don't contain emails - this is normal
            if (!item.snippet.toLowerCase().includes('@') && 
                !item.title.toLowerCase().includes('email') &&
                !item.title.toLowerCase().includes('contact')) {
              // Silent - most results won't have emails, no need to log every one
            }
          }
        } catch (err: any) {
          errors.push(`Failed to parse result from ${item.link}: ${err.message}`);
        }
      }

      const quotaRemaining = 100 - quotaUsed;

      return {
        rawResponse,
        extractedLeads,
        parseAttempts,
        errors,
        quotaUsed,
        quotaRemaining,
      };
    } catch (error: any) {
      errors.push(error.message);
      return {
        rawResponse,
        extractedLeads,
        parseAttempts,
        errors,
        quotaUsed,
        quotaRemaining: 100 - quotaUsed,
      };
    }
  }

  /**
   * Extract lead information from search results
   */
  private extractLeadsFromResults(results: GoogleSearchResult[], keyword: string): InsuranceLead[] {
    const leads: InsuranceLead[] = [];

    for (const result of results) {
      const lead = this.parseLeadFromResult(result, keyword);
      if (lead) {
        leads.push(lead);
      }
    }

    return leads;
  }

  /**
   * Enhanced parsing with multiple strategies
   */
  private async parseLeadEnhanced(result: GoogleSearchResult, keyword: string): Promise<InsuranceLead | null> {
    const { title, snippet, link, displayLink } = result;

    // Strategy 1: Quick extraction from snippet (most common case)
    // Prioritize individual leads - reject businesses early unless they have clear individual contact info
    const quickExtract = this.parseFromSnippet(title, snippet, link, displayLink, keyword);
    if (quickExtract && quickExtract.email) {
      // If we found an individual lead, return it immediately (skip business strategies)
      if (this.looksLikeIndividual(title, snippet, link)) {
        return quickExtract;
      }
      // If it's a business but has a valid email, still return it but deprioritize later
      // This allows fallback while still prioritizing individuals
      return quickExtract;
    }

    // Strategy 2 & 3: Business directories and insurance businesses (deprioritized)
    // Only check these if Strategy 1 didn't find anything
    // This ensures individuals are processed first

    // Strategy 2: Extract from business directory URLs (Yelp, Google Maps, BBB)
    // Deprioritized - only check if no individual lead was found
    if (this.isBusinessDirectory(displayLink)) {
      const directoryExtract = this.parseFromBusinessDirectory(title, snippet, link, displayLink, keyword);
      if (directoryExtract) {
        return directoryExtract;
      }
    }

    // Strategy 3: Try to extract name and city even without email
    // Some directories require visiting the page, but we can infer leads from business listings
    // Deprioritized - only check if no individual lead was found
    if (this.looksLikeInsuranceBusiness(title, snippet)) {
      const businessExtract = this.parseInsuranceBusiness(title, snippet, link, displayLink, keyword);
      if (businessExtract) {
        return businessExtract;
      }
    }

    return null;
  }

  /**
   * Quick parse from snippet (original method, improved)
   */
  private parseFromSnippet(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    const fullText = `${title} ${snippet}`;
    const fullTextLower = fullText.toLowerCase();

    // Early rejection: If this looks like a business listing and doesn't have clear individual contact info, skip it
    // This helps prioritize individual leads
    const isBusiness = this.isBusinessListing(title, snippet, displayLink);
    const isIndividual = this.looksLikeIndividual(title, snippet, link);

    // Look for email patterns (multiple formats)
    const emailPatterns = [
      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, // Standard
      /([a-zA-Z0-9._%+-]+\[at\][a-zA-Z0-9.-]+\[dot\][a-zA-Z]{2,})/g, // Obfuscated
      /([a-zA-Z0-9._%+-]+\s+at\s+[a-zA-Z0-9.-]+\s+dot\s+[a-zA-Z]{2,})/g, // Text obfuscated
    ];

    let email: string | null = null;
    for (const pattern of emailPatterns) {
      const matches = fullText.match(pattern);
      if (matches && matches.length > 0) {
        // Clean up obfuscated emails
        email = matches[0]
          .replace(/\[at\]/gi, '@')
          .replace(/\[dot\]/gi, '.')
          .replace(/\s+at\s+/gi, '@')
          .replace(/\s+dot\s+/gi, '.')
          .trim();
        break;
      }
    }

    if (!email) return null;

    // Validate email format
    if (!this.isValidEmail(email)) return null;

    // Extract email domain early for all checks
    const emailDomain = email.split('@')[1]?.toLowerCase();
    
    // Additional check: reject business emails
    const businessEmailPattern = /^(info|contact|sales|hello|support|service|admin|webmaster|noreply)@/i;
    if (businessEmailPattern.test(email)) {
      // Reject all business emails - individuals don't use these email patterns
      return null;
    }
    
    // Check for known corporate domains and social media platforms (they don't have real user emails in snippets)
    const corporateEmailDomains = [
      'cigna.com', 'aflac.com', 'floridablue.com', 'coloniallife.com',
      'kemper.com', 'fidelitylife.com', 'va.gov', 'orlando.gov', 
      'gov', 'insuranceopedia.com', 'directauto.com', 'abacuslifesettlements.com',
      'floridainsuranceattorneys.com', 'thewhiteagencyinc.com', 'benefits.va.gov',
      'facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 'linkedin.com', // Social platforms don't show emails in snippets
      'yahoo.com', 'instagram.com', 'pinterest.com', 'tumblr.com'
    ];
    if (emailDomain && corporateEmailDomains.some(domain => emailDomain.includes(domain))) {
      return null;
    }
    
    // Special check: Reject any email that looks like a placeholder or was generated from a domain
    // Real emails from individuals won't be @facebook.com, @reddit.com, etc.
    const platformDomains = ['facebook', 'reddit', 'quora', 'twitter', 'linkedin', 'yahoo', 'instagram'];
    if (emailDomain && platformDomains.some(platform => emailDomain.startsWith(platform))) {
      return null; // Social media platforms don't expose user emails in search results
    }

    // REJECT: Business listings should never be parsed - we only want individuals
    // If this is a business (not an individual), reject it immediately
    if (isBusiness && !isIndividual) {
      // Always reject businesses - no exceptions
      return null;
    }
    
    // REJECT: Social media posts typically don't have email addresses in snippets
    // If this is from a social platform, verify the email is real (not a placeholder)
    const socialPlatforms = ['facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 'linkedin.com'];
    const isSocialPlatform = socialPlatforms.some(platform => displayLink.includes(platform) || link.includes(platform));
    if (isSocialPlatform) {
      // For social platforms, we need a clear indication that an email is actually in the content
      // Most social posts don't include emails, so if we found one, verify it's not a placeholder
      // Check if the email looks like it came from the platform itself (e.g., info@facebook.com)
      if (emailDomain && (emailDomain.includes('facebook') || emailDomain.includes('reddit') || 
                          emailDomain.includes('quora') || emailDomain.includes('twitter') || 
                          emailDomain.includes('linkedin'))) {
        return null; // This is a placeholder email, not a real user email
      }
      
      // Additional check: Business pages on Facebook should be rejected
      // Facebook business pages have patterns like /pages/ or /people/[Business-Name]/
      if (link.includes('/pages/') || (link.includes('/people/') && title.toLowerCase().includes('insurance'))) {
        // Likely a business page, reject it
        return null;
      }
    }

    // Look for phone patterns (multiple formats)
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g, // US format
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g, // Without area code brackets
      /(\+\d{1,2}\s?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g, // International
    ];

    let phone: string | undefined = undefined;
    for (const pattern of phonePatterns) {
      const matches = fullText.match(pattern);
      if (matches && matches.length > 0) {
        phone = matches[0].trim();
        break;
      }
    }

    // Extract name (improved patterns)
    const namePatterns = [
      /(?:contact|call|reach|email)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/, // "Contact John Doe"
      /([A-Z][a-z]+\s+[A-Z][a-z]+)/, // "John Doe"
      /(?:agent|advisor|broker):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i, // "Agent: John Doe"
    ];

    let name = 'Unknown';
    for (const pattern of namePatterns) {
      const match = fullText.match(pattern);
      if (match && match[1]) {
        name = match[1].trim();
        break;
      }
    }

    // If no name found, try extracting from title (business name patterns)
    if (name === 'Unknown' && title) {
      const businessNameMatch = title.match(/^([^|,•]+)/); // Everything before | or ,
      if (businessNameMatch) {
        name = businessNameMatch[1].trim();
      }
    }

    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(fullTextLower);
    const intentTag = this.determineIntentTag(fullTextLower);
    const source = this.determineSource(displayLink);

    return {
      id: this.generateLeadId(email, keyword),
      name,
      email,
      phone,
      city: city || 'Central Florida',
      source,
      sourceUrl: link,
      keyword,
      intentTag,
      dateFound: new Date().toISOString(),
      status: 'New'
    };
  }

  /**
   * Parse from business directory listings
   * DEPRECATED: Business directories should be rejected - we only want individuals
   */
  private parseFromBusinessDirectory(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    // REJECT: Don't create leads from business directories - we only want individuals
    // Business directories (Yelp, Google Maps, BBB) list companies, not individuals seeking insurance
    return null;
    
    // Previous implementation commented out - we don't want business directory leads
    /*
    // Extract business name from title
    const businessName = title.split('|')[0].split('•')[0].trim();
    
    // Try to extract location/city from title or snippet
    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(`${title} ${snippet}`.toLowerCase());
    
    // For business directories, we often don't get email in snippet
    // But we can create a lead from the business listing
    // Email will need to be filled manually or from page scraping (future enhancement)
    
    // Look for phone in snippet
    const phonePatterns = [
      /(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/g,
      /(\d{3}[-.\s]?\d{3}[-.\s]?\d{4})/g,
    ];

    let phone: string | undefined = undefined;
    for (const pattern of phonePatterns) {
      const matches = snippet.match(pattern);
      if (matches && matches.length > 0) {
        phone = matches[0].trim();
        break;
      }
    }

    // For now, return null if no contact info
    // In future, we could scrape the actual page
    if (!phone) return null;

    // Generate a placeholder email from business name + domain
    // This is not ideal but allows tracking the lead
    const emailDomain = displayLink.replace(/^www\./, '').split('/')[0];
    const email = `contact@${emailDomain}`; // Placeholder

    return {
      id: this.generateLeadId(email, keyword),
      name: businessName,
      email, // Placeholder - needs manual verification
      phone,
      city: city || 'Central Florida',
      source: this.determineSource(displayLink),
      sourceUrl: link,
      keyword,
      intentTag: 'comparing options',
      dateFound: new Date().toISOString(),
      status: 'New'
    };
    */
  }

  /**
   * Parse insurance business listings (even without direct contact)
   * DEPRECATED: This method should NEVER create placeholder emails.
   * Only return a lead if a REAL email is found in the content.
   */
  private parseInsuranceBusiness(title: string, snippet: string, link: string, displayLink: string, keyword: string): InsuranceLead | null {
    // IMPORTANT: This method should never create placeholder emails
    // We only want REAL emails from individuals, not generated placeholders
    
    // REJECT: Social media platforms - they don't expose emails in snippets
    const socialPlatforms = ['facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 'linkedin.com', 'instagram.com'];
    if (socialPlatforms.some(platform => displayLink.includes(platform) || link.includes(platform))) {
      return null; // Social platforms require authentication - no real emails in snippets
    }

    if (!this.looksLikeInsuranceBusiness(title, snippet)) {
      return null;
    }

    // REJECT: Don't create placeholder leads for known corporate entities
    // This strategy should only be used as absolute fallback for very small local businesses
    if (this.isBusinessListing(title, snippet, displayLink)) {
      return null; // Reject all business listings - we only want individuals
    }

    // Additional check: if this is clearly a major corporation, reject it
    const titleLower = title.toLowerCase();
    const majorCorpIndicators = [
      'cigna', 'aflac', 'florida blue', 'colonial life', 'kemper', 'fidelity',
      'metlife', 'prudential', 'state farm', 'allstate', 'geico', 'progressive',
      'nationwide', '.gov', '.com', 'healthcare', 'health insurance'
    ];
    
    if (majorCorpIndicators.some(indicator => titleLower.includes(indicator))) {
      return null;
    }

    // CRITICAL: Only proceed if we find a REAL email in the snippet
    // Don't generate placeholder emails - this defeats the purpose
    const emailPattern = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
    const emailMatches = snippet.match(emailPattern) || title.match(emailPattern);
    
    if (!emailMatches || emailMatches.length === 0) {
      return null; // No real email found - don't create placeholder
    }

    // Find first valid email (not a business/placeholder email)
    let realEmail: string | null = null;
    for (const potentialEmail of emailMatches) {
      const email = potentialEmail.trim();
      if (!this.isValidEmail(email)) continue;
      
      // Reject business email patterns
      const businessEmailPattern = /^(info|contact|sales|hello|support|service|admin|webmaster|noreply)@/i;
      if (businessEmailPattern.test(email)) continue;
      
      // Reject social media platform domains
      const emailDomain = email.split('@')[1]?.toLowerCase();
      if (emailDomain && socialPlatforms.some(platform => emailDomain.includes(platform.replace('.com', '')))) {
        continue;
      }
      
      // Reject corporate domains
      const corporateDomains = [
        'cigna.com', 'aflac.com', 'floridablue.com', 'coloniallife.com', 
        'kemper.com', 'fidelitylife.com', 'va.gov', 'orlando.gov', 
        'abacuslifesettlements.com', 'floridainsuranceattorneys.com', 
        'thewhiteagencyinc.com', 'insuranceopedia.com', 'directauto.com'
      ];
      if (emailDomain && corporateDomains.some(domain => emailDomain.includes(domain))) {
        continue;
      }
      
      realEmail = email;
      break; // Use first valid email
    }
    
    // If no real email found, return null (don't create placeholder)
    if (!realEmail) {
      return null;
    }

    const businessName = title.split('|')[0].split('•')[0].trim();
    const city = this.extractCityFromKeyword(keyword) || this.extractCityFromContent(`${title} ${snippet}`.toLowerCase());

    // Try to find phone
    const phoneMatch = snippet.match(/(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})/);
    const phone = phoneMatch ? phoneMatch[1] : undefined;

    return {
      id: this.generateLeadId(realEmail, keyword),
      name: businessName,
      email: realEmail, // Real email found, not a placeholder
      phone,
      city: city || 'Central Florida',
      source: this.determineSource(displayLink),
      sourceUrl: link,
      keyword,
      intentTag: 'general interest',
      dateFound: new Date().toISOString(),
      status: 'New'
    };
  }

  /**
   * Check if URL is a business directory
   */
  private isBusinessDirectory(displayLink: string): boolean {
    const directories = ['yelp.com', 'google.com/maps', 'bbb.org', 'yellowpages.com', 'superpages.com', 'whitepages.com'];
    return directories.some(dir => displayLink.includes(dir));
  }

  /**
   * Check if result looks like insurance business
   */
  private looksLikeInsuranceBusiness(title: string, snippet: string): boolean {
    const insuranceKeywords = ['life insurance', 'insurance agent', 'insurance broker', 'insurance company', 'life insurance agent', 'insurance advisor'];
    const text = `${title} ${snippet}`.toLowerCase();
    return insuranceKeywords.some(keyword => text.includes(keyword));
  }

  /**
   * Check if result looks like a business listing (LLC, Inc, Agency, etc.)
   */
  private isBusinessListing(title: string, snippet: string, displayLink: string): boolean {
    const fullText = `${title} ${snippet}`.toLowerCase();
    const titleLower = title.toLowerCase();
    
    // Known major insurance companies (corporate entities that should be rejected)
    const majorInsuranceCompanies = [
      'cigna', 'aflac', 'florida blue', 'colonial life', 'kemper', 'fidelity life',
      'metlife', 'prudential', 'state farm', 'allstate', 'geico', 'progressive',
      'nationwide', 'american family', 'liberty mutual', 'farmers', 'usaa',
      'mutual of omaha', 'new york life', 'northwestern mutual', 'transamerica',
      'guardian life', 'massmutual', 'pacific life', 'lincoln financial',
      'principal financial', 'john hancock', 'banner life', 'protective life',
      'abacus life', 'abacus life settlements', 'florida insurance attorneys',
      'the white agency', 'insuranceopedia', 'direct auto', 'benefits.va.gov', 
      'orlando.gov', 'va.gov', 'health insurance', 'healthcare'
    ];
    
    // Check if title or snippet contains known corporate entities
    if (majorInsuranceCompanies.some(company => titleLower.includes(company) || fullText.includes(company))) {
      return true;
    }
    
    const businessIndicators = [
      'llc', 'inc', 'corporation', 'corp', 'insurance agency', 'insurance company',
      'insurance firm', 'insurance group', 'insurance services', 'insurance solutions',
      'licensed agent', 'licensed broker', 'independent agent', 'insurance advisor',
      'call us', 'contact us', 'visit us', 'our office', 'our agency', 'our company',
      'we offer', 'we provide', 'we specialize', 'serving', 'established',
      'healthcare', 'health insurance', '.gov', '.com' // Domain-based indicators
    ];
    
    // Check for business indicators in text
    if (businessIndicators.some(indicator => fullText.includes(indicator))) {
      return true;
    }
    
    // Check if it's from a business directory
    if (this.isBusinessDirectory(displayLink)) {
      return true;
    }
    
    // Check for business email domains (info@, contact@, sales@, etc.)
    const businessEmailPattern = /(info|contact|sales|hello|support|service)@/i;
    if (fullText.match(businessEmailPattern)) {
      return true;
    }
    
    // Check for corporate website patterns (.com domains for insurance companies are usually businesses)
    const corporateDomainPattern = /\.(com|net|org)\//i;
    if (corporateDomainPattern.test(displayLink) && (titleLower.includes('insurance') || fullText.includes('insurance'))) {
      // If it's a .com/.net/.org with insurance in the title, likely a business
      // But allow if it looks like an individual (forum, social media, etc.)
      const individualPlatforms = ['reddit.com', 'quora.com', 'facebook.com', 'twitter.com'];
      if (!individualPlatforms.some(platform => displayLink.includes(platform))) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Check if result looks like an individual (not a business)
   */
  private looksLikeIndividual(title: string, snippet: string, link: string): boolean {
    const fullText = `${title} ${snippet}`.toLowerCase();
    
    // If it's clearly a business listing, it's not an individual
    if (this.isBusinessListing(title, snippet, link)) {
      return false;
    }
    
    // Reject Facebook business pages - they're businesses, not individuals
    if (link.includes('facebook.com/pages/') || 
        (link.includes('facebook.com/people/') && (title.toLowerCase().includes('insurance agent') || 
                                                      title.toLowerCase().includes('insurance agency') ||
                                                      title.toLowerCase().includes('insurance company')))) {
      return false;
    }
    
    // Indicators of individual-focused content
    const individualIndicators = [
      'i need', 'i want', 'i am looking', 'i\'m looking', 'i want to buy',
      'should i', 'can i', 'do i need', 'looking for advice', 'need help',
      'recommendations', 'experiences', 'reviews', 'which is best',
      'how much does', 'what is the best', 'comparing', 'reddit', 'quora',
      'forum', 'discussion', 'personal', 'myself', 'my family'
    ];
    
    if (individualIndicators.some(indicator => fullText.includes(indicator))) {
      return true;
    }
    
    // Check for personal name pattern (First Last, not business names)
    const personalNamePattern = /^[A-Z][a-z]+\s+[A-Z][a-z]+/;
    if (personalNamePattern.test(title)) {
      // Make sure it's not a business name with common suffixes
      const businessSuffixes = ['insurance', 'agency', 'group', 'services', 'company', 'agent'];
      const titleLower = title.toLowerCase();
      if (!businessSuffixes.some(suffix => titleLower.includes(suffix))) {
        return true;
      }
    }
    
    // Forum posts (Reddit/Quora) often indicate individual users, but NOT business pages
    // Facebook groups can be individuals, but business pages are not
    if (link.includes('reddit.com/r/') || link.includes('quora.com/')) {
      return true; // Reddit and Quora are typically individual discussions
    }
    
    // Facebook groups can be individuals, but check for business indicators
    if (link.includes('facebook.com/groups/')) {
      // Groups are typically individual discussions, not business pages
      // But reject if title clearly indicates it's a business
      if (!title.toLowerCase().includes('insurance agent') && 
          !title.toLowerCase().includes('insurance agency') &&
          !title.toLowerCase().includes('insurance company')) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Validate email format and reject placeholders
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    // Basic format check
    if (!emailRegex.test(email)) {
      return false;
    }
    
    // Reject common placeholder/test domains
    const invalidDomains = ['example.com', 'placeholder', 'test.com', 'sample.com'];
    if (invalidDomains.some(domain => email.includes(domain))) {
      return false;
    }
    
    // Reject social media platform domains - these are not real user emails
    const socialPlatformDomains = ['facebook.com', 'reddit.com', 'quora.com', 'twitter.com', 
                                    'linkedin.com', 'instagram.com', 'pinterest.com'];
    const emailDomain = email.split('@')[1]?.toLowerCase();
    if (emailDomain && socialPlatformDomains.some(domain => emailDomain === domain || emailDomain.startsWith(domain.replace('.com', '')))) {
      return false; // Emails like info@facebook.com are placeholders, not real user emails
    }
    
    return true;
  }

  /**
   * Parse a single search result into a lead (legacy method for backward compatibility)
   */
  private parseLeadFromResult(result: GoogleSearchResult, keyword: string): InsuranceLead | null {
    const parsed = this.parseFromSnippet(result.title, result.snippet, result.link, result.displayLink, keyword);
    return parsed;
  }

  /**
   * Extract city from keyword
   */
  private extractCityFromKeyword(keyword: string): string | null {
    const cities = [
      'Kissimmee', 'Orlando', 'Davenport', 'Poinciana', 'Celebration',
      'Haines City', 'Winter Haven', 'St. Cloud', 'Sanford', 'Clermont'
    ];

    for (const city of cities) {
      if (keyword.toLowerCase().includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Extract city from content
   */
  private extractCityFromContent(content: string): string | null {
    const cities = [
      'Kissimmee', 'Orlando', 'Davenport', 'Poinciana', 'Celebration',
      'Haines City', 'Winter Haven', 'St. Cloud', 'Sanford', 'Clermont'
    ];

    for (const city of cities) {
      if (content.includes(city.toLowerCase())) {
        return city;
      }
    }

    return null;
  }

  /**
   * Determine intent tag from content
   */
  private determineIntentTag(content: string): string {
    const hotKeywords = ['quote', 'price', 'cost', 'rate', 'affordable', 'cheap', 'immediate'];
    const warmKeywords = ['compare', 'options', 'plans', 'coverage', 'policy'];
    const coldKeywords = ['information', 'learn', 'about', 'guide'];

    if (hotKeywords.some(keyword => content.includes(keyword))) {
      return 'actively seeking';
    } else if (warmKeywords.some(keyword => content.includes(keyword))) {
      return 'comparing options';
    } else if (coldKeywords.some(keyword => content.includes(keyword))) {
      return 'early interest';
    }

    return 'general interest';
  }

  /**
   * Determine source from display link
   */
  private determineSource(displayLink: string): string {
    if (displayLink.includes('google.com') || displayLink.includes('maps')) {
      return 'Google Maps';
    } else if (displayLink.includes('yelp.com')) {
      return 'Yelp';
    } else if (displayLink.includes('bbb.org')) {
      return 'Better Business Bureau';
    } else if (displayLink.includes('facebook.com')) {
      return 'Facebook';
    } else if (displayLink.includes('linkedin.com')) {
      return 'LinkedIn';
    } else {
      return 'Web Search';
    }
  }

  /**
   * Generate unique lead ID
   */
  private generateLeadId(email: string, keyword: string): string {
    return `${email.replace(/[^a-zA-Z0-9]/g, '')}_${keyword.replace(/[^a-zA-Z0-9]/g, '')}_${Date.now()}`;
  }

  /**
   * Check if lead already exists
   */
  private async isDuplicateLead(email: string): Promise<boolean> {
    if (!db) return false;

    try {
      const leadsRef = collection(db, 'insuranceLeads');
      const q = query(leadsRef, where('email', '==', email), limit(1));
      const snapshot = await getDocs(q);
      return !snapshot.empty;
    } catch (error: any) {
      console.error('Error checking duplicate lead:', error);
      // If permission denied, assume it's not a duplicate to avoid blocking
      if (error.code === 'permission-denied') {
        console.log('Permission denied for duplicate check, proceeding...');
        return false;
      }
      return false;
    }
  }

  /**
   * Save lead to Firestore
   */
  private async saveLead(lead: InsuranceLead): Promise<void> {
    if (!db) throw new Error('Firestore not initialized');

    try {
      await addDoc(collection(db, 'insuranceLeads'), lead);
    } catch (error: any) {
      console.error('Error saving lead:', error);
      // If permission denied, throw a more specific error
      if (error.code === 'permission-denied') {
        throw new Error('Firestore permission denied. Please update Firestore rules to allow writes to insuranceLeads collection.');
      }
      throw error;
    }
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
