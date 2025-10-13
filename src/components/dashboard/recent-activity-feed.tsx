'use client';

import { RecentActivity } from '@/lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Mail, BarChart, Sparkles } from 'lucide-react';

type RecentActivityFeedProps = {
  activities: RecentActivity[];
};

const activityIcons = {
  'New Lead': <Users className="h-4 w-4" />,
  'Email Sent': <Mail className="h-4 w-4" />,
  'Status Update': <BarChart className="h-4 w-4" />,
  'Scored Lead': <Sparkles className="h-4 w-4" />,
};

const activityColors = {
  'New Lead': 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  'Email Sent': 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  'Status Update': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  'Scored Lead': 'bg-green-500/20 text-green-400 border-green-500/30',
};

export default function RecentActivityFeed({ activities }: RecentActivityFeedProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>A log of the latest lead interactions.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity) => (
            <div key={activity.id} className="flex items-start gap-4">
              <div className="p-2 bg-secondary rounded-lg mt-1">
                {activityIcons[activity.type]}
              </div>
              <div className="flex-1">
                <p className="font-medium text-sm text-foreground">
                  {activity.leadName}
                </p>
                <div className="flex items-center gap-2">
                   <Badge variant="outline" className={activityColors[activity.type]}>{activity.type}</Badge>
                   <p className="text-xs text-muted-foreground">{activity.description}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-right">
                {activity.timestamp}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
