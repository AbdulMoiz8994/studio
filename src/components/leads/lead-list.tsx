
'use client';

import { useState } from 'react';
import {
  MoreHorizontal,
  Mail,
  Sparkles,
  Loader2,
  CheckCircle,
  MessageSquare,
  Phone,
  PhoneOutgoing,
  ChevronRight,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Lead } from '@/lib/types';
import { scoreLead } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import CraftEmailDialog from '@/components/dashboard/craft-email-dialog';
import { cn } from '@/lib/utils';

type LeadListProps = {
  leads: Lead[];
  setLeads: React.Dispatch<React.SetStateAction<Lead[]>>;
};

export default function LeadList({ leads, setLeads }: LeadListProps) {
  const [loadingStates, setLoadingStates] = useState<{ [key: string]: boolean }>({});
  const [craftingEmailLead, setCraftingEmailLead] = useState<Lead | null>(null);
  const { toast } = useToast();

  const handleScoreLead = async (leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || !lead.context) {
      toast({
        variant: 'destructive',
        title: 'Scoring Failed',
        description: 'Lead context is missing.',
      });
      return;
    }

    setLoadingStates((prev) => ({ ...prev, [`score-${leadId}`]: true }));
    try {
      const result = await scoreLead(lead.context);
      setLeads((prevLeads) =>
        prevLeads.map((l) =>
          l.id === leadId ? { ...l, score: result.intentScore, scoreReason: result.reason } : l
        )
      );
      toast({
        title: 'Lead Scored',
        description: `${lead.name} has been scored as ${result.intentScore}.`,
      });
    } catch (error: any) {
      console.error('Failed to score lead:', error);
      const errorMessage = error.message || 'Could not score lead at this time.';
      let errorDescription = 'An unexpected error occurred. Please try again.';

      if (errorMessage.includes('503 Service Unavailable') || errorMessage.includes('model is overloaded')) {
        errorDescription = 'The AI model is currently overloaded. Please try again in a few moments.';
      }

      toast({
        variant: 'destructive',
        title: 'Scoring Failed',
        description: errorDescription,
      });
    } finally {
      setLoadingStates((prev) => ({ ...prev, [`score-${leadId}`]: false }));
    }
  };

  const handleUpdateStatus = (leadId: string, status: Lead['status']) => {
    setLeads((prevLeads) =>
      prevLeads.map((lead) => (lead.id === leadId ? { ...lead, status } : lead))
    );
  };
  
  const statusOptions: Lead['status'][] = ['New', 'Contacted', 'Engaged', 'Converted', 'Unqualified'];

  return (
    <>
      <div className="space-y-2">
        {leads.map((lead) => (
          <Card key={lead.id} className="p-4 flex justify-between items-center">
            <div className="flex-1">
              <p className="font-medium">{lead.name}</p>
              <p className="text-sm text-muted-foreground">
                {lead.location} &bull; {lead.status}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Card>
        ))}
      </div>
      {craftingEmailLead && (
        <CraftEmailDialog
          lead={craftingEmailLead}
          isOpen={!!craftingEmailLead}
          onClose={() => setCraftingEmailLead(null)}
        />
      )}
    </>
  );
}
