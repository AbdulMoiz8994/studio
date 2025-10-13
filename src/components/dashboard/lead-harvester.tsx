"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Telescope, Loader2 } from "lucide-react";
import { harvestLeads } from "@/app/actions";
import { useToast } from "@/hooks/use-toast";
import type { Lead } from "@/lib/types";

type LeadHarvesterProps = {
  setLeads: (leads: Omit<Lead, 'id' | 'status' | 'score' | 'scoreReason'>[]) => void;
};

export default function LeadHarvester({ setLeads }: LeadHarvesterProps) {
  const [query, setQuery] = useState("life insurance leads in California");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!query) return;
    setIsLoading(true);
    try {
      const newLeads = await harvestLeads(query);
      if (newLeads && newLeads.length > 0) {
        setLeads(newLeads);
        toast({
          title: "Leads Harvested",
          description: `${newLeads.length} new lead(s) have been added.`,
        });
      } else {
        toast({
          variant: "destructive",
          title: "No Leads Found",
          description: "Your query did not return any new leads. Try a different query.",
        });
      }
    } catch (error) {
      console.error("Failed to harvest leads:", error);
      toast({
        variant: "destructive",
        title: "Harvesting Failed",
        description: "Could not fetch leads at this time.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Telescope className="h-5 w-5 text-primary" />
          Lead Harvester
        </CardTitle>
        <CardDescription>
          Collect publicly available leads from online sources.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <Input
            placeholder="Enter search query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Harvest New Leads
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
