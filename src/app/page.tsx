
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { RecentActivity } from '@/lib/types';
import StatCards from '@/components/dashboard/stat-cards';
import { getDailySummary, triggerLeadHarvest, scoreAllLeads } from './actions';
import { useUser } from '@/firebase';
import { Loader2, Bot, RefreshCw, Zap, Target, Mail } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import RecentActivityFeed from '@/components/dashboard/recent-activity-feed';
import type { WriteDailySummaryInput } from '@/ai/flows/write-daily-summary';

const initialRecentActivities: RecentActivity[] = [
  { id: '1', type: 'New Lead', description: 'from Website', leadName: 'Jennifer Aniston', timestamp: '2 minutes ago' },
  { id: '2', type: 'Status Update', description: 'to Engaged', leadName: 'Rihanna Fenty', timestamp: '1 hour ago' },
  { id: '3', type: 'Email Sent', description: 'AI Cold Outreach', leadName: 'Elon Musk', timestamp: '3 hours ago' },
  { id: '4', type: 'Scored Lead', description: 'as Warm', leadName: 'David Beckham', timestamp: '1 day ago' },
]

export default function DashboardPage() {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const [recentActivities] = useState<RecentActivity[]>(initialRecentActivities);
  const [dailySummary, setDailySummary] = useState('');
  const [isSummaryLoading, setSummaryLoading] = useState(false);
  const [isHarvesting, setIsHarvesting] = useState(false);
  const [isScoring, setIsScoring] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router]);

  const stats: WriteDailySummaryInput & { adsRunning: number, adConversionRate: number } = useMemo(() => {
    // This should be replaced with live data from Firestore in a real app
    return {
      leadsCollected: 25,
      emailsSent: 50,
      hotLeads: 5,
      warmLeads: 10,
      coldLeads: 10,
      smsLeads: 2,
      smsOpenRate: 85,
      smsResponseRate: 25,
      emailLeads: 10,
      emailOpenRate: 60,
      emailResponseRate: 15,
      websiteLeads: 18,
      aiAgentCallLeads: 3,
      liveAgentCallLeads: 5,
      policiesInUnderwriting: 7,
      policiesSubmitted: 4,
      adsRunning: 5,
      adConversionRate: 2.5,
    };
  }, []);
  
  const handleGenerateSummary = async () => {
    setSummaryLoading(true);
    try {
      const result = await getDailySummary(stats);
      setDailySummary(result.summary);
    } catch (error: any) {
      console.error("Failed to generate summary:", error);
      const errorMessage = error.message || "Could not generate summary at this time.";
      let errorDescription = "An unexpected error occurred. Please try again.";
      if (errorMessage.includes("503 Service Unavailable") || errorMessage.includes("model is overloaded")) {
        errorDescription = "The AI model is currently overloaded. Please try again in a few moments.";
      }
      setDailySummary("Could not generate summary at this time.");
      toast({
        variant: "destructive",
        title: "Summary Generation Failed",
        description: errorDescription,
      });
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleLeadHarvest = async () => {
    setIsHarvesting(true);
    try {
      const result = await triggerLeadHarvest();
      toast({
        title: "Lead Harvest Complete",
        description: `Found ${result.leadsFound} leads, added ${result.leadsAdded} new leads.`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Harvest Failed",
        description: error.message || "Could not harvest leads at this time.",
      });
    } finally {
      setIsHarvesting(false);
    }
  };

  const handleScoreLeads = async () => {
    setIsScoring(true);
    try {
      const result = await scoreAllLeads();
      toast({
        title: "Lead Scoring Complete",
        description: `Scored ${result.scoredCount} out of ${result.totalUnscored} unscored leads.`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Scoring Failed",
        description: error.message || "Could not score leads at this time.",
      });
    } finally {
      setIsScoring(false);
    }
  };

  useEffect(() => {
    if(user) {
      handleGenerateSummary();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
  
  if (isUserLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-4 p-4 sm:px-6 sm:py-0 md:space-y-8">
       <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {user.displayName || user.email?.split('@')[0] || 'Agent'}!</h1>
          <p className="text-muted-foreground">Here's a look at what's happening with your leads today.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="sm:col-span-2 md:col-span-4">
           <CardHeader className="pb-2 flex-row items-center justify-between">
              <div className='flex items-center gap-2'>
                <Bot className="h-5 w-5 text-primary" />
                <CardTitle className="text-base font-semibold">
                    AI Daily Summary
                </CardTitle>
              </div>
              <Button variant="ghost" size="icon" onClick={handleGenerateSummary} disabled={isSummaryLoading}>
                  <RefreshCw className={`h-4 w-4 ${isSummaryLoading ? 'animate-spin' : ''}`} />
              </Button>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {isSummaryLoading && !dailySummary ? "Generating your daily report..." : dailySummary || "Click the refresh button to generate your daily summary."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className='flex items-center gap-2'>
              <Zap className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">
                Lead Automation
              </CardTitle>
            </div>
            <CardDescription>
              Manual triggers for automation processes
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button 
              onClick={handleLeadHarvest} 
              disabled={isHarvesting}
              className="w-full"
              size="sm"
            >
              {isHarvesting ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Zap className="h-4 w-4 mr-2" />
              )}
              Harvest Leads
            </Button>
            <Button 
              onClick={handleScoreLeads} 
              disabled={isScoring}
              variant="outline"
              className="w-full"
              size="sm"
            >
              {isScoring ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Target className="h-4 w-4 mr-2" />
              )}
              Score Leads
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className='flex items-center gap-2'>
              <Mail className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">
                Automation Status
              </CardTitle>
            </div>
            <CardDescription>
              Current automation metrics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Keywords Generated:</span>
                <span className="font-medium">300+</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Leads Harvested:</span>
                <span className="font-medium">{stats.leadsCollected}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Leads Scored:</span>
                <span className="font-medium">{stats.hotLeads + stats.warmLeads + stats.coldLeads}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Emails Queued:</span>
                <span className="font-medium">{stats.emailsSent}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-2">
        <StatCards stats={stats} />
        <RecentActivityFeed activities={recentActivities} />
      </div>
    </div>
  );
}
