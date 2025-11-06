# Scrapy V3 Lead Harvester - Free Implementation

## Overview

V3 is a completely **free** lead harvesting system that uses web scraping (Scrapy-like approach) without requiring any paid APIs. This implementation uses:

- **DuckDuckGo HTML Search** - Free, no API key needed
- **Cheerio** - HTML parsing library (like Scrapy selectors)
- **Direct Web Scraping** - Scrapes forum pages directly

## Features

✅ **100% Free** - No API keys, no paid services  
✅ **Scrapy-like** - Uses Cheerio for HTML parsing with CSS selectors  
✅ **DuckDuckGo Integration** - Free search engine results  
✅ **Forum Targeting** - Focuses on insurance forums and discussion boards  
✅ **Email Extraction** - Comprehensive email pattern matching  
✅ **Lead Deduplication** - Prevents duplicate leads  
✅ **Firestore Integration** - Saves leads to your database  

## Files Created

1. **`src/lib/scrapy-harvester.ts`** - Main harvester class
2. **`src/app/api/scrapy-harvest/harvest-v3/route.ts`** - API endpoint for harvesting
3. **`src/app/api/scrapy-harvest/test-scrape/route.ts`** - API endpoint for testing single URLs
4. **`src/app/scrapy-harvest/page.tsx`** - UI page for testing and harvesting

## Usage

### Via API

```typescript
POST /api/scrapy-harvest/harvest-v3
{
  "keywords": [
    "need life insurance quote Kissimmee",
    "looking for life insurance Orlando"
  ],
  "maxResultsPerKeyword": 10,
  "maxKeywords": 10
}
```

### Via UI

Navigate to `/scrapy-harvest` in your application to use the interactive UI.

### Test Scraping

```typescript
POST /api/scrapy-harvest/test-scrape
{
  "url": "https://www.insurance-forums.com/"
}
```

## How It Works

1. **Search Phase**: Uses DuckDuckGo HTML search to find relevant forum discussions
2. **Scraping Phase**: Uses Cheerio to scrape each found URL and extract HTML content
3. **Extraction Phase**: Extracts emails, names, phones, and locations using regex patterns and CSS selectors
4. **Deduplication Phase**: Checks Firestore for existing leads
5. **Storage Phase**: Saves new leads to Firestore

## Target Forums

The harvester targets these insurance forums:
- insuredforum.com
- insurance-forums.com
- insurance.forum
- healthinsurance.forum
- myfico.com
- creditboards.com
- city-data.com
- insurancejournal.com
- topix.com
- bogleheads.org

## Rate Limiting

The harvester implements respectful rate limiting:
- 2 seconds between URL scrapes
- 2 seconds between keyword searches
- 15-second timeout per request
- Retry logic for failed requests

## Comparison with V1 and V2

| Feature | V1 (Google Search) | V2 (Firecrawl) | V3 (Scrapy/Free) |
|---------|-------------------|----------------|------------------|
| Cost | Free tier: 100 queries/day | Paid API | **100% Free** |
| API Key Required | ✅ Google API Key | ✅ Firecrawl API Key | ❌ None |
| Search Engine | Google Custom Search | Firecrawl Search | DuckDuckGo HTML |
| Scraping | Basic fetch | Firecrawl API | Cheerio (Scrapy-like) |
| JavaScript Support | ❌ | ✅ | ❌ (static HTML only) |
| Speed | Fast | Medium | Medium |
| Best For | Quick searches | Premium scraping | Free large-scale harvesting |

## Dependencies

- `cheerio` - HTML parsing (already installed)
- `firebase/firestore` - Database (already installed)

## Limitations

1. **JavaScript-rendered content**: Cannot scrape sites that require JavaScript to render content
2. **Rate limiting**: Free services may rate limit aggressive scraping
3. **Blocking**: Some sites may block automated requests
4. **DuckDuckGo**: Search results may vary and be less comprehensive than Google

## Best Practices

1. Start with `maxKeywords: 5` and `maxResultsPerKeyword: 5` to test
2. Monitor error messages for blocked URLs
3. Use the test scrape feature to verify a URL works before full harvest
4. Respect rate limits - increase delays if you get blocked
5. Check Firestore rules to ensure leads can be saved

## Troubleshooting

**No results found?**
- DuckDuckGo may have rate limited your requests
- Try reducing `maxKeywords` and `maxResultsPerKeyword`
- Check if target forums are accessible

**Leads not saving?**
- Check Firestore security rules
- Verify `insuranceLeads` collection exists
- Check browser console for permission errors

**Scraping errors?**
- Some sites block automated requests
- Try different URLs from the quick test list
- Check if the site requires JavaScript (V3 only scrapes static HTML)

## Next Steps

1. Test with a single keyword using the test scrape feature
2. Run a small harvest (3-5 keywords) to verify everything works
3. Scale up gradually based on your needs
4. Monitor Firestore for saved leads

