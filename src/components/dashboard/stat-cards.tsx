"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Users, Mail, Phone, Globe, Bot, UserCheck, FileText, FileCheck, Percent, Megaphone } from "lucide-react";
import type { DailyStats } from "@/lib/types";

type StatCardsProps = {
  stats: DailyStats;
};

export default function StatCards({ stats }: StatCardsProps) {
  const statItems = [
    { icon: Users, title: "Leads Collected", value: stats.leadsCollected, description: "Total leads today" },
    { icon: Megaphone, title: "Ads Running", value: stats.adsRunning, description: `${stats.adConversionRate}% conv. rate` },
    { icon: Phone, title: "SMS Leads", value: stats.smsLeads, description: `${stats.smsResponseRate}% resp. rate` },
    { icon: Mail, title: "Email Leads", value: stats.emailLeads, description: `${stats.emailResponseRate}% resp. rate` },
    { icon: Globe, title: "Website Leads", value: stats.websiteLeads, description: "From your website form" },
    { icon: Bot, title: "AI Agent Calls", value: stats.aiAgentCallLeads, description: "Calls made by AI agent" },
    { icon: UserCheck, title: "Live Agent Calls", value: stats.liveAgentCallLeads, description: "Calls made by live agents" },
    { icon: FileText, title: "Policies Submitted", value: stats.policiesSubmitted, description: "Apps submitted today" },
    { icon: FileCheck, title: "In Underwriting", value: stats.policiesInUnderwriting, description: "Apps pending decision" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily Snapshot</CardTitle>
        <CardDescription>An overview of today's performance.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {statItems.map((item, index) => (
          <div key={index} className="flex flex-col gap-2 rounded-lg bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">{item.title}</span>
              <item.icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-2xl font-bold">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.description}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
