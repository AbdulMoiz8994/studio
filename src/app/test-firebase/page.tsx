'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, CheckCircle, XCircle, Database, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import type { InsuranceLead } from '@/lib/types';

interface TestResult {
  name: string;
  success: boolean;
  message: string;
  details?: any;
  error?: string;
}

export default function TestFirebasePage() {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<TestResult[]>([]);
  const [testLead, setTestLead] = useState<InsuranceLead>({
    id: 'test_' + Date.now(),
    name: 'Test User',
    email: 'test@example.com',
    phone: '555-123-4567',
    city: 'Orlando',
    source: 'Test',
    sourceUrl: 'https://example.com/test',
    keyword: 'test keyword',
    intentTag: 'general',
    dateFound: new Date().toISOString(),
    status: 'New',
  });

  const runTest = async (testName: string, testFn: () => Promise<any>) => {
    try {
      const result = await testFn();
      // Check if result indicates failure even though no exception was thrown
      if (result.success === false) {
        return {
          name: testName,
          success: false,
          message: result.message || 'Test failed',
          error: result.error || result.errorAnalysis?.errorMessage || result.errorAnalysis?.error || 'Unknown error',
          details: result,
        };
      }
      return {
        name: testName,
        success: true,
        message: result.message || 'Test passed',
        details: result,
      };
    } catch (error: any) {
      // Try to extract error from response if it's a fetch error
      let errorMessage = error.message || error.toString();
      if (error.response) {
        try {
          const errorData = await error.response.json();
          errorMessage = errorData.error || errorData.errorAnalysis?.errorMessage || errorMessage;
        } catch {
          // Ignore JSON parse errors
        }
      }
      return {
        name: testName,
        success: false,
        message: 'Test failed',
        error: errorMessage,
        details: error,
      };
    }
  };

  const testFirebaseConnection = async () => {
    const response = await fetch('/api/test-firebase/connection');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Connection failed');
    return data;
  };

  const testReadLeads = async () => {
    const response = await fetch('/api/test-firebase/read');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Read failed');
    return data;
  };

  const testWriteLead = async () => {
    const response = await fetch('/api/test-firebase/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead: testLead }),
    });
    const data = await response.json();
    if (!response.ok) {
      // Return the error data so it can be displayed
      return data;
    }
    return data;
  };

  const testWriteLeadWithDefaults = async () => {
    // Test with minimal required fields only
    const minimalLead = {
      id: 'test_minimal_' + Date.now(),
      name: 'Minimal Test',
      email: 'minimal@example.com',
      city: 'Orlando',
      source: 'Test',
      sourceUrl: 'https://example.com',
      keyword: 'test',
      intentTag: 'general',
      dateFound: new Date().toISOString(),
      status: 'New',
    };

    const response = await fetch('/api/test-firebase/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead: minimalLead }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Write failed');
    return data;
  };

  const testQueryLeads = async () => {
    const response = await fetch('/api/test-firebase/query');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Query failed');
    return data;
  };

  const testRulesValidation = async () => {
    const response = await fetch('/api/test-firebase/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead: testLead }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Rules validation failed');
    return data;
  };

  const testDebugRules = async () => {
    const response = await fetch('/api/test-firebase/debug-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead: testLead }),
    });
    const data = await response.json();
    if (!response.ok) {
      // Return the error data so it can be displayed
      return data;
    }
    return data;
  };

  const testCheckRules = async () => {
    const response = await fetch('/api/test-firebase/check-rules');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Check rules failed');
    return data;
  };

  const handleRunAllTests = async () => {
    setIsRunning(true);
    setResults([]);

    const tests = [
      { name: 'Firebase Connection', fn: testFirebaseConnection },
      { name: 'Read Leads Collection', fn: testReadLeads },
      { name: 'Check Rules Status', fn: testCheckRules },
      { name: 'Write Lead (Full Data)', fn: testWriteLead },
      { name: 'Write Lead (Minimal Data)', fn: testWriteLeadWithDefaults },
      { name: 'Query Leads', fn: testQueryLeads },
      { name: 'Rules Validation', fn: testRulesValidation },
      { name: 'Debug Rules (Detailed)', fn: testDebugRules },
    ];

    const testResults: TestResult[] = [];
    for (const test of tests) {
      const result = await runTest(test.name, test.fn);
      testResults.push(result);
      setResults([...testResults]);
      await new Promise(resolve => setTimeout(resolve, 500)); // Small delay between tests
    }

    setIsRunning(false);
  };

  const handleRunSingleTest = async (testName: string, testFn: () => Promise<any>) => {
    setIsRunning(true);
    const result = await runTest(testName, testFn);
    setResults([result]);
    setIsRunning(false);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Firebase Connection Test</h1>
          <p className="text-muted-foreground mt-2">
            Test Firebase connection, read/write operations, and security rules
          </p>
        </div>
        <Badge variant="outline" className="text-lg px-4 py-2">
          <Database className="w-4 h-4 mr-2" />
          Debug Mode
        </Badge>
      </div>

      {/* Test Lead Data */}
      <Card>
        <CardHeader>
          <CardTitle>Test Lead Data</CardTitle>
          <CardDescription>
            Sample lead data that will be used for write tests
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-muted p-4 rounded-md">
            <pre className="text-xs overflow-auto">
              {JSON.stringify(testLead, null, 2)}
            </pre>
          </div>
          <Button
            onClick={() => setTestLead({
              ...testLead,
              id: 'test_' + Date.now(),
            })}
            variant="outline"
            size="sm"
            className="mt-4"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Generate New Test ID
          </Button>
        </CardContent>
      </Card>

      {/* Test Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Run Tests</CardTitle>
          <CardDescription>
            Test Firebase connection and operations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={handleRunAllTests}
              disabled={isRunning}
              className="flex-1"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Running Tests...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4 mr-2" />
                  Run All Tests
                </>
              )}
            </Button>
            <Button
              onClick={() => handleRunSingleTest('Firebase Connection', testFirebaseConnection)}
              disabled={isRunning}
              variant="outline"
            >
              Test Connection
            </Button>
            <Button
              onClick={() => handleRunSingleTest('Read Leads', testReadLeads)}
              disabled={isRunning}
              variant="outline"
            >
              Test Read
            </Button>
            <Button
              onClick={() => handleRunSingleTest('Write Lead', testWriteLead)}
              disabled={isRunning}
              variant="outline"
            >
              Test Write
            </Button>
            <Button
              onClick={() => handleRunSingleTest('Check Rules', testCheckRules)}
              disabled={isRunning}
              variant="outline"
            >
              Check Rules
            </Button>
            <Button
              onClick={() => handleRunSingleTest('Debug Rules', testDebugRules)}
              disabled={isRunning}
              variant="outline"
            >
              Debug Rules
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Test Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test Results</CardTitle>
            <CardDescription>
              {results.filter(r => r.success).length} of {results.length} tests passed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {results.map((result, idx) => (
              <Card key={idx} className={result.success ? 'border-green-200' : 'border-red-200'}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {result.success ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-500" />
                      )}
                      <CardTitle className="text-base">{result.name}</CardTitle>
                    </div>
                    <Badge variant={result.success ? 'default' : 'destructive'}>
                      {result.success ? 'PASS' : 'FAIL'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div>
                    <p className="text-sm font-medium">Message:</p>
                    <p className="text-sm text-muted-foreground">{result.message}</p>
                  </div>
                  {result.error && (
                    <div>
                      <p className="text-sm font-medium text-red-600">Error:</p>
                      <div className="bg-red-50 dark:bg-red-950 p-3 rounded-md mt-1">
                        <p className="text-xs text-red-600 dark:text-red-400 font-mono">
                          {result.error}
                        </p>
                      </div>
                    </div>
                  )}
                  {result.details?.errorAnalysis && (
                    <div>
                      <p className="text-sm font-medium text-orange-600">Error Analysis:</p>
                      <div className="bg-orange-50 dark:bg-orange-950 p-3 rounded-md mt-1 space-y-2">
                        <div>
                          <p className="text-xs font-semibold">Error Type:</p>
                          <p className="text-xs text-orange-600 dark:text-orange-400">
                            {result.details.errorAnalysis.errorType || 'PERMISSION_DENIED'}
                          </p>
                        </div>
                        {result.details.errorAnalysis.validation && (
                          <div>
                            <p className="text-xs font-semibold">Validation Results:</p>
                            <div className="text-xs space-y-1 mt-1">
                              {Object.entries(result.details.errorAnalysis.validation).map(([key, value]) => (
                                <div key={key} className="flex justify-between">
                                  <span className="text-muted-foreground">{key}:</span>
                                  <span className={value ? 'text-green-600' : 'text-red-600'}>
                                    {String(value)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {result.details.errorAnalysis.troubleshooting && (
                          <div>
                            <p className="text-xs font-semibold">Troubleshooting Steps:</p>
                            <ul className="text-xs list-disc list-inside mt-1 space-y-1">
                              {result.details.errorAnalysis.troubleshooting.map((step: string, idx: number) => (
                                <li key={idx} className="text-orange-600 dark:text-orange-400">{step}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {result.details && (
                    <div>
                      <p className="text-sm font-medium">Full Response:</p>
                      <div className="bg-muted p-3 rounded-md mt-1 max-h-60 overflow-auto">
                        <pre className="text-xs">
                          {JSON.stringify(result.details, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Debugging Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            Debugging Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>
            <p className="font-medium">If "Write Lead" fails:</p>
            <ul className="list-disc list-inside ml-4 text-muted-foreground">
              <li>Check that Firestore rules are deployed in Firebase Console</li>
              <li>Verify rules allow server-side writes (check firestore.rules file)</li>
              <li>Ensure all required fields are present (id, name, email, city, source, sourceUrl, keyword, intentTag, dateFound, status)</li>
              <li>Check that document ID matches the lead.id field</li>
              <li>Review error message for specific field validation issues</li>
            </ul>
          </div>
          <div>
            <p className="font-medium">If "Connection" fails:</p>
            <ul className="list-disc list-inside ml-4 text-muted-foreground">
              <li>Verify Firebase config is correct in src/firebase/config.ts</li>
              <li>Check that Firestore is enabled in Firebase Console</li>
              <li>Ensure project ID matches: studio-3920458423-c2b54</li>
            </ul>
          </div>
          <div>
            <p className="font-medium">If "Read Leads" fails:</p>
            <ul className="list-disc list-inside ml-4 text-muted-foreground">
              <li>Check Firestore rules allow read access</li>
              <li>Verify insuranceLeads collection exists</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

