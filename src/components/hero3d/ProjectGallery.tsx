'use client';
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import gsap from 'gsap';
import * as THREE from 'three';
import SafeCanvas from '@/components/SafeCanvas';
import NeonReveal, { NEON_SETTINGS, type NeonRevealHandle } from '@/components/NeonReveal';
import { getCardTexture, repaintCards } from '@/lib/cardTextures';
import { useMenuPaused } from '@/lib/freezePage';
import Avatar from './Avatar';
import s from './gallery.module.css';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

// add src: '/projects/x.jpg' (about 7:5) to replace a placeholder
const PROJECTS: { color: string; src?: string }[] = [
  { color: '#b3164a', src: '/images/gallery/AI_ERP.webp' },
  { color: '#4f9d2f', src: '/images/gallery/Algorithm_Visualizer.webp' },
  { color: '#c4521d', src: '/images/gallery/ArchGuide.webp' },
  { color: '#5b6fc4', src: '/images/gallery/BMSCE_ACM.webp' },
  { color: '#6b21a8', src: '/images/gallery/FraudDetection.webp' },
  { color: '#1d4ed8', src: '/images/gallery/ICNEWS.webp' },
  { color: '#6b7280', src: '/images/gallery/JustiBot.webp' },
  { color: '#0f766e', src: '/images/gallery/Velvory.webp' },
];
// [text, bold] words, one entry per line (matching About headline: 300 normal, 600 #d20c0c bold)
const LINES: [string, boolean][][] = [
  [['Curiosity', true], ['takes', false], ['the', false], ['lead.', false]],
  [['Ideas', true], ['follow.', false]],
];
const TEXT_Y = { desktop: 0.66, phone: 0.72 }; // 1 = top of screen, 0 = middle
const WORD_STAGGER = 0.45;
// Neon timing (scroll progress). The wrapper only becomes visible AFTER the reveal has been started, and the
// neon is only reset to its dark state once the wrapper is fully hidden again (gap = hysteresis).
const NEON_START = 0.18;
const NEON_RESET = 0.17;
const NEON_FADE = 0.03;

const GALLERY_MODEL = '/models/avatar-web.glb?gallery';
const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
const LOW_MEM = typeof navigator !== 'undefined' && ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4) <= 4;
// The cards are only ~half a phone screen wide, so big source images are shrunk before they go to the GPU
const MAX_TEX = TOUCH ? (LOW_MEM ? 640 : 800) : 1280;

const imageCache = new Map<string, THREE.Texture>();

/** frees every project image from GPU + JS memory (they are reloaded from the HTTP cache when needed again) */
function disposeCards() {
  imageCache.forEach((t) => t.dispose());
  imageCache.clear();
}

function projectTexture(color: string, i: number, src?: string) {
  if (src) {
    const key = encodeURI(src);
    const hit = imageCache.get(key);
    if (hit) return hit;
    const t = new THREE.Texture(); // filled in once the image has loaded
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false;     // one third less memory per card; linear filtering is enough at this size
    t.minFilter = THREE.LinearFilter;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const k = Math.min(1, MAX_TEX / (img.naturalWidth || MAX_TEX));
      if (k < 1) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const x = c.getContext('2d')!;
        x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, c.width, c.height);
        t.image = c;
      } else {
        t.image = img;
      }
      t.needsUpdate = true;
    };
    img.src = key;
    imageCache.set(key, t);
    return t;
  }
  return getCardTexture(`project-${i}-${color}`, (x, w, h) => {
    const sx = w / 560, sy = h / 400;
    x.save();
    x.scale(sx, sy);
    x.fillStyle = color; x.fillRect(0, 0, 560, 400);
    x.fillStyle = '#c9ced6'; x.fillRect(90, 300, 380, 16);
    x.fillStyle = '#111'; x.fillRect(125, 80, 310, 215);
    x.fillStyle = color; x.fillRect(137, 92, 286, 190);
    x.fillStyle = '#fff'; x.font = '600 40px sans-serif'; x.textAlign = 'center';
    x.fillText(`Project ${i + 1}`, 280, 200);
    x.restore();
  });
}

/** drawn at the exact on-screen pixel size, so nothing gets resampled */
function wordTexture(text: string, bold: boolean, px: number, sans: string, fgColor: string) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const font = `${bold ? 600 : 300} ${px}px ${sans}`;
  x.font = font;
  const textW = x.measureText(text).width;
  const pad = Math.ceil(px * 0.25);
  c.width = Math.ceil(textW + pad * 2);
  c.height = Math.ceil(px * 1.5);
  x.clearRect(0, 0, c.width, c.height);
  x.font = font;
  x.fillStyle = bold ? '#d20c0c' : fgColor;
  x.fillText(text, pad, px * 1.05);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return { map, w: c.width, h: c.height, textW };
}

type SceneProps = { p: MutableRefObject<number>; fgColor: string; sans: string };

function Ring({ p }: { p: MutableRefObject<number> }) {
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const { geo, maps } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 5 / 7, 20, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, -0.3 * pos.getX(i) ** 2); // curved panel
    return { geo, maps: PROJECTS.map((pr, i) => projectTexture(pr.color, i, pr.src)) };
  }, []);
  useEffect(() => () => {
    geo.dispose();
  }, [geo]);

  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const asp = size.width / size.height, dist = cam.position.z, tall = asp < 1;
    const u = Math.min((dist * tan) / 0.775, (dist * tan * asp) / (tall ? 0.43 : 0.65));
    const rz = 1.3 * u, rx = Math.max(0.72 * dist * tan * asp, 0.65 * u);
    const width = (tall ? 0.92 : 0.4) * (dist - rz) * tan * asp;
    // straight runs along the bottom, long enough to start and end fully off-screen
    const reach = (dist - rz) * tan * asp + width * 0.65;
    const run = reach / (1.6 * rx); // phase spent on a run: shorter = faster than the orbit
    const lap = Math.PI * 2, gap = lap / PROJECTS.length;
    const k = clamp((p.current - 0.14) / 0.83, 0, 1);
    const spin = lerp(-run, lap + run + gap * (PROJECTS.length - 1), k);
    meshes.current.forEach((m, i) => {
      if (!m) return;
      const u = spin - i * gap;
      m.visible = k > 0 && u > -run && u < lap + run;
      let a = u, x = Math.sin(u) * rx, turn = u;
      if (u < 0 || u > lap) {
        const side = u < 0 ? -1 : 1;
        const d = clamp((u < 0 ? -u : u - lap) / run, 0, 1);
        // matches the orbit's speed where they join, fastest at the screen edge
        x = side * (rx * run * d + (reach - rx * run) * d * d);
        turn = side * run * d * (1 - d) ** 2;
        a = 0;
      }
      const z = Math.cos(a) * rz;
      const sy = -0.2 - 0.5 * Math.cos(a); // front low, back high
      m.position.set(x, cam.position.y + sy * (dist - z) * tan, z);
      m.rotation.y = turn;
      m.scale.setScalar(width);
    });
  });

  return (
    <>
      {maps.map((map, i) => (
        <mesh key={i} ref={(m) => { meshes.current[i] = m; }} geometry={geo} visible={false}>
          <meshBasicMaterial map={map} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** lives in 3D so it sits in front of the back panels but behind the model */
function Words({ p, fgColor, sans }: SceneProps) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const size = useThree((st) => st.size);
  const dpr = useThree((st) => st.viewport.dpr);
  const tall = size.width < size.height;
  const px = Math.round((tall ? 0.067 : 0.0345) * size.width * dpr);
  const words = useMemo(() => {
    const spaceW = px * 0.28;
    const out: { map: THREE.CanvasTexture; w: number; h: number; lineIdx: number; cx: number; idx: number }[] = [];
    let idx = 0;
    LINES.forEach((line, lineIdx) => {
      const built = line.map(([text, bold]) => wordTexture(text, bold, px, sans, fgColor));
      const totalW = built.reduce((a, b) => a + b.textW, 0) + Math.max(0, built.length - 1) * spaceW;
      let cursor = -totalW / 2;
      built.forEach((b) => {
        out.push({ map: b.map, w: b.w, h: b.h, lineIdx, cx: cursor + b.textW / 2, idx: idx++ });
        cursor += b.textW + spaceW;
      });
    });
    return out;
  }, [px, sans, fgColor]);
  useEffect(() => () => words.forEach((w) => w.map.dispose()), [words]);

  useFrame(({ camera }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const asp = size.width / size.height, dist = cam.position.z;
    const z = -0.45 * Math.min((dist * tan) / 0.775, (dist * tan * asp) / (tall ? 0.43 : 0.65));
    const unit = (2 * (dist - z) * tan) / (size.height * dpr); // world size of one screen pixel
    const top = cam.position.y + (tall ? TEXT_Y.phone : TEXT_Y.desktop) * (dist - z) * tan;
    // word-by-word scrubbed reveal
    const t = clamp((p.current - 0.37) / 0.13, 0, 1) * (1 + WORD_STAGGER * (words.length - 1));
    const out = 1 - smoothstep(p.current, 0.74, 0.82);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const w = words[i];
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = clamp(t - w.idx * WORD_STAGGER, 0, 1) * out;
      m.visible = mat.opacity > 0.01;
      m.position.set(w.cx * unit, top - w.lineIdx * px * 1.35 * unit, z);
      m.scale.set(w.w * unit, w.h * unit, 1);
    });
  });

  return (
    <>
      {words.map((w, i) => (
        <mesh key={`${px}-${i}`} ref={(m) => { refs.current[i] = m; }} visible={false}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={w.map} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** compiles the shaders as soon as the model arrives, not on the first scroll into view */
function Warmup() {
  const { gl, scene, camera } = useThree();
  useEffect(() => { gl.compile(scene, camera); }, [gl, scene, camera]);
  return null;
}

export default function ProjectGallery() {
  const root = useRef<HTMLElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const neonWrap = useRef<HTMLDivElement>(null);
  const neonRef = useRef<NeonRevealHandle>(null);
  const neonTriggered = useRef(false);
  const p = useRef(0);
  const avatar = useRef(0.92);
  const bg = useRef('rgb(0, 0, 0)');
  const noLayer = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  // The WebGL canvas, the neon canvas and the 2nd copy of the model exist ONLY while the gallery is within about
  // one screen of the viewport. Before this, they were created at page load and stayed alive for the whole visit,
  // on top of the hero's own canvases: that pile-up is what made mobile Chrome run out of GPU memory.
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  activeRef.current = active;
  const [neonActive, setNeonActive] = useState(false);
  const [sans, setSans] = useState('');
  const [fgColor, setFgColor] = useState('rgb(240, 240, 240)');
  const menuPaused = useMenuPaused();

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') repaintCards();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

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
    const el = root.current!;
    const read = () => {
      const c = getComputedStyle(el);
      bg.current = c.backgroundColor;
      setFgColor(c.color);
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true });
    const family = getComputedStyle(el).fontFamily;
    Promise.all([
      document.fonts.load(`300 48px ${family}`),
      document.fonts.load(`600 48px ${family}`),
    ]).finally(() => setSans(family));
    const view = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    view.observe(el);
    // two observers = hysteresis: mount at 1 screen away, release only beyond 2.5 screens away
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) setActive(true); }, { rootMargin: '100% 0px 100% 0px' });
    const far = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) return;
      neonTriggered.current = false;
      setNeonActive(false);
      setActive(false);
    }, { rootMargin: '250% 0px 250% 0px' });
    near.observe(el);
    far.observe(el);

    // Progress is read from the live layout on every tick. No cached trigger positions,
    // so it can't go stale while other sections are still loading and you keep scrolling.
    const follow = window.matchMedia('(pointer: coarse)').matches ? 14 : 6;
    let now = -1;
    const tick = (_time: number, delta: number) => {
      const r = el.getBoundingClientRect();
      const stage = el.firstElementChild as HTMLElement;
      const target = clamp(-r.top / (r.height - stage.offsetHeight || 1), 0, 1);
      const onScreen = r.top < Math.max(window.innerHeight, stage.offsetHeight) && r.bottom > 0;
      const next = onScreen && now >= 0 ? THREE.MathUtils.damp(now, target, follow, delta / 1000) : target;
      if (Math.abs(next - now) < 0.00001) return;
      now = next;
      p.current = now;
      avatar.current = lerp(0.84, 0.34, clamp(now / 0.14, 0, 1)); // immediate zoom-out from the lens
      cover.current!.style.opacity = String(1 - clamp(now / 0.015, 0, 1));
      if (neonWrap.current) {
        neonWrap.current.style.opacity = String(clamp((now - NEON_START) / NEON_FADE, 0, 1));
      }
      if (now >= NEON_START && !neonTriggered.current && activeRef.current && neonRef.current) {
        neonTriggered.current = true;
        setNeonActive(true);
        // always starts from the dark state (see reset below), so this is a clean first ignition, never a cut
        neonRef.current.replay();
      } else if (now < NEON_RESET && neonTriggered.current) {
        // wrapper is invisible here: put the neon back to dark so the next entry can't show the old lit frame
        neonTriggered.current = false;
        neonRef.current?.reset();
        setNeonActive(false);
      }
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); mo.disconnect(); view.disconnect(); near.disconnect(); far.disconnect(); };
  }, []);

  // gallery released: drop the card textures and the cached second copy of the model
  useEffect(() => {
    if (active) return;
    disposeCards();
    useGLTF.clear(GALLERY_MODEL);
  }, [active]);

  return (
    <section ref={root} className={s.root} data-gallery>
      <div className={`${s.sticky} screen-full`}>
        <h2 className={s.srOnly}>Curiosity takes the lead. Ideas follow.</h2>
          <div ref={neonWrap} className={s.neon}>
            {active && (
              <NeonReveal
                ref={neonRef}
                {...NEON_SETTINGS}
                trigger="manual"
                flicker={0}
                paused={!neonActive || !visible || menuPaused}
                backgroundColor={isLight ? '#ffffff' : '#000000'}
              />
            )}
          </div>
          {active && (
            <SafeCanvas
              className={s.canvas}
              poster={<div className="h-full w-full" aria-hidden="true" />}
              frameloop={menuPaused ? 'never' : 'always'}
              onContextRestored={repaintCards}
              dpr={TOUCH ? [1, LOW_MEM ? 1 : 1.25] : [1, 1.5]}
              camera={{ fov: 25 }}
              resize={{ offsetSize: true, scroll: false }}
            >
              <hemisphereLight args={['#ffffff', '#555566', 1.6]} />
              <directionalLight position={[2, 3, 4]} intensity={1.8} />
              <directionalLight position={[-3, 2, -3]} intensity={1.2} />
              <Suspense fallback={null}>
                {/* ?gallery = a second, independent copy of the model */}
                <Avatar start outro model={GALLERY_MODEL} progress={avatar}
                  onArrive={() => {}} layer={noLayer} bg={bg} />
                <Warmup />
              </Suspense>
              <Suspense fallback={null}>
                <Ring p={p} />
                {sans && <Words p={p} fgColor={fgColor} sans={sans} />}
              </Suspense>
            </SafeCanvas>
          )}
        <div ref={cover} className={s.cover} />
      </div>
    </section>
  );
}