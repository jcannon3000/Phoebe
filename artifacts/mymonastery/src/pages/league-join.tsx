import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { ensureAnonymousUser } from "@/lib/guestProvision";
import { leagueErrorMessage, leaguesKey, suggestedName, type InviteInfo } from "@/lib/leagues";
import { FAINT, FONT, GroupPage, SAGE, WARM, card, inputStyle, primaryButton } from "@/components/GroupBits";

/**
 * /g/:token — the private link a group's admin sends. Public: it names the
 * group and asks for the name the others will see, and that's all. A visitor
 * with no session is given a device user first (the same silent provisioning
 * the parish QR sign uses), so joining needs no account — "people have names".
 */
export default function LeagueJoinPage() {
  const [, params] = useRoute("/g/:token");
  const token = params?.token ?? "";
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const info = useQuery<InviteInfo>({
    queryKey: ["/api/leagues/invite", token],
    queryFn: () => apiRequest("GET", `/api/leagues/invite/${encodeURIComponent(token)}`) as Promise<InviteInfo>,
    enabled: token.length > 0,
    retry: (n, err) => !(err instanceof ApiError && err.status === 404) && n < 2,
    staleTime: 30_000,
  });

  const [name, setName] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Offer a short form of the account's name — only until they type their own.
  // A device user is named "Friend", which is no name for a leaderboard.
  useEffect(() => {
    if (touched || !user || user.isAnonymous) return;
    const s = suggestedName(user.name);
    if (s) setName(s);
  }, [user, touched]);

  const join = async () => {
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean || busy) return;
    setBusy(true); setError(null);
    try {
      // No session at all (a phone that never opened the app): make a device user first.
      if (!user) {
        await ensureAnonymousUser({ force: true });
        await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      }
      const r = await apiRequest("POST", "/api/leagues/join", { token, name: clean }) as { id: number };
      queryClient.invalidateQueries({ queryKey: leaguesKey });
      setLocation(`/groups/${r.id}`);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setError(
        status === 404 ? "This link isn't active any more. Ask whoever sent it for a new one."
        : status === 409 ? "This group is full."
        : status === 401 ? "Couldn't start your place on this phone. Check your connection and try again."
        : leagueErrorMessage(err),
      );
      setBusy(false);
    }
  };

  const missing = info.isError && info.error instanceof ApiError && info.error.status === 404;

  return (
    <GroupPage>
      <div style={{ paddingTop: 24 }}>
        {(info.isLoading || authLoading) && <p style={{ fontSize: 14, color: FAINT }}>Loading…</p>}

        {missing && (
          <div style={{ ...card, padding: 20 }}>
            <p style={{ fontSize: 20, fontWeight: 700, margin: "0 0 6px" }}>This link isn't active</p>
            <p style={{ fontSize: 15, color: SAGE, margin: 0, lineHeight: 1.55 }}>
              The group may have made a new link, or been closed. Ask whoever sent it for a fresh one.
            </p>
          </div>
        )}

        {info.isError && !missing && (
          <div style={{ ...card, padding: 20, fontSize: 15, lineHeight: 1.55 }}>Couldn't open this link. Check your connection and try again.</div>
        )}

        {info.data && !authLoading && (
          <div style={{ ...card, padding: 20 }}>
            <p style={{ fontSize: 40, margin: 0, lineHeight: "48px" }} aria-hidden>🏆</p>
            <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: FAINT, margin: "8px 0 2px", fontWeight: 600 }}>You're invited to</p>
            <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>{info.data.name}</h1>
            <p style={{ fontSize: 15, color: SAGE, margin: "0 0 18px", lineHeight: 1.55 }}>
              {info.data.memberCount} {info.data.memberCount === 1 ? "person" : "people"} keeping score together. Each practice you keep in a day is a point, and each week has a winner.
            </p>

            {info.data.full ? (
              <p style={{ fontSize: 15, margin: 0, lineHeight: 1.55 }}>This group is full right now.</p>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); void join(); }}>
                <label htmlFor="join-name" style={{ display: "block", fontSize: 14, color: SAGE, margin: "0 0 8px" }}>What should the group call you?</label>
                <input
                  id="join-name"
                  type="text"
                  value={name}
                  onChange={(e) => { setTouched(true); setName(e.target.value); }}
                  onFocus={(e) => { if (!touched) e.currentTarget.select(); }}
                  maxLength={30}
                  placeholder="Your name"
                  autoComplete="given-name"
                  autoCapitalize="words"
                  style={inputStyle}
                />
                {error && <p role="alert" style={{ fontSize: 14, color: "#E8B4A8", margin: "10px 0 0", lineHeight: 1.5 }}>{error}</p>}
                <button
                  type="submit"
                  disabled={!name.trim() || busy}
                  style={{ ...primaryButton, width: "100%", marginTop: 14, opacity: !name.trim() || busy ? 0.5 : 1, fontFamily: FONT, color: WARM }}
                >
                  {busy ? "Joining…" : "Join the group"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </GroupPage>
  );
}
