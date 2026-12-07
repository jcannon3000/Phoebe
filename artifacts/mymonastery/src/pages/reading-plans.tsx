import { useEffect, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { MenuHub } from "@/components/MenuHub";
import { READING_PLANS_ENABLED } from "@/lib/readingPlanFlag";
import { planByline, type PlanSummary } from "@/lib/plans";

// Browse the reading-plan library — the same MenuHub list the novena library
// and Courses use. Tapping a card opens its detail page (/reading-plan/:id)
// rather than starting it: that page holds what the plan is, the Start button,
// and the replace-vs-addition choice, because starting a plan is a commitment
// and shouldn't happen on one tap from a list.
//
// The library is served from /api/plans?kind=reading_plan, which only ever
// returns UNARCHIVED plans — so a plan still being written in /admin/plans
// cannot appear here.

function formatLastCompleted(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function ReadingPlansPage() {
  const [, setLocation] = useLocation();

  // Off behind the flag — defense-in-depth against a stale bookmark or deep
  // link, the same guard the novena pages carry.
  useEffect(() => {
    if (!READING_PLANS_ENABLED) setLocation("/dashboard");
  }, [setLocation]);

  const { data } = useQuery<{ plans: PlanSummary[] }>({
    queryKey: ["/api/plans", "reading_plan"],
    queryFn: () => apiRequest("GET", "/api/plans?kind=reading_plan"),
    enabled: READING_PLANS_ENABLED,
  });

  const plans = useMemo(() => data?.plans ?? [], [data]);

  return (
    <MenuHub
      title="Reading plans"
      emoji="📖"
      subtitle="A few days of reading, one day at a time — it advances when you mark the day read, never by the calendar."
      backLabel="Practices"
      backHref="/menu/practices"
      groups={[{
        items: plans.map((p) => {
          const bits = [planByline(p), `${p.dayCount} days`];
          if (p.isCurrent) bits.push("In your routine");
          else if (p.lastCompletedAt) bits.push(`Last completed ${formatLastCompleted(p.lastCompletedAt)}`);
          return {
            emoji: "📖",
            label: p.title,
            sub: bits.filter(Boolean).join(" · "),
            dot: p.isCurrent,
            onClick: () => setLocation(`/reading-plan/${p.id}`),
          };
        }),
      }]}
    />
  );
}
