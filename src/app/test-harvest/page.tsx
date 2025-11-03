'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, TestTube, CheckCircle2, XCircle, AlertCircle, Target, Mail, ArrowRight } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface TestResult {
  keyword: string;
  rawResponse?: any;
  extractedLeads?: any[];
  parseAttempts?: number;
  errors?: string[];
  quotaUsed?: number;
  quotaRemaining?: number;
}

interface ScoredLead {
  lead: any;
  score: {
    intentScore: number;
    intentLabel: 'Hot' | 'Warm' | 'Cold';
    reason: string;
    confidence: number;
  };
}

interface EmailSequenceResult {
  lead: any;
  emails: Array<{
    subject: string;
    body: string;
    sendDelay: number;
    emailType: string;
  }>;
}

export default function LeadHarvestTestPage() {
  const [keyword, setKeyword] = useState('life insurance agent Orlando');
  const [isTesting, setIsTesting] = useState(false);
  const [results, setResults] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Step 2: Lead Scoring
  const [isScoring, setIsScoring] = useState(false);
  const [scoredLeads, setScoredLeads] = useState<ScoredLead[]>([]);
  const [scoringError, setScoringError] = useState<string | null>(null);
  
  // Step 3: Email Generation
  const [isGeneratingEmails, setIsGeneratingEmails] = useState(false);
  const [emailSequences, setEmailSequences] = useState<EmailSequenceResult[]>([]);
  const [emailError, setEmailError] = useState<string | null>(null);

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
      // Reset subsequent steps when new extraction happens
      setScoredLeads([]);
      setEmailSequences([]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsTesting(false);
    }
  };

  const handleScoreLeads = async () => {
    if (!results?.extractedLeads || results.extractedLeads.length === 0) {
      setScoringError('No leads to score. Extract leads first.');
      return;
    }

    setIsScoring(true);
    setScoringError(null);
    setScoredLeads([]);

    try {
      const scored: ScoredLead[] = [];
      
      for (const lead of results.extractedLeads) {
        try {
          const response = await fetch('/api/test-score-lead', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              leadContext: `${lead.name} from ${lead.city} found via ${lead.source} using keyword "${lead.keyword}". Intent tag: ${lead.intentTag}`,
              location: lead.city,
              source: lead.source,
              keyword: lead.keyword,
              intentTag: lead.intentTag,
            }),
          });

          if (!response.ok) {
            throw new Error('Scoring failed');
          }

          const scoreData = await response.json();
          scored.push({
            lead,
            score: scoreData,
          });
        } catch (err: any) {
          console.error(`Failed to score lead ${lead.email}:`, err);
        }
      }

      setScoredLeads(scored);
    } catch (err: any) {
      setScoringError(err.message);
    } finally {
      setIsScoring(false);
    }
  };

  const handleGenerateEmails = async () => {
    if (scoredLeads.length === 0) {
      setEmailError('No scored leads. Score leads first.');
      return;
    }

    setIsGeneratingEmails(true);
    setEmailError(null);
    setEmailSequences([]);

    try {
      const sequences: EmailSequenceResult[] = [];
      
      for (const scoredLead of scoredLeads) {
        try {
          const response = await fetch('/api/test-generate-emails', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              leadName: scoredLead.lead.name,
              leadEmail: scoredLead.lead.email,
              leadCity: scoredLead.lead.city,
              leadContext: `Found via ${scoredLead.lead.source} using keyword "${scoredLead.lead.keyword}". Intent: ${scoredLead.lead.intentTag}`,
              intentScore: scoredLead.score.intentScore,
              intentLabel: scoredLead.score.intentLabel,
            }),
          });

          if (!response.ok) {
            throw new Error('Email generation failed');
          }

          const emailData = await response.json();
          sequences.push({
            lead: scoredLead.lead,
            emails: emailData.emails,
          });
        } catch (err: any) {
          console.error(`Failed to generate emails for ${scoredLead.lead.email}:`, err);
        }
      }

      setEmailSequences(sequences);
    } catch (err: any) {
      setEmailError(err.message);
    } finally {
      setIsGeneratingEmails(false);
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

              {/* Flow Progression */}
              {results.extractedLeads && results.extractedLeads.length > 0 && (
                <div className="pt-4 border-t">
                  <div className="flex items-center gap-2 mb-4">
                    <ArrowRight className="h-5 w-5 text-muted-foreground" />
                    <h3 className="text-lg font-semibold">Next Steps in Flow</h3>
                  </div>
                  
                  <div className="space-y-4">
                    {/* Step 2: Lead Scoring */}
                    <Card className="border-2">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Target className="h-5 w-5 text-primary" />
                            <CardTitle className="text-base">Step 2: Score Leads</CardTitle>
                          </div>
                          <Button 
                            onClick={handleScoreLeads} 
                            disabled={isScoring || scoredLeads.length > 0}
                            size="sm"
                          >
                            {isScoring ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Scoring...
                              </>
                            ) : scoredLeads.length > 0 ? (
                              <>
                                <CheckCircle2 className="h-4 w-4 mr-2" />
                                Scored ({scoredLeads.length})
                              </>
                            ) : (
                              <>
                                <Target className="h-4 w-4 mr-2" />
                                Score All Leads
                              </>
                            )}
                          </Button>
                        </div>
                        <CardDescription>
                          Use AI to score each lead's intent (Hot/Warm/Cold) based on context
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {scoringError && (
                          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg mb-4">
                            <p className="text-sm text-destructive">{scoringError}</p>
                          </div>
                        )}
                        {scoredLeads.length > 0 && (
                          <div className="space-y-2">
                            {scoredLeads.map((scored, idx) => (
                              <div key={idx} className="p-3 border rounded-lg">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <p className="font-medium">{scored.lead.name}</p>
                                    <p className="text-xs text-muted-foreground">{scored.lead.email}</p>
                                  </div>
                                  <Badge 
                                    variant={
                                      scored.score.intentLabel === 'Hot' ? 'destructive' :
                                      scored.score.intentLabel === 'Warm' ? 'default' : 'secondary'
                                    }
                                  >
                                    {scored.score.intentLabel} ({scored.score.intentScore}/100)
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                  {scored.score.reason}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Step 3: Email Generation */}
                    {scoredLeads.length > 0 && (
                      <Card className="border-2">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Mail className="h-5 w-5 text-primary" />
                              <CardTitle className="text-base">Step 3: Generate Email Sequences</CardTitle>
                            </div>
                            <Button 
                              onClick={handleGenerateEmails} 
                              disabled={isGeneratingEmails || emailSequences.length > 0}
                              size="sm"
                            >
                              {isGeneratingEmails ? (
                                <>
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  Generating...
                                </>
                              ) : emailSequences.length > 0 ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4 mr-2" />
                                  Generated ({emailSequences.length})
                                </>
                              ) : (
                                <>
                                  <Mail className="h-4 w-4 mr-2" />
                                  Generate Emails
                                </>
                              )}
                            </Button>
                          </div>
                          <CardDescription>
                            Generate personalized 3-email sequences for each scored lead
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          {emailError && (
                            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg mb-4">
                              <p className="text-sm text-destructive">{emailError}</p>
                            </div>
                          )}
                          {emailSequences.length > 0 && (
                            <Tabs defaultValue="0" className="w-full">
                              <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${Math.min(emailSequences.length, 5)}, 1fr)` }}>
                                {emailSequences.map((seq, idx) => (
                                  <TabsTrigger key={idx} value={idx.toString()} className="text-xs truncate">
                                    {seq.lead.name.split(' ')[0]}
                                  </TabsTrigger>
                                ))}
                              </TabsList>
                              {emailSequences.map((seq, idx) => (
                                <TabsContent key={idx} value={idx.toString()} className="mt-4">
                                  <div className="space-y-4">
                                    <div className="p-3 bg-muted rounded-lg">
                                      <p className="text-sm font-medium">{seq.lead.name}</p>
                                      <p className="text-xs text-muted-foreground">{seq.lead.email} • {seq.lead.city}</p>
                                    </div>
                                    {seq.emails.map((email, emailIdx) => (
                                      <Card key={emailIdx}>
                                        <CardHeader>
                                          <div className="flex items-center justify-between">
                                            <CardTitle className="text-sm">
                                              Email {emailIdx + 1} - {email.emailType === 'introduction' ? 'Introduction' : 
                                                                     email.emailType === 'follow_up' ? 'Follow Up' : 'Final Offer'}
                                            </CardTitle>
                                            <Badge variant="outline">{email.sendDelay}h delay</Badge>
                                          </div>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                          <div>
                                            <p className="text-xs font-medium text-muted-foreground mb-1">Subject:</p>
                                            <p className="text-sm font-semibold">{email.subject}</p>
                                          </div>
                                          <div>
                                            <p className="text-xs font-medium text-muted-foreground mb-1">Body:</p>
                                            <div className="p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                                              {email.body}
                                            </div>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    ))}
                                  </div>
                                </TabsContent>
                              ))}
                            </Tabs>
                          )}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
