
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Search, Upload } from 'lucide-react';
import type { Lead } from '@/lib/types';
import LeadList from '@/components/leads/lead-list';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ImportLeadsDialog from '@/components/leads/import-leads-dialog';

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

const newRecruitmentLeads: Lead[] = [
    { id: 'rec-1', name: 'ARUTYUNYAN, ABEL', licenseNumber: 'G270379', location: 'BUSHNELL, FL', email: 'URARTU0791@GMAIL.COM', phone: '(801) 809-0309', npnNumber: '21711294', dispositioning: 'Booked for Monday 11 am', status: 'New', sourceUrl: '' },
    { id: 'rec-2', name: 'BLUM, ROBERT', licenseNumber: 'G269189', location: 'DANIA BEACH, FL', email: 'ROBBLUM001@GMAIL.COM', phone: '(603) 306-1152', npnNumber: '21707444', dispositioning: 'No Answer', status: 'New', sourceUrl: '' },
    { id: 'rec-3', name: 'BURGESS, WESLEY LEON', licenseNumber: 'G265997', location: 'LONGWOOD, FL', email: 'WESLEYBURGESSS@GMAIL.COM', phone: '(407) 280-5553', npnNumber: '21695070', dispositioning: 'not intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-4', name: 'FURLOTTE, DONOVAN HYDE', licenseNumber: 'G248012', location: 'WEST PALM, FL', email: 'DONOVAN.FURLOTTE@GMAIL.COM', phone: '(561) 370-5103', npnNumber: '21626877', dispositioning: 'no answer', status: 'New', sourceUrl: '' },
    { id: 'rec-5', name: 'KELLY, LAURA', licenseNumber: 'G256067', location: 'DESTIN, FL', email: 'LAURAENTERPRISES100@GMAIL.COM', phone: '(251) 550-2828', npnNumber: '21657725', dispositioning: 'App set for tomorrow at 12:35', status: 'New', sourceUrl: '' },
    { id: 'rec-6', name: 'SHERMAN, WAYNE', licenseNumber: 'G252476', location: 'NEW SMYRNA BEACH, FL', email: 'WAYNEDALE1017@ICLOUD.COM', phone: '(386) 523-7952', npnNumber: '21643387', dispositioning: 'not intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-7', name: 'VALIENTE, SANTIAGO', licenseNumber: 'G246409', location: 'CUTLER BAY, FL', email: 'VALIENTESANT@GMAIL.COM', phone: '(786) 295-2253', npnNumber: '21621799', dispositioning: 'Not Intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-8', name: 'YEE, MATTHEW JAMES', licenseNumber: 'G244757', location: 'TARPON SPRINGS, FL', email: 'MATTHEWYEE941@YAHOO.COM', phone: '(941) 276-7304', npnNumber: '21617047', dispositioning: 'not intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-9', name: 'BURGESS, AIMEE D', licenseNumber: 'G261635', location: 'ANCHORAGE, AK', email: 'ANALOGBEING3@PROTON.ME', phone: '(907) 217-1002', npnNumber: '21601229', dispositioning: 'wRONG nUMBER', status: 'New', sourceUrl: '' },
    { id: 'rec-10', name: 'DA SILVA, ZOLTAN SANDOR', licenseNumber: 'G258176', location: 'WASILLA, AK', email: 'ZOLTANDASILVA@GMAIL.COM', phone: '(907) 350-9515', npnNumber: '21355462', dispositioning: 'NO ANSWER', status: 'New', sourceUrl: '' },
    { id: 'rec-11', name: 'GAYLARD, JEFFREY NEIL', licenseNumber: 'G250535', location: 'ANCHORAGE, AK', email: 'JNGAYLARD@FT.NEWYORKLIFE.COM', phone: '(907) 531-1839', npnNumber: '1201833', dispositioning: 'Not Intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-12', name: 'ALLEN, SANDI LANAE', licenseNumber: 'G261672', location: 'NEWTON, AL', email: 'S.LANAE.ALLEN@GMAIL.COM', phone: '(334) 237-4354', npnNumber: '21187005', dispositioning: 'Bad Number', status: 'New', sourceUrl: '' },
    { id: 'rec-13', name: 'APLIN, TONYA KRYSTINA', licenseNumber: 'G257286', location: 'ANDALUSIA, AL', email: 'TONYAAPLIN@GMAIL.COM', phone: '(334) 208-3987', npnNumber: '21272769', dispositioning: 'HUNG UP', status: 'New', sourceUrl: '' },
    { id: 'rec-14', name: 'ASHTON, COLETTE ESTHER', licenseNumber: 'W934445', location: 'ALTOONA, AL', email: 'COLETTEASHTON2003@GMAIL.COM', phone: '(727) 301-0860', npnNumber: '20558973', dispositioning: 'No Answer', status: 'New', sourceUrl: '' },
    { id: 'rec-15', name: 'ATFIELD, ANNA KATE', licenseNumber: 'G213849', location: 'BIRMINGHAM, AL', email: 'AKATFIELD@RICKBROWNANDASSOCIATES.COM', phone: '(800) 695-3341', npnNumber: '19459905', dispositioning: 'bad Number', status: 'New', sourceUrl: '' },
    { id: 'rec-16', name: 'AUTRY, DONALD LEON', licenseNumber: 'G251473', location: 'PHENIX CITY, AL', email: 'DONALD.L.AUTRY@GMAIL.COM', phone: '(706) 325-2704', npnNumber: '21096859', dispositioning: 'No Answer', status: 'New', sourceUrl: '' },
    { id: 'rec-17', name: 'BAKER, COLE', licenseNumber: 'G254481', location: 'BIRMINGHAM, AL', email: 'COLE.BAKER@MORGANSTANLEY.COM', phone: '(205) 968-6914', npnNumber: '20384380', dispositioning: 'Wrong Number', status: 'New', sourceUrl: '' },
    { id: 'rec-18', name: 'BLANTON, SY A', licenseNumber: 'G251850', location: 'BIRMINGHAM, AL', email: 'BLANTONINCORPORATED4@GMAIL.COM', phone: '(205) 444-4341', npnNumber: '21371075', dispositioning: 'No Answer', status: 'New', sourceUrl: '' },
    { id: 'rec-19', name: 'BOUTWELL, KEITH', licenseNumber: 'G264657', location: 'NORTHPORT, AL', email: 'KEITHBOUTWELL.INSURANCE@GMAIL.COM', phone: '(205) 861-5521', npnNumber: '21367730', dispositioning: 'Not Intrested', status: 'New', sourceUrl: '' },
    { id: 'rec-20', name: 'COLLINS, RICHARD BRYAN', licenseNumber: 'G269373', location: 'GULF SHORES, AL', email: 'COLLINSRB1971@GMAIL.COM', phone: '(678) 643-1823', npnNumber: '16420120', dispositioning: 'Set sCHEDULE FOR 7PM', status: 'New', sourceUrl: '' },
    { id: 'rec-21', name: 'CORDOVES RODRIGUEZ, MARIA', licenseNumber: 'G264851', location: 'CALERA, AL', email: 'MARIACORDOVESASESOR@GMAIL.COM', phone: '(205) 615-6432', npnNumber: '21686830', dispositioning: 'NO Answer', status: 'New', sourceUrl: '' },
    { id: 'rec-22', name: 'DAVIDSON, REBECCA', licenseNumber: 'G249388', location: 'CHUNCHULA, AL', email: 'RMD.DAVIDSON@ICLOUD.COM', phone: '(251) 358-7474', npnNumber: '21496236', dispositioning: 'no answer', status: 'New', sourceUrl: '' },
    { id: 'rec-23', name: 'DOWDELL, ANTHONY', licenseNumber: 'G262395', location: 'MADISON, AL', email: 'ADOWDELL54@GMAIL.COM', phone: '(706) 505-9289', npnNumber: '20659511', dispositioning: 'With GFI', status: 'New', sourceUrl: '' },
    { id: 'rec-24', name: 'ECHAGARRUA, ANDREW', licenseNumber: 'G245784', location: 'HEFLIN, AL', email: 'ANDREWECHAGARRUA.PINNACLE@GMAIL.COM', phone: '(561) 901-8563', npnNumber: '21565453', dispositioning: 'No ANswer', status: 'New', sourceUrl: '' },
    { id: 'rec-25', name: 'EDEN, WILLIAM THOMAS', licenseNumber: 'G269132', location: 'MADISON, AL', email: 'WILLIAMEDEN5@HOTMAIL.COM', phone: '(657) 495-3568', npnNumber: '21014460', dispositioning: 'no answer', status: 'New', sourceUrl: '' },
];


const initialSalesLeads: Lead[] = initialLeads.filter(l => l.score === 'Hot' || l.score === 'Warm');
const initialRecruitmentLeads: Lead[] = [...initialLeads.filter(l => l.score === 'Cold'), ...newRecruitmentLeads];


export default function LeadsPage() {
  const [salesLeads, setSalesLeads] = useState<Lead[]>(initialSalesLeads);
  const [recruitmentLeads, setRecruitmentLeads] = useState<Lead[]>(initialRecruitmentLeads);
  const [searchTerm, setSearchTerm] = useState('');
  const [isImportOpen, setImportOpen] = useState(false);

  const filterLeads = (leadsToFilter: Lead[]) =>
    leadsToFilter.filter((lead) =>
      [lead.name, lead.email, lead.location, lead.phone, lead.licenseNumber].some((field) =>
        field && field.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );

  const handleLeadsImported = (newLeads: Lead[], targetList: 'sales' | 'recruitment') => {
    if (targetList === 'sales') {
      setSalesLeads(prev => [...prev, ...newLeads]);
    } else {
      setRecruitmentLeads(prev => [...prev, ...newLeads]);
    }
  };

  const filteredSalesLeads = filterLeads(salesLeads);
  const filteredRecruitmentLeads = filterLeads(recruitmentLeads);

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
             <LeadList allLeads={salesLeads} setAllLeads={setSalesLeads} filteredLeads={filteredSalesLeads} />
          </TabsContent>
          <TabsContent value="recruitment" className="mt-4">
            <LeadList allLeads={recruitmentLeads} setAllLeads={setRecruitmentLeads} filteredLeads={filteredRecruitmentLeads} />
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
