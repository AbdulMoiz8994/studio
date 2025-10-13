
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
  ClipboardList,
  MapPin,
  FileText,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { type CollectionReference, doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useFirestore } from '@/firebase';


type LeadListProps = {
  collectionRef: CollectionReference | null;
  filteredLeads: Lead[];
};

const scoreColorMap: { [key: string]: string } = {
  Hot: 'bg-red-500',
  Warm: 'bg-yellow-500',
  Cold: 'bg-blue-500',
};

export default function LeadList({ collectionRef, filteredLeads }: LeadListProps) {
  const [loadingStates, setLoadingStates] = useState<{ [key: string]: boolean }>({});
  const [craftingEmailLead, setCraftingEmailLead] = useState<Lead | null>(null);
  const { toast } = useToast();
  const firestore = useFirestore();

  const handleScoreLead = async (lead: Lead) => {
    if (!lead || !lead.id || !lead.context) {
      toast({
        variant: 'destructive',
        title: 'Scoring Failed',
        description: 'Lead context or ID is missing.',
      });
      return;
    }
    if (!collectionRef) return;


    setLoadingStates((prev) => ({ ...prev, [`score-${lead.id}`]: true }));
    try {
      const result = await scoreLead(lead.context);
      
      const leadRef = doc(firestore, collectionRef.path, lead.id);
      updateDocumentNonBlocking(leadRef, { score: result.intentScore, scoreReason: result.reason });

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
      setLoadingStates((prev) => ({ ...prev, [`score-${lead.id}`]: false }));
    }
  };

  const handleUpdateStatus = (leadId: string, status: Lead['status']) => {
    if (!collectionRef || !leadId) return;
    const leadRef = doc(firestore, collectionRef.path, leadId);
    updateDocumentNonBlocking(leadRef, { status });
  };
  
  const statusOptions: Lead['status'][] = ['New', 'Contacted', 'Engaged', 'Converted', 'Unqualified'];

  return (
    <>
      <div className="space-y-4">
        {filteredLeads.map((lead, index) => (
          <Sheet key={lead.id}>
            <SheetTrigger asChild>
              <Card className="p-4 flex justify-between items-start cursor-pointer">
                <div className="flex items-start gap-4 flex-1">
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium text-muted-foreground">{index + 1}.</span>
                    {lead.score && (
                      <span className={cn("h-3 w-3 rounded-full mt-1.5 flex-shrink-0", scoreColorMap[lead.score])}></span>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{lead.name}</p>
                    <div className="text-sm text-muted-foreground space-y-1 mt-1">
                      {lead.email && <div className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /><span>{lead.email}</span></div>}
                      {lead.phone && <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /><span>{lead.phone}</span></div>}
                      {lead.location && <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /><span>{lead.location}</span></div>}
                      {lead.licenseNumber && <div className="flex items-center gap-2"><FileText className="h-3.5 w-3.5" /><span>Lic #: {lead.licenseNumber}</span></div>}
                    </div>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  <Badge variant="outline">{lead.status}</Badge>
                   <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setCraftingEmailLead(lead)} disabled={!lead.context}>
                        <Mail className="mr-2 h-4 w-4" />
                        AI Email
                      </DropdownMenuItem>
                       <DropdownMenuItem>
                        <MessageSquare className="mr-2 h-4 w-4" />
                        AI SMS
                      </DropdownMenuItem>
                      <DropdownMenuItem>
                        <Phone className="mr-2 h-4 w-4" />
                        AI Call
                      </DropdownMenuItem>
                       <DropdownMenuItem>
                        <PhoneOutgoing className="mr-2 h-4 w-4" />
                        Agent Call
                      </DropdownMenuItem>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <CheckCircle className="mr-2 h-4 w-4" />
                          Update Status
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          {statusOptions.map(status => (
                             <DropdownMenuItem key={status} onClick={() => handleUpdateStatus(lead.id, status)} disabled={!lead.id}>
                              {status}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => handleScoreLead(lead)} disabled={!lead.context || !lead.id}>
                        {loadingStates[`score-${lead.id}`] ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="mr-2 h-4 w-4" />
                        )}
                        Score Lead
                      </DropdownMenuItem>
                       <DropdownMenuItem>
                        <ClipboardList className="mr-2 h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Card>
            </SheetTrigger>
             <SheetContent>
                <SheetHeader>
                  <SheetTitle>{lead.name}</SheetTitle>
                  <SheetDescription>
                    {lead.location} &bull; {lead.email}
                  </SheetDescription>
                </SheetHeader>
                <div className="py-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><ClipboardList className='w-4 h-4' /> Lead Details</h3>
                  <div className="text-sm space-y-2 text-muted-foreground">
                    <p><span className="font-semibold text-foreground">Phone:</span> {lead.phone}</p>
                    <p><span className="font-semibold text-foreground">Status:</span> {lead.status}</p>
                    <p><span className="font-semibold text-foreground">Score:</span> {lead.score || 'Not Scored'}</p>
                    {lead.scoreReason && <p><span className="font-semibold text-foreground">Reason:</span> {lead.scoreReason}</p>}
                    {lead.licenseNumber && <p><span className="font-semibold text-foreground">License Number:</span> {lead.licenseNumber}</p>}
                    {lead.npnNumber && <p><span className="font-semibold text-foreground">NPN Number:</span> {lead.npnNumber}</p>}
                    {lead.dispositioning && <p><span className="font-semibold text-foreground">Dispositioning:</span> {lead.dispositioning}</p>}
                    {lead.context && <p><span className="font-semibold text-foreground">Context:</span> {lead.context}</p>}
                    {lead.sourceUrl && lead.sourceUrl.startsWith('http') && <p><span className="font-semibold text-foreground">Source:</span> <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className='underline'>{lead.sourceUrl}</a></p>}
                  </div>
                </div>
            </SheetContent>
          </Sheet>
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
