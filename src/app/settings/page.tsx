'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  User,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Briefcase,
  Mail,
  MessageSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const SettingsSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mb-8">
    <h2 className="text-xl font-semibold text-foreground mb-4 px-4">{title}</h2>
    <div className="bg-card rounded-lg border">{children}</div>
  </div>
);

const SettingsItem = ({ icon: Icon, text, action }: { icon: React.ElementType; text: string; action: React.ReactNode; }) => (
    <div className="flex items-center justify-between p-4 border-b last:border-b-0">
        <div className="flex items-center">
        <div className="p-2 bg-secondary rounded-lg mr-4">
            <Icon className="h-5 w-5 text-secondary-foreground" />
        </div>
        <span className="text-foreground">{text}</span>
        </div>
        {action}
    </div>
);


export default function SettingsPage() {
  const [pushNotifications, setPushNotifications] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({
        title: 'Logged Out',
        description: 'You have been successfully logged out.',
      });
      router.push('/login');
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Logout Failed',
        description: 'An error occurred while logging out.',
      });
    }
  };

  return (
    <div className="p-4 md:p-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Settings</h1>
      </header>

      <SettingsSection title="Branding">
        <div className="p-4 space-y-4">
            <div>
                <Label htmlFor="businessName">Business Name</Label>
                <Input id="businessName" placeholder="Your Company LLC" />
            </div>
            <div>
                <Label htmlFor="businessLogo">Logo URL</Label>
                <Input id="businessLogo" placeholder="https://example.com/logo.png" />
            </div>
        </div>
      </SettingsSection>
      
      <SettingsSection title="Integrations">
         <SettingsItem
          icon={Mail}
          text="Email Integration"
          action={<Button variant="outline" size="sm">Connect</Button>}
        />
        <SettingsItem
          icon={MessageSquare}
          text="SMS Integration"
          action={<Button variant="outline" size="sm">Connect</Button>}
        />
      </SettingsSection>

      <SettingsSection title="Preferences">
        <SettingsItem
          icon={Bell}
          text="Push Notifications"
          action={<Switch checked={pushNotifications} onCheckedChange={setPushNotifications} />}
        />
        <SettingsItem
          icon={Bell}
          text="Email Notifications"
          action={<Switch checked={emailNotifications} onCheckedChange={setEmailNotifications} />}
        />
      </SettingsSection>

      <SettingsSection title="Account">
        <SettingsItem
          icon={User}
          text="Edit Profile"
          action={<ChevronRight className="h-5 w-5 text-muted-foreground" />}
        />
        <SettingsItem
          icon={Bell}
          text="Notifications"
          action={<ChevronRight className="h-5 w-5 text-muted-foreground" />}
        />
        <SettingsItem
          icon={ShieldCheck}
          text="Privacy & Security"
          action={<ChevronRight className="h-5 w-5 text-muted-foreground" />}
        />
      </SettingsSection>

      <div className="bg-card rounded-lg border">
        <div
          className="flex items-center p-4 cursor-pointer"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 text-destructive mr-3" />
          <span className="text-destructive">Log Out</span>
        </div>
      </div>
    </div>
  );
}
