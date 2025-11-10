/**
 * @fileOverview Lead harvesting system using free web scraping (Scrapy-like approach).
 * 
 * V3 Implementation: Completely free, no paid APIs
 * - Uses DuckDuckGo HTML search (free, no API key needed)
 * - Uses Cheerio for HTML parsing (like Scrapy selectors)
 * - Directly scrapes forum pages
 * - Extracts contact information and stores in Firestore
 */

import * as cheerio from 'cheerio';
import { InsuranceLead } from './types';

export interface ScrapedUrlInfo {
  url: string;
  success: boolean;
  contentLength: number;
  emailsFound: number;
  nameFound: boolean;
  phoneFound: boolean;
  cityFound: boolean;
  errors: string[];
}

export interface ScrapyHarvestResult {
  success: boolean;
  leadsFound: number;
  leadsAdded: number;
  duplicatesSkipped: number;
  errors: string[];
  totalUrlsScraped: number;
  urlsFailed: number;
  executionTime: number;
  extractedLeads?: InsuranceLead[];
  scrapedUrls?: ScrapedUrlInfo[]; // Detailed info about each scraped URL
  searchResults?: { keyword: string; urlsFound: number; urls: string[] }[]; // Search results per keyword
}

export interface ScrapyTestResult {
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
  };
}

export class ScrapyHarvester {
  private rateLimitDelay: number = 2000; // 2 seconds between requests (be respectful)
  private userAgent: string = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  // Forums to scrape directly (free access) - Expanded list
  private targetForums = [
    // Insurance-specific forums
    'insuredforum.com',
    'insurance-forums.com',
    'insurance.forum',
    'healthinsurance.forum',
    'insurancejournal.com',
    'lifeinsurance.org',
    'insurance-forum.net',
    'insure.com',
    
    // Finance and personal finance forums
    'myfico.com',
    'creditboards.com',
    'bogleheads.org',
    'walletpop.com',
    'fatwallet.com',
    'slickdeals.net', // Deal discussions, sometimes insurance
    'early-retirement.org',
    'retirement-planning.net',
    
    // Local and community forums
    'city-data.com',
    'topix.com',
    'nextdoor.com',
    'craigslist.org',
    
    // Q&A and discussion platforms
    'quora.com',
    'answers.yahoo.com',
    'stackexchange.com',
    'ask.fm',
    
    // Professional and business networks
    'linkedin.com',
    'indeed.com', // Job seekers sometimes discuss insurance needs
    'glassdoor.com',
    
    // Review and discussion sites
    'yelp.com',
    'trustpilot.com',
    'consumeraffairs.com',
    'bbb.org',
    'angieslist.com',
    
    // Health and wellness forums (often discuss insurance)
    'healthboards.com',
    'patient.info',
    'webmd.com',
    'mayoclinic.org',
    
    // Real estate forums (often discuss insurance)
    'biggerpockets.com',
    'realtor.com',
    'zillow.com',
    
    // General discussion boards
    'discussions.apple.com',
    'androidforums.com',
    'forums.whirlpool.net.au',
    
    // Military and veteran forums
    'military.com',
    'veterans.com',
    'va.gov',
    
    // Small business forums
    'smallbusiness.com',
    'entrepreneur.com',
    'sba.gov',
    
    // Family and parenting forums
    'babycenter.com',
    'whattoexpect.com',
    'parents.com',
  ];

  // Reddit subreddits to search (balanced - not too many)
  private redditSubreddits = [
    'r/Insurance',
    'r/personalfinance',
    'r/lifeinsurance',
    'r/FinancialPlanning',
    'r/FinancialIndependence',
    'r/AskReddit',
    'r/florida',
    'r/orlando',
    'r/Entrepreneur',
    'r/smallbusiness',
  ];

  constructor() {
    // No API keys needed - completely free!
  }

  /**
   * Test scraping a single URL (like Scrapy's test scraping)
   */
  async testScrapeUrl(url: string, retries: number = 2): Promise<ScrapyTestResult> {
    const errors: string[] = [];
    
    console.log(`[Scrapy V3] Attempting to scrape: ${url}`);
    
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`[Scrapy V3] Retry attempt ${attempt + 1}/${retries} for: ${url}`);
        }

        const response = await fetch(url, {
          headers: {
            'User-Agent': this.userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
          },
          signal: AbortSignal.timeout(15000), // 15 second timeout
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const html = await response.text();
        console.log(`[Scrapy V3] Successfully fetched ${url}: ${html.length} bytes`);
        
        const $ = cheerio.load(html);

        // Extract content (like Scrapy's text extraction)
        const content = $('body').text() || '';
        const title = $('title').text() || '';
        const description = $('meta[name="description"]').attr('content') || '';

        console.log(`[Scrapy V3] Extracted content from ${url}: ${content.length} chars, title: "${title}"`);

        // Extract emails using Cheerio selectors (Scrapy-like)
        const emails = this.extractEmailsFromHTML(html, $);
        console.log(`[Scrapy V3] Found ${emails.length} emails in ${url}:`, emails);

        // Extract name
        const name = this.extractName($, content, title);
        console.log(`[Scrapy V3] Extracted name from ${url}:`, name);

        // Extract phone
        const phone = this.extractPhone(content);
        console.log(`[Scrapy V3] Extracted phone from ${url}:`, phone);

        // Extract city
        const city = this.extractCity(content);
        console.log(`[Scrapy V3] Extracted city from ${url}:`, city);

        return {
          success: true,
          url,
          content: content.substring(0, 5000), // Limit for display
          emails,
          name,
          phone,
          city,
          errors,
          metadata: {
            title,
            description,
          },
        };
      } catch (error: any) {
        const errorMessage = error.message || 'Unknown error';
        console.error(`[Scrapy V3] Error scraping ${url} (attempt ${attempt + 1}):`, errorMessage);
        
        if (errorMessage.includes('timeout') || errorMessage.includes('Timeout') || errorMessage.includes('exceeded')) {
          if (attempt < retries) {
            errors.push(`Attempt ${attempt + 1} failed with timeout. Retrying...`);
            await this.delay(2000 * (attempt + 1));
            continue;
          } else {
            errors.push(`All ${retries + 1} attempts timed out.`);
          }
        } else if (errorMessage.includes('fetch failed') || errorMessage.includes('ECONNREFUSED') || errorMessage.includes('ENOTFOUND')) {
          errors.push(`Network error: ${errorMessage}`);
          break; // Don't retry network errors
        } else {
          errors.push(errorMessage);
          break;
        }
      }
    }

    console.error(`[Scrapy V3] Failed to scrape ${url} after ${retries + 1} attempts`);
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
   * Harvest leads V3 using free DuckDuckGo search + direct scraping
   * Completely free - no API keys required!
   */
  async harvestV3(
    keywords: string[],
    maxResultsPerKeyword: number = 10,
    maxKeywords: number = 10
  ): Promise<ScrapyHarvestResult> {
    const result: ScrapyHarvestResult = {
      success: true,
      leadsFound: 0,
      leadsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      totalUrlsScraped: 0,
      urlsFailed: 0,
      executionTime: 0,
      scrapedUrls: [],
      searchResults: [],
    };

    const startTime = Date.now();
    const allLeads: InsuranceLead[] = [];
    const seenEmails = new Set<string>();

    // Limit keywords to avoid overwhelming free services
    const limitedKeywords = keywords.slice(0, maxKeywords);
    if (keywords.length > maxKeywords) {
      result.errors.push(`Limited to ${maxKeywords} keywords (was ${keywords.length}) to respect free tier limits.`);
    }

    console.log(`[Scrapy V3] Starting harvest with ${limitedKeywords.length} keywords`);

    try {
      for (const keyword of limitedKeywords) {
        console.log(`[Scrapy V3] Processing keyword: "${keyword}"`);
        try {
          // Step 1: Use DuckDuckGo HTML search (free, no API key)
          console.log(`[Scrapy V3] Searching DuckDuckGo for: "${keyword}"`);
          const searchUrls = await this.searchWithDuckDuckGo(keyword, maxResultsPerKeyword);
          console.log(`[Scrapy V3] Found ${searchUrls.length} URLs for keyword "${keyword}":`, searchUrls);

          result.searchResults?.push({
            keyword,
            urlsFound: searchUrls.length,
            urls: searchUrls,
          });

          if (searchUrls.length === 0) {
            const errorMsg = `No URLs found for keyword: ${keyword}`;
            console.warn(`[Scrapy V3] ${errorMsg}`);
            result.errors.push(errorMsg);
            await this.delay(this.rateLimitDelay);
            continue;
          }

          // Step 2: Scrape each URL with Cheerio (Scrapy-like)
          for (const url of searchUrls.slice(0, maxResultsPerKeyword)) {
            try {
              result.totalUrlsScraped++;
              console.log(`[Scrapy V3] Scraping URL ${result.totalUrlsScraped}/${searchUrls.length}: ${url}`);

              const scrapeResult = await this.testScrapeUrl(url);

              // Create detailed URL info
              const urlInfo: ScrapedUrlInfo = {
                url,
                success: scrapeResult.success,
                contentLength: scrapeResult.content?.length || 0,
                emailsFound: scrapeResult.emails.length,
                nameFound: !!scrapeResult.name,
                phoneFound: !!scrapeResult.phone,
                cityFound: !!scrapeResult.city,
                errors: scrapeResult.errors,
              };

              result.scrapedUrls?.push(urlInfo);

              if (!scrapeResult.success || scrapeResult.errors.length > 0) {
                result.urlsFailed++;
                const errorMsg = scrapeResult.errors.length > 0 
                  ? scrapeResult.errors[0] 
                  : 'Unknown error';
                console.error(`[Scrapy V3] Failed to scrape ${url}:`, errorMsg);
                result.errors.push(`Failed to scrape ${url}: ${errorMsg}`);
                continue;
              }

              console.log(`[Scrapy V3] Successfully scraped ${url}:`, {
                contentLength: scrapeResult.content?.length || 0,
                emails: scrapeResult.emails.length,
                name: scrapeResult.name,
                phone: scrapeResult.phone,
                city: scrapeResult.city,
              });

              // Step 3: Extract leads from scraped content
              const leads = this.extractLeadsFromContent(
                scrapeResult,
                keyword,
                url
              );

              console.log(`[Scrapy V3] Extracted ${leads.length} leads from ${url}`);

              for (const lead of leads) {
                // Deduplication
                if (seenEmails.has(lead.email.toLowerCase())) {
                  result.duplicatesSkipped++;
                  console.log(`[Scrapy V3] Skipping duplicate lead: ${lead.email}`);
                  continue;
                }

                seenEmails.add(lead.email.toLowerCase());
                allLeads.push(lead);
                result.leadsFound++;
                console.log(`[Scrapy V3] Found new lead: ${lead.email} from ${url}`);
              }

              // Rate limiting between scrapes
              await this.delay(this.rateLimitDelay);
            } catch (urlError: any) {
              result.urlsFailed++;
              const errorMsg = `Error processing ${url}: ${urlError.message}`;
              console.error(`[Scrapy V3] ${errorMsg}`);
              result.errors.push(errorMsg);
              
              // Still add URL info even if failed
              result.scrapedUrls?.push({
                url,
                success: false,
                contentLength: 0,
                emailsFound: 0,
                nameFound: false,
                phoneFound: false,
                cityFound: false,
                errors: [urlError.message],
              });
            }
          }

          console.log(`[Scrapy V3] Completed keyword "${keyword}": ${allLeads.length} total leads so far`);
          // Delay between keywords
          await this.delay(this.rateLimitDelay);
        } catch (keywordError: any) {
          const errorMsg = `Error processing keyword "${keyword}": ${keywordError.message}`;
          console.error(`[Scrapy V3] ${errorMsg}`);
          result.errors.push(errorMsg);
        }
      }

      console.log(`[Scrapy V3] Harvest complete. Found ${allLeads.length} leads. Starting save process...`);

      // Step 4: Save leads to Firestore
      // IMPORTANT: Only skip duplicates. All other leads must be saved with defaults.
      for (const lead of allLeads) {
        try {
          // Check for duplicates - this is the ONLY reason to skip a lead
          let isDuplicate = false;
          try {
            isDuplicate = await this.isDuplicateLead(lead.email);
          } catch (dupCheckError: any) {
            // If duplicate check fails, assume not duplicate and proceed to save
            console.warn(`[Scrapy V3] Could not check duplicate for ${lead.email}:`, dupCheckError.message);
            console.warn(`[Scrapy V3] Proceeding to save ${lead.email} (duplicate check failed)`);
          }

          if (isDuplicate) {
            result.duplicatesSkipped++;
            console.log(`[Scrapy V3] ⏭️ Skipping duplicate lead: ${lead.email}`);
            continue; // ONLY skip if duplicate
          }

          // Ensure lead has all required fields with defaults before saving
          const leadWithDefaults = this.ensureLeadDefaults(lead);

          // Try to save - retry on errors, don't skip
          let saved = false;
          let retryCount = 0;
          const maxRetries = 3;

          while (!saved && retryCount < maxRetries) {
            try {
              await this.saveLead(leadWithDefaults);
              result.leadsAdded++;
              saved = true;
              console.log(`[Scrapy V3] ✅ Saved lead: ${leadWithDefaults.email}`);
            } catch (saveError: any) {
              retryCount++;
              
              if (retryCount >= maxRetries) {
                // After max retries, log error but DON'T skip - add to errors but continue
                const errorMsg = `Failed to save lead ${leadWithDefaults.email} after ${maxRetries} attempts: ${saveError.message}`;
                console.error(`[Scrapy V3] ❌ ${errorMsg}`);
                result.errors.push(errorMsg);
                // Still count as found but not added
                console.warn(`[Scrapy V3] ⚠️ Lead ${leadWithDefaults.email} could not be saved but was found. Check Firestore configuration.`);
              } else {
                // Wait before retry
                console.warn(`[Scrapy V3] Retry ${retryCount}/${maxRetries} for ${leadWithDefaults.email}: ${saveError.message}`);
                await this.delay(1000 * retryCount); // Exponential backoff
              }
            }
          }
        } catch (leadError: any) {
          // Even if there's an unexpected error, log it but don't skip
          const errorMsg = `Unexpected error processing lead ${lead.email}: ${leadError.message}`;
          console.error(`[Scrapy V3] ❌ ${errorMsg}`);
          result.errors.push(errorMsg);
          // Don't skip - the lead was found, just couldn't process it
        }
      }

      result.executionTime = Date.now() - startTime;
      result.success = result.leadsFound > 0 || (result.errors.length === 0 && result.leadsAdded > 0);
      result.extractedLeads = allLeads;

      console.log(`[Scrapy V3] Harvest summary:`, {
        leadsFound: result.leadsFound,
        leadsAdded: result.leadsAdded,
        duplicatesSkipped: result.duplicatesSkipped,
        totalUrlsScraped: result.totalUrlsScraped,
        urlsFailed: result.urlsFailed,
        executionTime: result.executionTime,
      });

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
   * Search DuckDuckGo HTML (free, no API key)
   * Returns URLs from search results
   */
  private async searchWithDuckDuckGo(keyword: string, maxResults: number = 10): Promise<string[]> {
    const urls: string[] = [];
    
    try {
      // Build search queries targeting forums
      const locationMatch = keyword.match(/\b(Orlando|Kissimmee|Davenport|Winter Haven|Lakeland|Florida|Central Florida)\b/i);
      const location = locationMatch ? locationMatch[1] : '';

      // Strategy 1: Forum-specific searches (expanded to more forums)
      const forumQueries = this.targetForums.slice(0, 10).map(forum => 
        `site:${forum} ${keyword} email contact`
      );

      // Strategy 2: Reddit searches (reduced - balanced with other platforms)
      const redditQueries = this.redditSubreddits.slice(0, 5).map(subreddit =>
        `site:reddit.com ${subreddit} ${keyword}`
      );
      
      // Strategy 2b: Q&A platform searches
      const qaQueries = [
        `site:quora.com ${keyword} insurance email contact`,
        `site:answers.yahoo.com ${keyword} insurance`,
        `site:stackexchange.com ${keyword} insurance`,
      ];

      // Strategy 3: General forum search (expanded)
      const generalQueries = [
        `${keyword} insurance forum email`,
        `${keyword} insurance discussion contact`,
        `${keyword} insurance Q&A`,
        `${keyword} insurance help`,
        location ? `${keyword} ${location} insurance forum` : null,
        location ? `${keyword} ${location} insurance agent contact` : null,
      ].filter(Boolean) as string[];

      // Strategy 4: Review and business directory searches
      const reviewQueries = [
        `site:yelp.com ${keyword} insurance`,
        `site:bbb.org ${keyword} insurance`,
        `site:consumeraffairs.com ${keyword} insurance`,
      ];

      // Combine all queries (prioritize forums, then Reddit, then Q&A, then general)
      const allQueries = [
        ...forumQueries.slice(0, 8), // Prioritize forums (8 queries)
        ...redditQueries.slice(0, 3), // Some Reddit (3 queries)
        ...qaQueries.slice(0, 2), // Q&A platforms (2 queries)
        ...reviewQueries.slice(0, 2), // Review sites (2 queries)
        ...generalQueries.slice(0, 3), // General searches (3 queries)
      ].slice(0, 15); // Total max 15 queries per keyword

      console.log(`[Scrapy V3] Executing ${allQueries.length} DuckDuckGo search queries`);

      for (const query of allQueries) {
        try {
          // DuckDuckGo HTML search URL
          const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
          console.log(`[Scrapy V3] Searching DuckDuckGo: "${query}"`);
          
          const response = await fetch(searchUrl, {
            headers: {
              'User-Agent': this.userAgent,
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(10000),
          });

          if (!response.ok) {
            console.warn(`[Scrapy V3] DuckDuckGo search failed with status ${response.status} for query: "${query}"`);
            continue;
          }

          const html = await response.text();
          console.log(`[Scrapy V3] Received ${html.length} bytes from DuckDuckGo for query: "${query}"`);
          const $ = cheerio.load(html);

          // Parse DuckDuckGo results (Scrapy-like selector)
          let foundUrls = 0;
          $('.result__a').each((_, element) => {
            const href = $(element).attr('href');
            if (href) {
              // DuckDuckGo uses redirect URLs, extract actual URL
              const match = href.match(/uddg=([^&]+)/);
              const actualUrl = match ? decodeURIComponent(match[1]) : href;
              
              // Only include forum URLs (expanded check)
              const isForum = this.targetForums.some(forum => 
                actualUrl.includes(forum)
              ) || 
              actualUrl.includes('reddit.com') ||
              actualUrl.includes('quora.com') ||
              actualUrl.includes('answers.yahoo.com') ||
              actualUrl.includes('stackexchange.com');

              if (isForum && !urls.includes(actualUrl) && urls.length < maxResults) {
                urls.push(actualUrl);
                foundUrls++;
                console.log(`[Scrapy V3] Found forum URL from search: ${actualUrl}`);
              }
            }
          });

          // Also try alternative result selectors
          $('.web-result').each((_, element) => {
            const link = $(element).find('a.result__a').attr('href');
            if (link) {
              const match = link.match(/uddg=([^&]+)/);
              const actualUrl = match ? decodeURIComponent(match[1]) : link;
              
              const isForum = this.targetForums.some(forum => 
                actualUrl.includes(forum)
              ) || 
              actualUrl.includes('reddit.com') ||
              actualUrl.includes('quora.com') ||
              actualUrl.includes('answers.yahoo.com') ||
              actualUrl.includes('stackexchange.com');

              if (isForum && !urls.includes(actualUrl) && urls.length < maxResults) {
                urls.push(actualUrl);
                foundUrls++;
                console.log(`[Scrapy V3] Found forum URL from alternative selector: ${actualUrl}`);
              }
            }
          });

          console.log(`[Scrapy V3] Found ${foundUrls} URLs from query "${query}" (total: ${urls.length})`);
          await this.delay(1000); // Rate limit between searches
        } catch (searchError: any) {
          console.error(`[Scrapy V3] DuckDuckGo search error for "${query}":`, searchError.message);
        }
      }

      // If no results from DuckDuckGo, try direct forum scraping
      if (urls.length === 0) {
        const directUrls = await this.getDirectForumUrls(keyword);
        urls.push(...directUrls);
      }
    } catch (error: any) {
      console.error('DuckDuckGo search error:', error.message);
    }

    return urls.slice(0, maxResults);
  }

  /**
   * Get direct forum URLs (fallback if search fails)
   */
  private async getDirectForumUrls(keyword: string): Promise<string[]> {
    const urls: string[] = [];
    
    // For some forums, we can construct search URLs directly
    // This is a fallback strategy
    try {
      // Example: Reddit search
      const redditSearchUrl = `https://www.reddit.com/search.json?q=${encodeURIComponent(keyword + ' insurance')}&limit=5`;
      
      try {
        const response = await fetch(redditSearchUrl, {
          headers: {
            'User-Agent': this.userAgent,
          },
          signal: AbortSignal.timeout(5000),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.data?.children) {
            for (const child of data.data.children) {
              if (child.data?.url && !urls.includes(child.data.url)) {
                urls.push(child.data.url);
                if (urls.length >= 5) break;
              }
            }
          }
        }
      } catch (redditError) {
        // Reddit might block requests, that's okay
      }
    } catch (error) {
      // Fallback failed, return empty
    }

    return urls;
  }

  /**
   * Extract emails from HTML using Cheerio (Scrapy-like)
   */
  private extractEmailsFromHTML(html: string, $: cheerio.CheerioAPI): string[] {
    const emails: string[] = [];
    
    // Extract from text content
    const textContent = $('body').text();
    
    // Primary email pattern
    const primaryPattern = /\b[\w.-]+?@[\w.-]+\.[A-Za-z]{2,}\b/g;
    let match;
    while ((match = primaryPattern.exec(textContent)) !== null) {
      const email = match[0].toLowerCase().trim();
      
      // Validate email
      if (this.isValidEmail(email) && !emails.includes(email)) {
        emails.push(email);
      }
    }

    // Also check meta tags and data attributes
    $('[data-email], [href^="mailto:"]').each((_, element) => {
      const emailAttr = $(element).attr('data-email') || 
                       $(element).attr('href')?.replace('mailto:', '');
      if (emailAttr && this.isValidEmail(emailAttr)) {
        const email = emailAttr.toLowerCase().trim();
        if (!emails.includes(email)) {
          emails.push(email);
        }
      }
    });

    return emails;
  }

  /**
   * Extract name using Cheerio selectors (Scrapy-like)
   */
  private extractName($: cheerio.CheerioAPI, content: string, fallbackTitle: string): string | null {
    // Try common selectors
    const nameSelectors = [
      '.author',
      '.username',
      '.user-name',
      '[data-author]',
      '.post-author',
      '.comment-author',
      'article[data-author]',
    ];

    for (const selector of nameSelectors) {
      const name = $(selector).first().text().trim();
      if (name && name.length > 2 && name.length < 50 && !name.includes('@')) {
        return name;
      }
    }

    // Try data attributes
    const dataAuthor = $('[data-author]').first().attr('data-author');
    if (dataAuthor && dataAuthor.length > 2 && dataAuthor.length < 50) {
      return dataAuthor;
    }

    // Try regex patterns in content
    const namePatterns = [
      /(?:contact|email|reach|call|from|posted by|author)[\s:]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
      /(?:name|user|member)[\s:]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i,
    ];

    for (const pattern of namePatterns) {
      const match = content.match(pattern);
      if (match && match[1] && match[1].length > 2 && match[1].length < 50) {
        return match[1].trim();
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
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const phone = match[1] || match[0];
        const digits = phone.replace(/\D/g, '');
        if (digits.length >= 10 && digits.length <= 15) {
          return phone.trim();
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
   * Creates leads for both email-based and phone-only contacts
   */
  private extractLeadsFromContent(
    scrapeResult: ScrapyTestResult,
    keyword: string,
    sourceUrl: string
  ): InsuranceLead[] {
    const leads: InsuranceLead[] = [];
    const processedEmails = new Set<string>();
    const processedPhones = new Set<string>();

    // Determine intent tag from content (once for all leads from this page)
    const contentLower = scrapeResult.content?.toLowerCase() || '';
    const intentTag = this.determineIntentTag(contentLower);

    // Step 1: Process emails found in content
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

      // Create lead with email
      const lead: InsuranceLead = {
        id: this.generateLeadId(email, keyword),
        name: scrapeResult.name || 'Unknown',
        email,
        ...(scrapeResult.phone && { phone: scrapeResult.phone }), // Only include phone if it exists
        city: scrapeResult.city || 'Central Florida',
        source: this.determineSource(sourceUrl),
        sourceUrl,
        keyword,
        intentTag,
        dateFound: new Date().toISOString(),
        status: 'New',
      };

      leads.push(lead);
      processedEmails.add(email.toLowerCase());
      
      // Track phone if included with email lead
      if (scrapeResult.phone) {
        const normalizedPhone = this.normalizePhone(scrapeResult.phone);
        processedPhones.add(normalizedPhone);
      }
      
      console.log(`[Scrapy V3] Created email-based lead: ${email}${scrapeResult.phone ? ` (phone: ${scrapeResult.phone})` : ''}`);
    }

    // Step 2: Process phone-only leads (if phone exists and wasn't already processed with an email)
    if (scrapeResult.phone) {
      const normalizedPhone = this.normalizePhone(scrapeResult.phone);
      
      // Validate phone number
      const phoneDigits = normalizedPhone;
      if (phoneDigits.length >= 10 && phoneDigits.length <= 15) {
        // Only create phone-only lead if we haven't already processed this phone
        if (!processedPhones.has(normalizedPhone)) {
          // Generate placeholder email from phone number for phone-only leads
          // Format: phone-{digits}@lead.local
          const phoneEmail = `phone-${phoneDigits}@lead.local`;
          
          // Only create if we haven't already processed this placeholder email
          if (!processedEmails.has(phoneEmail.toLowerCase())) {
            const lead: InsuranceLead = {
              id: this.generateLeadId(phoneEmail, keyword),
              name: scrapeResult.name || 'Unknown',
              email: phoneEmail, // Placeholder email for phone-only leads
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
            processedPhones.add(normalizedPhone);
            processedEmails.add(phoneEmail.toLowerCase());
            console.log(`[Scrapy V3] Created phone-only lead: ${scrapeResult.phone} (placeholder email: ${phoneEmail})`);
          }
        }
      }
    }

    return leads;
  }

  /**
   * Normalize phone number for comparison (remove formatting, keep only digits)
   */
  private normalizePhone(phone: string): string {
    return phone.replace(/\D/g, '');
  }

  /**
   * Determine intent tag from content
   */
  private determineIntentTag(content: string): string {
    const lowerContent = content.toLowerCase();
    
    if (lowerContent.includes('need') || lowerContent.includes('looking for') || lowerContent.includes('want to buy')) {
      return 'actively seeking';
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
    // Q&A platforms
    if (url.includes('quora.com')) return 'Quora';
    if (url.includes('answers.yahoo.com')) return 'Yahoo Answers';
    if (url.includes('stackexchange.com')) return 'Stack Exchange';
    
    // Social and community
    if (url.includes('reddit.com')) return 'Reddit';
    if (url.includes('facebook.com')) return 'Facebook';
    if (url.includes('nextdoor.com')) return 'Nextdoor';
    
    // Insurance forums
    if (url.includes('insuredforum.com')) return 'Insured Forum';
    if (url.includes('insurance-forums.com')) return 'Insurance Forums';
    if (url.includes('insurance.forum')) return 'Insurance Forum';
    if (url.includes('healthinsurance.forum')) return 'Health Insurance Forum';
    if (url.includes('insurancejournal.com')) return 'Insurance Journal';
    
    // Finance forums
    if (url.includes('myfico.com')) return 'MyFICO';
    if (url.includes('creditboards.com')) return 'CreditBoards';
    if (url.includes('bogleheads.org')) return 'Bogleheads';
    if (url.includes('walletpop.com')) return 'WalletPop';
    if (url.includes('fatwallet.com')) return 'FatWallet';
    
    // Local and community
    if (url.includes('city-data.com')) return 'City-Data';
    if (url.includes('topix.com')) return 'Topix';
    if (url.includes('craigslist.org')) return 'Craigslist';
    
    // Professional networks
    if (url.includes('linkedin.com')) return 'LinkedIn';
    if (url.includes('indeed.com')) return 'Indeed';
    
    // Review sites
    if (url.includes('yelp.com')) return 'Yelp';
    if (url.includes('trustpilot.com')) return 'Trustpilot';
    if (url.includes('consumeraffairs.com')) return 'Consumer Affairs';
    if (url.includes('bbb.org')) return 'Better Business Bureau';
    if (url.includes('angieslist.com')) return 'Angie\'s List';
    
    // Health forums
    if (url.includes('healthboards.com')) return 'HealthBoards';
    if (url.includes('patient.info')) return 'Patient.info';
    if (url.includes('webmd.com')) return 'WebMD';
    
    // Real estate
    if (url.includes('biggerpockets.com')) return 'BiggerPockets';
    if (url.includes('realtor.com')) return 'Realtor.com';
    if (url.includes('zillow.com')) return 'Zillow';
    
    // Business
    if (url.includes('smallbusiness.com')) return 'Small Business';
    if (url.includes('entrepreneur.com')) return 'Entrepreneur';
    
    // Military/Veteran
    if (url.includes('military.com')) return 'Military.com';
    if (url.includes('veterans.com')) return 'Veterans.com';
    
    return 'Web Search (Free)';
  }

  /**
   * Generate unique lead ID
   */
  private generateLeadId(email: string, keyword: string): string {
    const cleanEmail = email.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30);
    const timestamp = Date.now();
    return `scrapy_${cleanEmail}_${cleanKeyword}_${timestamp}`;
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
   * Ensure lead has all required fields with defaults
   * This prevents any missing data issues
   */
  private ensureLeadDefaults(lead: InsuranceLead): InsuranceLead {
    return {
      id: lead.id || this.generateLeadId(lead.email, lead.keyword || 'unknown'),
      name: lead.name || 'Unknown',
      email: lead.email || 'unknown@unknown.local',
      city: lead.city || 'Unknown',
      source: lead.source || 'Unknown',
      sourceUrl: lead.sourceUrl || '',
      keyword: lead.keyword || 'unknown',
      intentTag: lead.intentTag || 'general',
      dateFound: lead.dateFound || new Date().toISOString(),
      status: lead.status || 'New',
      // Optional fields - only include if they exist
      ...(lead.phone && { phone: lead.phone }),
      ...(lead.intentScore !== undefined && { intentScore: lead.intentScore }),
      ...(lead.intentLabel && { intentLabel: lead.intentLabel }),
      ...(lead.scoreReason && { scoreReason: lead.scoreReason }),
      ...(lead.emailSequenceStatus && { emailSequenceStatus: lead.emailSequenceStatus }),
      ...(lead.lastEmailSent && { lastEmailSent: lead.lastEmailSent }),
    };
  }

  /**
   * Save lead to Firestore
   * IMPORTANT: This function should never skip leads - only throw errors for retry logic
   */
  private async saveLead(lead: InsuranceLead): Promise<void> {
    const { db } = await import('@/firebase/config');
    const { collection, doc, setDoc } = await import('firebase/firestore');
    
    // Ensure all required fields are present with defaults
    const leadWithDefaults = this.ensureLeadDefaults(lead);
    
    // Remove undefined fields - Firestore doesn't accept undefined values
    // But we've already ensured defaults, so this is just a safety check
    const cleanLead: any = {
      id: leadWithDefaults.id,
      name: leadWithDefaults.name,
      email: leadWithDefaults.email,
      city: leadWithDefaults.city,
      source: leadWithDefaults.source,
      sourceUrl: leadWithDefaults.sourceUrl,
      keyword: leadWithDefaults.keyword,
      intentTag: leadWithDefaults.intentTag,
      dateFound: leadWithDefaults.dateFound,
      status: leadWithDefaults.status,
    };
    
    // Only include optional fields if they have values (not undefined)
    if (leadWithDefaults.phone) cleanLead.phone = leadWithDefaults.phone;
    if (leadWithDefaults.intentScore !== undefined) cleanLead.intentScore = leadWithDefaults.intentScore;
    if (leadWithDefaults.intentLabel) cleanLead.intentLabel = leadWithDefaults.intentLabel;
    if (leadWithDefaults.scoreReason) cleanLead.scoreReason = leadWithDefaults.scoreReason;
    if (leadWithDefaults.emailSequenceStatus) cleanLead.emailSequenceStatus = leadWithDefaults.emailSequenceStatus;
    if (leadWithDefaults.lastEmailSent) cleanLead.lastEmailSent = leadWithDefaults.lastEmailSent;
    
    const leadsRef = collection(db, 'insuranceLeads');
    await setDoc(doc(leadsRef, cleanLead.id), cleanLead);
  }

  /**
   * Delay helper for rate limiting
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

