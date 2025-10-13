"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import Papa from "papaparse";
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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Lead } from "@/lib/types";
import { Loader2, Upload } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type ImportLeadsDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onLeadsImported: (newLeads: Lead[], targetList: 'sales' | 'recruitment') => void;
};

// A more flexible mapping
const columnMapping: { [key: string]: keyof Lead } = {
  'name': 'name',
  'licensee name': 'name',
  'email': 'email',
  'email address': 'email',
  'phone': 'phone',
  'business phone': 'phone',
  'location': 'location',
  'business city': 'location',
  'state': 'location',
  'sourceurl': 'sourceUrl',
  'status': 'status',
  'score': 'score',
  'scorereason': 'scoreReason',
  'context': 'context',
  'licensenumber': 'licenseNumber',
  'npnnumber': 'npnNumber',
  'dispositioning': 'dispositioning',
};


const normalizeHeader = (header: string) => header.toLowerCase().replace(/[^a-z0-9]/gi, '');

export default function ImportLeadsDialog({ isOpen, onClose, onLeadsImported }: ImportLeadsDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [targetList, setTargetList] = useState<'sales' | 'recruitment'>('sales');
  const { toast } = useToast();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const processFile = async () => {
    if (!file) {
      toast({
        variant: "destructive",
        title: "No File Selected",
        description: "Please select a CSV or XLSX file to import.",
      });
      return;
    }

    setIsLoading(true);

    try {
      const data = await file.arrayBuffer();
      let leads: Omit<Lead, 'id' | 'status'>[] = [];

      if (file.name.endsWith('.csv')) {
        const text = new TextDecoder('utf-8').decode(data);
        const result = Papa.parse(text, { header: true });
        leads = result.data as Omit<Lead, 'id' | 'status'>[];
      } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const workbook = XLSX.read(data, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        leads = XLSX.utils.sheet_to_json(worksheet) as Omit<Lead, 'id' | 'status'>[];
      } else {
        throw new Error("Unsupported file format. Please use CSV or XLSX.");
      }

      const newLeads = leads.filter(row => row.name || row.email).map((row: any, index) => {
        const lead: Partial<Lead> = {
            id: `imported-${Date.now()}-${index}`,
            status: 'New', // Default status
        };

        for (const key in row) {
            const normalizedKey = normalizeHeader(key);
            const leadProperty = columnMapping[normalizedKey];
            if (leadProperty) {
              (lead as any)[leadProperty] = row[key];
            }
        }
        
        // Combine city and state if they exist separately
        if (row.State && lead.location && !lead.location.includes(row.State)) {
          lead.location = `${lead.location}, ${row.State}`;
        }


        return lead as Lead;
      });

      onLeadsImported(newLeads, targetList);

      toast({
        title: "Import Successful",
        description: `${newLeads.length} leads have been imported.`,
      });
      onClose();

    } catch (error: any) {
      console.error("Failed to import leads:", error);
      toast({
        variant: "destructive",
        title: "Import Failed",
        description: error.message || "An unexpected error occurred during import.",
      });
    } finally {
      setIsLoading(false);
      setFile(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Import Leads</DialogTitle>
          <DialogDescription>
            Select a CSV or XLSX file to bulk import leads. Make sure your column headers match the lead fields (e.g., "Name", "Email", "Phone").
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="file-upload">File</Label>
            <Input id="file-upload" type="file" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" onChange={handleFileChange} />
          </div>
          <div className="grid gap-2">
             <Label>Import To</Label>
              <RadioGroup defaultValue="sales" onValueChange={(value: 'sales' | 'recruitment') => setTargetList(value)}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sales" id="r-sales" />
                  <Label htmlFor="r-sales">Sales Leads</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="recruitment" id="r-recruitment" />
                  <Label htmlFor="r-recruitment">Recruitment Leads</Label>
                </div>
              </RadioGroup>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={processFile} disabled={!file || isLoading}>
            {isLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            Import Leads
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}