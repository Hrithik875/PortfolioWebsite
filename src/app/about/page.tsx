"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import RollText from "@/components/RollText";
import s from "./about.module.css";
import { useTextReveal } from "../../lib/useTextReveal";
import LensCarousel from "./LensCarousel";
import { fit, useRatios } from "./fit";

const principles = [
  ["Understand deeply", "Get to the root of the problem."],
  ["Explore endlessly", "There’s always another approach."],
  ["Sweat the details", "The little things matter too."],
  ["Give it my best", "No task is too small."],
];
const slide = (dir: string) => (n: number) =>
  `url("/about/${dir ? `${dir}/` : ""}img${n}.webp") center / cover no-repeat`;
const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

const works = [
  { title: "Through my lens", note: "Photography & perspectives", kind: "wipe", slides: range(19).map(slide("")) },
  { title: "The canvas", note: "Painting & visual design", kind: "flow", slides: range(12).map(slide("paintings")) },
  { title: "The sketchbook", note: "Sketches & drawings", kind: "strip", slides: range(15).map(slide("sketches")) },
  {
    title: "Behind the edits",
    note: "Video editing",
    kind: "still",
    slides: ["/about/video_edits/vid1.mp4", "/about/video_edits/vid2.mp4"],
  },
];
const road = [
  ["February", "2027", "Software Engineering Internship", "Hewlett Packard Enterprise"],
  ["September", "2027", "Full-time Software Engineering Role", "Hewlett Packard Enterprise"],
  ["The years ahead", "", "Keep learning. Keep exploring.", "Research, professional growth and higher studies"],
];
// false if the text and mark are already part of the photo
const PORTRAIT_OVERLAY = true;

// time between slides, in ms
const DELAY: Record<string, number> = { wipe: 2200, flow: 2000 };
const GAP = 3; // space between canvas cards, as % of box width
const SIDE = 0.88; // scale of side cards (same as --k in the CSS)
const NONE: string[] = [];

// Builds a soft gradient from an image's colours (runs once per image)
function tint(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = c.height = 12;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, 12, 12);

  // average colour of a region, saturated, then mixed towards black (0) or white (255)
  const pick = (px: number, py: number, w: number, h: number, to: number, amt: number) => {
    const d = x.getImageData(px, py, w, h).data;
    const rgb = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) rgb[j] += d[i + j] / (w * h);
    const gray = (rgb[0] + rgb[1] + rgb[2]) / 3;
    const out = rgb.map((v) => {
      const sat = Math.min(255, Math.max(0, gray + (v - gray) * 1.35));
      return Math.round(sat + (to - sat) * amt);
    });
    return `rgb(${out.join(",")})`;
  };

  const left = pick(0, 0, 6, 6, 255, 0.1);
  const right = pick(6, 0, 6, 6, 255, 0.1);
  const top = pick(0, 3, 12, 6, 0, 0.2);
  const mid = pick(0, 3, 12, 6, 255, 0.05);
  const bottom = pick(0, 6, 12, 6, 255, 0.5);

  return `radial-gradient(90% 60% at 10% 15%, ${left}, transparent), radial-gradient(90% 60% at 90% 10%, ${right}, transparent), linear-gradient(${top}, ${mid} 50%, ${bottom})`;
}

function Show({ title, kind, slides }: (typeof works)[number]) {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [tints, setTints] = useState<Record<number, string>>({});
  const [seen, setSeen] = useState(false);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const n = slides.length;
  const isVideo = kind === "still" && slides.some((x) => /\.mp4$/i.test(x));
  const ratios = useRatios(kind === "flow" ? slides : NONE);
  const cards = kind === "flow" ? fit(ratios, n, i, GAP, SIDE) : null;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (isVideo || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!seen) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), DELAY[kind]);
    return () => clearInterval(t);
  }, [isVideo, n, kind, seen]);

  useEffect(() => {
    if (!isVideo) return;
    videoRefs.current.forEach((v, k) => {
      if (!v) return;
      if (k === i && seen) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [isVideo, i, seen]);

  useEffect(() => {
    if (kind !== "flow") return;
    let live = true;
    slides.forEach((bg, k) => {
      const img = new window.Image();
      img.onload = () => live && setTints((t) => ({ ...t, [k]: tint(img) }));
      img.src = bg.split('"')[1];
    });
    return () => { live = false; };
  }, [kind, slides]);

  const stateOf = (k: number) => (k === i ? "on" : k === (i + n - 1) % n ? "prev" : "off");

  return (
    <div ref={box} className={`${s.show} ${s[kind]}`} aria-hidden>
      {kind === "flow" && slides.map((bg, k) => (
        <div key={bg} className={s.tint} data-s={stateOf(k)} style={{ background: tints[k] }} />
      ))}
      {slides.map((bg, k) =>
        /\.mp4$/i.test(bg) ? (
          <div
            key={bg}
            className={s.slide}
            style={{ opacity: k === i ? 1 : 0, transition: "opacity 0.6s ease", background: "#000" }}
          >
            <video
              ref={(el) => { videoRefs.current[k] = el; }}
              src={bg}
              poster={bg.replace(/\.mp4$/i, ".poster.webp")}
              muted
              playsInline
              loop={n === 1}
              preload="metadata"
              onEnded={() => n > 1 && setI((v) => (v + 1) % n)}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>
        ) : (
          <div
            key={bg}
            className={s.slide}
            data-s={stateOf(k)}
            data-o={cards?.[k].o}
            data-jump={cards?.[k].jump ? "" : undefined}
            style={{ ...cards?.[k].style, background: bg }}
          >
            {!bg.startsWith("url(") && <span>{`${title} ${k + 1}`}</span>}
          </div>
        )
      )}
    </div>
  );
}

export default function AboutPage() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    // Touch screens: the row crossing mid-screen fills in
    const mid = new IntersectionObserver(
      (es) => es.forEach((e) => e.target.toggleAttribute("data-on", e.isIntersecting)),
      { rootMargin: "-50% 0px -49% 0px" }
    );
    el.querySelectorAll("[data-row]").forEach((n) => mid.observe(n));
    return () => mid.disconnect();
  }, []);

  useTextReveal(root);

  return (
    <div ref={root} className={s.page}>
      <noscript><style>{"[data-split],[data-fade]{visibility:visible!important}"}</style></noscript>
      <header className={s.hero}>
        <h1 className={s.giant} data-split>Beyond the<br /><em>obvious.</em></h1>
        <div className={s.intro}>
          <div className={s.portrait} data-fade>
            <Image src="/images/about-portrait.webp" alt="Hrithik in sunglasses, lit in red" fill priority sizes="(max-width: 860px) 100vw, 45vw" />
            {PORTRAIT_OVERLAY && (
              <>
                <b>H.</b>
                <p data-split data-delay="0.3">Curious by nature.<br />Driven by possibilities.</p>
              </>
            )}
          </div>
          <div className={s.copy}>
            <p className={s.lead} data-split data-delay="0.15">Hey, I’m Hrithik. An engineer by education, a creator by instinct, and a curious mind by default.</p>
            <p data-split>I’m fascinated by science, technology and the little details that make the world work. I find myself constantly questioning how things are built, what happens behind the scenes and how they could be made better.</p>
            <p data-split>That curiosity is what draws me to engineering, while my creative side keeps me exploring beyond it. Whether I’m building something, solving a problem or working on a creative idea, I love the process of bringing possibilities to life.</p>
            <p className={s.place} data-split data-delay="0.35">Based in Bengaluru, India</p>
          </div>
        </div>
      </header>

      <section className={s.mind}>
        <h2 className={s.big} data-split>I like to understand things. <em>Then make them better.</em></h2>
        <div className={s.copy}>
          <p data-split>I’m rarely satisfied with just knowing that something works. I want to understand why it works, what’s happening underneath and whether there’s a better way to approach it.</p>
          <p data-split>I enjoy breaking down the problem, finding the real bottleneck, questioning assumptions and refining the result along the way.</p>
          <p data-split>I’m particular about the details, even the ones that might go unnoticed. The goal isn’t simply to get things done. It’s to keep pushing until I know I’ve given it my best.</p>
        </div>
        <ul className={s.rows}>
          {principles.map(([t, d], k) => (
            <li key={t} data-row>
              {[false, true].map((fill) => (
                <div key={String(fill)} className={fill ? s.fill : s.row} aria-hidden={fill}>
                  <small data-split={fill ? undefined : ""}>0{k + 1}</small>
                  <h3 data-split={fill ? undefined : ""}>{t}</h3>
                  <p data-split={fill ? undefined : ""}>{d}</p>
                </div>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section className={s.creative}>
        <div className={s.panel}>
          <h2 className={s.big} data-split>Not everything happens behind a screen.</h2>
          <p data-split>I’ve always enjoyed creating things beyond technology. Sketching, painting and visual design have been part of my interests for as long as I can remember.</p>
          <p data-split>Photography gives me another way to look at the world and capture details that might go unnoticed. I also enjoy video editing, art and craft, and getting lost in a good sci-fi movie.</p>
        </div>
        <div className={s.gallery}>
          {works.map((w) => (
            <figure key={w.title} data-fade>
              {w.kind === "strip" ? <LensCarousel slides={w.slides} /> : <Show {...w} />}
              <figcaption data-split><strong>{w.title}</strong>{w.note}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className={s.road}>
        <div className={s.head}>
          <h2 className={s.big} data-split>There’s a lot<br /><em>more ahead.</em></h2>
          <div className={s.copy}>
            <p data-split>The next chapter begins at Hewlett Packard Enterprise. I’m looking forward to real-world engineering challenges, learning from experienced people and growing as an engineer.</p>
            <p data-split>Along the way, I want to keep exploring research, deepen my understanding of AI and machine learning, and eventually pursue a master’s degree.</p>
          </div>
        </div>
        <ol>
          {road.map(([m, y, what, where]) => (
            <li key={what}>
              <time data-split>{m} <strong>{y}</strong></time><h3 data-split>{what}</h3><p data-split>{where}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.close}>
        <h2 className={s.giant} data-split>Got something<br />interesting <em>in mind?</em></h2>
        <div className={s.foot}>
        <p data-split>I’m always up for interesting ideas, meaningful conversations and opportunities to create something worthwhile. If something here caught your attention, I’d love to hear from you.</p>
        <nav>
          {[["/contact", "Get in touch"], ["/work", "Explore my work"], ["/resume", "View my resume"]].map(([href, label]) => (
            <div key={href} data-fade><Link href={href}><RollText>{label}</RollText><ArrowUpRight size={20} /></Link></div>
          ))}
        </nav>
        </div>
      </section>
    </div>
  );
}