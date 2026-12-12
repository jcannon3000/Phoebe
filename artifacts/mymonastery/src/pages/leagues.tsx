import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { leagueErrorMessage, leaguesKey, useLeagues } from "@/lib/leagues";
import { CardLayers, GroupPage, SAGE, FAINT, WARM, card, eyebrow, inputStyle, primaryButton } from "@/components/GroupBits";

/**
 * /groups — the groups I am in, and (for app admins) a way to start one.
 *
 * Owner, 2026-12-12: "start building the group feature for admins only, and
 * they can invite through a private link people into the group." Starting a
 * group is the admin-only part (the server refuses anyone else, 403);
 * joining is by the private link, /g/:token, and needs no account.
 */
export default function GroupsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const q = useLeagues(!!user);
  const [name, setName] = useState("");
  // A QUIZ GROUP (owner, 2026-12-12: "a version of group … only for the
  // quizzes"): scored on the Daily Quizzes, and the only groups their
  // leaderboard shows. The other kind scores practices kept.
  const [kind, setKind] = useState<"practice" | "quiz">("quiz");

  const create = useMutation({
    mutationFn: () => apiRequest("POST", "/api/leagues", { name: name.trim(), kind }) as Promise<{ id: number }>,
    onSuccess: (r) => {
      setName("");
      queryClient.invalidateQueries({ queryKey: leaguesKey });
      setLocation(`/groups/${r.id}`);
    },
    onError: (err: unknown) => toast({ title: leagueErrorMessage(err), variant: "destructive" }),
  });

  const leagues = q.data?.leagues ?? [];
  const canCreate = q.data?.canCreate === true;
  const waiting = authLoading || (!!user && q.isLoading);

  return (
    <GroupPage>
      <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>Groups 🏆</h1>
      <p style={{ fontSize: 14, color: SAGE, margin: "0 0 20px", lineHeight: 1.5 }}>
        Keep score together. Each practice you keep in a day is a point, and each week has a winner.
      </p>

      {waiting && <p style={{ fontSize: 14, color: FAINT }}>Loading…</p>}

      {!waiting && !user && (
        <div style={{ ...card, padding: 18, fontSize: 15, lineHeight: 1.55 }}><CardLayers />
          You aren't in a group yet. When someone sends you a private link to theirs, open it and you'll be in.
        </div>
      )}

      {!waiting && !!user && q.isError && (
        <div style={{ ...card, padding: 18, fontSize: 15, lineHeight: 1.55 }}><CardLayers />Couldn't load your groups. Try again in a moment.</div>
      )}

      {!waiting && !!user && !q.isError && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {leagues.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setLocation(`/groups/${g.id}`)}
                style={{ ...card, display: "flex", alignItems: "center", gap: 14, padding: "16px 16px", textAlign: "left", color: WARM, fontFamily: "inherit", cursor: "pointer", width: "100%" }}
              ><CardLayers />
                <span aria-hidden style={{ fontSize: 26, lineHeight: "32px" }}>🏆</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 17, fontWeight: 700, lineHeight: "24px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</span>
                  <span style={{ display: "block", fontSize: 13, color: FAINT, lineHeight: "20px" }}>
                    {g.kind === "quiz" ? "Daily Quizzes · " : ""}{g.memberCount} {g.memberCount === 1 ? "person" : "people"}{g.role === "admin" ? " · you run this group" : ""}
                  </span>
                </span>
                <ChevronRight size={20} color={SAGE} aria-hidden />
              </button>
            ))}
          </div>

          {leagues.length === 0 && !canCreate && (
            <div style={{ ...card, padding: 18, fontSize: 15, lineHeight: 1.55 }}><CardLayers />
              You aren't in a group yet. When someone sends you a private link to theirs, open it and you'll be in.
            </div>
          )}

          {canCreate && (
            <form
              onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2 && !create.isPending) create.mutate(); }}
              style={{ ...card, padding: 18, marginTop: leagues.length ? 24 : 0, display: "flex", flexDirection: "column", gap: 12 }}
            ><CardLayers />
              <p style={eyebrow}>Start a group</p>
              <label htmlFor="group-name" style={{ fontSize: 14, color: SAGE, lineHeight: 1.5 }}>
                Name it, then send the private link to the people you want in it.
              </label>
              <div role="radiogroup" aria-label="What the group scores" style={{ display: "flex", gap: 8 }}>
                {([["quiz", "Daily Quizzes"], ["practice", "Practices kept"]] as const).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                    style={{ flex: 1, padding: "10px 0", borderRadius: 999, fontFamily: "inherit", fontSize: 14, fontWeight: kind === k ? 700 : 500, cursor: "pointer",
                      color: WARM, background: kind === k ? "rgba(46,107,64,0.55)" : "transparent", border: `1px solid ${kind === k ? "rgba(168,197,160,0.6)" : "rgba(200,212,192,0.22)"}` }}>
                    {label}
                  </button>
                ))}
              </div>
              <input
                id="group-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="e.g. Thursday Fellowship"
                autoComplete="off"
                style={inputStyle}
              />
              <button type="submit" disabled={name.trim().length < 2 || create.isPending} style={{ ...primaryButton, opacity: name.trim().length < 2 || create.isPending ? 0.5 : 1 }}>
                {create.isPending ? "Starting…" : "Start the group"}
              </button>
            </form>
          )}
        </>
      )}
    </GroupPage>
  );
}
