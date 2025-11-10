
"use client";

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { RecentActivity } from '@/lib/types';
import StatCards from '@/components/dashboard/stat-cards';
import { getDailySummary } from './actions';
import { useUser } from '@/firebase';
import { Loader2, Bot, RefreshCw, Zap, Target, Mail, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import RecentActivityFeed from '@/components/dashboard/recent-activity-feed';
import type { WriteDailySummaryInput } from '@/ai/flows/write-daily-summary';

export default function DashboardPage() {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [dailySummary, setDailySummary] = useState('');
  const [isSummaryLoading, setSummaryLoading] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [leadsStats, setLeadsStats] = useState({
    totalLeads: 0,
    hotLeads: 0,
    warmLeads: 0,
    coldLeads: 0,
    unscoredLeads: 0,
    emailsQueued: 0,
    recentLeads: 0,
  });
  const { toast } = useToast();

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router]);

  // Fetch leads statistics and recent activity
  useEffect(() => {
    if (!user) return;

    const fetchLeadsData = async () => {
      setIsLoadingStats(true);
      try {
        // Fetch stats
        const statsResponse = await fetch('/api/leads/stats');
        if (statsResponse.ok) {
          const statsData = await statsResponse.json();
          if (statsData.success) {
            setLeadsStats(statsData.stats);
          }
        }

        // Fetch recent activity
        const activityResponse = await fetch('/api/leads/recent-activity');
        if (activityResponse.ok) {
          const activityData = await activityResponse.json();
          if (activityData.success) {
            setRecentActivities(activityData.activities);
          }
        }
      } catch (error: any) {
        console.error('Failed to fetch leads data:', error);
      } finally {
        setIsLoadingStats(false);
      }
    };

    fetchLeadsData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchLeadsData, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const stats: WriteDailySummaryInput & { adsRunning: number, adConversionRate: number } = useMemo(() => {
    // Use real data from database, with fallbacks
    return {
      leadsCollected: leadsStats.totalLeads,
      emailsSent: leadsStats.emailsQueued,
      hotLeads: leadsStats.hotLeads,
      warmLeads: leadsStats.warmLeads,
      coldLeads: leadsStats.coldLeads,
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
  }, [leadsStats]);
  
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

  const handleLeadHarvest = () => {
    router.push('/test-harvest');
  };

  const handleScrapyHarvest = () => {
    router.push('/scrapy-harvest');
  };

  const handleScoreLeads = async () => {
    setSummaryLoading(true);
    try {
      const response = await fetch('/api/lead-automation/score', {
        method: 'POST',
      });

      const result = await response.json();

      if (result.success) {
        toast({
          title: 'Leads Scored Successfully',
          description: result.message || `Scored ${result.scoredCount} leads`,
        });
        
        // Refresh stats after scoring
        const statsResponse = await fetch('/api/leads/stats');
        if (statsResponse.ok) {
          const statsData = await statsResponse.json();
          if (statsData.success) {
            setLeadsStats(statsData.stats);
          }
        }
      } else {
        toast({
          variant: 'destructive',
          title: 'Scoring Failed',
          description: result.error || 'Failed to score leads',
        });
      }
    } catch (error: any) {
      console.error('Failed to score leads:', error);
      toast({
        variant: 'destructive',
        title: 'Scoring Failed',
        description: error.message || 'An error occurred while scoring leads',
      });
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleViewLeads = () => {
    router.push('/leads');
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
              <Users className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">
                Leads Overview
              </CardTitle>
            </div>
            <CardDescription>
              Your lead collection summary
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoadingStats ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : (
              <>
                <div className="text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Leads:</span>
                    <span className="font-medium">{leadsStats.totalLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Hot Leads:</span>
                    <span className="font-medium text-red-600">{leadsStats.hotLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Warm Leads:</span>
                    <span className="font-medium text-orange-600">{leadsStats.warmLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cold Leads:</span>
                    <span className="font-medium text-blue-600">{leadsStats.coldLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Unscored:</span>
                    <span className="font-medium">{leadsStats.unscoredLeads}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Recent (24h):</span>
                    <span className="font-medium">{leadsStats.recentLeads}</span>
                  </div>
                </div>
                <Button 
                  onClick={handleViewLeads} 
                  className="w-full mt-4"
                  size="sm"
                  variant="default"
                >
                  <Users className="h-4 w-4 mr-2" />
                  View All Leads
                </Button>
              </>
            )}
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
              className="w-full"
              size="sm"
              disabled={true}
              variant="secondary"
            >
              <Zap className="h-4 w-4 mr-2" />
              Harvest Leads (Google Search) - Disabled
            </Button>
            <Button 
              onClick={handleScrapyHarvest} 
              className="w-full"
              size="sm"
              variant="default"
            >
              <Zap className="h-4 w-4 mr-2" />
              Scrapy Harvest
            </Button>
            <Button 
              onClick={handleScoreLeads} 
              disabled={isSummaryLoading}
              variant="outline"
              className="w-full"
              size="sm"
            >
              {isSummaryLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Scoring Leads...
                </>
              ) : (
                <>
                  <Target className="h-4 w-4 mr-2" />
                  Score Leads (Top 50)
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className='flex items-center gap-2'>
              <Mail className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">
                Automation Summary
              </CardTitle>
            </div>
            <CardDescription>
              Current automation metrics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoadingStats ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : (
              <div className="text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Keywords Generated:</span>
                  <span className="font-medium">300+</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Leads Harvested:</span>
                  <span className="font-medium">{leadsStats.totalLeads}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Leads Scored:</span>
                  <span className="font-medium">{leadsStats.hotLeads + leadsStats.warmLeads + leadsStats.coldLeads}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Emails Queued:</span>
                  <span className="font-medium">{leadsStats.emailsQueued}</span>
                </div>
              </div>
            )}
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
