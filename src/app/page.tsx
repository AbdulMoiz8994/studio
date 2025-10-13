"use client";

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { DailyStats, Lead } from '@/lib/types';
import StatCards from '@/components/dashboard/stat-cards';
import LeadTable from '@/components/dashboard/lead-table';
import { getDailySummary } from './actions';
import { useUser } from '@/firebase';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const initialLeads: Lead[] = [
  {
    id: '1',
    name: 'Jennifer Aniston',
    email: 'jen.aniston@example.com',
    phone: '555-0101',
    location: 'Los Angeles, CA',
    sourceUrl: 'https://example.com/source1',
    status: 'New',
    score: 'Hot',
    scoreReason: 'Recently searched for "best life insurance for actors" and visited our pricing page.',
    context: 'A-list actress, high net worth, recently had a child.'
  },
  {
    id: '2',
    name: 'David Beckham',
    email: 'david.beckham@example.com',
    phone: '555-0102',
    location: 'London, UK',
    sourceUrl: 'https://example.com/source2',
    status: 'New',
    score: 'Warm',
    scoreReason: 'Downloaded a guide on "retirement planning for athletes".',
    context: 'Retired professional footballer, multiple business ventures, family man.'
  },
  {
    id: '3',
    name: 'Elon Musk',
    email: 'elon.musk@example.com',
    phone: '555-0103',
    location: 'Austin, TX',
    sourceUrl: 'https://example.com/source3',
    status: 'Contacted',
    score: 'Cold',
    scoreReason: 'Mentioned life insurance in a tweet but no direct engagement with our brand.',
    context: 'CEO of multiple tech companies, high-risk ventures, large family.'
  },
  {
    id: '4',
    name: 'Rihanna Fenty',
    email: 'rihanna.fenty@example.com',
    phone: '555-0104',
    location: 'Barbados',
    sourceUrl: 'https://example.com/source4',
    status: 'Engaged',
    score: 'Hot',
    scoreReason: 'Replied to our outreach email asking for a quote.',
    context: 'Musician and founder of Fenty Beauty, new mother, billionaire.'
  },
];

export default function DashboardPage() {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [dailySummary, setDailySummary] = useState('');
  const [isSummaryLoading, setSummaryLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.push('/login');
    }
  }, [user, isUserLoading, router]);


  const stats: DailyStats = useMemo(() => {
    return {
      leadsCollected: leads.length,
      emailsSent: leads.filter(l => l.status !== 'New').length,
      hotLeads: leads.filter(l => l.score === 'Hot').length,
      warmLeads: leads.filter(l => l.score === 'Warm').length,
      coldLeads: leads.filter(l => l.score === 'Cold').length,
      engagementRate: Math.round((leads.filter(l => l.status === 'Engaged' || l.status === 'Converted').length / (leads.filter(l => l.status !== 'New').length || 1)) * 100),
    };
  }, [leads]);
  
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

  useEffect(() => {
    if(user) {
      handleGenerateSummary();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, user]);
  
  if (isUserLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid flex-1 items-start gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
      <div className="grid auto-rows-max items-start gap-4 md:gap-8">
        <StatCards stats={stats} summary={dailySummary} onGenerateSummary={handleGenerateSummary} isSummaryLoading={isSummaryLoading}/>
        <LeadTable leads={leads} setLeads={setLeads} />
      </div>
    </div>
  );
}
