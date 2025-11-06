'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Globe, Zap, CheckCircle, XCircle, AlertCircle, FileText, Mail, Phone, MapPin, Clock } from 'lucide-react';

interface TestScrapeResult {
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

interface HarvestResult {
  success: boolean;
  leadsFound: number;
  leadsAdded: number;
  duplicatesSkipped: number;
  errors: string[];
  totalUrlsScraped: number;
  urlsFailed: number;
  executionTime: number;
}

export default function FirecrawlHarvestPage() {
  // Test scrape state
  const [testUrl, setTestUrl] = useState('https://www.insurance-forums.com/');
  
  // Quick test URL suggestions
  const quickTestUrls = [
    { label: 'Insurance Forums', url: 'https://www.insurance-forums.com/' },
    { label: 'Insured Forum', url: 'https://www.insuredforum.com/forums/insurance-forum.1/' },
    { label: 'MyFICO Insurance', url: 'https://www.myfico.com/forum/insurance/' },
    { label: 'CreditBoards', url: 'https://www.creditboards.com/forums/index.php?/topic/insurance/' },
    { label: 'City-Data Insurance', url: 'https://www.city-data.com/forum/insurance/' },
    { label: 'Bogleheads', url: 'https://www.bogleheads.org/forum/viewtopic.php?t=insurance' },
  ];
  const [isTestingUrl, setIsTestingUrl] = useState(false);
  const [testResult, setTestResult] = useState<TestScrapeResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  // Harvest state
  const [keywords, setKeywords] = useState(`need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland
life insurance agent Kissimmee contact
life insurance broker Orlando email
how much does life insurance cost Central Florida`);
  const [maxUrlsPerKeyword, setMaxUrlsPerKeyword] = useState(5); // Reduced default for V2
  const [maxKeywords, setMaxKeywords] = useState(3); // MVP limit for V2
  
  // Preset keyword sets
  const keywordPresets = [
    {
      name: 'Quick Test (3 keywords)',
      keywords: `need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport`
    },
    {
      name: 'Medium Test (8 keywords)',
      keywords: `need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland
life insurance agent Kissimmee contact
life insurance broker Orlando email
how much does life insurance cost Central Florida`
    },
    {
      name: 'Full Test (15 keywords)',
      keywords: `need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland
life insurance agent Kissimmee contact
life insurance broker Orlando email
how much does life insurance cost Central Florida
best life insurance company Orlando
need help choosing life insurance Kissimmee
compare life insurance rates Orlando
what life insurance should I get Davenport
life insurance recommendations Winter Haven
shopping for life insurance Lakeland
term life insurance quote Kissimmee`
    },
    {
      name: 'Location Focus (10 keywords)',
      keywords: `life insurance Kissimmee
life insurance Orlando
life insurance Davenport
life insurance Winter Haven
life insurance Lakeland
life insurance Central Florida
insurance agent Kissimmee
insurance broker Orlando
insurance quote Davenport
insurance help Winter Haven`
    }
  ];
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [harvestResult, setHarvestResult] = useState<HarvestResult | null>(null);
  const [harvestError, setHarvestError] = useState<string | null>(null);
  
  // V2 Harvest state
  const [isHarvestingV2, setIsHarvestingV2] = useState(false);
  const [harvestResultV2, setHarvestResultV2] = useState<HarvestResult | null>(null);
  const [harvestErrorV2, setHarvestErrorV2] = useState<string | null>(null);

  const handleTestScrape = async () => {
    setIsTestingUrl(true);
    setTestError(null);
    setTestResult(null);

    try {
      const response = await fetch('/api/firecrawl-harvest/test-scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: testUrl }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Test scrape failed');
      }

      setTestResult(data);
    } catch (err: any) {
      setTestError(err.message);
    } finally {
      setIsTestingUrl(false);
    }
  };

  const handleHarvest = async () => {
    setIsHarvesting(true);
    setHarvestError(null);
    setHarvestResult(null);

    try {
      const keywordsArray = keywords
        .split('\n')
        .map(k => k.trim())
        .filter(k => k.length > 0);

      if (keywordsArray.length === 0) {
        throw new Error('Please enter at least one keyword');
      }

      const response = await fetch('/api/firecrawl-harvest/harvest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: keywordsArray,
          maxUrlsPerKeyword,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Harvest failed');
      }

      setHarvestResult(data);
    } catch (err: any) {
      setHarvestError(err.message);
    } finally {
      setIsHarvesting(false);
    }
  };

  const handleHarvestV2 = async () => {
    setIsHarvestingV2(true);
    setHarvestErrorV2(null);
    setHarvestResultV2(null);

    try {
      const keywordsArray = keywords
        .split('\n')
        .map(k => k.trim())
        .filter(k => k.length > 0);

      if (keywordsArray.length === 0) {
        throw new Error('Please enter at least one keyword');
      }

      const response = await fetch('/api/firecrawl-harvest/harvest-v2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: keywordsArray,
          maxResultsPerKeyword: maxUrlsPerKeyword,
          maxKeywords: maxKeywords,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Harvest V2 failed');
      }

      setHarvestResultV2(data);
    } catch (err: any) {
      setHarvestErrorV2(err.message);
    } finally {
      setIsHarvestingV2(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Zap className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Firecrawl Lead Harvesting</h1>
      </div>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader>
          <CardTitle>Advanced Web Scraping with Firecrawl</CardTitle>
          <CardDescription>
            Use Firecrawl's advanced scraping capabilities to extract leads from forums and websites.
            Firecrawl handles JavaScript-rendered pages, dynamic content, and anti-bot protection.
          </CardDescription>
        </CardHeader>
      </Card>

      <Tabs defaultValue="test" className="space-y-4">
        <TabsList>
          <TabsTrigger value="test">Test URL Scraping</TabsTrigger>
          <TabsTrigger value="harvest">Full Harvest</TabsTrigger>
        </TabsList>

        {/* Test URL Scraping Tab */}
        <TabsContent value="test" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test Single URL Scraping</CardTitle>
              <CardDescription>
                Test how Firecrawl scrapes a specific URL and extracts contact information.
                Use this to verify that a forum or website is accessible before running a full harvest.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Quick URL Suggestions */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Quick Test URLs:</label>
                <div className="flex flex-wrap gap-2">
                  {quickTestUrls.map((item, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      onClick={() => setTestUrl(item.url)}
                      disabled={isTestingUrl}
                      className="text-xs"
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  placeholder="Enter URL to test (e.g., https://www.insurance-forums.com/...)"
                  className="flex-1"
                />
                <Button onClick={handleTestScrape} disabled={isTestingUrl || !testUrl}>
                  {isTestingUrl ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Scraping...
                    </>
                  ) : (
                    <>
                      <Globe className="h-4 w-4 mr-2" />
                      Test Scrape
                    </>
                  )}
                </Button>
              </div>

              {testError && (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                  <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                  <div>
                    <p className="font-semibold text-destructive">Error</p>
                    <p className="text-sm">{testError}</p>
                  </div>
                </div>
              )}

              {testResult && (
                <div className="space-y-4">
                  {/* Success/Status */}
                  <div className={`p-4 rounded-lg flex items-start gap-2 ${testResult.success ? 'bg-green-50 border border-green-200' : 'bg-destructive/10 border border-destructive/20'}`}>
                    {testResult.success ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                    )}
                    <div>
                      <p className={`font-semibold ${testResult.success ? 'text-green-800' : 'text-destructive'}`}>
                        {testResult.success ? 'Scraping Successful' : 'Scraping Failed'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        URL: <a href={testResult.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{testResult.url}</a>
                      </p>
                    </div>
                  </div>

                  {/* Extracted Data Summary */}
                  {testResult.success && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card>
                        <CardContent className="pt-4">
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="text-2xl font-bold">{testResult.emails.length}</div>
                              <p className="text-xs text-muted-foreground">Emails Found</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-4">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="text-2xl font-bold">{testResult.name ? '1' : '0'}</div>
                              <p className="text-xs text-muted-foreground">Names Found</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-4">
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="text-2xl font-bold">{testResult.phone ? '1' : '0'}</div>
                              <p className="text-xs text-muted-foreground">Phones Found</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="pt-4">
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                            <div>
                              <div className="text-2xl font-bold">{testResult.city ? '1' : '0'}</div>
                              <p className="text-xs text-muted-foreground">Cities Found</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  )}

                  {/* Extracted Emails */}
                  {testResult.emails.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Mail className="h-5 w-5" />
                          Extracted Emails ({testResult.emails.length})
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {testResult.emails.map((email, idx) => (
                            <Badge key={idx} variant="outline" className="font-mono text-sm">
                              {email}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Extracted Details */}
                  {(testResult.name || testResult.phone || testResult.city) && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Extracted Contact Information</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {testResult.name && (
                          <div>
                            <strong>Name:</strong> <span className="ml-2">{testResult.name}</span>
                          </div>
                        )}
                        {testResult.phone && (
                          <div>
                            <strong>Phone:</strong> <span className="ml-2 font-mono">{testResult.phone}</span>
                          </div>
                        )}
                        {testResult.city && (
                          <div>
                            <strong>City:</strong> <span className="ml-2">{testResult.city}</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {/* Metadata */}
                  {testResult.metadata && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Page Metadata</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2 text-sm">
                          {testResult.metadata.title && (
                            <div>
                              <strong>Title:</strong> <span className="ml-2">{testResult.metadata.title}</span>
                            </div>
                          )}
                          {testResult.metadata.description && (
                            <div>
                              <strong>Description:</strong> <span className="ml-2">{testResult.metadata.description}</span>
                            </div>
                          )}
                          {testResult.metadata.author && (
                            <div>
                              <strong>Author:</strong> <span className="ml-2">{testResult.metadata.author}</span>
                            </div>
                          )}
                          {testResult.metadata.datePublished && (
                            <div>
                              <strong>Published:</strong> <span className="ml-2">{testResult.metadata.datePublished}</span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Content Preview */}
                  {testResult.content && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Scraped Content Preview</CardTitle>
                        <CardDescription>First 2000 characters of scraped content</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="bg-muted p-4 rounded-lg max-h-96 overflow-auto text-sm">
                          <pre className="whitespace-pre-wrap">{testResult.content.substring(0, 2000)}</pre>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Errors */}
                  {testResult.errors && testResult.errors.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg text-destructive">Errors</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc list-inside space-y-1 text-sm">
                          {testResult.errors.map((err, idx) => (
                            <li key={idx} className="text-destructive">{err}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Full Harvest Tab */}
        <TabsContent value="harvest" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Full Harvest with Firecrawl</CardTitle>
              <CardDescription>
                Harvest leads using Google Custom Search + Firecrawl scraping.
                Firecrawl will scrape each found URL to extract comprehensive contact information.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Keyword Presets */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Quick Load Presets:</label>
                <div className="flex flex-wrap gap-2">
                  {keywordPresets.map((preset, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      onClick={() => setKeywords(preset.keywords)}
                      disabled={isHarvesting}
                      className="text-xs"
                    >
                      {preset.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Keywords (one per line)</label>
                <Textarea
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Enter keywords, one per line&#10;e.g.:&#10;need life insurance quote Kissimmee&#10;looking for life insurance Orlando"
                  rows={8}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  {keywords.split('\n').filter(k => k.trim()).length} keyword(s) ready
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Max URLs per Keyword</label>
                  <Input
                    type="number"
                    value={maxUrlsPerKeyword}
                    onChange={(e) => setMaxUrlsPerKeyword(parseInt(e.target.value) || 5)}
                    min={1}
                    max={10}
                    className="w-32"
                  />
                  <p className="text-xs text-muted-foreground">
                    Number of URLs to process per keyword (default: 5 for MVP).
                  </p>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Keywords (V2 MVP Limit)</label>
                  <Input
                    type="number"
                    value={maxKeywords}
                    onChange={(e) => setMaxKeywords(parseInt(e.target.value) || 3)}
                    min={1}
                    max={10}
                    className="w-32"
                  />
                  <p className="text-xs text-muted-foreground">
                    Max keywords to process in V2 (default: 3 for MVP to reduce costs).
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Button 
                  onClick={handleHarvest} 
                  disabled={isHarvesting || isHarvestingV2 || !keywords.trim()}
                  className="w-full"
                  size="lg"
                  variant="default"
                >
                  {isHarvesting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Harvesting...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      Start Harvest (V1 - Google Search + Scrape)
                    </>
                  )}
                </Button>
                
                <Button 
                  onClick={handleHarvestV2} 
                  disabled={isHarvesting || isHarvestingV2 || !keywords.trim()}
                  className="w-full"
                  size="lg"
                  variant="secondary"
                >
                  {isHarvestingV2 ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Harvesting V2...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      Start Harvest V2 (Search API + Extract AI)
                    </>
                  )}
                </Button>
              </div>
              
              <Card className="border-orange-200 bg-orange-50/50">
                <CardContent className="pt-4">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-orange-600 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-semibold text-orange-900">Harvest V2 - MVP Mode (Cost Limited)</p>
                      <p className="text-orange-700 mt-1">
                        V2 uses Firecrawl's native Search API + Extract API to find insurance leads.
                        <strong className="block mt-1">⚠️ MVP Limits:</strong>
                        • Limited to {maxKeywords} keywords max (to reduce costs)
                        • Limited to {maxUrlsPerKeyword} URLs per keyword
                        • Extract API costs tokens (AI-powered extraction)
                        <strong className="block mt-1">✅ Smart Fallback:</strong>
                        • If Extract API fails (tokens/503 errors), automatically falls back to scrape method (like V1)
                        • This ensures harvest continues even if Extract API has issues
                        <span className="block mt-1 text-xs">Use V1 (Google Search) for larger harvests at lower cost.</span>
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {harvestError && (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                  <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                  <div>
                    <p className="font-semibold text-destructive">Error (V1)</p>
                    <p className="text-sm">{harvestError}</p>
                  </div>
                </div>
              )}

              {harvestErrorV2 && (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                  <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                  <div>
                    <p className="font-semibold text-destructive">Error (V2)</p>
                    <p className="text-sm">{harvestErrorV2}</p>
                  </div>
                </div>
              )}

              {harvestResult && (
                <div className="space-y-4">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold text-green-600">{harvestResult.leadsAdded}</div>
                        <p className="text-xs text-muted-foreground">Leads Added</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold">{harvestResult.leadsFound}</div>
                        <p className="text-xs text-muted-foreground">Leads Found</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold text-yellow-600">{harvestResult.duplicatesSkipped}</div>
                        <p className="text-xs text-muted-foreground">Duplicates Skipped</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold">{harvestResult.totalUrlsScraped}</div>
                        <p className="text-xs text-muted-foreground">URLs Scraped</p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Performance Stats */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Performance Metrics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <strong>Execution Time:</strong>
                          <p className="text-muted-foreground">{Math.round(harvestResult.executionTime / 1000)}s</p>
                        </div>
                        <div>
                          <strong>Success Rate:</strong>
                          <p className="text-muted-foreground">
                            {harvestResult.totalUrlsScraped > 0
                              ? Math.round(((harvestResult.totalUrlsScraped - harvestResult.urlsFailed) / harvestResult.totalUrlsScraped) * 100)
                              : 0}%
                          </p>
                        </div>
                        <div>
                          <strong>URLs Failed:</strong>
                          <p className="text-muted-foreground">{harvestResult.urlsFailed}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Success Message */}
                  {harvestResult.success && harvestResult.leadsAdded > 0 && (
                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                      <div>
                        <p className="font-semibold text-green-800">Harvest Complete!</p>
                        <p className="text-sm text-green-700">
                          Successfully added {harvestResult.leadsAdded} new leads to the database.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Warning: Leads found but not saved (permissions issue) */}
                  {harvestResult.leadsFound > 0 && harvestResult.leadsAdded === 0 && (
                    <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-2">
                      <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
                      <div>
                        <p className="font-semibold text-yellow-800">Leads Extracted But Not Saved</p>
                        <p className="text-sm text-yellow-700">
                          Found {harvestResult.leadsFound} leads but couldn't save them due to Firestore permissions.
                          Leads are shown below for preview. Deploy updated Firestore rules to enable saving.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Extracted Leads Preview (even if not saved) */}
                  {harvestResult.extractedLeads && harvestResult.extractedLeads.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Mail className="h-5 w-5" />
                          Extracted Leads ({harvestResult.extractedLeads.length})
                          {harvestResult.leadsAdded === 0 && (
                            <Badge variant="outline" className="ml-2">Preview Only (Not Saved)</Badge>
                          )}
                        </CardTitle>
                        <CardDescription>
                          {harvestResult.leadsAdded > 0 
                            ? `${harvestResult.leadsAdded} saved to database`
                            : 'These leads were extracted but not saved due to permissions. Deploy Firestore rules to save them.'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4 max-h-96 overflow-auto">
                          {harvestResult.extractedLeads.map((lead, idx) => (
                            <Card key={idx} className="border">
                              <CardContent className="pt-4">
                                <div className="space-y-2">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <p className="font-semibold">{lead.name || 'Unknown'}</p>
                                      <p className="text-sm text-muted-foreground font-mono">{lead.email}</p>
                                      {lead.phone && (
                                        <p className="text-sm text-muted-foreground font-mono">{lead.phone}</p>
                                      )}
                                    </div>
                                    <Badge variant="outline">{lead.city || 'Unknown'}</Badge>
                                  </div>
                                  <div className="text-xs space-y-1">
                                    <p><strong>Source:</strong> {lead.source}</p>
                                    <p><strong>Intent:</strong> {lead.intentTag}</p>
                                    <p><strong>URL:</strong> <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">{lead.sourceUrl}</a></p>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Errors */}
                  {harvestResult.errors && harvestResult.errors.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg text-destructive">Errors ({harvestResult.errors.length})</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="max-h-64 overflow-auto">
                          <ul className="list-disc list-inside space-y-1 text-sm">
                            {harvestResult.errors.map((err, idx) => (
                              <li key={idx} className="text-destructive">{err}</li>
                            ))}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Success Status */}
                  <div className={`p-4 rounded-lg flex items-start gap-2 ${harvestResult.success ? 'bg-green-50 border border-green-200' : 'bg-destructive/10 border border-destructive/20'}`}>
                    {harvestResult.success ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                    )}
                    <div>
                      <p className={`font-semibold ${harvestResult.success ? 'text-green-800' : 'text-destructive'}`}>
                        {harvestResult.success ? 'Harvest Successful' : 'Harvest Failed'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {harvestResult.success 
                          ? `Added ${harvestResult.leadsAdded} leads in ${Math.round(harvestResult.executionTime / 1000)} seconds.`
                          : 'Check errors above for details.'
                        }
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* V2 Harvest Results */}
              {harvestResultV2 && (
                <div className="space-y-4 mt-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Badge variant="secondary" className="text-sm">V2 Results</Badge>
                    <h3 className="text-lg font-semibold">Harvest V2 Results (Search API + Extract AI)</h3>
                  </div>
                  
                  {/* Summary Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold text-green-600">{harvestResultV2.leadsAdded}</div>
                        <p className="text-xs text-muted-foreground">Leads Added</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold">{harvestResultV2.leadsFound}</div>
                        <p className="text-xs text-muted-foreground">Leads Found</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold text-yellow-600">{harvestResultV2.duplicatesSkipped}</div>
                        <p className="text-xs text-muted-foreground">Duplicates Skipped</p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-2xl font-bold">{harvestResultV2.totalUrlsScraped}</div>
                        <p className="text-xs text-muted-foreground">URLs Processed</p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Performance Stats */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Performance Metrics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <strong>Execution Time:</strong>
                          <p className="text-muted-foreground">{Math.round(harvestResultV2.executionTime / 1000)}s</p>
                        </div>
                        <div>
                          <strong>Success Rate:</strong>
                          <p className="text-muted-foreground">
                            {harvestResultV2.totalUrlsScraped > 0
                              ? Math.round(((harvestResultV2.totalUrlsScraped - harvestResultV2.urlsFailed) / harvestResultV2.totalUrlsScraped) * 100)
                              : 0}%
                          </p>
                        </div>
                        <div>
                          <strong>URLs Failed:</strong>
                          <p className="text-muted-foreground">{harvestResultV2.urlsFailed}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Success Message */}
                  {harvestResultV2.success && harvestResultV2.leadsAdded > 0 && (
                    <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                      <div>
                        <p className="font-semibold text-green-800">Harvest V2 Complete!</p>
                        <p className="text-sm text-green-700">
                          Successfully added {harvestResultV2.leadsAdded} new leads to the database using Search API + Extract AI.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Warning: Leads found but not saved */}
                  {harvestResultV2.leadsFound > 0 && harvestResultV2.leadsAdded === 0 && (
                    <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-2">
                      <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
                      <div>
                        <p className="font-semibold text-yellow-800">Leads Extracted But Not Saved</p>
                        <p className="text-sm text-yellow-700">
                          Found {harvestResultV2.leadsFound} leads but couldn't save them due to Firestore permissions.
                          Leads are shown below for preview. Deploy updated Firestore rules to enable saving.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Extracted Leads Preview */}
                  {harvestResultV2.extractedLeads && harvestResultV2.extractedLeads.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <Mail className="h-5 w-5" />
                          Extracted Leads V2 ({harvestResultV2.extractedLeads.length})
                          {harvestResultV2.leadsAdded === 0 && (
                            <Badge variant="outline" className="ml-2">Preview Only (Not Saved)</Badge>
                          )}
                        </CardTitle>
                        <CardDescription>
                          {harvestResultV2.leadsAdded > 0 
                            ? `${harvestResultV2.leadsAdded} saved to database`
                            : 'These leads were extracted using AI Extract API but not saved due to permissions.'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4 max-h-96 overflow-auto">
                          {harvestResultV2.extractedLeads.map((lead, idx) => (
                            <Card key={idx} className="border">
                              <CardContent className="pt-4">
                                <div className="space-y-2">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <p className="font-semibold">{lead.name || 'Unknown'}</p>
                                      <p className="text-sm text-muted-foreground font-mono">{lead.email}</p>
                                      {lead.phone && (
                                        <p className="text-sm text-muted-foreground font-mono">{lead.phone}</p>
                                      )}
                                    </div>
                                    <Badge variant="outline">{lead.city || 'Unknown'}</Badge>
                                  </div>
                                  <div className="text-xs space-y-1">
                                    <p><strong>Source:</strong> {lead.source}</p>
                                    <p><strong>Intent:</strong> {lead.intentTag}</p>
                                    <p><strong>URL:</strong> <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">{lead.sourceUrl}</a></p>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Errors */}
                  {harvestResultV2.errors && harvestResultV2.errors.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg text-destructive">Errors ({harvestResultV2.errors.length})</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="max-h-64 overflow-auto">
                          <ul className="list-disc list-inside space-y-1 text-sm">
                            {harvestResultV2.errors.map((err, idx) => (
                              <li key={idx} className="text-destructive">{err}</li>
                            ))}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Success Status */}
                  <div className={`p-4 rounded-lg flex items-start gap-2 ${harvestResultV2.success ? 'bg-green-50 border border-green-200' : 'bg-destructive/10 border border-destructive/20'}`}>
                    {harvestResultV2.success ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive mt-0.5" />
                    )}
                    <div>
                      <p className={`font-semibold ${harvestResultV2.success ? 'text-green-800' : 'text-destructive'}`}>
                        {harvestResultV2.success ? 'Harvest V2 Successful' : 'Harvest V2 Failed'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {harvestResultV2.success 
                          ? `Added ${harvestResultV2.leadsAdded} leads in ${Math.round(harvestResultV2.executionTime / 1000)} seconds using Search API + Extract AI.`
                          : 'Check errors above for details.'
                        }
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

