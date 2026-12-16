// ─── "Has the opening splash lifted yet?" — the gate every home cascade waits
//     on, in one place ──────────────────────────────────────────────────────
//
// WHY A SECTION NEEDS THIS AT ALL. A cascade that starts at mount plays while
// the native splash (and, on a first launch, the first-open intro) is still
// covering the home. It is over before anyone sees the home, so the section
// simply appears, already there — which is what the owner was looking at on
// 2026-12-16: "the learn things should cascade in. Same thing with explore on
// the home screen." Both sections DID cascade; they cascaded behind a cover.
//
// Scrolling is not enough on its own either: on a short home, Learn and
// Explore are in view at launch, so their IntersectionObserver fires under the
// splash. A section wants BOTH — in view, and the cover gone:
//
//     const [rootRef, inView] = useInViewOnce();
//     const cleared = useSplashCleared();
//     animate: inView && cleared ? { opacity: 1 } : { opacity: 0 }
//
// The logic is the daily spine's, which the owner approved and which this
// copies exactly (DailyProgressBody, WeeklyRhythm and three places in
// dashboard.tsx each hold their own copy of it; those are left alone until
// something asks them to change).

import { useEffect, useState } from "react";
import { isNativeShell } from "@/lib/isNativeShell";
import { isFirstOpen } from "@/lib/firstOpen";
import {
  shouldShowFirstOpenOnboarding,
  isFirstOpenOnboardingActive,
  FIRST_OPEN_ONBOARDING_CLOSED_EVENT,
} from "@/lib/firstOpenOnboarding";

export function useSplashCleared(): boolean {
  const [cleared, setCleared] = useState<boolean>(() => {
    // The web has no splash to wait for.
    if (!isNativeShell()) return true;
    // The first-open intro renders OVER the home: wait for it to dissolve.
    if (shouldShowFirstOpenOnboarding()) return false;
    // A first launch shows no splash (OpeningSplash), so there is nothing to
    // wait for — don't hold the section out.
    if (isFirstOpen()) return true;
    // "splash-done-once" is stamped when the splash FADES, not when it starts
    // — the start flag raced the home into cascading early.
    try { return sessionStorage.getItem("phoebe:splash-done-once") !== null; } catch { return true; }
  });

  useEffect(() => {
    if (cleared) return;
    const clear = () => setCleared(true);
    window.addEventListener("phoebe:splash-done", clear);
    window.addEventListener(FIRST_OPEN_ONBOARDING_CLOSED_EVENT, clear);
    // A fallback only, for an event somehow missed. It must outlast the
    // splash, which now holds until its photo decodes; while the first-open
    // intro is still up (a slow read), keep waiting rather than un-gating
    // behind it. Same 6.5s the spine uses.
    let id = window.setTimeout(function fb() {
      if (isFirstOpenOnboardingActive()) { id = window.setTimeout(fb, 4000); return; }
      clear();
    }, 6500);
    return () => {
      window.removeEventListener("phoebe:splash-done", clear);
      window.removeEventListener(FIRST_OPEN_ONBOARDING_CLOSED_EVENT, clear);
      window.clearTimeout(id);
    };
  }, [cleared]);

  return cleared;
}
