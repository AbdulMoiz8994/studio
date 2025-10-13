'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Sparkles, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generateAdCopyAction } from '@/app/actions';
import type { GenerateAdCopyOutput } from '@/ai/flows/generate-ad-copy';

export default function AdsManagerPage() {
  const [objective, setObjective] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [platform, setPlatform] = useState('Facebook');
  const [isLoading, setIsLoading] = useState(false);
  const [adCopy, setAdCopy] = useState<GenerateAdCopyOutput | null>(null);
  const { toast } = useToast();

  const handleGenerateAdCopy = async () => {
    if (!objective || !targetAudience) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please provide both an objective and a target audience.',
      });
      return;
    }
    setIsLoading(true);
    setAdCopy(null);
    try {
      const result = await generateAdCopyAction({ objective, targetAudience, platform });
      setAdCopy(result);
    } catch (error: any) {
      console.error('Failed to generate ad copy:', error);
       const errorMessage = error.message || "Could not generate ad copy at this time.";
       let errorDescription = "An unexpected error occurred. Please try again.";
      if (errorMessage.includes("503 Service Unavailable") || errorMessage.includes("model is overloaded")) {
        errorDescription = "The AI model is currently overloaded. Please try again in a few moments.";
      }
      toast({
        variant: 'destructive',
        title: 'Ad Copy Generation Failed',
        description: errorDescription,
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to Clipboard",
    });
  };

  return (
    <div className="flex-1 space-y-4 p-4 sm:px-6 sm:py-0 md:space-y-8">
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6">
        <h1 className="text-xl font-semibold">Ad Copy Generator</h1>
      </header>
      <div className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Create New Ad</CardTitle>
            <CardDescription>Generate compelling ad copy with AI.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="objective">Campaign Objective</Label>
              <Input
                id="objective"
                placeholder="e.g., Generate leads for term life insurance"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="audience">Target Audience</Label>
              <Textarea
                id="audience"
                placeholder="e.g., New parents aged 30-45, interested in financial planning, living in urban areas."
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="platform">Platform</Label>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger id="platform">
                  <SelectValue placeholder="Select a platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Facebook">Facebook / Instagram</SelectItem>
                  <SelectItem value="Google">Google Ads</SelectItem>
                  <SelectItem value="Social Media">General Social Media</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerateAdCopy} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Generate Ad
            </Button>
          </CardContent>
        </Card>

        <Card className={adCopy || isLoading ? 'block' : 'hidden'}>
          <CardHeader>
            <CardTitle>Generated Ad Copy</CardTitle>
            <CardDescription>Review and copy your new ad content.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-2">Generating ad copy...</span>
              </div>
            ) : adCopy && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="ad-headline">Headline</Label>
                   <div className="relative">
                    <Input id="ad-headline" value={adCopy.headline} readOnly />
                    <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7" onClick={() => handleCopyToClipboard(adCopy.headline)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ad-body">Body</Label>
                   <div className="relative">
                    <Textarea id="ad-body" value={adCopy.body} readOnly className="h-48" />
                     <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7" onClick={() => handleCopyToClipboard(adCopy.body)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ad-cta">Call to Action</Label>
                   <div className="relative">
                    <Input id="ad-cta" value={adCopy.callToAction} readOnly />
                     <Button variant="ghost" size="icon" className="absolute top-1 right-1 h-7 w-7" onClick={() => handleCopyToClipboard(adCopy.callToAction)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
