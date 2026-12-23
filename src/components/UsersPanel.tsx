import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Users, Wifi, WifiOff } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "./ui/primitives";

interface ProfileRow {
  id: string;
  email: string | null;
  created_at: string;
}

type RealtimeStatus = "connecting" | "live" | "offline";

function formatJoinedDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function UsersPanel({ currentUserEmail }: { currentUserEmail: string }) {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>("connecting");

  const loadProfiles = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      setRealtimeStatus("offline");
      setError("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
      return;
    }

    setError(null);
    const { data, error: fetchError } = await supabase
      .from("profiles")
      .select("id, email, created_at")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      return;
    }

    setProfiles((data ?? []) as ProfileRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      setRealtimeStatus("offline");
      return;
    }

    void loadProfiles();

    const channel = client
      .channel("public-profiles-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => {
          void loadProfiles();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("live");
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setRealtimeStatus("offline");
        } else {
          setRealtimeStatus("connecting");
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [loadProfiles]);

  return (
    <Card className="border-[#EFE9D8]">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>
            <Users className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
            Users ({profiles.length})
          </CardTitle>
          <div className="my-1.5 h-[2px] w-8 bg-[var(--accent)]" aria-hidden="true" />
          <p className="text-xs text-[var(--body-text)]">
            Live list from <code className="rounded bg-[var(--page-bg)] px-1 py-0.5 text-[11px] font-semibold text-[var(--heading)]">public.profiles</code> via Supabase Realtime.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              realtimeStatus === "live"
                ? "success"
                : realtimeStatus === "connecting"
                ? "warning"
                : "outline"
            }
            aria-label={`Realtime status: ${realtimeStatus}`}
          >
            {realtimeStatus === "live" ? (
              <Wifi className="h-3 w-3" aria-hidden="true" />
            ) : (
              <WifiOff className="h-3 w-3" aria-hidden="true" />
            )}
            {realtimeStatus === "live"
              ? "Live"
              : realtimeStatus === "connecting"
              ? "Connecting"
              : "Offline"}
          </Badge>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadProfiles()}
            aria-label="Refresh users list"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[4px] border border-red-200 bg-red-50 p-3 text-xs font-medium text-[var(--accent)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : loading ? (
          <p className="rounded-[4px] border border-dashed border-[#DFD8C5] bg-[var(--page-bg)] p-4 text-center text-sm text-[var(--body-text)]">
            Loading registered users...
          </p>
        ) : profiles.length === 0 ? (
          <p className="rounded-[4px] border border-dashed border-[#DFD8C5] bg-[var(--page-bg)] p-4 text-center text-sm text-[var(--body-text)]">
            No profiles found yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[4px] border border-[#EFE9D8]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[var(--page-bg)] text-xs font-bold uppercase tracking-wide text-[var(--body-text)]">
                <tr>
                  <th className="px-3.5 py-2.5">Email</th>
                  <th className="px-3.5 py-2.5 text-right">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9D8] bg-[var(--card-bg)]">
                {profiles.map((profile) => {
                  const isYou =
                    profile.email?.toLowerCase() ===
                    currentUserEmail.toLowerCase();
                  return (
                    <tr
                      key={profile.id}
                      className="hover:bg-[var(--page-bg)]/60 transition-colors"
                    >
                      <td className="px-3.5 py-2.5 font-semibold text-[var(--heading)]">
                        <span className="break-all">
                          {profile.email || "(no email)"}
                        </span>
                        {isYou && (
                          <Badge variant="primary" className="ml-2">
                            You
                          </Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-xs text-[var(--body-text)]">
                        {formatJoinedDate(profile.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
