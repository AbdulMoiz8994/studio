
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search } from 'lucide-react';
import type { Lead } from '@/lib/types';
import LeadList from '@/components/leads/lead-list';

const initialLeads: Lead[] = [
  {
    id: '1',
    name: 'Jennifer Aniston',
    email: 'jen.aniston@example.com',
    phone: '555-0101',
    location: 'Los Angeles, CA',
    sourceUrl: 'https://example.com/source1',
    status: 'Contacted',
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


const filterOptions = ['All', 'New', 'Interested', 'Follow-up', 'Contacted'];

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  const filteredLeads = leads
    .filter((lead) => {
      if (activeFilter === 'All') return true;
      if (activeFilter === 'Interested') return ['Hot', 'Warm'].includes(lead.score || '');
      if (activeFilter === 'Follow-up') return ['Contacted', 'Engaged'].includes(lead.status);
      return lead.status === activeFilter;
    })
    .filter((lead) =>
      [lead.name, lead.email, lead.location].some((field) =>
        field.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );

  return (
    <div className="flex h-full flex-col">
       <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6">
        <h1 className="text-xl font-semibold">Leads</h1>
        <Button size="icon" variant="ghost">
          <Plus className="h-5 w-5" />
          <span className="sr-only">Add Lead</span>
        </Button>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search by name, email, city"
            className="w-full rounded-lg bg-background pl-8"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
            {filterOptions.map((filter) => (
                <Button
                key={filter}
                variant={activeFilter === filter ? 'default' : 'outline'}
                size="sm"
                onClick={() => setActiveFilter(filter)}
                >
                {filter}
                </Button>
            ))}
        </div>
        <div className="flex-1 overflow-y-auto">
          <LeadList leads={filteredLeads} setLeads={setLeads} />
        </div>
      </div>
    </div>
  );
}
