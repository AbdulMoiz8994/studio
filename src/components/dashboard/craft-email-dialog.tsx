"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Lead } from "@/lib/types";
import { craftEmail } from "@/app/actions";

type CraftEmailDialogProps = {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
};

export default function CraftEmailDialog({ lead, isOpen, onClose }: CraftEmailDialogProps) {
  const [emailContent, setEmailContent] = useState<{ subject: string; body: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && lead) {
      const generateEmail = async () => {
        setIsLoading(true);
        try {
          if (!lead.context) {
            throw new Error("Lead context is required to craft an email.");
          }
          const result = await craftEmail(lead.name, lead.context, "life insurance");
          setEmailContent({
            subject: result.emailSubject,
            body: result.emailBody,
          });
        } catch (error: any) {
          console.error("Failed to craft email:", error);
          const errorMessage = error.message || "Could not generate email at this time.";
          let errorDescription = "An unexpected error occurred. Please try again.";

          if (errorMessage.includes("503 Service Unavailable") || errorMessage.includes("model is overloaded")) {
            errorDescription = "The AI model is currently overloaded. Please try again in a few moments.";
          }
          
          toast({
            variant: "destructive",
            title: "Email Generation Failed",
            description: errorDescription,
          });
          onClose();
        } finally {
          setIsLoading(false);
        }
      };
      generateEmail();
    }
  }, [isOpen, lead, onClose, toast]);

  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to Clipboard",
    });
  };
  
  const fullEmailText = `Subject: ${emailContent?.subject}\n\n${emailContent?.body}`;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[625px]">
        <DialogHeader>
          <DialogTitle>AI Email</DialogTitle>
          <DialogDescription>
            AI-generated email for {lead.name}. Review and copy.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2">Crafting your email...</span>
          </div>
        ) : emailContent && (
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="subject">Subject</Label>
              <Input id="subject" value={emailContent.subject} readOnly />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="body">Body</Label>
              <Textarea id="body" value={emailContent.body} readOnly className="h-64" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => handleCopyToClipboard(fullEmailText)} disabled={isLoading || !emailContent}>
            <Copy className="mr-2 h-4 w-4" />
            Copy to Clipboard
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
