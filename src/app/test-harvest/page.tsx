'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, TestTube, XCircle, AlertCircle } from 'lucide-react';

interface TestResult {
  keyword: string;
  rawResponse?: any;
  extractedLeads?: any[];
  parseAttempts?: number;
  errors?: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}


export default function LeadHarvestTestPage() {
  const [keyword, setKeyword] = useState('life insurance agent Orlando');
  const [isTesting, setIsTesting] = useState(false);
  const [results, setResults] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleTest = async () => {
    setIsTesting(true);
    setError(null);
    setResults(null);

    try {
      const response = await fetch('/api/test-lead-extraction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Test failed');
      }

      setResults(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsTesting(false);
    }
  };


  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-2">
        <TestTube className="h-6 w-6" />
        <h1 className="text-3xl font-bold">Lead Harvest Test & Debug</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Test Single Keyword Extraction</CardTitle>
          <CardDescription>
            Test how the system searches and extracts leads from a single keyword.
            Use this to refine extraction logic before running full harvests.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Enter keyword to test (e.g., life insurance agent Orlando)"
              className="flex-1"
            />
            <Button onClick={handleTest} disabled={isTesting || !keyword}>
              {isTesting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Testing...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  Test Extraction
                </>
              )}
            </Button>
          </div>

          {error && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
              <XCircle className="h-5 w-5 text-destructive mt-0.5" />
              <div>
                <p className="font-semibold text-destructive">Error</p>
                <p className="text-sm">{error}</p>
              </div>
            </div>
          )}

          {results && (
            <div className="space-y-4">
              {/* Quota Info */}
              {results.quotaUsed !== undefined && (
                <div className="p-4 bg-muted rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">API Quota</span>
                    <Badge variant={results.quotaRemaining && results.quotaRemaining > 10 ? 'default' : 'destructive'}>
                      {results.quotaUsed} / 100 used ({results.quotaRemaining} remaining)
                    </Badge>
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{results.extractedLeads?.length || 0}</div>
                    <p className="text-xs text-muted-foreground">Leads Extracted</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{results.rawResponse?.items?.length || 0}</div>
                    <p className="text-xs text-muted-foreground">Search Results</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{results.parseAttempts || 0}</div>
                    <p className="text-xs text-muted-foreground">Parse Attempts</p>
                  </CardContent>
                </Card>
              </div>

              {/* Raw API Response */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Raw Search API Response</CardTitle>
                  <CardDescription>
                    What Google Custom Search API returned
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <pre className="bg-muted p-4 rounded-lg overflow-auto text-xs max-h-96">
                    {JSON.stringify(results.rawResponse, null, 2)}
                  </pre>
                </CardContent>
              </Card>

              {/* Extracted Leads */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    Extracted Leads ({results.extractedLeads?.length || 0})
                  </CardTitle>
                  <CardDescription>
                    What the parser extracted from the search results
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {results.extractedLeads && results.extractedLeads.length > 0 ? (
                    <div className="space-y-4">
                      {results.extractedLeads.map((lead, idx) => (
                        <Card key={idx} className="border">
                          <CardContent className="pt-4">
                            <div className="space-y-2">
                              <div className="flex items-start justify-between">
                                <div>
                                  <p className="font-semibold">{lead.name || 'Unknown'}</p>
                                  <p className="text-sm text-muted-foreground">{lead.email || 'No email'}</p>
                                  {lead.phone && (
                                    <p className="text-sm text-muted-foreground">{lead.phone}</p>
                                  )}
                                </div>
                                <Badge variant="outline">{lead.city || 'Unknown'}</Badge>
                              </div>
                              <div className="text-xs space-y-1">
                                <p><strong>Source:</strong> {lead.source}</p>
                                <p><strong>URL:</strong> <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{lead.sourceUrl}</a></p>
                                <p><strong>Intent Tag:</strong> {lead.intentTag}</p>
                              </div>
                              <details className="text-xs">
                                <summary className="cursor-pointer text-muted-foreground">Raw Data</summary>
                                <pre className="mt-2 bg-muted p-2 rounded overflow-auto">
                                  {JSON.stringify(lead, null, 2)}
                                </pre>
                              </details>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <AlertCircle className="h-8 w-8 mx-auto mb-2" />
                      <p>No leads extracted from this search</p>
                      <p className="text-xs mt-2">
                        Check the raw response to see what data is available
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Errors */}
              {results.errors && results.errors.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg text-destructive">Errors</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {results.errors.map((err, idx) => (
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
    </div>
  );
}
