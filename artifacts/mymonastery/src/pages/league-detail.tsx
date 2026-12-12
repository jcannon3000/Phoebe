import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { ApiError, apiRequest } from "@/lib/queryClient";
import {
  copyLink, joinNames, leagueErrorMessage, leagueInviteUrl, leagueKey, leaguesKey, ordinal, pointsLabel, shareLeagueInvite,
  weekEndOf, weekLabel, type LeagueDetail, type PastWeek, type Standing,
} from "@/lib/leagues";
import {
  BackToGroups, CardLayers, FAINT, GroupPage, SAGE, WARM, card, dangerButton, eyebrow, inputStyle, primaryButton, quietButton,
} from "@/components/GroupBits";

/**
 * /groups/:id — one group's board: the week's standings, Duolingo-style, then
 * the winners of the weeks before. A group's admin also gets the private link
 * and the people list, with a way to remove someone.
 *
 * A point is one practice kept in a day (the App Metrics "practice kept" unit —
 * see api-server/src/lib/leagues.ts). The week runs Monday to Sunday, Eastern
 * Time, and Monday morning the winner is announced.
 */

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };
// Whole-pixel row so the list sits on exact pixels (reference_card_spacing_exact).
const ROW_H = 60;

function Row({ s, onRemove }: { s: Standing; onRemove?: () => void }) {
  const leading = s.rank === 1 && s.points > 0;
  return (
    <li
      style={{
        display: "flex", alignItems: "center", gap: 12, height: ROW_H, padding: "0 14px", boxSizing: "border-box",
        background: s.isMe ? "rgba(46,107,64,0.32)" : "transparent",
        borderTop: "1px solid rgba(46,107,64,0.22)",
      }}
    >
      <span aria-label={`Rank ${s.rank}`} style={{ width: 30, textAlign: "center", fontSize: s.rank <= 3 && s.points > 0 ? 22 : 15, fontWeight: 700, color: s.rank <= 3 && s.points > 0 ? WARM : FAINT, lineHeight: "24px" }}>
        {s.points <= 0 ? "–" : MEDALS[s.rank] ?? s.rank}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: s.isMe || leading ? 700 : 500, lineHeight: "22px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {s.name}{s.isMe ? " (you)" : ""}
        </span>
        {s.role === "admin" && <span style={{ display: "block", fontSize: 12, color: FAINT, lineHeight: "16px" }}>runs the group</span>}
      </span>
      <span style={{ fontSize: 16, fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: "22px", color: s.points > 0 ? WARM : FAINT }}>{s.points}</span>
      {onRemove && s.role !== "admin" && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${s.name}`} style={{ ...quietButton, padding: "6px 10px", fontSize: 13 }}>Remove</button>
      )}
    </li>
  );
}

function PastRow({ w }: { w: PastWeek }) {
  const who = w.winners.length ? joinNames(w.winners) : null;
  const when = weekLabel(w.weekStart, weekEndOf(w.weekStart));
  return (
    <li style={{ display: "flex", gap: 12, alignItems: "baseline", padding: "12px 14px", borderTop: "1px solid rgba(46,107,64,0.22)" }}>
      <span style={{ flex: "0 0 auto", width: 96, fontSize: 13, color: FAINT, lineHeight: "20px" }}>{when}</span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: "22px" }}>
        {who ? <>🏆 <strong>{who}</strong> · {pointsLabel(w.top)}</> : <span style={{ color: FAINT }}>No points that week</span>}
        {w.myRank != null && <span style={{ display: "block", fontSize: 12, color: FAINT, lineHeight: "18px" }}>You were {ordinal(w.myRank)}</span>}
      </span>
    </li>
  );
}

export default function LeagueDetailPage() {
  const [, params] = useRoute("/groups/:id");
  const id = params?.id ? Number(params.id) : NaN;
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const setKind = useMutation({
    mutationFn: (kind: "quiz" | "practice") => apiRequest("PATCH", `/api/leagues/${id}/kind`, { kind }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leagueKey(id) });
      queryClient.invalidateQueries({ queryKey: leaguesKey });
      queryClient.invalidateQueries({ queryKey: ["/api/study-quiz/leaderboard"] });
    },
    onError: () => toast({ title: "Couldn't change that. Try again." }),
  });
  const valid = Number.isInteger(id) && id > 0;

  const q = useQuery<LeagueDetail>({
    queryKey: leagueKey(id),
    queryFn: () => apiRequest("GET", `/api/leagues/${id}`) as Promise<LeagueDetail>,
    enabled: valid && !!user,
    // A board is read, not left open — but someone just back from praying wants the new number.
    refetchOnWindowFocus: true,
    staleTime: 15_000,
    retry: (n, err) => !(err instanceof ApiError && (err.status === 404 || err.status === 401)) && n < 2,
  });

  const [renaming, setRenaming] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [myName, setMyName] = useState("");
  const [editingMe, setEditingMe] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [removing, setRemoving] = useState<Standing | null>(null);

  useEffect(() => { if (q.data) { setGroupName(q.data.league.name); setMyName(q.data.league.myName ?? ""); } }, [q.data?.league.name, q.data?.league.myName]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: leagueKey(id) });
    queryClient.invalidateQueries({ queryKey: leaguesKey });
  };
  const fail = (err: unknown) => toast({ title: leagueErrorMessage(err), variant: "destructive" });

  const rename = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/leagues/${id}`, { name: groupName.trim() }),
    onSuccess: () => { setRenaming(false); refresh(); },
    onError: fail,
  });
  const renameMe = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/leagues/${id}/me`, { name: myName.trim() }),
    onSuccess: () => { setEditingMe(false); refresh(); },
    onError: fail,
  });
  const rotate = useMutation({
    mutationFn: () => apiRequest("POST", `/api/leagues/${id}/rotate-invite`, {}),
    onSuccess: () => { setConfirmRotate(false); refresh(); toast({ title: "New link made. The old one no longer works." }); },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (userId: number) => apiRequest("DELETE", `/api/leagues/${id}/members/${userId}`),
    onSuccess: () => { setRemoving(null); refresh(); },
    onError: fail,
  });
  const leave = useMutation({
    mutationFn: () => apiRequest("POST", `/api/leagues/${id}/leave`, {}),
    onSuccess: () => { queryClient.removeQueries({ queryKey: leagueKey(id) }); queryClient.invalidateQueries({ queryKey: leaguesKey }); setLocation("/groups"); },
    onError: fail,
  });
  const destroy = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/leagues/${id}`),
    onSuccess: () => { queryClient.removeQueries({ queryKey: leagueKey(id) }); queryClient.invalidateQueries({ queryKey: leaguesKey }); setLocation("/groups"); },
    onError: fail,
  });

  const data = q.data;
  const notFound = q.isError && q.error instanceof ApiError && q.error.status === 404;
  const loading = authLoading || (valid && !!user && q.isLoading);

  if (!valid || notFound || (!authLoading && !user)) {
    return (
      <GroupPage>
        <BackToGroups />
        <div style={{ ...card, padding: 18, fontSize: 15, lineHeight: 1.55 }}><CardLayers />
          {!authLoading && !user ? "Open the private link someone sent you to join a group." : "This group isn't here. It may have been removed, or you may not be in it."}
        </div>
      </GroupPage>
    );
  }
  if (loading) return <GroupPage><BackToGroups /><p style={{ fontSize: 14, color: FAINT }}>Loading…</p></GroupPage>;
  if (q.isError || !data) return <GroupPage><BackToGroups /><div style={{ ...card, padding: 18, fontSize: 15 }}><CardLayers />Couldn't load this group. Try again in a moment.</div></GroupPage>;

  const { league, week, standings, history } = data;
  const link = league.inviteToken ? leagueInviteUrl(league.inviteToken) : null;
  const anyPoints = standings.some((s) => s.points > 0);
  const lastWinners = history[0] && history[0].winners.length ? history[0] : null;

  return (
    <GroupPage>
      <BackToGroups />

      {renaming && league.canManage ? (
        <form onSubmit={(e) => { e.preventDefault(); if (groupName.trim().length >= 2) rename.mutate(); }} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
          <input aria-label="Group name" value={groupName} onChange={(e) => setGroupName(e.target.value)} maxLength={40} style={inputStyle} autoFocus />
          <button type="submit" disabled={groupName.trim().length < 2 || rename.isPending} style={{ ...primaryButton, padding: "10px 16px", fontSize: 14 }}>Save</button>
        </form>
      ) : (
        <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>{league.name}</h1>
      )}
      <p style={{ fontSize: 14, color: SAGE, margin: "0 0 18px", lineHeight: 1.5 }}>
        {league.memberCount} {league.memberCount === 1 ? "person" : "people"} · {league.kind === "quiz" ? "scored on the Daily Quizzes" : "each practice you keep in a day is a point"}
      </p>
      {/* WHAT IT'S SCORED ON, for whoever runs it. A group started before quiz
          groups existed was saved as "practices kept", and the Daily Quizzes'
          leaderboard only lists quiz groups. */}
      {league.canManage && (
        <div role="radiogroup" aria-label="Scored on" style={{ display: "flex", gap: 8, margin: "-8px 0 18px" }}>
          {([["quiz", "Daily Quizzes"], ["practice", "Practices kept"]] as const).map(([k, label]) => {
            const on = (league.kind ?? "practice") === k;
            return (
              <button key={k} type="button" role="radio" aria-checked={on} disabled={setKind.isPending}
                onClick={() => { if (!on) setKind.mutate(k); }}
                style={{ ...quietButton, padding: "8px 14px", fontSize: 13, background: on ? "rgba(46,107,64,0.55)" : quietButton.background, border: on ? "1px solid rgba(110,180,130,0.6)" : quietButton.border }}>
                {label}
              </button>
            );
          })}
        </div>
      )}

      {lastWinners && (
        <div style={{ ...card, padding: "14px 16px", marginBottom: 16, background: "rgba(46,107,64,0.22)" }}><CardLayers />
          <p style={eyebrow}>Last week's winner{lastWinners.winners.length > 1 ? "s" : ""}</p>
          <p style={{ fontSize: 18, fontWeight: 700, margin: "6px 0 0", lineHeight: "26px", overflowWrap: "anywhere" }}>🏆 {joinNames(lastWinners.winners)}</p>
          <p style={{ fontSize: 13, color: FAINT, margin: "2px 0 0", lineHeight: "20px" }}>
            {pointsLabel(lastWinners.top)}{lastWinners.myRank != null && lastWinners.myRank > 1 ? ` · you were ${ordinal(lastWinners.myRank)}` : ""}
          </p>
        </div>
      )}

      <section aria-labelledby="this-week" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "0 2px 8px" }}>
          <h2 id="this-week" style={{ ...eyebrow }}>This week</h2>
          <span style={{ fontSize: 13, color: FAINT }}>{weekLabel(week.start, week.end)}</span>
        </div>
        <div style={card}><CardLayers />
        <ol style={{ listStyle: "none", margin: 0, padding: 0, overflow: "hidden", borderRadius: 15 }}>
          {standings.map((s, i) => (
            <Row key={`${s.rank}-${s.name}-${i}`} s={s} onRemove={league.canManage ? () => setRemoving(s) : undefined} />
          ))}
        </ol>
        </div>
        <p style={{ fontSize: 13, color: FAINT, margin: "10px 2px 0", lineHeight: 1.5 }}>
          {anyPoints ? "The week ends Sunday night." : league.kind === "quiz" ? "Nobody has a point yet. Do today's Daily Quiz and you're first." : "Nobody has a point yet. Keep a practice today and you're first."} The winner is announced Monday morning.
        </p>
      </section>

      {league.canManage && link && (
        <section aria-labelledby="invite" style={{ ...card, padding: 16, marginBottom: 24 }}><CardLayers />
          <h2 id="invite" style={eyebrow}>Invite by private link</h2>
          <p style={{ fontSize: 14, color: SAGE, margin: "6px 0 12px", lineHeight: 1.5 }}>
            Anyone with this link can join with a name. They don't need an account. Send it only to people you want in.
          </p>
          <input readOnly value={link} aria-label="Private invite link" onFocus={(e) => e.currentTarget.select()} style={{ ...inputStyle, fontSize: 16, marginBottom: 10 }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" style={{ ...primaryButton, padding: "10px 16px", fontSize: 14 }} onClick={async () => { const r = await shareLeagueInvite(league.name, link, league.kind); if (r.copied) toast({ title: "Link copied." }); }}>Share link</button>
            <button type="button" style={quietButton} onClick={async () => { const r = await copyLink(link); if (r.copied) toast({ title: "Link copied." }); }}>Copy</button>
            {!confirmRotate ? (
              <button type="button" style={quietButton} onClick={() => setConfirmRotate(true)}>Make a new link</button>
            ) : (
              <>
                <button type="button" style={dangerButton} disabled={rotate.isPending} onClick={() => rotate.mutate()}>Yes, replace it</button>
                <button type="button" style={quietButton} onClick={() => setConfirmRotate(false)}>Keep it</button>
              </>
            )}
          </div>
          {confirmRotate && <p style={{ fontSize: 13, color: FAINT, margin: "10px 0 0", lineHeight: 1.5 }}>The old link stops working. People already in the group stay in.</p>}
          {league.full && <p style={{ fontSize: 13, color: FAINT, margin: "10px 0 0" }}>The group is full, so no one new can join.</p>}
        </section>
      )}

      {history.length > 0 && (
        <section aria-labelledby="past" style={{ marginBottom: 24 }}>
          <h2 id="past" style={{ ...eyebrow, margin: "0 2px 8px" }}>Past weeks</h2>
          <div style={card}><CardLayers />
          <ul style={{ listStyle: "none", margin: 0, padding: 0, overflow: "hidden", borderRadius: 15 }}>
            {history.map((w) => <PastRow key={w.weekStart} w={w} />)}
          </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="you" style={{ ...card, padding: 16 }}><CardLayers />
        <h2 id="you" style={eyebrow}>{league.canManage ? "Manage" : "Your place here"}</h2>

        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 8px" }}>The name the group sees for you</p>
          {editingMe ? (
            <form onSubmit={(e) => { e.preventDefault(); if (myName.trim()) renameMe.mutate(); }} style={{ display: "flex", gap: 8 }}>
              <input aria-label="Your name in this group" value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={30} style={inputStyle} autoFocus />
              <button type="submit" disabled={!myName.trim() || renameMe.isPending} style={{ ...primaryButton, padding: "10px 16px", fontSize: 14 }}>Save</button>
            </form>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 16, fontWeight: 600, flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{league.myName ?? "—"}</span>
              <button type="button" style={quietButton} onClick={() => setEditingMe(true)}>Change</button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
          {league.canManage && !renaming && <button type="button" style={quietButton} onClick={() => setRenaming(true)}>Rename group</button>}
          {league.canManage && renaming && <button type="button" style={quietButton} onClick={() => { setRenaming(false); setGroupName(league.name); }}>Cancel rename</button>}
          {!league.canManage && <button type="button" style={dangerButton} disabled={leave.isPending} onClick={() => { if (window.confirm(`Leave ${league.name}?`)) leave.mutate(); }}>Leave group</button>}
          {league.canManage && !confirmDelete && <button type="button" style={dangerButton} onClick={() => setConfirmDelete(true)}>Delete group</button>}
        </div>
        {league.canManage && confirmDelete && (
          <div style={{ marginTop: 12 }}>
            <p style={{ fontSize: 14, margin: "0 0 10px", lineHeight: 1.5 }}>Delete {league.name} for everyone? The scores and past winners go with it, and this can't be undone.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={dangerButton} disabled={destroy.isPending} onClick={() => destroy.mutate()}>Delete it</button>
              <button type="button" style={quietButton} onClick={() => setConfirmDelete(false)}>Keep it</button>
            </div>
          </div>
        )}
      </section>

      {removing && (
        <div role="dialog" aria-modal="true" aria-label={`Remove ${removing.name}`} style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "rgba(5,14,9,0.7)" }} onClick={() => setRemoving(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...card, background: "rgba(9,26,16,0.97)", padding: 20, maxWidth: 360, width: "100%" }}><CardLayers />
            <p style={{ fontSize: 17, fontWeight: 700, margin: "0 0 6px" }}>Remove {removing.name}?</p>
            <p style={{ fontSize: 14, color: SAGE, margin: "0 0 16px", lineHeight: 1.5 }}>They leave the group and lose their place on the board. Someone with the link can join again.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={dangerButton} disabled={remove.isPending || removing.userId == null} onClick={() => removing.userId != null && remove.mutate(removing.userId)}>Remove</button>
              <button type="button" style={quietButton} onClick={() => setRemoving(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </GroupPage>
  );
}
