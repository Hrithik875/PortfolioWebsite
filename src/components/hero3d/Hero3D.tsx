'use client';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SafeCanvas from '@/components/SafeCanvas';
import NeonReveal, { NEON_SETTINGS, type NeonRevealHandle } from '@/components/NeonReveal';
import { useMenuPaused } from '@/lib/freezePage';
import TechText from '@/components/TechText';
import Avatar from './Avatar';
import s from './hero3d.module.css';

gsap.registerPlugin(CustomEase, ScrollTrigger);
CustomEase.create('hop', '.8, 0, .3, 1');
ScrollTrigger.config({ ignoreMobileResize: true });

const LINE_1 = 'hey there!';
const LINE_2 = 'I’m Hrithik M';

const SCROLL_SCREENS = 3.5; // how long the hero stays pinned (also see Hero3DLoader)
const range = (p: number, a: number, b: number) => gsap.utils.clamp(0, 1, (p - a) / (b - a));
const ease = (t: number) => t * t * (3 - 2 * t);

/** start: set to true when your site's intro reveal has finished */
export default function Hero3D({ start = true }: { start?: boolean }) {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const neonWrap = useRef<HTMLDivElement>(null);
  const neonRef = useRef<NeonRevealHandle>(null);
  const layer = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const bg = useRef('rgb(0, 0, 0)');
  const progress = useRef(0);
  const [arrived, setArrived] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [done, setDone] = useState(false); // scrolled past: stop rendering
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  // TechText effect on line 2: starts after the letter-reveal, stops before the zoom scales the layer
  const [techArm, setTechArm] = useState(false); // canvas is created just before the reveal ends
  const [techReady, setTechReady] = useState(false); // reveal finished
  const [warm, setWarm] = useState(false); // canvas has painted at least one frame
  const [techLive, setTechLive] = useState(true);
  const [tech, setTech] = useState({ px: 0, ls: -0.04, dx: 0, dy: 0 }); // measured from the real HTML text
  const techBox = useRef<HTMLDivElement>(null);
  const menuPaused = useMenuPaused();
  const title1Ref = useRef<HTMLSpanElement>(null);
  const title2Ref = useRef<HTMLSpanElement>(null);

  const currentTheme = useSyncExternalStore(
    (onStoreChange) => {
      const observer = new MutationObserver(onStoreChange);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
      return () => observer.disconnect();
    },
    () => document.documentElement.getAttribute('data-theme') || 'dark',
    () => 'dark'
  );
  const isLight = currentTheme === 'light';
  const techMounted = techArm && techLive && !menuPaused && tech.px > 0; // canvas exists (hidden until ready)
  const techShow = techReady && techMounted && warm; // canvas visible + HTML line hidden: one commit, no gap

  // let the freshly mounted canvas paint two frames before it replaces the HTML text (no blank flash)
  useEffect(() => {
    if (!techMounted) { setWarm(false); return; }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setWarm(true)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [techMounted]);

  useEffect(() => {
    if (start) {
      neonRef.current?.replay();
    }
  }, [start]);

  useEffect(() => {
    if (!arrived) return;
    const chars1 = title1Ref.current?.querySelectorAll<HTMLElement>(`.${s.charInner}`);
    const chars2 = title2Ref.current?.querySelectorAll<HTMLElement>(`.${s.charInner}`);
    if (!chars1?.length || !chars2?.length) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(chars2, { y: '0%' });
      setTechArm(true);
      setTechReady(true);
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'hop' } });
    tl.to(chars1, { y: '0%', duration: 0.65, stagger: 0.04 }, 0)
      .to(chars1, { y: '100%', duration: 0.5, stagger: 0.03 }, 1.6)
      .to(chars2, { y: '0%', duration: 0.7, stagger: 0.04 }, 2.2);
    const end = tl.duration();
    tl.call(() => setTechArm(true), [], Math.max(0, end - 0.4)).call(() => setTechReady(true), [], end);

    return () => {
      tl.kill();
    };
  }, [arrived]);

  // Match the canvas text to the HTML text by measuring the HTML itself (size, spacing, centre x and y)
  useEffect(() => {
    const box = techBox.current, line = title2Ref.current, h1 = box?.parentElement;
    if (!box || !line || !h1) return;
    let raf = 0;
    const sync = () => {
      const l = layer.current;
      if (l && Math.abs(l.getBoundingClientRect().width / (l.offsetWidth || 1) - 1) > 0.01) return; // zoomed: skip
      const cs = getComputedStyle(box);
      const px = parseFloat(cs.fontSize);
      const chars = line.querySelectorAll<HTMLElement>(`.${s.char}`);
      if (!px || !chars.length) return;
      const c = document.createElement('canvas').getContext('2d');
      if (!c) return;
      c.font = `800 ${px}px ${cs.fontFamily}`;
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      const m = c.measureText(LINE_2);
      const a = chars[0].getBoundingClientRect();
      const b = chars[chars.length - 1].getBoundingClientRect();
      let ls = (b.right - a.left - m.width) / (chars.length * px); // spacing that gives the HTML's exact width
      if (!Number.isFinite(ls) || ls < -0.3 || ls > 0.2) ls = -0.04;
      // the HTML baseline, read from a zero-size inline-block that sits on it
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      line.appendChild(probe);
      const baseline = probe.getBoundingClientRect().bottom;
      line.removeChild(probe);
      const hb = h1.getBoundingClientRect();
      const dx = (a.left + b.right) / 2 - (hb.left + hb.right) / 2 - (ls * px) / 2;
      // TechText centres the ink box vertically; move it onto the HTML text's ink centre
      const inkMid = baseline - hb.top - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      const dy = inkMid - (box.offsetTop + box.offsetHeight / 2);
      const next = {
        px: Math.round(px), ls: Math.round(ls * 1e4) / 1e4,
        dx: Math.round(dx * 2) / 2, dy: Number.isFinite(dy) ? Math.round(dy * 2) / 2 : 0,
      };
      setTech(p => (p.px === next.px && p.ls === next.ls && p.dx === next.dx && p.dy === next.dy ? p : next));
    };
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); };
    sync();
    document.fonts?.ready.then(sync);
    window.addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, [techReady]);

  // Desktop hover / drag / click: forward mouse events from the window to the canvas (nothing stacked above
  // the text can swallow them, and the neon keeps its own hover). Only attached while the canvas is shown.
  useEffect(() => {
    if (touch || !techShow) return;
    const root = () => techBox.current?.firstElementChild as HTMLElement | null;
    const lay = layer.current;
    let inside = false, pressed = false, drag = false, lifted = false, forcedPos = false, shown = '';
    let rect: DOMRect | null = null, rectAt = 0;
    const getRect = (el: HTMLElement) => { // cached: no layout read on every mouse move
      const now = performance.now();
      if (!rect || now - rectAt > 250) { rect = el.getBoundingClientRect(); rectAt = now; }
      return rect;
    };
    const cursor = (v: string) => { if (v !== shown) { shown = v; document.documentElement.style.cursor = v; } };
    // while a letter is dragged, the text layer goes above the 3D stage so the letter is never hidden by the avatar
    const lift = (on: boolean) => {
      if (!lay || on === lifted) return;
      lifted = on;
      if (on) {
        if (getComputedStyle(lay).position === 'static') { lay.style.position = 'relative'; forcedPos = true; }
        lay.style.zIndex = '3';
      } else {
        lay.style.zIndex = '';
        if (forcedPos) { lay.style.position = ''; forcedPos = false; }
      }
    };
    const send = (type: string, e: PointerEvent, el: HTMLElement, x = e.clientX, y = e.clientY) =>
      el.dispatchEvent(new PointerEvent(type, {
        clientX: x, clientY: y, pointerId: e.pointerId, pointerType: e.pointerType,
        button: e.button, buttons: e.buttons, isPrimary: e.isPrimary,
      }));
    const finish = () => { pressed = false; drag = false; lift(false); };
    const onEvent = (e: PointerEvent) => {
      if (!e.isTrusted || e.pointerType !== 'mouse') return; // ignore our own synthetic events
      const el = root();
      if (!el) return;
      const native = el.contains(e.target as Node); // true while the canvas holds pointer capture
      if (e.type === 'pointerup' || e.type === 'pointercancel') {
        if (pressed) { if (!native) send(e.type, e, el); finish(); }
        return;
      }
      const r = getRect(el);
      if (drag && e.type === 'pointermove') {
        // keep the dragged letter inside the canvas so it can never slide out of view
        if (native) e.stopImmediatePropagation();
        const m = r.height * 0.2;
        send('pointermove', e, el,
          Math.min(r.right - m, Math.max(r.left + m, e.clientX)),
          Math.min(r.bottom - m, Math.max(r.top + m, e.clientY)));
        cursor(el.style.cursor);
        return;
      }
      if (native) return;
      const over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (e.type === 'pointermove') {
        if (over && !inside) { inside = true; send('pointerenter', e, el); }
        if (over) { send('pointermove', e, el); cursor(el.style.cursor); }
        else if (inside) { inside = false; send('pointerleave', e, el); cursor(''); }
      } else if (e.type === 'pointerdown' && over) {
        pressed = true;
        drag = el.style.cursor === 'grab'; // pressed on a letter
        send('pointerdown', e, el);
        if (drag) lift(true);
      }
    };
    const onOut = () => {
      const el = root();
      if (inside && el && !drag) { inside = false; el.dispatchEvent(new PointerEvent('pointerleave')); cursor(''); }
    };
    const types = ['pointermove', 'pointerdown', 'pointerup', 'pointercancel'] as const;
    types.forEach(n => window.addEventListener(n, onEvent, { capture: true, passive: true }));
    document.documentElement.addEventListener('pointerleave', onOut);
    return () => {
      types.forEach(n => window.removeEventListener(n, onEvent, { capture: true }));
      document.documentElement.removeEventListener('pointerleave', onOut);
      finish();
      cursor('');
    };
  }, [touch, techShow]);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(section.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const mo = new MutationObserver(() => { bg.current = getComputedStyle(pin.current!).backgroundColor; });
    mo.observe(document.documentElement, { attributes: true });
    return () => mo.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!section.current || !pin.current) return;

    const render = (p: number) => {
      if (!layer.current || !cover.current || !pin.current) return;
      progress.current = p;
      setDone(p >= 0.995);
      setTechLive(p < 0.3); // Avatar starts scaling the layer at 0.34
      const layerOpacity = String(1 - range(p, 0.44, 0.56));
      const layerVis = p < 0.56 ? 'visible' : 'hidden';
      layer.current.style.opacity = layerOpacity;
      layer.current.style.visibility = layerVis;
      if (neonWrap.current) {
        neonWrap.current.style.opacity = layerOpacity;
        neonWrap.current.style.visibility = layerVis;
      }
      // safety cover in the page colour once the lens fills the screen
      cover.current.style.opacity = String(ease(range(p, 0.88, 0.92)));
      // open up the next section, which is waiting underneath
      const out = ease(range(p, 0.93, 1));
      pin.current.style.opacity = String(1 - out);
      pin.current.style.visibility = out === 1 ? 'hidden' : 'visible';
    };

    const ctx = gsap.context(() => {
      const proxy = { p: 0 };
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        onUpdate: () => render(proxy.p),
        scrollTrigger: {
          trigger: section.current,
          pin: pin.current,
          start: 'top top',
          end: () => `+=${(pin.current?.offsetHeight || window.innerHeight) * SCROLL_SCREENS}`,
          scrub: touch ? true : 0.5, // no lag behind the finger
          anticipatePin: 1,
          invalidateOnRefresh: true,
          refreshPriority: 1, // measured before the triggers further down the page
        },
      });
    });
    bg.current = getComputedStyle(pin.current!).backgroundColor;
    render(0);
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => ctx.revert();
  }, []);

  const handleMissClick = useCallback(() => {
    neonWrap.current?.querySelector<HTMLElement>('div')?.click();
  }, []);

  return (
    <section ref={section} className={s.hero}>
      <div ref={pin} className={`${s.pin} screen-full`}>
        <div ref={neonWrap} className={s.neon}>
          <NeonReveal
            ref={neonRef}
            {...NEON_SETTINGS}
            trigger="manual"
            paused={!start || !onScreen || done || menuPaused}
            backgroundColor={isLight ? '#ffffff' : '#000000'}
          />
        </div>
        <div ref={layer} className={`${s.layer} screen-visible`}>
          <h1 className={s.title} aria-label="hey there! I’m Hrithik M">
            <span ref={title1Ref} className={`${s.titleLine} ${s.titleLine1}`} aria-hidden="true">
              {LINE_1.split('').map((ch, i) => (
                <span key={i} className={s.char}>
                  <span className={s.charInner}>{ch === ' ' ? '\u00A0' : ch}</span>
                </span>
              ))}
            </span>
            <span ref={title2Ref} className={`${s.titleLine} ${s.titleLine2} ${techShow ? s.techOn : ''}`} aria-hidden="true">
              {LINE_2.split('').map((ch, i) => (
                <span key={i} className={s.char}>
                  <span className={s.charInner}>{ch === ' ' ? '\u00A0' : ch}</span>
                </span>
              ))}
            </span>
            <div ref={techBox} className={`${s.tech} ${techShow ? s.techShow : ''}`} style={{ transform: `translate(${tech.dx}px, ${tech.dy}px)` }} aria-hidden="true">
              {techMounted && (
                <TechText
                  text={LINE_2}
                  fontWeight={800}
                  fontSize={tech.px}
                  letterSpacing={tech.ls}
                  align="center"
                  color="currentColor"
                  accentColor="currentColor"
                  fontFamily=""
                  reveal="letter"
                  lineStyle="dashed"
                  dashLength={4}
                  dashGap={2}
                  strokeWidth={1.5}
                  softness={0.7}
                  bounce={0.4}
                  guides={false}
                  intro="none"
                  selection
                  sweep
                  /* touch: the 3D stage owns all touches, so no hover/drag/click — ambient sweep only */
                  draggable={!touch}
                  clickKick={!touch}
                  labels={!touch}
                  specks={touch ? 8 : 15}
                  reach={touch ? 130 : 200}
                  speed={touch ? 0.7 : 1}
                />
              )}
            </div>
          </h1>
        </div>
        <div className={s.stage} data-hero-stage>
          <SafeCanvas
            poster={<div className="h-full w-full" aria-hidden="true" />}
            frameloop={done || menuPaused ? 'never' : 'always'}
            dpr={touch ? [1, 1.25] : [1, 1.5]}
            camera={{ fov: 25 }}
            resize={{ offsetSize: true, scroll: false }}
          >
            <hemisphereLight args={['#ffffff', '#555566', 1.6]} />
            <directionalLight position={[2, 3, 4]} intensity={1.8} />
            <directionalLight position={[-3, 2, -3]} intensity={1.2} />
            <Suspense fallback={null}>
              <Avatar start={start} progress={progress} onArrive={() => setArrived(true)} layer={layer} bg={bg} onMissClick={handleMissClick} />
            </Suspense>
          </SafeCanvas>
        </div>
        <div ref={cover} className={s.cover} />
      </div>
    </section>
  );
}