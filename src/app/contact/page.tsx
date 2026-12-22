"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PROFILE } from "@/data/portfolio-data";
import ClockPanel from "@/components/ClockPanel";
import RollText from "@/components/RollText";
import NoteForm from "@/components/NoteForm";
import { useTextReveal } from "@/lib/useTextReveal";

/* True only at desktop widths (same breakpoint as the navbar: > 1008px). */
function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1009px)");
    const on = () => setIsDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return isDesktop;
}

export default function ContactPage() {
  const [copied, setCopied] = useState(false);
  const isDesktop = useIsDesktop();
  const timer = useRef<number>(undefined);
  const main = useRef<HTMLElement>(null);
  useTextReveal(main);

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${PROFILE.email}`;
    }
  };

  const links = [
    { label: "LinkedIn", href: PROFILE.linkedin },
    { label: "GitHub", href: PROFILE.github },
    { label: "Resume", href: "/resume" },
  ];

  return (
    <div className="w-full min-h-screen p-3 min-[1009px]:flex min-[1009px]:gap-3 min-[1009px]:items-start">
      {/* LEFT — radial clock. Desktop only (sticky side panel).
          On phones / tablets it lives behind the clock button in the navbar instead. */}
      <aside className="hidden min-[1009px]:block min-[1009px]:sticky min-[1009px]:top-3 min-[1009px]:h-[calc(100vh-1.5rem)] min-[1009px]:w-[42%] min-[1009px]:shrink-0">
        {isDesktop && <ClockPanel location="BENGALURU, INDIA" timeZone="Asia/Kolkata" />}
      </aside>

      <main ref={main} className="ct flex-1 min-w-0">
        <noscript><style>{"[data-split],[data-fade]{visibility:visible!important}"}</style></noscript>
        <header className="ct-intro">
          <h1 aria-label="Let’s talk about what’s next." data-split>
            Let’s talk<br />about what’s<br /><span className="ct-title-last">next<span>.</span></span>
          </h1>
          <p data-split data-delay="0.2">For an AI/ML role, a research question, or an idea you’re ready to build, start with a note.</p>
        </header>

        <section className="ct-direct" aria-labelledby="ct-direct-title">
          <div className="ct-section-head">
            <h2 id="ct-direct-title" data-split data-delay="0.3">Write directly</h2>
            <span data-split data-delay="0.3">Email</span>
          </div>
          <div className="ct-direct-line">
            <a className="ct-address" data-fade data-delay="0.2" href={`mailto:${PROFILE.email}`}>
              <RollText>{PROFILE.email}</RollText>
            </a>
            <div className="ct-direct-actions" data-fade data-delay="0.2">
              <a className="ct-open-mail" href={`mailto:${PROFILE.email}`}>
                <span>Open mail</span><ArrowUpRight aria-hidden />
              </a>
              <button
                type="button"
                className="ct-copy"
                onClick={copyEmail}
                aria-label={copied ? "Email address copied" : "Copy email address to clipboard"}
              >
                <span aria-live="polite"><RollText>{copied ? "Copied" : "Copy email"}</RollText></span>
              </button>
            </div>
          </div>
          <p data-split data-delay="0.4">Prefer your own mail app? The address above opens it; Copy puts it on your clipboard.</p>
        </section>

        <NoteForm />

        <nav aria-label="Other ways to connect" className="ct-links">
          <span className="ct-links-label" data-split>Elsewhere</span>
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              data-fade
              {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              <span><RollText>{l.label}</RollText><span className="ct-link-detail">{l.label === "LinkedIn" ? "Profile" : l.label === "GitHub" ? "Repositories" : "Readable PDF"}</span></span>
              <ArrowUpRight aria-hidden />
            </Link>
          ))}
        </nav>
      </main>
      <style>{CSS}</style>
    </div>
  );
}

const CSS = `
.ct { --red:#e11d2e; --out:cubic-bezier(.23,1,.32,1); --rule:var(--border); color:var(--text-primary); container-type:inline-size; display:flex; flex-direction:column; gap:clamp(2.75rem,6vh,5rem); min-height:calc(100vh - 1.5rem); padding:clamp(5.75rem,10vh,8rem) clamp(1.25rem,4.2cqw,4.5rem) 3rem; }
[data-theme="light"] .ct { --red:#bd1724; }
.ct-intro { padding-bottom:clamp(2rem,5vh,4.25rem); }
.ct-intro h1 { font-size:clamp(3rem,10.4cqw,7.25rem); font-weight:700; line-height:.88; letter-spacing:-.065em; }
.ct-title-last { color:var(--red); }
.ct-title-last span { color:var(--text-primary); }
.ct-intro > p { max-width:39ch; margin-top:clamp(1.5rem,3.5vh,2.75rem); color:var(--text-secondary); font-size:clamp(1rem,1.5cqw,1.25rem); line-height:1.55; }
/* text reveal (useTextReveal) */
.ct [data-split], .ct [data-fade] { visibility:hidden; }
.ct .ln-mask { padding-bottom:.14em; margin-bottom:-.14em; }
@media (prefers-reduced-motion:reduce) { .ct [data-split], .ct [data-fade] { visibility:visible; } }
@keyframes ct-arrive { from { opacity:0; transform:translateY(.18em); } to { opacity:1; transform:translateY(0); } }
.ct-direct { border-top:1px solid var(--rule); padding-top:1.1rem; }
.ct-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:1rem; }
.ct-section-head h2 { font-size:clamp(1rem,1.5cqw,1.25rem); font-weight:600; letter-spacing:-.02em; }
.ct-section-head > span, .ct-compose-head > p, .ct-links-label { color:var(--text-secondary); font-size:.7rem; letter-spacing:.12em; text-transform:uppercase; }
.ct-direct-line { display:flex; align-items:center; justify-content:space-between; gap:1rem; margin-top:.75rem; }
.ct-address { display:inline-flex; align-items:center; gap:.65rem; min-width:0; font-size:clamp(1rem,3.2cqw,2rem); font-weight:600; letter-spacing:-.045em; text-decoration:none; }
.ct-address > span { min-width:0; }
.ct-direct-actions { display:flex; align-items:center; gap:1.1rem; flex:0 0 auto; }
.ct-open-mail { display:inline-flex; align-items:center; gap:.25rem; color:var(--text-primary); font-size:.78rem; font-weight:600; text-decoration:none; }
.ct-open-mail svg { width:.95rem; height:.95rem; color:var(--red); transition:transform 180ms var(--out); }
.ct-copy { flex:0 0 auto; padding:.5rem 0 .35rem .7rem; border:0; border-bottom:1px solid var(--red); color:var(--text-primary); font-size:.78rem; font-weight:600; cursor:pointer; }
.ct-direct > p { max-width:58ch; margin-top:.7rem; color:var(--text-secondary); font-size:.8rem; line-height:1.5; }
.ct-compose { border-top:1px solid var(--rule); padding-top:1.2rem; }
.ct-compose-head { display:flex; align-items:baseline; justify-content:space-between; gap:1.5rem; margin-bottom:1.6rem; }
.ct-compose-head h2 { font-size:clamp(1.3rem,2.2cqw,2rem); font-weight:600; letter-spacing:-.045em; }
.ct-compose-head > p { letter-spacing:.02em; text-transform:none; text-align:right; }
.ct-topics { display:flex; align-items:center; flex-wrap:wrap; gap:.4rem 1.1rem; margin:0 0 1.25rem; padding:0; border:0; }
.ct-topics legend { float:left; margin-right:.5rem; padding:0; color:var(--text-secondary); font-size:.75rem; }
.ct-topic-list { display:flex; flex-wrap:wrap; gap:.25rem .9rem; }
.ct-topic { position:relative; cursor:pointer; }
.ct-topic > span { display:block; padding:.3rem 0; border-bottom:1px solid transparent; color:var(--text-secondary); font-size:.83rem; transition:color 160ms ease,border-color 160ms ease; }
.ct-topic input:checked + span { border-color:var(--red); color:var(--text-primary); }
.ct-topic input:focus-visible + span { outline:2px solid var(--red); outline-offset:3px; }
.ct-letter { font-size:clamp(1.25rem,3.3cqw,2rem); font-weight:500; line-height:1.48; letter-spacing:-.03em; }
.ct-letter em { display:inline-block; color:var(--red); font-style:normal; font-weight:600; animation:ct-topic-in 180ms var(--out); }
@keyframes ct-topic-in { from { opacity:0; transform:translateY(.12em); } to { opacity:1; transform:translateY(0); } }
.ct-blank, .ct-note { display:inline-grid; max-width:100%; vertical-align:baseline; border-bottom:1px solid var(--rule); transition:border-color 160ms ease; }
.ct :is(.ct-blank,.ct-note):focus-within { border-color:var(--red); }
.ct-blank::after, .ct-note::after { content:attr(data-value); visibility:hidden; white-space:pre; overflow:hidden; }
.ct-blank::after, .ct-blank input, .ct-note::after, .ct-note textarea { grid-area:1/1; min-width:0; padding:0 .08em; font:inherit; letter-spacing:inherit; }
.ct input:not([type=radio]), .ct textarea { width:100%; border:0; outline:0; background:transparent; color:var(--text-primary); }
.ct ::placeholder { color:var(--text-secondary); opacity:.78; }
.ct-note { display:grid; width:100%; margin-top:1.15rem; font-size:1rem; line-height:1.6; }
.ct-note::after { white-space:pre-wrap; overflow-wrap:anywhere; }
.ct-note textarea { resize:vertical; min-height:2.2rem; color:var(--text-primary); }
.ct-send { display:flex; justify-content:space-between; align-items:center; width:100%; min-height:3.6rem; margin-top:1.4rem; padding:.85rem 1rem; border:1px solid var(--red); background:var(--red); color:#fff; font-size:.96rem; font-weight:600; cursor:pointer; transition:background-color 160ms ease,color 160ms ease,transform 140ms var(--out); }
.ct-send svg { width:1.2rem; height:1.2rem; }
.ct-send:active { transform:scale(.99); }
.ct small { display:block; margin-top:.55rem; color:var(--text-secondary); font-size:.72rem; line-height:1.45; }
.ct-links { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); border-top:1px solid var(--rule); }
.ct-links-label { grid-column:1/-1; padding:1rem 0 .65rem; }
.ct-links a { display:flex; align-items:center; justify-content:space-between; gap:.5rem; min-width:0; padding:.75rem .8rem .75rem 0; border-bottom:1px solid var(--rule); color:var(--text-primary); text-decoration:none; transition:color 160ms ease; }
.ct-links a > span { display:flex; flex-direction:column; gap:.3rem; min-width:0; }
.ct-links a > span > span:first-child { font-size:clamp(.95rem,1.6cqw,1.2rem); font-weight:600; }
.ct-link-detail { color:var(--text-secondary); font-size:.68rem; }
.ct-links svg { width:1rem; height:1rem; flex:0 0 auto; color:var(--red); transition:transform 180ms var(--out); }
.ct :is(a,button):focus-visible { outline:2px solid var(--red); outline-offset:3px; }
@media (min-width:1500px) {
  .ct-compose { display:grid; grid-template-columns:minmax(11rem,.7fr) minmax(0,1.3fr); column-gap:clamp(1.5rem,3vw,3rem); }
  .ct-compose-head { display:block; }
  .ct-compose-head > p { margin-top:.8rem; text-align:left; }
}
@media (max-width:1008px) {
  .ct { min-height:auto; padding:clamp(6.5rem,13vh,9rem) clamp(1.25rem,6vw,4rem) 4rem; }
  .ct-intro h1 { font-size:clamp(3.5rem,12vw,6.5rem); }
  .ct-intro > p { max-width:44ch; font-size:clamp(1rem,2.5vw,1.25rem); }
  .ct-compose-head { align-items:flex-start; flex-direction:column; gap:.45rem; }
}
@media (max-width:560px) {
  .ct { gap:2.5rem; padding:6.5rem 1.15rem 3rem; }
  .ct-intro h1 { font-size:clamp(3.25rem,13.6vw,5.2rem); }
  .ct-intro > p { margin-top:1.5rem; font-size:1rem; }
  .ct-direct-line { align-items:flex-start; flex-direction:column; gap:.65rem; }
  .ct-address { font-size:clamp(.96rem,4.4vw,1.25rem); }
  .ct-direct-actions { gap:1rem; }
  .ct-copy { padding-left:0; }
  .ct-compose-head { margin-bottom:1.3rem; }
  .ct-topics { align-items:flex-start; flex-direction:column; gap:.55rem; }
  .ct-topics legend { float:none; margin:0; }
  .ct-topic-list { gap:.25rem .8rem; }
  .ct-letter { font-size:1.32rem; }
  .ct-links { grid-template-columns:1fr; }
  .ct-links a { min-height:3.75rem; padding:.75rem 0; }
  .ct-links a > span { flex-direction:row; align-items:baseline; gap:.75rem; }
}
@media (hover:hover) and (pointer:fine) {
  .ct-open-mail:hover svg, .ct-links a:hover svg { transform:translate(2px,-2px); }
  .ct-copy:hover, .ct-links a:hover { color:var(--red); }
  .ct-send:hover { background:transparent; color:var(--text-primary); }
}
@media (prefers-reduced-motion:reduce) {
  .ct-letter em { animation:none; }
  .ct *, .ct *::before { transition:none!important; }
}
`;