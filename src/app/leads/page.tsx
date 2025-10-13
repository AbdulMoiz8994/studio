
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
import { Loader2 } from 'lucide-react';
import { flLeads } from './import-script';

export default function LeadsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isImportOpen, setImportOpen] = useState(false);
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const salesLeadsCollection = useMemoFirebase(() => {
    if (!user) return null;
    return collection(firestore, 'users', user.uid, 'salesLeads');
  }, [firestore, user]);

  const recruitmentLeadsCollection = useMemoFirebase(() => {
    if (!user) return null;
    return collection(firestore, 'users', user.uid, 'recruitmentLeads');
  }, [firestore, user]);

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
        
        <Tabs defaultValue="sales" className="flex-1">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sales">Sales Leads</TabsTrigger>
            <TabsTrigger value="recruitment">Recruitment Leads</TabsTrigger>
          </TabsList>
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

