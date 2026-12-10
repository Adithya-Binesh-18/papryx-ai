import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { GlowOrb } from "@/components/GlowOrb";
import { Button } from "@/components/ui/button";
import { Wrench, CalendarClock } from "lucide-react";
import { useAdmin } from "@/hooks/useAdmin";

function useCountdown(reopenAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!reopenAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [reopenAt]);
  if (!reopenAt) return null;
  const diff = new Date(reopenAt).getTime() - now;
  if (Number.isNaN(diff) || diff <= 0) return null;
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { d, h, m, s };
}

export default function Maintenance() {
  const { maintenance } = useAdmin();
  const countdown = useCountdown(maintenance?.reopen_at ?? null);

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      <GlowOrb className="-top-40 -left-40" color="blue" size={500} />
      <GlowOrb className="-bottom-40 -right-40" color="violet" size={400} />
      <div className="container relative px-4">
        <div className="glass rounded-3xl max-w-xl mx-auto p-8 sm:p-12 text-center">
          <div className="flex justify-center mb-6">
            <Logo />
          </div>
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <Wrench className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
            We'll be back soon
          </h1>
          <p className="text-muted-foreground leading-relaxed mb-8">
            {maintenance?.message?.trim()
              ? maintenance.message
              : "Papryx AI is currently undergoing scheduled maintenance. We're making things better and will be back shortly."}
          </p>

          {countdown && (
            <div className="mb-8">
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-3">
                <CalendarClock className="h-4 w-4" />
                <span>Estimated back online in</span>
              </div>
              <div className="flex items-center justify-center gap-2 sm:gap-3">
                {[
                  { label: "Days", value: countdown.d },
                  { label: "Hours", value: countdown.h },
                  { label: "Min", value: countdown.m },
                  { label: "Sec", value: countdown.s },
                ].map((u) => (
                  <div key={u.label} className="glass rounded-xl px-3 sm:px-4 py-3 min-w-[64px] sm:min-w-[72px]">
                    <div className="text-2xl font-bold tabular-nums">{String(u.value).padStart(2, "0")}</div>
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{u.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground/70">
            Thank you for your patience.
          </p>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-6">
          Are you an administrator?{" "}
          <Button asChild variant="link" size="sm" className="px-1 h-auto">
            <a href="/admin">Go to admin dashboard</a>
          </Button>
        </p>
      </div>
    </div>
  );
}
