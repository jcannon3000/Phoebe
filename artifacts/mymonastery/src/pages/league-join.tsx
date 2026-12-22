import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { ensureAnonymousUser } from "@/lib/guestProvision";
import { leagueErrorMessage, leaguesKey, suggestedName, type InviteInfo } from "@/lib/leagues";
import { useTodaysStudyStep } from "@/lib/studyWeek";
import { addHomeCard, cacheHomeLayoutLocalOnly, readCachedHomeLayout } from "@/lib/homeLayoutCache";
import { CardLayers, FAINT, FONT, GroupPage, SAGE, WARM, card, inputStyle, primaryButton } from "@/components/GroupBits";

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

  // Today's Daily Quiz, fetched while the page is open so the join can go
  // straight there — see the note in join().
  const todaysStep = useTodaysStudyStep();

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
      await apiRequest("POST", "/api/leagues/join", { token, name: clean });
      queryClient.invalidateQueries({ queryKey: leaguesKey });
      /**
       * A QUIZ GROUP PUTS THE DAILY QUIZ IN THEIR ROUTINE (owner, 2026-12-12:
       * "make sure the quizzes, the daily quizzes, are in their account" ·
       * 2026-12-19: "When someone joins a leader board for quizzes,
       * automatically add it to their the daily quiz to their routine, but
       * then they can take it out if they want").
       *
       * THE SERVER DOES IT NOW, at the join (lib/leagues addDailyQuizToRoutine)
       * — an installed app runs a frozen bundle, so this page's copy of the
       * rule reached nobody who hadn't updated, and it read the DEVICE cache,
       * which on a phone that has never saved a layout is empty: the usual
       * case, and nothing happened.
       *
       * What is left here is the device side of the same change. A cached
       * layout is a guest's own truth and, while dirty, outranks the server
       * on the next /auth/me — so it has to learn the card too, or it would
       * put back the home that has no Daily Quiz in it. No PUT: writing the
       * cache without the dirty flag leaves the server's copy authoritative.
       */
      const cached = readCachedHomeLayout();
      if (cached) {
        const { layout, changed } = addHomeCard(cached, "study");
        if (changed) cacheHomeLayoutLocalOnly(layout);
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      /**
       * AND STRAIGHT INTO TODAY'S QUIZ (owner, 2026-12-19: "If someone gets a
       * link to the leaderboard and doesn't have the app, when it goes to the
       * page, it should add them and then take them to the quiz. It hasn't
       * been taking people to the quiz.").
       *
       * The board is a list of scores and a newcomer has none — the thing to
       * do is the thing being scored. So the join lands where the home's
       * Daily Quiz card lands: today's step of the week's plan, loaded by
       * this page while they were typing their name.
       *
       * `/study-week` when there is no step to open — a Sunday with no
       * review, a rest day, or a plan that hasn't arrived yet. That is the
       * Daily Quizzes page, so they still land on the practice rather than on
       * a board of other people's points. The group is a tap away: the menu
       * lists Groups for anyone in one.
       */
      setLocation(todaysStep?.href ?? "/study-week");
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

  const isQuiz = true; // every group is a quiz group (owner, 2026-12-13)
  const missing = info.isError && info.error instanceof ApiError && info.error.status === 404;

  return (
    <GroupPage>
      <div style={{ paddingTop: 24 }}>
        {(info.isLoading || authLoading) && <p style={{ fontSize: 14, color: FAINT }}>Loading…</p>}

        {missing && (
          <div style={{ ...card, padding: 20 }}><CardLayers />
            <p style={{ fontSize: 20, fontWeight: 700, margin: "0 0 6px" }}>This link isn't active</p>
            <p style={{ fontSize: 15, color: SAGE, margin: 0, lineHeight: 1.55 }}>
              The group may have made a new link, or been closed. Ask whoever sent it for a fresh one.
            </p>
          </div>
        )}

        {info.isError && !missing && (
          <div style={{ ...card, padding: 20, fontSize: 15, lineHeight: 1.55 }}><CardLayers />Couldn't open this link. Check your connection and try again.</div>
        )}

        {info.data && !authLoading && (
          <div style={{ ...card, padding: 20 }}><CardLayers />
            <p style={{ fontSize: 40, margin: 0, lineHeight: "48px" }} aria-hidden>🏆</p>
            <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: FAINT, margin: "8px 0 2px", fontWeight: 600 }}>You're invited to</p>
            <h1 style={{ fontSize: 28, fontWeight: 800, margin: "0 0 6px", letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>{info.data.name}</h1>
            {isQuiz ? (
              /* WHAT JOINING MEANS, for a quiz group (owner, 2026-12-12: "think
                 about the onboarding … explain what's going to go on"). */
              <div style={{ margin: "0 0 18px" }}>
                <p style={{ fontSize: 15, color: SAGE, margin: "0 0 12px", lineHeight: 1.55 }}>
                  {info.data.memberCount} {info.data.memberCount === 1 ? "person" : "people"} doing the Daily Quizzes together. Here's how it works:
                </p>
                {[
                  ["📖", "Monday to Saturday, a Daily Quiz: a short reading (this Sunday's scripture, or a saint on their feast day), then four questions. It goes on your home screen."],
                  ["⭐", "Daily Quiz: 4 points for each answer right the first time, 2 on a second try. 4 more for a perfect quiz, and 1 more a day once you're on a five-day streak."],
                  ["🏆", "Everyone's points add up to one group score. Each week, try to beat last week's and your best week ever. A leaderboard shows who has the most, and it starts over on Monday."],
                ].map(([e, t]) => (
                  <div key={e} style={{ display: "flex", gap: 10, margin: "0 0 10px" }}>
                    <span aria-hidden style={{ fontSize: 18, lineHeight: "24px" }}>{e}</span>
                    <span style={{ fontSize: 15, lineHeight: 1.5 }}>{t}</span>
                  </div>
                ))}
                {/**
                  * THEIR OWN ACCOUNT, OFFERED FIRST (owner, 2026-12-16: "it
                  * kind of takes it to a new sign up. But that's not what we
                  * wanted. We wanted their account to be added into that
                  * group").
                  *
                  * Joining with no session makes a device user — right for
                  * someone genuinely new, wrong for the person this link is
                  * usually sent to, who already prays in Phoebe on their
                  * phone. They were landing here signed out (the link opened
                  * in Safari), joining as a brand-new web place, and then
                  * scoring nothing for everything they did in the app.
                  *
                  * So the account comes first and the no-account path stays
                  * underneath it. Signing in returns to this very link
                  * (?redirect), where `user` is then real and join() posts as
                  * them. Someone who joined as a device user before signing
                  * in keeps their place either way: the sign-in points that
                  * row at the account (anonymousMerge) and the group reads
                  * every member through it.
                  */}
                {(!user || user.isAnonymous) && (
                  <div style={{ margin: "14px 0 0" }}>
                    <p style={{ fontSize: 14, color: FAINT, margin: "0 0 10px", lineHeight: 1.5 }}>
                      Already pray with Phoebe? Sign in first, so it's your own account on the board and the quizzes you do in the app count here.
                    </p>
                    <button
                      type="button"
                      onClick={() => setLocation(`/signin?redirect=${encodeURIComponent(`/g/${token}`)}`)}
                      style={{
                        width: "100%", padding: "12px 0", borderRadius: 999, cursor: "pointer",
                        background: "transparent", border: "1.5px solid rgba(143,175,150,0.45)",
                        color: WARM, fontFamily: FONT, fontSize: 15, fontWeight: 700,
                      }}
                    >
                      Sign in, then join
                    </button>
                    <p style={{ fontSize: 14, color: FAINT, margin: "10px 0 0", lineHeight: 1.5 }}>
                      New to Phoebe? No account needed — just put your name in below and your place is kept on this phone.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p style={{ fontSize: 15, color: SAGE, margin: "0 0 18px", lineHeight: 1.55 }}>
                {info.data.memberCount} {info.data.memberCount === 1 ? "person" : "people"} keeping score together on the Daily Quizzes. Everyone's points add up to one group score to beat each week.
              </p>
            )}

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
