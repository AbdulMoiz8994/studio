
'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import type { ChartConfig } from '@/components/ui/chart';
import { ChartContainer, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import type { DailyStats } from '@/lib/types';
import StatCards from '@/components/dashboard/stat-cards';

const leadsOverTimeData = [
  { date: "2024-07-01", Website: 8, Email: 4, SMS: 2, "AI Calls": 1, "Live Agent": 3 },
  { date: "2024-07-02", Website: 10, Email: 6, SMS: 3, "AI Calls": 2, "Live Agent": 4 },
  { date: "2024-07-03", Website: 9, Email: 5, SMS: 3, "AI Calls": 1, "Live Agent": 4 },
  { date: "2024-07-04", Website: 12, Email: 7, SMS: 4, "AI Calls": 2, "Live Agent": 5 },
  { date: "2024-07-05", Website: 11, Email: 6, SMS: 4, "AI Calls": 3, "Live Agent": 4 },
  { date: "2024-07-06", Website: 15, Email: 8, SMS: 5, "AI Calls": 2, "Live Agent": 5 },
  { date: "2024-07-07", Website: 13, Email: 7, SMS: 4, "AI Calls": 3, "Live Agent": 5 },
];

const leadsOverTimeChartConfig = {
  Website: {
    label: "Website",
    color: "hsl(var(--chart-1))",
  },
  Email: {
    label: "Email",
    color: "hsl(var(--chart-2))",
  },
  SMS: {
    label: "SMS",
    color: "hsl(var(--chart-3))",
  },
  "AI Calls": {
    label: "AI Calls",
    color: "hsl(var(--chart-4))",
  },
  "Live Agent": {
    label: "Live Agent",
    color: "hsl(var(--chart-5))",
  }
} satisfies ChartConfig

const leadSourcesData = [
  { name: 'Website', value: 180, fill: "hsl(var(--chart-1))" },
  { name: 'Email', value: 100, fill: "hsl(var(--chart-2))"  },
  { name: 'SMS', value: 80, fill: "hsl(var(--chart-3))"  },
  { name: 'AI Calls', value: 50, fill: "hsl(var(--chart-4))"  },
  { name: 'Live Agent', value: 70, fill: "hsl(var(--chart-5))"  },
];

const leadSourcesChartConfig = {
    value: {
        label: "Leads"
    },
    Website: {
      label: "Website",
      color: "hsl(var(--chart-1))",
    },
    Email: {
      label: "Email",
      color: "hsl(var(--chart-2))",
    },
    SMS: {
      label: "SMS",
      color: "hsl(var(--chart-3))",
    },
    "AI Calls": {
        label: "AI Calls",
        color: "hsl(var(--chart-4))",
    },
    "Live Agent": {
        label: "Live Agent",
        color: "hsl(var(--chart-5))",
    }
} satisfies ChartConfig


const policyFunnelData = [
    { name: 'Submitted', value: 40, fill: "hsl(var(--chart-1))" },
    { name: 'In Underwriting', value: 25, fill: "hsl(var(--chart-2))" },
    { name: 'Approved', value: 15, fill: "hsl(var(--chart-3))" },
];

const policyFunnelChartConfig = {
    value: {
      label: "Count",
    },
    Submitted: {
      label: "Submitted",
      color: "hsl(var(--chart-1))",
    },
    "In Underwriting": {
      label: "In Underwriting",
      color: "hsl(var(--chart-2))",
    },
    Approved: {
        label: "Approved",
        color: "hsl(var(--chart-3))",
    }
} satisfies ChartConfig

const adPerformanceData = [
  { campaign: 'Facebook Campaign 1', clicks: 450, conversions: 32, cpc: 1.25 },
  { campaign: 'Google Search Ads', clicks: 320, conversions: 45, cpc: 2.50 },
  { campaign: 'Instagram Story Ads', clicks: 600, conversions: 55, cpc: 0.90 },
  { campaign: 'LinkedIn Sponsored', clicks: 200, conversions: 15, cpc: 4.75 },
];

const adPerformanceChartConfig = {
  clicks: { label: 'Clicks', color: 'hsl(var(--chart-1))' },
  conversions: { label: 'Conversions', color: 'hsl(var(--chart-2))' },
} satisfies ChartConfig;


export default function AnalyticsPage() {
    const [timeRange, setTimeRange] = useState('7d');

     const stats: DailyStats = useMemo(() => {
        return {
        leadsCollected: 25,
        emailsSent: 50,
        hotLeads: 5,
        warmLeads: 10,
        coldLeads: 10,
        smsLeads: 2,
        smsOpenRate: 85,
        smsResponseRate: 25,
        emailLeads: 10,
        emailOpenRate: 60,
        emailResponseRate: 15,
        websiteLeads: 18,
        aiAgentCallLeads: 3,
        liveAgentCallLeads: 5,
        policiesInUnderwriting: 7,
        policiesSubmitted: 4,
        adsRunning: 5,
        adConversionRate: 2.5,
        };
    }, []);

    return (
        <div className="flex-1 space-y-4 p-4 sm:px-6 sm:py-0 md:space-y-8">
             <header className="flex items-center justify-between">
                <h1 className="text-3xl font-bold">Analytics</h1>
                <Select value={timeRange} onValueChange={setTimeRange}>
                    <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder="Select a time range" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="today">Today</SelectItem>
                        <SelectItem value="7d">Last 7 Days</SelectItem>
                        <SelectItem value="30d">Last 30 Days</SelectItem>
                        <SelectItem value="90d">Last 90 Days</SelectItem>
                        <SelectItem value="all">All Time</SelectItem>
                    </SelectContent>
                </Select>
            </header>
            
            {timeRange === 'today' ? (
                <StatCards stats={stats} />
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Leads Over Time</CardTitle>
                                <CardDescription>Daily lead collection trends by source.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ChartContainer config={leadsOverTimeChartConfig} className="h-[250px] w-full">
                                    <BarChart data={leadsOverTimeData} margin={{ left: 12, right: 12 }} stackOffset="sign">
                                        <CartesianGrid vertical={false} />
                                        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} />
                                        <YAxis />
                                        <Tooltip cursor={false} content={<ChartTooltipContent indicator="dot" />} />
                                        <Legend content={<ChartLegendContent />} />
                                        <Bar dataKey="Website" stackId="a" fill="var(--color-Website)" radius={4} />
                                        <Bar dataKey="Email" stackId="a" fill="var(--color-Email)" radius={4} />
                                        <Bar dataKey="SMS" stackId="a" fill="var(--color-SMS)" radius={4} />
                                        <Bar dataKey="AI Calls" stackId="a" fill="var(--color-AI Calls)" radius={4} />
                                        <Bar dataKey="Live Agent" stackId="a" fill="var(--color-Live Agent)" radius={4} />
                                    </BarChart>
                                </ChartContainer>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Lead Sources</CardTitle>
                                <CardDescription>Breakdown of leads by acquisition channel.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex items-center justify-center">
                                <ChartContainer config={leadSourcesChartConfig} className="h-[250px] w-full max-w-[300px]">
                                    <PieChart>
                                        <Tooltip content={<ChartTooltipContent nameKey="name" />} />
                                        <Pie data={leadSourcesData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}>
                                            {leadSourcesData.map((entry) => (
                                                <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                                            ))}
                                        </Pie>
                                        <ChartLegend content={<ChartLegendContent nameKey="name" />} className="mt-4" />
                                    </PieChart>
                                </ChartContainer>
                            </CardContent>
                        </Card>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                      <Card>
                        <CardHeader>
                            <CardTitle>Policy Funnel</CardTitle>
                            <CardDescription>Current status of all submitted policies.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ChartContainer config={policyFunnelChartConfig} className="h-[250px] w-full">
                                <BarChart data={policyFunnelData} layout="vertical" margin={{ left: 20 }}>
                                    <CartesianGrid horizontal={false} />
                                    <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} tickMargin={10} />
                                    <XAxis type="number" dataKey="value" />
                                    <Tooltip cursor={false} content={<ChartTooltipContent hideLabel indicator="dot" />} />
                                    <Bar dataKey="value" radius={5}>
                                        {policyFunnelData.map((entry) => (
                                            <Cell key={`cell-${entry.name}`} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                    <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                                </BarChart>
                            </ChartContainer>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader>
                          <CardTitle>Ad Performance</CardTitle>
                          <CardDescription>Clicks and conversions from recent ad campaigns.</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <ChartContainer config={adPerformanceChartConfig} className="h-[250px] w-full">
                            <BarChart data={adPerformanceData}>
                              <CartesianGrid vertical={false} />
                              <XAxis dataKey="campaign" tickLine={false} tickMargin={10} axisLine={false} tickFormatter={(value) => value.slice(0, 10) + '...'}/>
                              <YAxis />
                              <Tooltip content={<ChartTooltipContent indicator="dot" />} />
                              <Legend content={<ChartLegendContent />} />
                              <Bar dataKey="clicks" fill="var(--color-clicks)" radius={4} />
                              <Bar dataKey="conversions" fill="var(--color-conversions)" radius={4} />
                            </BarChart>
                          </ChartContainer>
                        </CardContent>
                      </Card>
                    </div>
                </>
            )}
        </div>
    );
}
