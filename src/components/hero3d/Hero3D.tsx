'use client';
import { Component, ReactNode, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import NeonReveal, { type NeonRevealHandle } from '@/components/NeonReveal';
import Avatar from './Avatar';
import s from './hero3d.module.css';

gsap.registerPlugin(CustomEase, ScrollTrigger);
CustomEase.create('hop', '.8, 0, .3, 1');
ScrollTrigger.config({ ignoreMobileResize: true });

const LINE_1 = 'hey there!';
const LINE_2 = 'I’m Hrithik M';

/** if WebGL or the model fails, drop only the model; the page keeps working */
class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('Hero3D model failed:', error); }
  render() { return this.state.failed ? null : this.props.children; }
}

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
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'hop' } });
    tl.to(chars1, { y: '0%', duration: 0.65, stagger: 0.04 }, 0)
      .to(chars1, { y: '100%', duration: 0.5, stagger: 0.03 }, 1.6)
      .to(chars2, { y: '0%', duration: 0.7, stagger: 0.04 }, 2.2);

    return () => {
      tl.kill();
    };
  }, [arrived]);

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
          end: () => `+=${window.innerHeight * SCROLL_SCREENS}`,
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
      <div ref={pin} className={s.pin}>
        <div ref={neonWrap} className={s.neon}>
          <NeonReveal
            ref={neonRef}
            trigger="manual"
            direction="right"
            revealDuration={2600}
            glow={0.8}
            mirrored
            hum={0.8}
            flicker={0.75}
            cornerBlur={1}
            dpr={1}
            paused={!start || !onScreen || done}
            backgroundColor={isLight ? '#ffffff' : '#000000'}
          />
        </div>
        <div ref={layer} className={s.layer}>
          <h1 className={s.title} aria-label="hey there! I’m Hrithik M">
            <span ref={title1Ref} className={`${s.titleLine} ${s.titleLine1}`} aria-hidden="true">
              {LINE_1.split('').map((ch, i) => (
                <span key={i} className={s.char}>
                  <span className={s.charInner}>{ch === ' ' ? '\u00A0' : ch}</span>
                </span>
              ))}
            </span>
            <span ref={title2Ref} className={`${s.titleLine} ${s.titleLine2}`} aria-hidden="true">
              {LINE_2.split('').map((ch, i) => (
                <span key={i} className={s.char}>
                  <span className={s.charInner}>{ch === ' ' ? '\u00A0' : ch}</span>
                </span>
              ))}
            </span>
          </h1>
        </div>
        <div className={s.stage} data-hero-stage>
          <ModelBoundary>
          <Canvas frameloop={onScreen && !done ? 'always' : 'never'} dpr={touch ? [1, 1.25] : [1, 1.5]} camera={{ fov: 25 }}>
            <hemisphereLight args={['#ffffff', '#555566', 1.6]} />
            <directionalLight position={[2, 3, 4]} intensity={1.8} />
            <directionalLight position={[-3, 2, -3]} intensity={1.2} />
            <Suspense fallback={null}>
              <Avatar start={start} progress={progress} onArrive={() => setArrived(true)} layer={layer} bg={bg} onMissClick={handleMissClick} />
            </Suspense>
          </Canvas>
          </ModelBoundary>
        </div>
        <div ref={cover} className={s.cover} />
      </div>
    </section>
  );
}