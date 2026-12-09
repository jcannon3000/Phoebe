import { useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { apiRequest } from "@/lib/queryClient";
import { useBetaStatus } from "@/hooks/useDemo";
import { WEEKLIES_KEY, WEEKLY_LATEST_KEY, type WeeklySource } from "@/lib/weeklies";

/**
 * /admin/weeklies — paste a Substack link, get a weekly.
 *
 * Owner (2026-09-04): "put any link in through an admin tool to a substack
 * and it would turn it into a weekly … maybe even employ the ChatGPT AI …
 * ask the user for the title, subtitle and description." So: paste → the
 * server finds the feed and proposes the three lines (OpenAI when a key is
 * set, else the feed's own words) → the admin edits them → Save. Followers
 * then see it on the Weekly page, in Manage subscriptions, on the
 * customizer's reflections step, as a home card, and in the Fresh Off The
 * Presses push.
 */

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const FIELD: React.CSSProperties = {
  width: "100%", boxSizing: "border-box", background: "rgba(200,212,192,0.06)", border: "1px solid rgba(46,107,64,0.28)",
  borderRadius: 12, padding: "10px 12px", color: WARM, fontFamily: FONT, fontSize: 15, outline: "none",
};
const LABEL: React.CSSProperties = { display: "block", color: SAGE, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", fontFamily: FONT, margin: "14px 0 6px", fontWeight: 600 };

/**
 * The admin's view of a source. `inboundAddress` is a WRITE CREDENTIAL —
 * whoever holds it can put text in front of that publication's readers — so
 * the server sends it only here, never on the public list.
 */
type AdminSource = WeeklySource & {
  inboundAddress: string | null;
  senderDomain: string | null;
  authorizedNote: string | null;
};

/** An issue that has actually arrived, newest first. */
type AdminIssue = { id: string; title: string; url: string; published: string | null };

const BLANK_MAIL = { slug: "", title: "", subtitle: "", description: "", emoji: "✉️", siteUrl: "", senderDomain: "", authorizedNote: "" };

type Preview = {
  siteUrl: string; feedUrl: string; slug: string; exists: boolean;
  channel: { title: string; description: string };
  posts: { id: string; title: string; url: string; published: string | null }[];
  proposal: { title: string; subtitle: string; description: string };
  proposedBy: "ai" | "feed";
};

export default function AdminWeekliesPage() {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { rawIsAdmin: isAdmin } = useBetaStatus();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<"preview" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  // "new" = a pasted link being previewed; "edit" = an existing publication's
  // name / subtitle / description (owner: "an edit button that would lead to
  // a page to edit that publication's name, description"). Same form.
  const [mode, setMode] = useState<"new" | "edit">("new");
  const formRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState({ slug: "", title: "", subtitle: "", description: "", emoji: "📰" });
  /**
   * WHICH WAY THIS PUBLICATION ARRIVES.
   *
   * `link` is the original: paste a Substack, the server finds its feed.
   * `mail` is for a parish that sends its bulletin through Constant Contact
   * and never posts it online — there is no link to paste and nothing to
   * preview, so the copy is written here and the publication waits at an
   * address for its first send.
   */
  const [tab, setTab] = useState<"link" | "mail">("link");
  const [mail, setMail] = useState({ ...BLANK_MAIL });
  const [mailEditing, setMailEditing] = useState(false);
  /** Which publication's received issues are open, if any. */
  const [issuesFor, setIssuesFor] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const list = useQuery<AdminSource[]>({
    queryKey: ["/api/admin/weeklies"],
    enabled: isAdmin,
    queryFn: async () => ((await apiRequest("GET", "/api/admin/weeklies")) as AdminSource[] | null) ?? [],
  });

  const issues = useQuery<AdminIssue[]>({
    queryKey: ["/api/admin/weeklies", issuesFor, "issues"],
    enabled: isAdmin && !!issuesFor,
    queryFn: async () => ((await apiRequest("GET", `/api/admin/weeklies/${issuesFor}/issues`)) as AdminIssue[] | null) ?? [],
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["/api/admin/weeklies"] });
    void qc.invalidateQueries({ queryKey: WEEKLIES_KEY });
    void qc.invalidateQueries({ queryKey: WEEKLY_LATEST_KEY });
  };

  const doPreview = async () => {
    setBusy("preview"); setError(null); setPreview(null);
    try {
      const p = (await apiRequest("POST", "/api/admin/weeklies/preview", { url })) as Preview;
      setMode("new");
      setPreview(p);
      setForm({ slug: p.slug, title: p.proposal.title, subtitle: p.proposal.subtitle, description: p.proposal.description, emoji: "📰" });
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^\d+:\s*/, "") : "Could not read that link.");
    } finally { setBusy(null); }
  };

  const doSave = async () => {
    if (!preview) return;
    setBusy("save"); setError(null);
    try {
      await apiRequest("POST", "/api/admin/weeklies", { url: preview.siteUrl, ...form });
      invalidate();
      setPreview(null); setUrl("");
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^\d+:\s*/, "") : "Could not save.");
    } finally { setBusy(null); }
  };

  const saveMail = async () => {
    setBusy("save"); setError(null);
    try {
      await apiRequest("POST", "/api/admin/weeklies/email", mail);
      invalidate();
      setMail({ ...BLANK_MAIL });
      setMailEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^\d+:\s*/, "") : "Could not save.");
    } finally { setBusy(null); }
  };

  const removeIssue = async (slug: string, postId: string) => {
    // The post id is "i<row>" — the inbox's id, not the row's (see
    // lib/publicationIssues' issuePostId).
    const row = /^i(\d+)$/.exec(postId)?.[1];
    if (!row) return;
    if (!window.confirm("Remove this issue? Anyone who hasn't read it won't see it.")) return;
    await apiRequest("DELETE", `/api/admin/weeklies/${slug}/issues/${row}`);
    void qc.invalidateQueries({ queryKey: ["/api/admin/weeklies", slug, "issues"] });
    invalidate();
  };

  const startEdit = (w: AdminSource) => {
    setError(null);
    /**
     * A MAILED PUBLICATION EDITS IN ITS OWN FORM.
     *
     * The feed form's Save resolves a link, which a publication with no feed
     * can never satisfy — editing one through there answered "Could not read
     * that feed" and changed nothing.
     */
    if (w.kind === "email") {
      setTab("mail");
      setMailEditing(true);
      setPreview(null);
      setMail({
        slug: w.slug, title: w.title, subtitle: w.subtitle, description: w.description,
        emoji: w.emoji || "✉️", siteUrl: w.siteUrl ?? "",
        senderDomain: w.senderDomain ?? "", authorizedNote: w.authorizedNote ?? "",
      });
      window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      return;
    }
    setTab("link");
    setMode("edit");
    setPreview({
      siteUrl: w.siteUrl, feedUrl: w.feedUrl, slug: w.slug, exists: true,
      channel: { title: w.title, description: w.description }, posts: [],
      proposal: { title: w.title, subtitle: w.subtitle, description: w.description }, proposedBy: "feed",
    });
    setForm({ slug: w.slug, title: w.title, subtitle: w.subtitle, description: w.description, emoji: w.emoji || "📰" });
    setUrl(w.siteUrl);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const remove = async (slug: string) => {
    if (!window.confirm("Remove this publication for everyone who follows it?")) return;
    await apiRequest("DELETE", `/api/admin/weeklies/${slug}`);
    invalidate();
  };

  if (!isAdmin) {
    return (
      <Layout>
        <p style={{ color: SAGE, fontFamily: FONT, padding: 24 }}>Admins only.</p>
      </Layout>
    );
  }

  const pill = (label: string, onClick: () => void, disabled?: boolean, primary?: boolean) => (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{ background: primary ? "#2D5E3F" : "rgba(200,212,192,0.08)", border: "1px solid rgba(143,175,150,0.35)", color: WARM, fontFamily: FONT,
        fontSize: 14, fontWeight: 600, borderRadius: 999, padding: "9px 18px", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.55 : 1 }}>
      {label}
    </button>
  );

  return (
    <Layout>
      <div style={{ maxWidth: 640, width: "100%", boxSizing: "border-box", margin: "0 auto", padding: "8px 16px 48px", color: WARM, fontFamily: FONT }}>
        <button type="button" onClick={() => setLocation("/admin/tools")}
          style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 14 }}>
          ← Admin Tools
        </button>
        <h1 style={{ fontSize: 26, fontWeight: 700, margin: "0 0 6px" }}>Publications</h1>
        <p style={{ color: SAGE, fontSize: 14, margin: "0 0 18px", lineHeight: 1.5 }}>
          Paste a Substack link and Phoebe finds its feed, proposes a title, subtitle and description
          for you to edit, and the publication joins the Newsletters menu. For a newsletter that only
          goes out by mail, make one that arrives by mail instead: Phoebe gives you an address to add
          to their list, and each send becomes an issue readers can open here.
        </p>

        {/* TWO WAYS IN, not two pages: both make the same kind of thing, and
            a publication is edited from whichever form matches it. */}
        <div style={{ display: "flex", gap: 10, marginBottom: 4 }}>
          {pill("Paste a link", () => { setTab("link"); setError(null); }, busy != null, tab === "link")}
          {pill("Arrives by mail", () => { setTab("mail"); setError(null); }, busy != null, tab === "mail")}
        </div>

        {tab === "link" ? (
          <>
            <label style={LABEL}>Substack link</label>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://someone.substack.com" style={FIELD}
              inputMode="url" autoCapitalize="none" autoCorrect="off" />
            <div style={{ marginTop: 12, display: "flex", gap: 10 }}>
              {pill(busy === "preview" ? "Reading the feed…" : "Preview", () => { void doPreview(); }, !url.trim() || busy != null, true)}
            </div>
          </>
        ) : (
          <div ref={formRef}>
            <p style={{ color: SAGE, fontSize: 13.5, margin: "14px 0 0", lineHeight: 1.6 }}>
              For a newsletter that only goes out by mail. Save this and Phoebe gives you an address;
              the parish adds it to their list like any other subscriber, and each send becomes an issue.
              There is nothing to preview — the first one arrives when they next send.
            </p>
            <label style={LABEL}>Title</label>
            <input value={mail.title} onChange={(e) => setMail({ ...mail, title: e.target.value })} style={FIELD} maxLength={60} placeholder="St. Luke's Weekly" />
            <label style={LABEL}>Subtitle</label>
            <input value={mail.subtitle} onChange={(e) => setMail({ ...mail, subtitle: e.target.value })} style={FIELD} maxLength={80} placeholder="News and prayers from the parish" />
            <label style={LABEL}>Description</label>
            <textarea value={mail.description} onChange={(e) => setMail({ ...mail, description: e.target.value })} style={{ ...FIELD, minHeight: 72, resize: "vertical" }} maxLength={240} />
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={LABEL}>Emoji</label>
                <input value={mail.emoji} onChange={(e) => setMail({ ...mail, emoji: e.target.value })} style={FIELD} maxLength={4} />
              </div>
              <div style={{ flex: 2 }}>
                <label style={LABEL}>Slug</label>
                <input value={mail.slug} onChange={(e) => setMail({ ...mail, slug: e.target.value.toLowerCase() })}
                  style={{ ...FIELD, opacity: mailEditing ? 0.6 : 1 }} maxLength={40} autoCapitalize="none" readOnly={mailEditing} placeholder="st-lukes" />
              </div>
            </div>
            {/* THE SENDING DOMAIN IS A SECURITY CONTROL, not a nicety: the
                address is a public write endpoint, and this is what keeps
                anyone who learns it from writing to a congregation. */}
            <label style={LABEL}>They send from the domain</label>
            <input value={mail.senderDomain} onChange={(e) => setMail({ ...mail, senderDomain: e.target.value.toLowerCase().trim() })}
              style={FIELD} maxLength={120} autoCapitalize="none" autoCorrect="off" placeholder="stlukes.org" />
            <p style={{ color: SAGE, fontSize: 12, margin: "6px 0 0", lineHeight: 1.5 }}>
              Just the part after the @. Mail from anywhere else is refused, and so is mail whose
              signature doesn't check out.
            </p>
            {/* …AND THE NOTE IS A COPYRIGHT CONTROL. Keeping and re-rendering a
                publisher's words is fine when the publisher put us on their
                list, and not fine otherwise. */}
            <label style={LABEL}>Who agreed to this</label>
            <input value={mail.authorizedNote} onChange={(e) => setMail({ ...mail, authorizedNote: e.target.value })}
              style={FIELD} maxLength={300} placeholder="Fr. N., by email, 9 Dec — happy for us to carry it" />
            <label style={LABEL}>Their website (optional)</label>
            <input value={mail.siteUrl} onChange={(e) => setMail({ ...mail, siteUrl: e.target.value })} style={FIELD}
              maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" />
            <div style={{ marginTop: 14, display: "flex", gap: 10 }}>
              {pill(busy === "save" ? "Saving…" : (mailEditing ? "Save changes" : "Create publication"),
                () => { void saveMail(); }, busy != null || !mail.title.trim() || !mail.slug.trim(), true)}
              {mailEditing && pill("Cancel", () => { setMail({ ...BLANK_MAIL }); setMailEditing(false); }, busy != null)}
            </div>
          </div>
        )}
        {error && <p style={{ color: "#E0A48A", fontSize: 13, marginTop: 10 }}>{error}</p>}

        {tab === "link" && preview && (
          <div ref={formRef} style={{ marginTop: 20, padding: 16, borderRadius: 16, background: "rgba(200,212,192,0.05)", border: "1px solid rgba(46,107,64,0.18)" }}>
            {mode === "edit" ? (
              <p style={{ color: WARM, fontSize: 15, fontWeight: 700, margin: 0 }}>Edit publication</p>
            ) : (
              <p style={{ color: SAGE, fontSize: 12, margin: 0 }}>
                {preview.posts.length} recent posts · copy proposed by {preview.proposedBy === "ai" ? "AI" : "the feed"}
                {preview.exists && " · this slug already exists — saving updates it"}
              </p>
            )}
            <label style={LABEL}>Title</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={FIELD} maxLength={60} />
            <label style={LABEL}>Subtitle</label>
            <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} style={FIELD} maxLength={80} />
            <label style={LABEL}>Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ ...FIELD, minHeight: 80, resize: "vertical" }} maxLength={240} />
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={LABEL}>Emoji</label>
                <input value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} style={FIELD} maxLength={4} />
              </div>
              <div style={{ flex: 2 }}>
                <label style={LABEL}>Slug</label>
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} style={{ ...FIELD, opacity: mode === "edit" ? 0.6 : 1 }} maxLength={40} autoCapitalize="none" readOnly={mode === "edit"} />
              </div>
            </div>
            {preview.posts[0] && (
              <p style={{ color: SAGE, fontSize: 12, marginTop: 12 }}>Newest: “{preview.posts[0].title}”{preview.posts[0].published ? ` · ${preview.posts[0].published}` : ""}</p>
            )}
            <div style={{ marginTop: 14, display: "flex", gap: 10 }}>
              {pill(busy === "save" ? "Saving…" : (mode === "edit" ? "Save changes" : "Save publication"), () => { void doSave(); }, busy != null || !form.title.trim() || !form.slug.trim(), true)}
              {pill("Cancel", () => setPreview(null), busy != null)}
            </div>
          </div>
        )}

        <h2 style={{ fontSize: 16, fontWeight: 700, margin: "28px 0 10px", color: SAGE, letterSpacing: "0.08em", textTransform: "uppercase" }}>Current publications</h2>
        {(list.data ?? []).length === 0 && <p style={{ color: SAGE, fontSize: 14 }}>None yet.</p>}
        {(list.data ?? []).map((w) => (
          <div key={w.slug} style={{ padding: "12px 14px", marginBottom: 8, borderRadius: 14, background: "rgba(200,212,192,0.05)", border: "1px solid rgba(46,107,64,0.18)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: 22 }}>{w.emoji || "📰"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{w.title}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: SAGE, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {w.kind === "email" ? "Arrives by mail" : "From a feed"} · {w.subtitle || w.description || w.slug}
                </p>
              </div>
              {w.kind === "email" && (
                <button type="button" onClick={() => setIssuesFor(issuesFor === w.slug ? null : w.slug)}
                  style={{ background: "none", border: "1px solid rgba(143,175,150,0.4)", color: WARM, borderRadius: 999, padding: "6px 12px", fontFamily: FONT, fontSize: 12, cursor: "pointer" }}>
                  {issuesFor === w.slug ? "Hide" : "Issues"}
                </button>
              )}
              <button type="button" onClick={() => startEdit(w)}
                style={{ background: "none", border: "1px solid rgba(143,175,150,0.4)", color: WARM, borderRadius: 999, padding: "6px 12px", fontFamily: FONT, fontSize: 12, cursor: "pointer" }}>
                Edit
              </button>
              <button type="button" onClick={() => { void remove(w.slug); }}
                style={{ background: "none", border: "1px solid rgba(224,164,138,0.4)", color: "#E0A48A", borderRadius: 999, padding: "6px 12px", fontFamily: FONT, fontSize: 12, cursor: "pointer" }}>
                Remove
              </button>
            </div>

            {/* THE ADDRESS, where the person who has to hand it over can see
                it. Shown only for a mailed publication, and only here: it is
                a write credential and never reaches the public list. */}
            {w.kind === "email" && w.inboundAddress && (
              <div style={{ marginTop: 10, padding: "9px 11px", borderRadius: 10, background: "rgba(9,26,16,0.45)", border: "1px solid rgba(46,107,64,0.28)" }}>
                <p style={{ margin: 0, fontSize: 10.5, color: SAGE, letterSpacing: "0.1em", textTransform: "uppercase", fontWeight: 600 }}>
                  Add this to their list
                </p>
                <p style={{ margin: "5px 0 0", fontSize: 13, color: WARM, wordBreak: "break-all", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>
                  {w.inboundAddress}
                </p>
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <button type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(w.inboundAddress!)
                        .then(() => { setCopied(w.slug); window.setTimeout(() => setCopied(null), 1600); })
                        .catch(() => { /* a clipboard the browser won't give us — the text is right there */ });
                    }}
                    style={{ background: "none", border: "1px solid rgba(143,175,150,0.4)", color: WARM, borderRadius: 999, padding: "5px 12px", fontFamily: FONT, fontSize: 12, cursor: "pointer" }}>
                    {copied === w.slug ? "Copied" : "Copy"}
                  </button>
                  <span style={{ fontSize: 11.5, color: SAGE }}>
                    Accepts mail from {w.senderDomain || "— no domain set"}
                  </span>
                </div>
                {w.authorizedNote && (
                  <p style={{ margin: "8px 0 0", fontSize: 11.5, color: SAGE, lineHeight: 1.5 }}>Agreed: {w.authorizedNote}</p>
                )}
              </div>
            )}

            {issuesFor === w.slug && (
              <div style={{ marginTop: 10 }}>
                {issues.isLoading && <p style={{ color: SAGE, fontSize: 12.5, margin: 0 }}>Reading the archive…</p>}
                {!issues.isLoading && (issues.data ?? []).length === 0 && (
                  <p style={{ color: SAGE, fontSize: 12.5, margin: 0, lineHeight: 1.5 }}>
                    Nothing has arrived yet. If a send has gone out since you added the address,
                    check the provider's log — a refusal says why in its reply.
                  </p>
                )}
                {(issues.data ?? []).map((it) => (
                  <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: "1px solid rgba(46,107,64,0.18)" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: 13, color: WARM, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</p>
                      {it.published && <p style={{ margin: "2px 0 0", fontSize: 11.5, color: SAGE }}>{it.published}</p>}
                    </div>
                    <button type="button" onClick={() => setLocation(it.url)}
                      style={{ background: "none", border: "1px solid rgba(143,175,150,0.4)", color: WARM, borderRadius: 999, padding: "4px 11px", fontFamily: FONT, fontSize: 11.5, cursor: "pointer" }}>
                      Read
                    </button>
                    <button type="button" onClick={() => { void removeIssue(w.slug, it.id); }}
                      style={{ background: "none", border: "1px solid rgba(224,164,138,0.4)", color: "#E0A48A", borderRadius: 999, padding: "4px 11px", fontFamily: FONT, fontSize: 11.5, cursor: "pointer" }}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </Layout>
  );
}
