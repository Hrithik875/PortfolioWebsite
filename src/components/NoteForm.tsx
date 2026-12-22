"use client";

import React, { useState } from "react";

const TOPICS = [
  { label: "A role", text: "an AI/ML role" },
  { label: "Research", text: "a research idea" },
  { label: "A collab", text: "building something together" },
  { label: "Just hi", text: "nothing in particular, just hi" },
];
const EMPTY = { name: "", email: "", message: "", website: "" };

export default function NoteForm() {
  const [topic, setTopic] = useState<number | null>(null);
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const set = (key: keyof typeof EMPTY, value: string) => setData((d) => ({ ...d, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, topic }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      setStatus("sent");
      setData(EMPTY);
      setTopic(null);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Couldn’t send that. Please email me instead.");
      setStatus("idle");
    }
  };

  const blank = (key: "name" | "email", hint: string, type: string, max: number) => (
    <label className="ct-blank" data-value={data[key] || hint}>
      <span className="sr-only">{hint}</span>
      <input size={1} type={type} required maxLength={max} autoComplete={key} placeholder={hint}
        value={data[key]} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  return (
    <section className="ct-compose" aria-labelledby="ct-compose-title">
      <div className="ct-compose-head">
        <h2 id="ct-compose-title" data-split>Or leave a note.</h2>
        <p data-split data-delay="0.1">It goes straight to my phone.</p>
      </div>

      {/* one persistent wrapper, so the form can remount (Write another) and stay visible */}
      <div data-fade>
      {status === "sent" ? (
        <div className="ct-sent" role="status">
          <svg viewBox="0 0 52 52" aria-hidden>
            <circle cx="26" cy="26" r="26" />
            <path d="M15 27l8 8 15-17" pathLength={1} />
          </svg>
          <h3>Note sent.</h3>
          <p>Thanks for writing. I’ll reply to the email you gave.</p>
          <button type="button" autoFocus onClick={() => setStatus("idle")}>Write another</button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="ct-topics">
            <legend>What’s it about?</legend>
            <div className="ct-topic-list">
              {TOPICS.map((t, i) => (
                <label key={t.label} className="ct-topic">
                  <input type="radio" name="topic" required className="sr-only" checked={topic === i} onChange={() => setTopic(i)} />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="ct-letter">
            Hi Hrithik, I’m {blank("name", "your name", "text", 80)}. I’d like to talk about{" "}
            {topic === null ? <span className="ct-empty">pick a topic</span> : <em key={topic}>{TOPICS[topic].text}</em>}.
            You can reach me at {blank("email", "your email", "email", 120)}.
          </div>

          <label className="ct-note" data-value={data.message + " "}>
            <span className="sr-only">Your message</span>
            <textarea required rows={1} maxLength={1000} placeholder="Tell me the rest…"
              value={data.message} onChange={(e) => set("message", e.target.value)} />
          </label>

          {/* Honeypot: hidden from people */}
          <input hidden name="website" tabIndex={-1} autoComplete="off" value={data.website} onChange={(e) => set("website", e.target.value)} />

          <button type="submit" className="ct-send" disabled={status === "sending"}>
            {status === "sending" ? "Sending…" : "Send note"}
          </button>
          {error && <p className="ct-error" role="alert">{error}</p>}
        </form>
      )}
      </div>
      <style>{FIXES}</style>
    </section>
  );
}

/* .ct.ct outranks the page's own styles. */
const FIXES = `
.ct.ct { padding-top:clamp(8.5rem,18vh,12.5rem); }
.ct.ct .ct-intro h1 { letter-spacing:-.02em; line-height:.95; }
.ct.ct h2 { letter-spacing:0; }
.ct.ct .ct-title-last span { color:var(--red); }
.ct.ct .ct-open-mail { align-items:center; line-height:1; }
.ct.ct .ct-open-mail > span, .ct.ct .ct-open-mail svg { display:block; line-height:1; }
.ct.ct .ct-send { justify-content:center; height:3.6rem; padding:0 1.5rem; border-radius:999px; line-height:1; }
.ct.ct .ct-send:disabled { opacity:.6; cursor:wait; }
.ct .ct-empty { color:var(--text-secondary); opacity:.78; border-bottom:1px solid var(--rule); }
.ct .ct-error { margin-top:.75rem; color:var(--red); font-size:.85rem; }
.ct-sent { padding:2rem 0; text-align:center; animation:ct-arrive .4s var(--out) both; }
.ct-sent svg { display:block; width:4rem; height:4rem; margin:0 auto 1rem; fill:var(--red); }
.ct-sent path { fill:none; stroke:#fff; stroke-width:4; stroke-linecap:round; stroke-linejoin:round; stroke-dasharray:1; animation:ct-tick .45s .2s var(--out) both; }
.ct-sent h3 { font-size:2rem; font-weight:700; }
.ct-sent p { margin:.5rem 0 1.25rem; color:var(--text-secondary); }
.ct-sent button { text-decoration:underline; text-underline-offset:4px; cursor:pointer; font-weight:600; }
@keyframes ct-tick { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } }
@media (prefers-reduced-motion:reduce) { .ct-sent, .ct-sent path { animation:none; } }
`;