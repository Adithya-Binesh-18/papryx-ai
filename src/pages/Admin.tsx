import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin, MaintenanceSettings } from "@/hooks/useAdmin";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { GlowOrb } from "@/components/GlowOrb";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ShieldCheck, Wrench, Save } from "lucide-react";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-") + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

export default function Admin() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, maintenance, loading, saveMaintenance } = useAdmin();
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [reopenLocal, setReopenLocal] = useState("");
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (maintenance && !hydrated) {
      setEnabled(maintenance.enabled);
      setMessage(maintenance.message);
      setReopenLocal(toLocalInput(maintenance.reopen_at));
      setHydrated(true);
    }
  }, [maintenance, hydrated]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen relative overflow-hidden">
        <Navbar variant="app" />
        <main className="container pt-32 pb-10 relative">
          <Skeleton className="h-8 w-64 mb-6" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </main>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
        <GlowOrb className="-top-40 -left-40" color="blue" size={500} />
        <div className="glass rounded-3xl max-w-md mx-auto p-10 text-center relative">
          <ShieldCheck className="h-10 w-10 text-primary mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Admin access only</h1>
          <p className="text-muted-foreground mb-6">
            You don't have permission to view this area. If you believe this is a mistake,
            contact the site administrator.
          </p>
          <Button asChild variant="outline">
            <a href="/dashboard">Back to dashboard</a>
          </Button>
        </div>
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    const reopen_at = reopenLocal ? new Date(reopenLocal).toISOString() : null;
    const err = await saveMaintenance({ enabled, message, reopen_at });
    setSaving(false);
    if (err) return toast.error(err);
    toast.success(enabled ? "Maintenance mode enabled" : "Maintenance mode disabled");
  };

  const dirty =
    !!maintenance &&
    (maintenance.enabled !== enabled ||
      maintenance.message !== message ||
      (maintenance.reopen_at ?? "") !== (reopenLocal ? new Date(reopenLocal).toISOString() : ""));

  return (
    <div className="min-h-screen relative overflow-hidden">
      <Navbar variant="app" />
      <GlowOrb className="-top-40 -left-40" color="blue" size={500} />
      <GlowOrb className="-top-20 -right-20" color="violet" size={400} />

      <main className="container pt-32 pb-10 relative">
        <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div>
            <p className="text-sm text-primary font-medium mb-2 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Administration
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-2">
              Manage platform-wide settings for Papryx AI.
            </p>
          </div>
        </section>

        {/* Maintenance Mode */}
        <section className="glass rounded-2xl p-6 sm:p-8 max-w-3xl">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 border border-primary/20">
                <Wrench className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-3">
                  Maintenance Mode
                  {enabled ? (
                    <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30">Active</Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">Off</Badge>
                  )}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  While enabled, only administrators can use the app. Everyone else sees a
                  maintenance page.
                </p>
              </div>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Toggle maintenance mode" />
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="maintenance-message">Announcement</Label>
              <Textarea
                id="maintenance-message"
                placeholder="e.g. We're upgrading our AI engine. Paper generation will be unavailable until 6 PM."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={600}
              />
              <p className="text-xs text-muted-foreground">
                Shown on the maintenance page. Leave empty to use the default message.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maintenance-reopen">Estimated reopening</Label>
              <Input
                id="maintenance-reopen"
                type="datetime-local"
                value={reopenLocal}
                onChange={(e) => setReopenLocal(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Optional. Visitors see a live countdown to this date and time.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/50">
              {dirty && (
                <span className="text-xs text-muted-foreground mr-auto">Unsaved changes</span>
              )}
              <Button onClick={handleSave} disabled={saving || !dirty} className="btn-gradient text-white border-0">
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
