export type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  sourceUrl: string;
  context?: string;
  score?: 'Hot' | 'Warm' | 'Cold' | '';
  scoreReason?: string;
  status: 'New' | 'Contacted' | 'Engaged' | 'Converted' | 'Unqualified';
  licenseNumber?: string;
  npnNumber?: string;
  dispositioning?: string;
};

export type DailyStats = {
  leadsCollected: number;
  emailsSent: number;
  hotLeads: number;
  warmLeads: number;
  coldLeads: number;
  smsLeads: number;
  smsOpenRate: number;
  smsResponseRate: number;
  emailLeads: number;
  emailOpenRate: number;
  emailResponseRate: number;
  websiteLeads: number;
  aiAgentCallLeads: number;
  liveAgentCallLeads: number;
  policiesInUnderwriting: number;
  policiesSubmitted: number;
  adsRunning: number;
  adConversionRate: number;
};

export type RecentActivity = {
  id: string;
  type: 'New Lead' | 'Email Sent' | 'Status Update' | 'Scored Lead';
  description: string;
  timestamp: string;
  leadName: string;
};
