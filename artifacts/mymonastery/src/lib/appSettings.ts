import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";

/**
 * APP-WIDE SWITCHES, flipped in Admin Tools (server: routes/app-settings.ts).
 *
 * The first is "andrewsPublic". Andrew's Version used to be gated on
 * isSuperAdmin in SIX places (the home card, the Reflections page's queries
 * and row, This Sunday's commentary card, the customizer's row, the
 * customize-home add-list, and the push) — and making it public meant
 * editing all six and reverting all six the same evening. Every one of them
 * reads useAndrewsVisible() now, so the switch reaches them all at once and
 * none can drift.
 */
export type AppSettings = { andrewsPublic: boolean; livingChurchPublic: boolean; quizGroupsPublic: boolean };
const DEFAULTS: AppSettings = { andrewsPublic: false, livingChurchPublic: false, quizGroupsPublic: false };
export const APP_SETTINGS_KEY = ["/api/app-settings"] as const;

/**
 * THE LAST ANSWER, KEPT ON THE DEVICE (owner, 2026-12-18: "Some of the
 * scripture studies and the more disapeared again").
 *
 * Every switch here defaults to OFF, and a gated-off thing is simply absent
 * from its list — so while this query is in flight, and for as long as it
 * fails, the Yale and Living Church cards are missing from This Sunday and
 * from the Reflections ticker. On a phone that is a card that was there
 * yesterday and is gone today, with nothing to say why. The last answer the
 * server gave stands in until a new one arrives: a switch the owner flips is
 * at most one load behind, which is the right trade against a card that
 * vanishes.
 */
const STORE_KEY = "phoebe:app-settings:v1";

function storedSettings(): AppSettings | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<AppSettings> | null;
    return v && typeof v === "object" ? { ...DEFAULTS, ...v } : null;
  } catch { return null; }
}

export function useAppSettings(): AppSettings {
  const q = useQuery<AppSettings>({
    queryKey: APP_SETTINGS_KEY,
    queryFn: async () => {
      const got = { ...DEFAULTS, ...((await apiRequest("GET", "/api/app-settings")) as Partial<AppSettings> | null ?? {}) };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(got)); } catch { /* private mode */ }
      return got;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return q.data ?? storedSettings() ?? DEFAULTS;
}

/** Is Andrew's Version on offer to THIS person — a super admin always, and
 *  everyone once the switch is on. The one computation behind every gate. */
export function useAndrewsVisible(): boolean {
  const { user } = useAuth();
  const { andrewsPublic } = useAppSettings();
  return !!(user as { isSuperAdmin?: boolean } | null | undefined)?.isSuperAdmin || andrewsPublic;
}

/** The Living Church's commentary on This Sunday — the same rule as Andrew's
 *  Version, on its own switch, so publishing one never publishes the other. */
export function useLivingChurchVisible(): boolean {
  const { user } = useAuth();
  const { livingChurchPublic } = useAppSettings();
  return !!(user as { isSuperAdmin?: boolean } | null | undefined)?.isSuperAdmin || livingChurchPublic;
}

/** Quiz groups and the Daily Quizzes' leaderboard (owner, 2026-12-12): super
 *  admins always, everyone once Admin Tools turns quizGroupsPublic on. */
export function useQuizGroupsVisible(): boolean {
  const { user } = useAuth();
  const { quizGroupsPublic } = useAppSettings();
  return !!(user as { isSuperAdmin?: boolean } | null | undefined)?.isSuperAdmin || quizGroupsPublic;
}

/** Admin Tools: flip one switch. Optimistic on the cached settings, then the
 *  server's answer replaces it (or the cache reverts on failure). */
export function useSetAppSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: keyof AppSettings; value: boolean }) =>
      (await apiRequest("PUT", `/api/admin/app-settings/${key}`, { value })) as AppSettings,
    onMutate: async ({ key, value }) => {
      await qc.cancelQueries({ queryKey: APP_SETTINGS_KEY });
      const before = qc.getQueryData<AppSettings>(APP_SETTINGS_KEY);
      qc.setQueryData<AppSettings>(APP_SETTINGS_KEY, { ...DEFAULTS, ...(before ?? {}), [key]: value });
      return { before };
    },
    onError: (_e, _v, ctx) => { if (ctx?.before) qc.setQueryData(APP_SETTINGS_KEY, ctx.before); },
    onSuccess: (data) => { qc.setQueryData(APP_SETTINGS_KEY, { ...DEFAULTS, ...data }); },
  });
}
