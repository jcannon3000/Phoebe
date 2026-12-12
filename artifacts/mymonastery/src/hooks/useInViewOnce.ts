// ─── "Has this scrolled into view yet?" — a once-only viewport gate that still
//     works when the element mounts LATER than the component ────────────────
//
// WHY NOT framer-motion's useInView. It takes a RefObject and attaches its
// IntersectionObserver in an effect whose dependency list holds nothing that
// changes when the element appears:
//
//     useEffect(() => {
//       if (!ref.current || (once && isInView)) return
//       ...
//     }, [root, ref, margin, once, amount])
//
// `ref` is a stable object and the rest are stable primitives, so that effect
// runs EXACTLY ONCE, at mount — and bails if `ref.current` is still null.
//
// Every home section that gates its cascade this way has the same shape: the
// hooks first (they must run unconditionally), then `if (nothing to show)
// return null`, then the ref'd <div>. So a section with nothing on its FIRST
// render and something on a later one never gets an observer at all: `inView`
// stays false for the life of the mount and the section renders at opacity 0
// — taking its full height and painting nothing.
//
// That is what the home's Learn band did (owner, 2026-11-22: "there is some
// glitch … just blank space"). A Bishop Curry season the owner had started
// reaches HomeLearnSection through useShowCourses — an ASYNC fetch — so the
// first render had no card and returned null, and when the card arrived it
// mounted invisible: ~180px of empty ground between the Done list and
// Explore, exactly the height of the header + one course card.
//
// THE FIX IS THE CALLBACK REF: attaching the node sets state, which
// re-renders, so the effect runs with a real element however late it arrives.
// Semantics are otherwise identical to useInView(ref, { once: true, amount })
// — `threshold` is what framer maps a numeric `amount` to, and the observer
// disconnects after the first entry, so the cascade still plays once.

import { useCallback, useEffect, useState } from "react";

export function useInViewOnce<T extends Element = HTMLDivElement>(
  amount = 0.25,
): [(node: T | null) => void, boolean] {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);
  const ref = useCallback((el: T | null) => setNode(el), []);

  useEffect(() => {
    if (!node || inView) return;
    // No IntersectionObserver (an old WebView, a test renderer) — show the
    // content rather than hide it forever. The cascade is a nicety; the
    // section underneath it is not.
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setInView(true);
      },
      { threshold: amount },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [node, inView, amount]);

  return [ref, inView];
}
