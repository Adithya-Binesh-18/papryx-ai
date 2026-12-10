import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface MaintenanceSettings {
  enabled: boolean;
  message: string;
  reopen_at: string | null;
}

interface AdminCtx {
  isAdmin: boolean;
  maintenance: MaintenanceSettings | null;
  loading: boolean;
  saveMaintenance: (s: MaintenanceSettings) => Promise<string | null>;
}

const DEFAULTS: MaintenanceSettings = { enabled: false, message: "", reopen_at: null };

const Ctx = createContext<AdminCtx>({
  isAdmin: false,
  maintenance: null,
  loading: true,
  saveMaintenance: async () => "not ready",
});

export function AdminProvider({ children }: { children: ReactNode }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [maintenance, setMaintenance] = useState<MaintenanceSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "maintenance")
      .maybeSingle();
    if (!error && data?.value) {
      const v = data.value as unknown as Partial<MaintenanceSettings>;
      setMaintenance({
        enabled: !!v.enabled,
        message: typeof v.message === "string" ? v.message : "",
        reopen_at: typeof v.reopen_at === "string" ? v.reopen_at : null,
      });
    } else {
      setMaintenance({ ...DEFAULTS });
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (user) {
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .maybeSingle();
          if (profileError) throw profileError;
          if (profile?.role === "admin" && active) setIsAdmin(true);
        }
        await refresh();
      } catch {
        // Fail open: show the app with default settings rather than a blank page
        if (active) setMaintenance((m) => m ?? { ...DEFAULTS });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const saveMaintenance = async (s: MaintenanceSettings): Promise<string | null> => {
    const { error } = await supabase.rpc("set_maintenance_mode", {
      p_enabled: s.enabled,
      p_message: s.message,
      p_reopen_at: s.reopen_at,
    });
    if (error) return error.message;
    await refresh();
    return null;
  };

  return (
    <Ctx.Provider value={{ isAdmin, maintenance, loading, saveMaintenance }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAdmin = () => useContext(Ctx);
