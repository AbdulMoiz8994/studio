"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Bot, Mail, Users, BarChart, RefreshCw } from "lucide-react";
import type { DailyStats } from "@/lib/types";
import { Button } from "@/components/ui/button";

type StatCardsProps = {
  stats: DailyStats;
  summary: string;
  onGenerateSummary: () => void;
  isSummaryLoading: boolean;
};

export default function StatCards({ stats, summary, onGenerateSummary, isSummaryLoading }: StatCardsProps) {
  const statItems = [
    {
      icon: Users,
      title: "Leads Collected",
      value: stats.leadsCollected,
      description: "Total leads generated today.",
    },
    {
      icon: Mail,
      title: "Emails Sent",
      value: stats.emailsSent,
      description: "Personalized emails sent to new leads.",
    },
    {
      icon: BarChart,
      title: "Engagement Rate",
      value: `${stats.engagementRate}%`,
      description: "Email opens and replies.",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
      <Card className="sm:col-span-2 md:col-span-4 lg:col-span-2 xl:col-span-4">
        <CardHeader className="pb-2 flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Bot className="h-5 w-5 text-primary" />
                AI Daily Summary
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={onGenerateSummary} disabled={isSummaryLoading}>
                <RefreshCw className={`h-4 w-4 ${isSummaryLoading ? 'animate-spin' : ''}`} />
            </Button>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {isSummaryLoading && !summary ? "Generating your daily report..." : summary || "Click the refresh button to generate your daily summary."}
          </p>
        </CardContent>
      </Card>
      {statItems.map((item, index) => (
        <Card key={index}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>{item.title}</span>
              <item.icon className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-4xl">{item.value}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-xs text-muted-foreground">
              {item.description}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
