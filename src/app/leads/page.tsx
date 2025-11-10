
'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Upload } from 'lucide-react';
import type { Lead } from '@/lib/types';
import LeadList from '@/components/leads/lead-list';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ImportLeadsDialog from '@/components/leads/import-leads-dialog';
import { useUser, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import { useCollection } from '@/firebase/firestore/use-collection';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Target } from 'lucide-react';
import { flLeads } from './import-script';
import { Badge } from '@/components/ui/badge';
import type { InsuranceLead } from '@/lib/types';

export default function LeadsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isImportOpen, setImportOpen] = useState(false);
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const salesLeadsCollection = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'salesLeads');
  }, [firestore]);

  const recruitmentLeadsCollection = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'recruitmentLeads');
  }, [firestore]);

  const { data: salesLeads, isLoading: isSalesLoading, error: salesError } = useCollection<Lead>(salesLeadsCollection);
  const { data: recruitmentLeadsData, isLoading: isRecruitmentLoading, error: recruitmentError } = useCollection<Lead>(recruitmentLeadsCollection);

  const recruitmentLeads = useMemo(() => {
    // This is a temporary measure to combine Firestore data with the new import.
    // In a real-world scenario, the import script would run once, and this combination logic would be removed.
    const combined = [...(recruitmentLeadsData || [])];
    const existingIds = new Set(combined.map(l => l.id));
    const newLeads = flLeads.filter(l => !existingIds.has(l.id));
    return [...combined, ...newLeads];
  }, [recruitmentLeadsData]);


  const filterLeads = (leadsToFilter: Lead[] | null) => {
    if (!leadsToFilter) return [];
    return leadsToFilter.filter((lead) =>
      [lead.name, lead.email, lead.location, lead.phone, lead.licenseNumber].some((field) =>
        field && field.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }

  const handleLeadsImported = async (newLeads: Lead[], targetList: 'sales' | 'recruitment') => {
    const targetCollection = targetList === 'sales' ? salesLeadsCollection : recruitmentLeadsCollection;
    if (!targetCollection) return;

    toast({ title: 'Importing leads...', description: 'This may take a moment.' });
    try {
      // Note: This is a non-blocking import. The UI will update as leads are added.
      newLeads.forEach(lead => {
        addDocumentNonBlocking(targetCollection, lead)
      });
      toast({ title: 'Import Started', description: `Your leads are being added to ${targetList === 'sales' ? 'Sales Leads' : 'Recruitment Leads'}.` });
    } catch (error: any) {
      console.error('Error importing leads:', error);
      toast({ variant: 'destructive', title: 'Import Failed', description: error.message });
    }
  };
  
  const filteredSalesLeads = filterLeads(salesLeads);
  const filteredRecruitmentLeads = filterLeads(recruitmentLeads);

  const isLoading = isUserLoading || isSalesLoading || isRecruitmentLoading;

  // Auto-Harvested Leads Component
  const AutoHarvestedLeads = () => {
    const insuranceLeadsCollection = useMemoFirebase(() => {
      if (!firestore) return null;
      return collection(firestore, 'insuranceLeads');
    }, [firestore]);

    const { data: insuranceLeads, isLoading: isInsuranceLoading } = useCollection<InsuranceLead>(insuranceLeadsCollection);
    
    // Convert InsuranceLead to Lead format for filtering
    const convertedLeads: Lead[] | null = insuranceLeads ? insuranceLeads.map(lead => ({
      id: lead.id,
      name: lead.name,
      email: lead.email,
      phone: lead.phone || '',
      location: lead.city,
      sourceUrl: lead.sourceUrl,
      context: `Found via ${lead.source} using keyword "${lead.keyword}". Intent: ${lead.intentTag}`,
      score: lead.intentLabel || '',
      scoreReason: lead.scoreReason,
      status: lead.status,
    })) : null;
    
    const filteredInsuranceLeads = filterLeads(convertedLeads);

    if (isInsuranceLoading) {
      return (
        <div className="flex h-64 w-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {filteredInsuranceLeads.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No auto-harvested leads found. Use the "Harvest Leads" button on the dashboard to start collecting leads.
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredInsuranceLeads
              .map((lead) => {
                // Find the original InsuranceLead to access all properties
                const originalLead = insuranceLeads?.find(l => l.id === lead.id);
                if (!originalLead) return null;
                
                return (
                <div key={lead.id} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <h3 className="font-medium">{lead.name}</h3>
                      <p className="text-sm text-muted-foreground">{lead.email}</p>
                      {lead.phone && <p className="text-sm text-muted-foreground">{lead.phone}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {originalLead.intentLabel && (
                        <Badge 
                          variant={
                            originalLead.intentLabel === 'Hot' ? 'destructive' :
                            originalLead.intentLabel === 'Warm' ? 'default' : 'secondary'
                          }
                        >
                          {originalLead.intentLabel} ({originalLead.intentScore || 0})
                        </Badge>
                      )}
                      {/* Disabled: Open Links Button */}
                      {/* <a 
                        href={originalLead.sourceUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-primary"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a> */}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Target className="h-3 w-3" />
                      {originalLead.city}
                    </span>
                    <span>Source: {originalLead.source}</span>
                    <span>Keyword: "{originalLead.keyword}"</span>
                    <span>Found: {new Date(originalLead.dateFound).toLocaleDateString()}</span>
                  </div>
                  {originalLead.scoreReason && (
                    <p className="text-xs text-muted-foreground bg-muted p-2 rounded">
                      {originalLead.scoreReason}
                    </p>
                  )}
                </div>
              );
              })
              .filter(Boolean)}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
      return (
        <div className="flex h-[calc(100vh-4rem)] w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
       <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6">
        <h1 className="text-xl font-semibold">Leads</h1>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-5 w-5" />
            <span className="sr-only">Import Leads</span>
          </Button>
          <Button size="icon" variant="ghost">
            <Plus className="h-5 w-5" />
            <span className="sr-only">Add Lead</span>
          </Button>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by name, email, phone..."
            className="w-full rounded-lg bg-background pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <Tabs defaultValue="harvested" className="flex-1">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="harvested">Auto-Harvested</TabsTrigger>
            <TabsTrigger value="sales">Sales Leads</TabsTrigger>
            <TabsTrigger value="recruitment">Recruitment Leads</TabsTrigger>
          </TabsList>
          <TabsContent value="harvested" className="mt-4">
            <AutoHarvestedLeads />
          </TabsContent>
          <TabsContent value="sales" className="mt-4">
             <LeadList collectionRef={salesLeadsCollection} filteredLeads={filteredSalesLeads} />
          </TabsContent>
          <TabsContent value="recruitment" className="mt-4">
            <LeadList collectionRef={recruitmentLeadsCollection} filteredLeads={filteredRecruitmentLeads} />
          </TabsContent>
        </Tabs>
      </div>
      <ImportLeadsDialog
        isOpen={isImportOpen}
        onClose={() => setImportOpen(false)}
        onLeadsImported={handleLeadsImported}
      />
    </div>
  );
}

