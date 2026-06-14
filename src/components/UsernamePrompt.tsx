import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  onSet?: (username: string) => void;
}

export function UsernamePrompt({ onSet }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();
      if (!data?.username) setOpen(true);
    })();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = username.trim();
    if (trimmed.length < 3) return toast.error("Username must be at least 3 characters");
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed))
      return toast.error("Only letters, numbers and underscores");

    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ username: trimmed, display_name: trimmed })
      .eq("id", user.id);
    setSaving(false);

    if (error) {
      if (error.code === "23505") return toast.error("That username is already taken");
      return toast.error(error.message);
    }
    toast.success(`Welcome, ${trimmed}!`);
    setOpen(false);
    onSet?.(trimmed);
  };

  return (
    <Dialog open={open} onOpenChange={() => { /* required */ }}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Choose your username</DialogTitle>
          <DialogDescription>
            Pick a username to personalize your account. This will be shown on your dashboard.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. adithya_b"
              minLength={3}
              maxLength={24}
            />
            <p className="text-xs text-muted-foreground mt-1">
              3–24 chars · letters, numbers, underscores
            </p>
          </div>
          <Button type="submit" disabled={saving} className="w-full btn-gradient text-white border-0 h-11">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
