'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Globe, Zap, CheckCircle, XCircle, AlertCircle, FileText, Mail, Phone, MapPin, Clock, DollarSign, Sparkles, Settings, Target } from 'lucide-react';
import { CityAutocomplete } from '@/components/ui/city-autocomplete';
import { generateSearchTerms } from '@/lib/keyword-generator';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';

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
  };
}

interface ScrapedUrlInfo {
  url: string;
  success: boolean;
  contentLength: number;
  emailsFound: number;
  nameFound: boolean;
  phoneFound: boolean;
  cityFound: boolean;
  errors: string[];
}

interface SearchResult {
  keyword: string;
  urlsFound: number;
  urls: string[];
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
  extractedLeads?: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
    city: string;
    source: string;
    sourceUrl: string;
    keyword: string;
    intentTag: string;
  }>;
  scrapedUrls?: ScrapedUrlInfo[];
  searchResults?: SearchResult[];
  scoringResults?: {
    totalUnscored?: number;
    scoredCount?: number;
    savedWithScoreCount?: number;
    errors?: string[];
    error?: string;
  } | null;
  emailResults?: {
    totalScored?: number;
    emailsGenerated?: number;
    errors?: string[];
    error?: string;
  } | null;
}

export default function ScrapyHarvestPage() {
  // Test scrape state
  const [testUrl, setTestUrl] = useState('https://www.insurance-forums.com/');
  
  const quickTestUrls = [
    { label: 'Insurance Forums', url: 'https://www.insurance-forums.com/' },
    { label: 'Insured Forum', url: 'https://www.insuredforum.com/forums/insurance-forum.1/' },
    { label: 'MyFICO Insurance', url: 'https://www.myfico.com/forum/insurance/' },
    { label: 'CreditBoards', url: 'https://www.creditboards.com/forums/index.php?/topic/insurance/' },
    { label: 'City-Data Insurance', url: 'https://www.city-data.com/forum/insurance/' },
  ];
  const [isTestingUrl, setIsTestingUrl] = useState(false);
  const [testResult, setTestResult] = useState<TestScrapeResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  // Harvest state
  const [keywords, setKeywords] = useState(`need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland`);
  const [maxUrlsPerKeyword, setMaxUrlsPerKeyword] = useState(10);
  const [maxKeywords, setMaxKeywords] = useState(10);
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [harvestResult, setHarvestResult] = useState<HarvestResult | null>(null);
  const [harvestError, setHarvestError] = useState<string | null>(null);
  const [useBatchProcessing, setUseBatchProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);

  // Keyword generation state
  const [keywordMode, setKeywordMode] = useState<'generate' | 'manual'>('manual');
  const [locationMode, setLocationMode] = useState<'location-focused' | 'auto'>('auto');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const handleTestScrape = async () => {
    setIsTestingUrl(true);
    setTestError(null);
    setTestResult(null);

    try {
      const response = await fetch('/api/scrapy-harvest/test-scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: testUrl }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setTestResult(data);
      } else {
        setTestError(data.error || 'Test scrape failed');
      }
    } catch (error: any) {
      setTestError(error.message || 'Failed to test scrape');
    } finally {
      setIsTestingUrl(false);
    }
  };

  const handleGenerateKeywords = async () => {
    setIsGenerating(true);
    setGenerationError(null);

    if (locationMode === 'location-focused' && !selectedCity) {
      setGenerationError('Please select a city for location-focused mode');
      setIsGenerating(false);
      return;
    }

    try {
      const result = await generateSearchTerms({
        mode: locationMode,
        targetCity: locationMode === 'location-focused' ? selectedCity : undefined,
        termCount: 200,
        refreshCache: false,
      });

      // Fill the keywords textarea with generated keywords
      setKeywords(result.keywords.join('\n'));
      setKeywordMode('manual'); // Switch to manual mode to show the generated keywords
    } catch (error: any) {
      setGenerationError(error.message || 'Failed to generate keywords');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleHarvest = async () => {
    setIsHarvesting(true);
    setHarvestError(null);
    setHarvestResult(null);
    setBatchProgress(null);

    const keywordArray = keywords
      .split('\n')
      .map(k => k.trim())
      .filter(k => k.length > 0);

    if (keywordArray.length === 0) {
      setHarvestError('Please enter at least one keyword');
      setIsHarvesting(false);
      return;
    }

    try {
      if (useBatchProcessing) {
        // Process in batches of 10
        const batchSize = 10;
        const batches: string[][] = [];
        for (let i = 0; i < keywordArray.length; i += batchSize) {
          batches.push(keywordArray.slice(i, i + batchSize));
        }

        const aggregatedResult: HarvestResult = {
          success: true,
          leadsFound: 0,
          leadsAdded: 0,
          duplicatesSkipped: 0,
          errors: [],
          totalUrlsScraped: 0,
          urlsFailed: 0,
          executionTime: 0,
          extractedLeads: [],
          scrapedUrls: [],
          searchResults: [],
        };

        for (let i = 0; i < batches.length; i++) {
          const batch = batches[i];
          setBatchProgress({ current: i + 1, total: batches.length });

          try {
            const response = await fetch('/api/scrapy-harvest/harvest-v3', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                keywords: batch,
                maxResultsPerKeyword: maxUrlsPerKeyword,
                maxKeywords: batch.length,
              }),
            });

            const data = await response.json();

            if (response.ok) {
              // Aggregate results
              aggregatedResult.leadsFound += data.leadsFound || 0;
              aggregatedResult.leadsAdded += data.leadsAdded || 0;
              aggregatedResult.duplicatesSkipped += data.duplicatesSkipped || 0;
              aggregatedResult.totalUrlsScraped += data.totalUrlsScraped || 0;
              aggregatedResult.urlsFailed += data.urlsFailed || 0;
              aggregatedResult.executionTime += data.executionTime || 0;
              aggregatedResult.errors.push(...(data.errors || []));
              if (data.extractedLeads) {
                aggregatedResult.extractedLeads!.push(...data.extractedLeads);
              }
              if (data.scrapedUrls) {
                aggregatedResult.scrapedUrls!.push(...data.scrapedUrls);
              }
              if (data.searchResults) {
                aggregatedResult.searchResults!.push(...data.searchResults);
              }
              // Aggregate scoring results (use last batch's results)
              if (data.scoringResults) {
                aggregatedResult.scoringResults = data.scoringResults;
              }
              // Aggregate email results (use last batch's results)
              if (data.emailResults) {
                aggregatedResult.emailResults = data.emailResults;
              }
            } else {
              aggregatedResult.errors.push(`Batch ${i + 1} failed: ${data.error || 'Unknown error'}`);
            }
          } catch (error: any) {
            aggregatedResult.errors.push(`Batch ${i + 1} error: ${error.message || 'Unknown error'}`);
          }
        }

        setHarvestResult(aggregatedResult);
        setBatchProgress(null);
      } else {
        // Single harvest (original behavior)
        const response = await fetch('/api/scrapy-harvest/harvest-v3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            keywords: keywordArray,
            maxResultsPerKeyword: maxUrlsPerKeyword,
            maxKeywords,
          }),
        });

        const data = await response.json();
        
        if (response.ok) {
          setHarvestResult(data);
        } else {
          setHarvestError(data.error || 'Harvest failed');
        }
      }
    } catch (error: any) {
      setHarvestError(error.message || 'Failed to harvest leads');
    } finally {
      setIsHarvesting(false);
      setBatchProgress(null);
    }
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Scrapy Harvest V3</h1>
          <p className="text-muted-foreground mt-2">
            Free lead harvesting using web scraping (no paid APIs required)
          </p>
        </div>
        <Badge variant="outline" className="text-lg px-4 py-2">
          <DollarSign className="w-4 h-4 mr-2 text-green-600" />
          Completely Free
        </Badge>
      </div>

      <Tabs defaultValue="test" className="space-y-4">
        <TabsList>
          <TabsTrigger value="test">Test Scrape</TabsTrigger>
          <TabsTrigger value="harvest">Full Harvest</TabsTrigger>
        </TabsList>

        {/* Test Scrape Tab */}
        <TabsContent value="test" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test URL Scraping</CardTitle>
              <CardDescription>
                Test scraping a single URL to see what data can be extracted (free, no API keys needed)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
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

              <div className="space-y-2">
                <label className="text-sm font-medium">URL to Test</label>
                <Input
                  value={testUrl}
                  onChange={(e) => setTestUrl(e.target.value)}
                  placeholder="https://example.com"
                  disabled={isTestingUrl}
                />
              </div>

              <Button
                onClick={handleTestScrape}
                disabled={isTestingUrl || !testUrl}
                className="w-full"
              >
                {isTestingUrl ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Scraping...
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4 mr-2" />
                    Test Scrape
                  </>
                )}
              </Button>

              {testError && (
                <Card className="border-red-500 bg-red-50 dark:bg-red-950">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-2">
                      <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                      <div>
                        <p className="font-semibold text-red-700 dark:text-red-400">Error</p>
                        <p className="text-sm text-red-600 dark:text-red-300">{testError}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {testResult && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {testResult.success ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-500" />
                      )}
                      Scrape Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">URL</p>
                        <p className="text-sm break-all">{testResult.url}</p>
                      </div>
                      {testResult.metadata?.title && (
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Title</p>
                          <p className="text-sm">{testResult.metadata.title}</p>
                        </div>
                      )}
                    </div>

                    {testResult.emails.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Emails Found ({testResult.emails.length})
                        </p>
                        <div className="space-y-1">
                          {testResult.emails.map((email, idx) => (
                            <Badge key={idx} variant="secondary" className="mr-2">
                              <Mail className="w-3 h-3 mr-1" />
                              {email}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {testResult.name && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Name</p>
                        <p className="text-sm">{testResult.name}</p>
                      </div>
                    )}

                    {testResult.phone && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Phone</p>
                        <p className="text-sm">{testResult.phone}</p>
                      </div>
                    )}

                    {testResult.city && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">City</p>
                        <p className="text-sm">{testResult.city}</p>
                      </div>
                    )}

                    {testResult.content && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Content Preview</p>
                        <div className="bg-muted p-3 rounded-md max-h-40 overflow-y-auto">
                          <p className="text-xs font-mono whitespace-pre-wrap">
                            {testResult.content.substring(0, 1000)}...
                          </p>
                        </div>
                      </div>
                    )}

                    {testResult.errors.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Errors</p>
                        <div className="space-y-1">
                          {testResult.errors.map((error, idx) => (
                            <p key={idx} className="text-xs text-red-600 dark:text-red-400">{error}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Full Harvest Tab */}
        <TabsContent value="harvest" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Full Harvest with Scrapy V3</CardTitle>
              <CardDescription>
                Harvest leads using free DuckDuckGo search + direct web scraping.
                No API keys required - completely free!
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Keyword Generation Section */}
              <Card className="border-2">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5" />
                    Keyword Generation
                  </CardTitle>
                  <CardDescription>
                    Generate 200 search terms using AI or enter keywords manually
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <RadioGroup
                    value={keywordMode}
                    onValueChange={(value) => setKeywordMode(value as 'generate' | 'manual')}
                    className="flex gap-6"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="generate" id="generate" />
                      <Label htmlFor="generate" className="cursor-pointer">
                        Generate Terms (AI)
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="manual" id="manual" />
                      <Label htmlFor="manual" className="cursor-pointer">
                        Manual Input
                      </Label>
                    </div>
                  </RadioGroup>

                  {keywordMode === 'generate' && (
                    <div className="space-y-4 pt-2 border-t">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Location Mode</Label>
                        <RadioGroup
                          value={locationMode}
                          onValueChange={(value) => setLocationMode(value as 'location-focused' | 'auto')}
                          className="flex gap-6"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="location-focused" id="location-focused" />
                            <Label htmlFor="location-focused" className="cursor-pointer">
                              Location Focused
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="auto" id="auto" />
                            <Label htmlFor="auto" className="cursor-pointer">
                              Auto (Multiple Cities)
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>

                      {locationMode === 'location-focused' && (
                        <div className="space-y-2">
                          <Label htmlFor="city-select" className="text-sm font-medium">
                            Select City
                          </Label>
                          <CityAutocomplete
                            value={selectedCity}
                            onValueChange={setSelectedCity}
                            placeholder="Select or type a city (e.g., Orlando, FL)"
                            disabled={isGenerating}
                          />
                        </div>
                      )}

                      {locationMode === 'auto' && (
                        <div className="text-sm text-muted-foreground bg-muted p-3 rounded-md">
                          Auto mode will generate terms across multiple major US cities automatically.
                        </div>
                      )}

                      <Button
                        onClick={handleGenerateKeywords}
                        disabled={isGenerating || (locationMode === 'location-focused' && !selectedCity)}
                        className="w-full"
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Generating 200 Keywords...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-2" />
                            Generate 200 Keywords
                          </>
                        )}
                      </Button>

                      {generationError && (
                        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 p-3 rounded-md">
                          {generationError}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-2">
                <label className="text-sm font-medium">Keywords (one per line)</label>
                <Textarea
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Enter keywords, one per line&#10;e.g.:&#10;need life insurance quote Kissimmee&#10;looking for life insurance Orlando"
                  rows={8}
                  className="font-mono text-sm"
                  disabled={isHarvesting}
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
                    onChange={(e) => setMaxUrlsPerKeyword(parseInt(e.target.value) || 10)}
                    min={1}
                    max={20}
                    disabled={isHarvesting}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Keywords</label>
                  <Input
                    type="number"
                    value={maxKeywords}
                    onChange={(e) => setMaxKeywords(parseInt(e.target.value) || 10)}
                    min={1}
                    max={20}
                    disabled={isHarvesting}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2 p-4 border rounded-md bg-muted/50">
                <Checkbox
                  id="batch-processing"
                  checked={useBatchProcessing}
                  onCheckedChange={(checked) => setUseBatchProcessing(checked === true)}
                  disabled={isHarvesting}
                />
                <Label
                  htmlFor="batch-processing"
                  className="text-sm font-medium cursor-pointer flex-1"
                >
                  Process in batches (10 keywords at a time)
                  <span className="text-xs text-muted-foreground block font-normal mt-1">
                    Recommended for large keyword lists to avoid timeouts
                  </span>
                </Label>
              </div>

              {batchProgress && (
                <div className="p-4 border rounded-md bg-blue-50 dark:bg-blue-950">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm font-medium">
                      Processing batch {batchProgress.current} of {batchProgress.total}
                    </span>
                  </div>
                </div>
              )}

              <Button
                onClick={handleHarvest}
                disabled={isHarvesting}
                className="w-full"
                size="lg"
              >
                {isHarvesting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {batchProgress 
                      ? `Harvesting Leads... (Batch ${batchProgress.current}/${batchProgress.total})`
                      : 'Harvesting Leads...'}
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 mr-2" />
                    Start Harvest
                  </>
                )}
              </Button>

              {harvestError && (
                <Card className="border-red-500 bg-red-50 dark:bg-red-950">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-2">
                      <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
                      <div>
                        <p className="font-semibold text-red-700 dark:text-red-400">Error</p>
                        <p className="text-sm text-red-600 dark:text-red-300">{harvestError}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {harvestResult && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {harvestResult.success ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-yellow-500" />
                      )}
                      Harvest Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">Leads Found</p>
                        <p className="text-2xl font-bold">{harvestResult.leadsFound}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">Leads Added</p>
                        <p className="text-2xl font-bold text-green-600">{harvestResult.leadsAdded}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">Duplicates</p>
                        <p className="text-2xl font-bold text-yellow-600">{harvestResult.duplicatesSkipped}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">Time</p>
                        <p className="text-2xl font-bold">{formatTime(harvestResult.executionTime)}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">URLs Scraped</p>
                        <p className="text-xl font-semibold">{harvestResult.totalUrlsScraped}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">URLs Failed</p>
                        <p className="text-xl font-semibold text-red-600">{harvestResult.urlsFailed}</p>
                      </div>
                    </div>

                    {harvestResult.searchResults && harvestResult.searchResults.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Search Results by Keyword
                        </p>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {harvestResult.searchResults.map((search, idx) => (
                            <Card key={idx} className="p-3">
                              <div className="space-y-1">
                                <p className="font-semibold text-sm">{search.keyword}</p>
                                <p className="text-xs text-muted-foreground">
                                  Found {search.urlsFound} URL(s)
                                </p>
                                {search.urls.length > 0 && (
                                  <div className="space-y-1 mt-2">
                                    {search.urls.slice(0, 5).map((url, urlIdx) => (
                                      <p key={urlIdx} className="text-xs break-all text-muted-foreground">
                                        • {url}
                                      </p>
                                    ))}
                                    {search.urls.length > 5 && (
                                      <p className="text-xs text-muted-foreground">
                                        ... and {search.urls.length - 5} more
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {harvestResult.scrapedUrls && harvestResult.scrapedUrls.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Scraped URLs Details ({harvestResult.scrapedUrls.length})
                        </p>
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {harvestResult.scrapedUrls.map((urlInfo, idx) => (
                            <Card key={idx} className={`p-3 ${urlInfo.success ? 'border-green-200' : 'border-red-200'}`}>
                              <div className="space-y-2">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <p className="text-sm font-medium break-all">{urlInfo.url}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                      {urlInfo.success ? (
                                        <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                                          <CheckCircle className="w-3 h-3 mr-1" />
                                          Success
                                        </Badge>
                                      ) : (
                                        <Badge variant="outline" className="text-xs bg-red-50 text-red-700">
                                          <XCircle className="w-3 h-3 mr-1" />
                                          Failed
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                {urlInfo.success && (
                                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                                    <div>
                                      <p className="text-muted-foreground">Content</p>
                                      <p className="font-medium">{urlInfo.contentLength.toLocaleString()} chars</p>
                                    </div>
                                    <div>
                                      <p className="text-muted-foreground">Emails</p>
                                      <p className="font-medium">{urlInfo.emailsFound}</p>
                                    </div>
                                    <div>
                                      <p className="text-muted-foreground">Name</p>
                                      <p className="font-medium">{urlInfo.nameFound ? 'Yes' : 'No'}</p>
                                    </div>
                                    <div>
                                      <p className="text-muted-foreground">Phone</p>
                                      <p className="font-medium">{urlInfo.phoneFound ? 'Yes' : 'No'}</p>
                                    </div>
                                    <div>
                                      <p className="text-muted-foreground">City</p>
                                      <p className="font-medium">{urlInfo.cityFound ? 'Yes' : 'No'}</p>
                                    </div>
                                  </div>
                                )}
                                {urlInfo.errors.length > 0 && (
                                  <div className="mt-2">
                                    <p className="text-xs text-red-600 dark:text-red-400">
                                      {urlInfo.errors[0]}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {harvestResult.extractedLeads && harvestResult.extractedLeads.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Extracted Leads ({harvestResult.extractedLeads.length})
                        </p>
                        <div className="space-y-2 max-h-96 overflow-y-auto">
                          {harvestResult.extractedLeads.map((lead) => (
                            <Card key={lead.id} className="p-3">
                              <div className="flex items-start justify-between">
                                <div className="space-y-1 flex-1">
                                  <div className="flex items-center gap-2">
                                    <p className="font-semibold">{lead.name}</p>
                                    <Badge variant="outline" className="text-xs">
                                      {lead.intentTag}
                                    </Badge>
                                  </div>
                                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                    {lead.email && (
                                      <span className="flex items-center gap-1">
                                        <Mail className="w-3 h-3" />
                                        {lead.email}
                                      </span>
                                    )}
                                    {lead.phone && (
                                      <span className="flex items-center gap-1">
                                        <Phone className="w-3 h-3" />
                                        {lead.phone}
                                      </span>
                                    )}
                                    {lead.city && (
                                      <span className="flex items-center gap-1">
                                        <MapPin className="w-3 h-3" />
                                        {lead.city}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Source: {lead.source} | Keyword: {lead.keyword}
                                  </p>
                                </div>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Scoring Results */}
                    {harvestResult.scoringResults && (
                      <div className="border-t pt-4 mt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Target className="w-5 h-5 text-blue-500" />
                          <p className="text-sm font-semibold">Lead Scoring Results</p>
                        </div>
                        {harvestResult.scoringResults.error ? (
                          <div className="bg-red-50 dark:bg-red-950 p-3 rounded-md">
                            <p className="text-xs text-red-600 dark:text-red-400">
                              {harvestResult.scoringResults.error}
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-muted-foreground">Leads Scored</p>
                              <p className="text-xl font-semibold text-blue-600">
                                {harvestResult.scoringResults.scoredCount || 0}
                              </p>
                            </div>
                            {harvestResult.scoringResults.savedWithScoreCount !== undefined && (
                              <div className="space-y-1">
                                <p className="text-sm font-medium text-muted-foreground">Saved with Score</p>
                                <p className="text-xl font-semibold text-green-600">
                                  {harvestResult.scoringResults.savedWithScoreCount || 0}
                                </p>
                              </div>
                            )}
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-muted-foreground">Total Unscored</p>
                              <p className="text-xl font-semibold">
                                {harvestResult.scoringResults.totalUnscored || 0}
                              </p>
                            </div>
                          </div>
                        )}
                        {harvestResult.scoringResults.errors && harvestResult.scoringResults.errors.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-muted-foreground mb-1">Scoring Errors:</p>
                            <div className="space-y-1 max-h-20 overflow-y-auto">
                              {harvestResult.scoringResults.errors.map((error, idx) => (
                                <p key={idx} className="text-xs text-red-600 dark:text-red-400">{error}</p>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Email Generation Results */}
                    {harvestResult.emailResults && (
                      <div className="border-t pt-4 mt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <Mail className="w-5 h-5 text-purple-500" />
                          <p className="text-sm font-semibold">Email Generation Results</p>
                        </div>
                        {harvestResult.emailResults.error ? (
                          <div className="bg-red-50 dark:bg-red-950 p-3 rounded-md">
                            <p className="text-xs text-red-600 dark:text-red-400">
                              {harvestResult.emailResults.error}
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-muted-foreground">Emails Generated</p>
                              <p className="text-xl font-semibold text-purple-600">
                                {harvestResult.emailResults.emailsGenerated || 0}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-muted-foreground">Total Scored</p>
                              <p className="text-xl font-semibold">
                                {harvestResult.emailResults.totalScored || 0}
                              </p>
                            </div>
                          </div>
                        )}
                        {harvestResult.emailResults.errors && harvestResult.emailResults.errors.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-muted-foreground mb-1">Email Generation Errors:</p>
                            <div className="space-y-1 max-h-20 overflow-y-auto">
                              {harvestResult.emailResults.errors.map((error, idx) => (
                                <p key={idx} className="text-xs text-red-600 dark:text-red-400">{error}</p>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {harvestResult.errors.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Errors ({harvestResult.errors.length})
                        </p>
                        <div className="space-y-1 max-h-40 overflow-y-auto bg-muted p-3 rounded-md">
                          {harvestResult.errors.map((error, idx) => (
                            <p key={idx} className="text-xs text-red-600 dark:text-red-400">{error}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

