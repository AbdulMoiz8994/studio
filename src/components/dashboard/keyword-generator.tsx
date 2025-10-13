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
import { Lightbulb, Loader2, ListTree } from "lucide-react";
import { generateKeywords } from "@/app/actions";

type KeywordGeneratorProps = {
  keywords: string[];
  setKeywords: (keywords: string[]) => void;
};

export default function KeywordGenerator({ keywords, setKeywords }: KeywordGeneratorProps) {
  const [location, setLocation] = useState("Los Angeles");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!location) return;
    setIsLoading(true);
    try {
      const newKeywords = await generateKeywords(location);
      setKeywords(newKeywords);
    } catch (error) {
      console.error("Failed to generate keywords:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-primary" />
          Keyword Generator
        </CardTitle>
        <CardDescription>
          Generate location-intent keywords for life insurance daily.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <Input
            placeholder="Enter a location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <div className="mt-4 space-y-2 text-sm">
            {keywords.map((keyword, index) => (
              <div key={index} className="flex items-center gap-2 text-muted-foreground">
                <ListTree className="h-4 w-4" />
                <span>{keyword}</span>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Generate Keywords
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
