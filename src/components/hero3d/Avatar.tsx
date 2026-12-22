'use client';
import { MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const MODEL = '/models/avatar-web.glb';
const BLINK_EVERY = 4;         // seconds
const ANGRY_FOR = 2.6;         // seconds of angry after the hit
const HAND = 'Left';           // hand holding the glasses ('Right' waves in a typical clip)
// tuning, in "units" (1 unit = hips to head). x: sideways towards that hand, y: up, z: forward
const CROP = 0.12;                 // bottom edge this far above the idle wrists (bigger = more cropped)
const REST_GRIP = [0, 0.1, 0];     // wrist relative to the glasses while the arm hangs
const WRIST = [0.1, -0.14, -0.04]; // wrist relative to the frame corner while wearing
const SIDE = HAND === 'Left' ? 1 : -1;
const V = (a: number[], k = 1) => new THREE.Vector3(a[0] * SIDE, a[1], a[2]).multiplyScalar(k);
const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

type Props = {
  start: boolean; progress: MutableRefObject<number>; onArrive: () => void;
  layer: MutableRefObject<HTMLDivElement | null>; bg: MutableRefObject<string>;
  onMissClick?: () => void;
  outro?: boolean; model?: string; // outro: glasses already on, arms down
  resumed?: boolean; // re-mounted after the canvas was released: skip the intro (rise + wave)
};

// lens: two glare stripes pass, the second one leaves the page colour behind it
const lensVertex = `
  varying vec2 vP;
  void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const lensFragment = `
  uniform vec3 uBg; uniform float uA, uB;
  varying vec2 vP;
  float band(float d, float w) { float e = fwidth(d) + 0.004; return 1.0 - smoothstep(w - e, w + e, abs(d)); }
  void main() {
    float x = (vP.x + 1.0) * 0.5 - vP.y * 0.18;
    vec3 col = mix(vec3(0.0), uBg, 1.0 - smoothstep(uB - 0.45, uB - 0.08, x));
    float glare = max(band(x - uA, 0.1), band(x - uB, 0.1));
    gl_FragColor = vec4(mix(col, vec3(1.0), glare * 0.9), 1.0);
  }`;

/** wayfarer-like lens outline inside a -1..1 box */
function lensShape() {
  const p = [[-1, 1], [1, 1], [0.78, -1], [-0.72, -1]].map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape();
  p.forEach((c, i) => {
    const a = c.clone().lerp(p[(i + 3) % 4], 0.14), b = c.clone().lerp(p[(i + 1) % 4], 0.14);
    if (i) shape.lineTo(a.x, a.y); else shape.moveTo(a.x, a.y);
    shape.quadraticCurveTo(c.x, c.y, b.x, b.y);
  });
  return new THREE.ShapeGeometry(shape, 12);
}

/** swing a bone so that the direction to its child points at target, blended by weight */
function aim(bone: THREE.Object3D, child: THREE.Object3D, target: THREE.Vector3, weight: number) {
  bone.updateWorldMatrix(true, true);
  const at = bone.getWorldPosition(new THREE.Vector3());
  const from = child.getWorldPosition(new THREE.Vector3()).sub(at).normalize();
  const delta = new THREE.Quaternion().setFromUnitVectors(from, target.clone().sub(at).normalize());
  const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
  const local = parent.clone().invert().multiply(delta).multiply(parent).multiply(bone.quaternion);
  bone.quaternion.slerp(local, weight);
  bone.updateWorldMatrix(false, true);
}

/** two-bone IK: bring the wrist to target, elbow pointing towards pole */
function reach(upper: THREE.Object3D, fore: THREE.Object3D, hand: THREE.Object3D,
  target: THREE.Vector3, pole: THREE.Vector3, weight: number) {
  upper.updateWorldMatrix(true, true);
  const a = upper.getWorldPosition(new THREE.Vector3());
  const b = fore.getWorldPosition(new THREE.Vector3());
  const l1 = a.distanceTo(b), l2 = b.distanceTo(hand.getWorldPosition(new THREE.Vector3()));
  const dir = target.clone().sub(a);
  const d = clamp(dir.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.999);
  dir.normalize();
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const elbow = a.clone().addScaledVector(dir, l1 * cos).addScaledVector(side, l1 * Math.sqrt(1 - cos * cos));
  aim(upper, fore, elbow, weight);
  aim(fore, hand, a.clone().addScaledVector(dir, d), weight);
}

/** rotate a node around WORLD axes on top of its current pose */
function turn(node: THREE.Object3D, pitch: number, yaw: number) {
  const parent = node.parent!.getWorldQuaternion(new THREE.Quaternion());
  const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  node.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
}

export default function Avatar({ start, progress, onArrive, layer, bg, onMissClick, outro = false, resumed = false, model = MODEL }: Props) {
  const { scene, animations } = useGLTF(model);
  const { camera, gl, size } = useThree();
  const group = useRef<THREE.Group>(null);
  const reduced = useRef(false); // read once + on change, not a matchMedia() allocation on every frame
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduced.current = mq.matches;
    const on = () => { reduced.current = mq.matches; };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const rig = useMemo(() => {
    let head: THREE.Object3D | undefined, hips: THREE.Object3D | undefined;
    const faces: THREE.Mesh[] = [], eyes: THREE.Object3D[] = [];
    const glasses = scene.getObjectByName('Glasses');
    const arm: THREE.Object3D[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.Bone).isBone && /head$/i.test(o.name)) head = o;
      if ((o as THREE.Bone).isBone && /hips$/i.test(o.name)) hips = o;
      if (/^eyeball/i.test(o.name)) eyes.push(o);
      if (m.isMesh) {
        m.frustumCulled = false;
        if (m.morphTargetDictionary) faces.push(m);
      }
    });
    ['Arm', 'ForeArm', 'Hand'].forEach((part) => scene.traverse((o) => {
      if ((o as THREE.Bone).isBone && new RegExp(`${HAND}${part}$`, 'i').test(o.name)) arm.push(o);
    }));
    if (!head || !hips || !glasses || arm.length !== 3) throw new Error('Head, Hips, arm bones or Glasses not found');
    const finger = arm[2].children.find((c) => /middle1$/i.test(c.name)) ?? arm[2].children[0];

    // frame: unlit black in both themes
    const black = new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false, side: THREE.DoubleSide });
    glasses.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name !== 'HeroLens') (o as THREE.Mesh).material = black; });

    // measure once, on the untouched model (it is cached between mounts)
    scene.userData.rig2 ??= (() => {
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(glasses);
      const front = new THREE.Vector3((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, box.max.z);
      // bounds of the front of the frame only (ignores the arms going back to the ears)
      const lensBox = new THREE.Box3(), p = new THREE.Vector3();
      const depth = box.max.z - (box.max.x - box.min.x) * 0.22;
      glasses.traverse((o) => {
        const pos = (o as THREE.Mesh).geometry?.attributes.position;
        for (let i = 0; pos && i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (p.z > depth) lensBox.expandByPoint(p);
        }
      });
      return {
        lensBox, world: glasses.matrixWorld.clone(),
        h: head!.getWorldPosition(new THREE.Vector3()).y,
        hips: hips!.getWorldPosition(new THREE.Vector3()),
        home: glasses.matrix.clone(),
        pivot: glasses.worldToLocal(front.clone()),
        halfWidth: (box.max.x - box.min.x) / 2,
        quat: glasses.getWorldQuaternion(new THREE.Quaternion()),
      };
    })();
    const base = scene.userData.rig2;

    // two real lens surfaces just in front of the frame.
    // Built ONCE and cached: React can run this memo twice, and both runs must get the on-screen meshes
    const mid = base.lensBox.getCenter(new THREE.Vector3()), dim = base.lensBox.getSize(new THREE.Vector3());
    const hw = dim.x * 0.2, hh = dim.y * 0.37;
    scene.userData.heroLens ??= (() => {
      const lensMat = new THREE.ShaderMaterial({
        vertexShader: lensVertex, fragmentShader: lensFragment, side: THREE.DoubleSide,
        uniforms: { uBg: { value: new THREE.Vector3() }, uA: { value: -0.6 }, uB: { value: -0.6 } },
      });
      const geo = lensShape();
      glasses.children.filter((c) => c.name === 'HeroLens').forEach((c) => glasses.remove(c));
      // the second mesh of each pair is a backing: slightly smaller and shifted, so its triangle edges never line
      // up with the front one. Any hairline seam in the front lens (seen on phones) then shows lens, not frame
      const make = (side: number, backing: boolean) => {
        const lens = new THREE.Mesh(geo, lensMat);
        const k = backing ? 0.96 : 1;
        lens.name = 'HeroLens';
        lens.frustumCulled = false;
        lens.matrixAutoUpdate = false;
        lens.matrix.compose(
          new THREE.Vector3(mid.x + side * SIDE * dim.x * 0.245, mid.y + (backing ? hh * 0.02 : 0),
            base.lensBox.max.z + dim.x * (backing ? 0.002 : 0.004)),
          new THREE.Quaternion(), new THREE.Vector3(hw * k, hh * k, 1),
        ).premultiply(base.world.clone().invert());
        glasses.add(lens);
        return lens;
      };
      const lenses = [1, -1].map((side) => make(side, false));
      [1, -1].forEach((side) => make(side, true));
      return { lenses, lensMat };
    })();
    const { lenses, lensMat } = scene.userData.heroLens as { lenses: THREE.Mesh[]; lensMat: THREE.ShaderMaterial };

    const unit = base.h - base.hips.y;

    // make the idle pose the model's own resting pose, so a T-pose can never show through
    const idle = animations.find((c) => c.name === 'idle') ?? animations[0];
    idle.tracks.forEach((track) => {
      const binding = new THREE.PropertyBinding(scene, track.name);
      binding.bind();
      (binding as unknown as { setValue(v: ArrayLike<number>, i: number): void }).setValue(track.values.slice(0, track.getValueSize()), 0);
    });
    scene.updateMatrixWorld(true);
    let wrist = base.hips.y;
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone && /(left|right)hand$/i.test(o.name))
        wrist = Math.max(wrist, o.getWorldPosition(new THREE.Vector3()).y);
    });
    const bottom = Math.min(wrist + CROP * unit, base.h - 0.5 * unit);

    // torso anchor, used to cancel the sideways drift of the hit / angry clips
    let chest: THREE.Object3D = hips;
    scene.traverse((o) => { if ((o as THREE.Bone).isBone && /spine2$/i.test(o.name)) chest = o; });
    const chestX = chest.getWorldPosition(new THREE.Vector3()).x - scene.getWorldPosition(new THREE.Vector3()).x;

    const nodes = [head, ...eyes, ...arm];
    nodes.forEach((n) => (n.userData.rest ??= n.quaternion.clone()));
    return { head, eyes, glasses, arm, finger, faces, nodes, unit, base, lenses, lensMat, blackMat: black, hw, hh, chest, chestX, bottom, top: bottom + 1.55 * unit };
  }, [scene, animations]);

  useEffect(() => () => {
    rig.blackMat.dispose();
    rig.lensMat.dispose();
  }, [rig]);

  const { mixer, clips } = useMemo(() => {
    const mixer = new THREE.AnimationMixer(scene);
    const clips: Record<string, THREE.AnimationAction> = {};
    animations.forEach((c) => (clips[c.name] = mixer.clipAction(c)));
    return { mixer, clips };
  }, [scene, animations]);

  const st = useRef({
    time: outro || resumed ? 10 : 0, arrived: outro || resumed, waved: outro || resumed, current: 'idle', weights: { idle: 1 } as Record<string, number>, angryUntil: 0,
    clock: 0, dragging: false, spin: 0,
    mouse: new THREE.Vector2(), look: new THREE.Vector2(), zoomIn: 0,
  });

  const busy = () => ['hit', 'angry', 'wave'].includes(st.current.current);
  const playOnce = (name: string) => {
    const a = clips[name];
    if (!a) return;
    a.reset().setLoop(THREE.LoopOnce, 1).play();
    a.clampWhenFinished = true;
    st.current.current = name;
  };

  useEffect(() => {
    Object.entries(clips).forEach(([name, a]) => a.play().setEffectiveWeight(name === 'idle' ? 1 : 0));
    mixer.update(0);
    return () => { mixer.stopAllAction(); };
  }, [mixer, clips]);

  useEffect(() => {
    const el = gl.domElement, ray = new THREE.Raycaster(), s = st.current;
    const stage = el.closest<HTMLElement>('[data-hero-stage]');
    let x = 0, y = 0, lastX = 0, moved = 0;
    let missStart: { x: number; y: number } | null = null;

    const hitsModel = (clientX: number, clientY: number) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      ray.setFromCamera(
        new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1),
        camera
      );
      return ray.intersectObject(scene, true).length > 0;
    };

    const down = (e: PointerEvent) => {
      if (!s.arrived || s.zoomIn > 0.03 || !hitsModel(e.clientX, e.clientY)) {
        missStart = { x: e.clientX, y: e.clientY };
        return;
      }
      missStart = null;
      s.dragging = true; x = lastX = e.clientX; y = e.clientY; moved = 0;
      if (stage && e.pointerType === 'mouse') stage.style.cursor = 'grabbing';
    };
    const move = (e: PointerEvent) => {
      // cursor follow is for real mice only
      if (e.pointerType === 'mouse') {
        s.mouse.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        if (!s.dragging && stage) {
          const over = s.arrived && s.zoomIn <= 0.03 && hitsModel(e.clientX, e.clientY);
          stage.style.pointerEvents = over ? 'auto' : 'none';
          stage.style.cursor = over ? 'grab' : '';
        }
      }
      if (!s.dragging) return;
      moved = Math.max(moved, Math.hypot(e.clientX - x, e.clientY - y));
      if (s.zoomIn <= 0.005) s.spin += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const up = (e: PointerEvent) => {
      if (missStart) {
        const dist = Math.hypot(e.clientX - missStart.x, e.clientY - missStart.y);
        missStart = null;
        if (e.type !== 'pointercancel' && dist <= 6) onMissClick?.();
      }
      if (!s.dragging) return;
      s.dragging = false;
      if (stage && e.pointerType === 'mouse') {
        const over = s.arrived && s.zoomIn <= 0.03 && hitsModel(e.clientX, e.clientY);
        stage.style.pointerEvents = over ? 'auto' : 'none';
        stage.style.cursor = over ? 'grab' : '';
      }
      if (e.type === 'pointercancel' || moved > 6 || !s.arrived || busy() || s.zoomIn > 0.03) return;
      if (!hitsModel(e.clientX, e.clientY)) return;
      playOnce('hit');
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [clips, camera, gl, scene, onMissClick]);

  useFrame((_, rawDelta) => {
    const s = st.current, g = group.current!, dt = Math.min(rawDelta, 0.05);
    s.clock += dt;
    if (start) s.time += dt;
    const still = reduced.current;
    const t = still ? s.time + 3 : s.time;

    // intro: rise, lift head, wave
    const rise = 1 - Math.pow(1 - clamp(t / 1.6, 0, 1), 3);
    g.visible = start;
    g.position.y = (rise - 1) * (rig.top - rig.bottom);
    const bow = 0.55 * (1 - smoothstep(t, 1.7, 2.7));
    if (start && t > 1.6 && !s.arrived) { s.arrived = true; onArrive(); }
    if (start && t > 2.3 && !s.waved) { s.waved = true; playOnce('wave'); }

    // stays where it was dragged; once scrolling starts it faces front the SHORT way round
    if (progress.current > 0.005) {
      s.spin -= Math.round(s.spin / (Math.PI * 2)) * Math.PI * 2; // drop full turns (looks identical)
      s.spin = damp(s.spin, 0, 8, dt);
    }

    // scroll: glasses on (0.04-0.34), then zoom (0.40-0.70). Already smoothed by ScrollTrigger
    s.zoomIn = progress.current;
    const wear = smoothstep(s.zoomIn, 0.04, 0.34);
    const zoom = (() => { const z = clamp((s.zoomIn - 0.34) / 0.56, 0, 1); return (z + z * z * (3 - 2 * z)) / 2; })();
    g.rotation.y = s.spin * (1 - smoothstep(s.zoomIn, 0.005, 0.1));

    // hit -> angry -> idle (wave -> idle)
    const playing = clips[s.current];
    const ending = !!playing && playing.time >= playing.getClip().duration - 0.35;
    if (s.current === 'hit' && ending) {
      if (clips.angry) { clips.angry.reset().play(); s.current = 'angry'; s.angryUntil = s.clock + ANGRY_FOR; }
      else s.current = 'idle';
    } else if ((s.current === 'wave' && ending) || (s.current === 'angry' && s.clock > s.angryUntil) || s.zoomIn > 0.03) {
      if (s.current !== 'wave' || ending || s.zoomIn > 0.03) s.current = 'idle';
    }
    let total = 0;
    Object.keys(clips).forEach((n) => {
      s.weights[n] = damp(s.weights[n] ?? 0, n === s.current ? 1 : 0, s.current === 'hit' ? 10 : 5, dt);
      total += s.weights[n];
    });
    Object.entries(clips).forEach(([n, a]) => a.setEffectiveWeight(s.weights[n] / total));
    rig.nodes.forEach((n) => n.quaternion.copy(n.userData.rest));
    mixer.update(dt * (1 - zoom)); // hold still while zoomed in

    // keep the torso where it stands while reacting
    g.position.x = 0;
    g.updateMatrixWorld(true);
    const drift = rig.chest.getWorldPosition(new THREE.Vector3()).x - rig.chestX;
    g.position.x = -drift * clamp(((s.weights.hit ?? 0) + (s.weights.angry ?? 0)) / total, 0, 1);

    const angry = s.current === 'hit' || s.current === 'angry' ? 1 : 0;
    const smile = t > 2.2 && t < 5.5 && s.current !== 'hit' && s.current !== 'angry' ? 1 : 0;
    const phase = s.clock % BLINK_EVERY;
    const blink = phase < 0.18 ? Math.sin((phase / 0.18) * Math.PI) : 0;
    rig.faces.forEach((m) => {
      const d = m.morphTargetDictionary!, v = m.morphTargetInfluences!;
      const ease = (k: string, to: number) => { if (k in d) v[d[k]] = damp(v[d[k]], to, 6, dt); };
      ease('smile', smile); ease('sad', 0); ease('angry', angry);
      // sad/angry already droop the lids, so blink only the rest of the way
      if ('blink' in d) v[d.blink] = blink * (1 - 0.3 * (v[d.angry] ?? 0));
    });

    // head and eyes follow the cursor
    rig.nodes.forEach((n) => (n.userData.rest as THREE.Quaternion).copy(n.quaternion));
    const facing = s.arrived && Math.cos(g.rotation.y) > 0.8 ? 1 - zoom : 0;
    s.look.x = damp(s.look.x, s.mouse.x * facing, 5, dt);
    s.look.y = damp(s.look.y, s.mouse.y * facing, 5, dt);
    g.updateMatrixWorld(true);
    turn(rig.head, bow + s.look.y * 0.12, s.look.x * 0.25);
    rig.head.updateMatrixWorld(true);
    if (s.mouse.lengthSq() > 0) rig.eyes.forEach((e) => turn(e, s.look.y * 0.15, s.look.x * 0.22));

    // glasses: in the hanging hand (below the screen), carried to the face on scroll
    const { glasses: gl3, base, unit } = rig;
    gl3.visible = wear > 0.015;
    const [upper, fore, hand] = rig.arm;
    const engage = smoothstep(wear, 0, 0.3);
    const worn = new THREE.Matrix4().multiplyMatrices(gl3.parent!.matrixWorld, base.home);
    const wornQ = new THREE.Quaternion(), scale = new THREE.Vector3();
    worn.decompose(new THREE.Vector3(), wornQ, scale);
    const bodyQ = g.getWorldQuaternion(new THREE.Quaternion());
    hand.updateWorldMatrix(true, false);
    const resting = hand.getWorldPosition(new THREE.Vector3());
    const held = resting.clone().sub(V([base.halfWidth, 0, 0]).add(V(REST_GRIP, unit)).applyQuaternion(bodyQ));
    const face = base.pivot.clone().applyMatrix4(worn);
    const front = face.clone().add(V([0.1, -0.05, 0.6], unit).applyQuaternion(bodyQ)); // approach from the front
    const at = new THREE.QuadraticBezierCurve3(held, front, face).getPoint(wear);
    const q = bodyQ.clone().multiply(base.quat).slerp(wornQ, wear);
    const origin = at.clone().sub(base.pivot.clone().multiply(scale).applyQuaternion(q));
    new THREE.Matrix4().compose(origin, q, scale)
      .premultiply(gl3.parent!.matrixWorld.clone().invert())
      .decompose(gl3.position, gl3.quaternion, gl3.scale);

    const u = rig.lensMat.uniforms;
    const rgb = bg.current.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
    u.uBg.value.set(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    u.uA.value = lerp(-0.6, 1.5, clamp((s.zoomIn - 0.36) / 0.24, 0, 1)); // glare 1
    u.uB.value = lerp(-0.6, 1.7, clamp((s.zoomIn - 0.58) / 0.15, 0, 1)); // glare 2 + colour change

    // the hand carries the frame, then lets go
    const grip = (outro ? 0 : engage) * (1 - smoothstep(s.zoomIn, 0.32, 0.4));
    if (grip > 0) {
      const corner = at.clone().add(V([base.halfWidth, 0, 0]).applyQuaternion(bodyQ));
      const offset = V(REST_GRIP, unit).lerp(V(WRIST, unit), engage).applyQuaternion(bodyQ);
      const wrist = corner.clone().add(offset);
      reach(upper, fore, hand, wrist, V([1, -1, -0.2]).applyQuaternion(bodyQ), grip);
      if (rig.finger) aim(hand, rig.finger, corner, grip);
    }

    // camera never moves: it frames waist up, anchored to the bottom edge
    const cam = camera as THREE.PerspectiveCamera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const { width: W, height: H } = size;
    const dist = Math.max((rig.top - rig.bottom) / 2 / tan, (rig.unit * (W < H ? 0.43 : 0.65)) / (tan * (W / H)));
    cam.position.set(0, rig.bottom + dist * tan, dist);
    cam.near = rig.unit * 0.05;
    cam.clearViewOffset();
    cam.updateMatrixWorld();

    if (layer.current && !outro) {
      if (W < H) {
        // portrait: centre the whole stack (title + Currently/Upcoming) between the navbar and the top of the hair
        const hairTopPx = (1 - (rig.base.h + 0.35 * rig.unit - rig.bottom) / (2 * dist * tan)) * H;
        const navPx = Math.max(64, H * 0.085);
        const kids = layer.current.children;
        const titleH = (kids[0] as HTMLElement | undefined)?.offsetHeight ?? 48;
        const infoH = (kids[1] as HTMLElement | undefined)?.offsetHeight ?? 0;
        const stackH = titleH + H * 0.02 + infoH; // 2% = the gap .info leaves under the title (2svh in the CSS)
        const topPx = Math.round(navPx + Math.max(0, (hairTopPx - navPx - stackH) / 2));
        const val = `${topPx}px`;
        if (layer.current.style.getPropertyValue('--title-top') !== val) {
          layer.current.style.setProperty('--title-top', val);
        }
      } else if (layer.current.style.getPropertyValue('--title-top')) {
        layer.current.style.removeProperty('--title-top');
      }
    }

    // zoom: magnify the whole picture (model + text) into one lens
    let k = 1, tx = 0, ty = 0;
    if (zoom > 0) {
      const toPx = (p: THREE.Vector3) => {
        const n = p.clone().project(cam);
        return new THREE.Vector2(((n.x + 1) / 2) * W, ((1 - n.y) / 2) * H);
      };
      gl3.updateWorldMatrix(true, true);
      const c = rig.lenses[0].getWorldPosition(new THREE.Vector3());
      const right = new THREE.Vector3(rig.hw, 0, 0).applyQuaternion(bodyQ);
      const up = new THREE.Vector3(0, rig.hh, 0).applyQuaternion(bodyQ);
      const lens = toPx(c);
      const lw = toPx(c.clone().add(right)).distanceTo(toPx(c.clone().sub(right)));
      const lh = toPx(c.clone().add(up)).distanceTo(toPx(c.clone().sub(up)));
      k = Math.pow(1.6 * Math.max(W / lw, H / lh), zoom);
      const centre = smoothstep(zoom, 0, 0.6);
      const x = lerp(lens.x, W / 2, centre), y = lerp(lens.y, H / 2, centre);
      tx = x - lens.x * k; ty = y - lens.y * k;
      cam.setViewOffset(W, H, -tx / k, -ty / k, W / k, H / k);
    } else cam.updateProjectionMatrix();
    // never blow up the (by then hidden) text layer: huge scaled layers exhaust phone GPU memory
    if (layer.current && s.zoomIn < 0.57) layer.current.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
  });

  return (
    <group ref={group} visible={false}>
      <primitive object={scene} />
    </group>
  );
}
useGLTF.preload(MODEL);