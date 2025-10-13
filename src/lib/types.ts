export type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  sourceUrl: string;
  context?: string;
  score?: 'Hot' | 'Warm' | 'Cold';
  scoreReason?: string;
  status: 'New' | 'Contacted' | 'Engaged' | 'Converted' | 'Unqualified';
};

export type DailyStats = {
  leadsCollected: number;
  emailsSent: number;
  hotLeads: number;
  warmLeads: number;
  coldLeads: number;
  engagementRate: number;
};
