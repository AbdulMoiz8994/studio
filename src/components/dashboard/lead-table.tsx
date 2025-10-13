"use client";

import { useState } from "react";
import {
  MoreHorizontal,
  Mail,
  Sparkles,
  Loader2,
  CheckCircle,
  MessageSquare,
  Phone,
  PhoneOutgoing,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Lead } from "@/lib/types";
import { scoreLead } from "@/app/actions";
import { useToast } from "@/hooks/use-toast";
import CraftEmailDialog from "./craft-email-dialog";
import { cn } from "@/lib/utils";

type LeadTableProps = {
  leads: Lead[];
  setLeads: React.Dispatch<React.SetStateAction<Lead[]>>;
};

export default function LeadTable({ leads, setLeads }: LeadTableProps) {
  const [loadingStates, setLoadingStates] = useState<{ [key: string]: boolean }>({});
  const [craftingEmailLead, setCraftingEmailLead] = useState<Lead | null>(null);
  const { toast } = useToast();

  const handleScoreLead = async (leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || !lead.context) {
      toast({
        variant: "destructive",
        title: "Scoring Failed",
        description: "Lead context is missing.",
      });
      return;
    }

    setLoadingStates((prev) => ({ ...prev, [`score-${leadId}`]: true }));
    try {
      const result = await scoreLead(lead.context);
      setLeads((prevLeads) =>
        prevLeads.map((l) =>
          l.id === leadId
            ? { ...l, score: result.intentScore, scoreReason: result.reason }
            : l
        )
      );
      toast({
        title: "Lead Scored",
        description: `${lead.name} has been scored as ${result.intentScore}.`,
      });
    } catch (error: any) {
      console.error("Failed to score lead:", error);
      const errorMessage = error.message || "Could not score lead at this time.";
      let errorDescription = "An unexpected error occurred. Please try again.";

      if (errorMessage.includes("503 Service Unavailable") || errorMessage.includes("model is overloaded")) {
        errorDescription = "The AI model is currently overloaded. Please try again in a few moments.";
      }

      toast({
        variant: "destructive",
        title: "Scoring Failed",
        description: errorDescription,
      });
    } finally {
      setLoadingStates((prev) => ({ ...prev, [`score-${leadId}`]: false }));
    }
  };

  const handleUpdateStatus = (leadId: string, status: Lead['status']) => {
    setLeads(prevLeads =>
      prevLeads.map(lead =>
        lead.id === leadId ? { ...lead, status } : lead
      )
    );
  };

  const getBadgeVariant = (score?: 'Hot' | 'Warm' | 'Cold') => {
    switch (score) {
      case 'Hot':
        return 'bg-green-500/20 text-green-400 border-green-500/30 hover:bg-green-500/30';
      case 'Warm':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30 hover:bg-orange-500/30';
      case 'Cold':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30 hover:bg-blue-500/30';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };
  
  const statusOptions: Lead['status'][] = ['New', 'Contacted', 'Engaged', 'Converted', 'Unqualified'];

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Leads</CardTitle>
          <CardDescription>
            Manage your leads and perform actions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Contact</TableHead>
                <TableHead className="hidden md:table-cell">Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Intent Score</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell>
                    <div className="font-medium">{lead.name}</div>
                    <div className="text-sm text-muted-foreground md:hidden">
                      {lead.email}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div>{lead.email}</div>
                    <div className="text-sm text-muted-foreground">{lead.phone}</div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      View Source
                    </a>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{lead.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {lead.score ? (
                      <Badge variant="outline" className={cn(getBadgeVariant(lead.score))}>{lead.score}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not scored</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onSelect={() => handleScoreLead(lead.id)} disabled={loadingStates[`score-${lead.id}`] || !lead.context}>
                          {loadingStates[`score-${lead.id}`] ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="mr-2 h-4 w-4" />
                          )}
                          Score Intent
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setCraftingEmailLead(lead)}>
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
                        <DropdownMenuSeparator />
                        <DropdownMenuSub>
                           <DropdownMenuSubTrigger>
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Update Status
                           </DropdownMenuSubTrigger>
                           <DropdownMenuSubContent>
                              {statusOptions.map(status => (
                                <DropdownMenuItem key={status} onSelect={() => handleUpdateStatus(lead.id, status)}>
                                  {status}
                                </DropdownMenuItem>
                              ))}
                           </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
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
