// An airliner made from curves: no model file, no airline's livery.
import * as T from 'three';
type Sec = { x: number; y: number; z: number; c: number; t: number };
/** A wing-like surface through a few cross sections. `up` stands it on end, for the fin. */
function loft(s: Sec[], up = false) {
  const N = 28, pos: number[] = [], uv: number[] = [], ix: number[] = [], rows: Sec[] = [];
  for (let i = 0; i < s.length - 1; i++) for (let k = 0; k < 10; k++) { const f = k / 10, m = (a: number, b: number) => a + (b - a) * f; rows.push({ x: m(s[i].x, s[i + 1].x), y: m(s[i].y, s[i + 1].y), z: m(s[i].z, s[i + 1].z), c: m(s[i].c, s[i + 1].c), t: m(s[i].t, s[i + 1].t) }); }
  rows.push(s.at(-1)!);
  rows.forEach((r, j) => { for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, u = (1 + Math.cos(a)) / 2, th = 5 * r.t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * r.c, side = a <= Math.PI ? 1 : -1, camb = up ? 0 : 0.018 * r.c * Math.sin(Math.PI * u), n = side * th + camb; pos.push(r.x - u * r.c, up ? r.y : r.y + n, up ? n : r.z); uv.push(u, j / (rows.length - 1)); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const top = (rows.length - 1) * (N + 1), c = pos.length / 3, L = rows.at(-1)!; pos.push(L.x - L.c * 0.4, L.y, L.z); uv.push(0.5, 1); for (let i = 0; i < N; i++) ix.push(top + i, c, top + i + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const RAD = 2.05, LEN = 44;
/** Fuselage radius and centre height, by distance from the nose. */
function body(s: number): [number, number] {
  if (s < 6.4) { const k = s / 6.4, r = RAD * Math.pow(Math.max(0, 1 - Math.pow(1 - k, 2.05)), 0.58); return [r, -0.62 * Math.pow(1 - k, 2.1)]; }
  if (s > 29) { const k = (s - 29) / (LEN - 29), r = RAD * (1 - Math.pow(k, 1.75) * 0.9); return [r, (RAD - r) * 0.86]; }
  return [RAD, 0];
}
function skin(pop: string) {
  const W = 4096, Hh = 1024, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return c; }, a = mk(), e = mk(), g = a.getContext('2d')!, l = e.getContext('2d')!, X = (m: number) => (m / LEN) * W, V = (deg: number) => (deg / 360) * Hh;
  // Angle 0 is the top, 90 the right side, 180 the belly, 270 the left.
  g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, W, Hh); const b = g.createLinearGradient(0, V(118), 0, V(242)); b.addColorStop(0, '#f7f8fa'); b.addColorStop(0.08, '#b9c0c9'); b.addColorStop(0.92, '#b9c0c9'); b.addColorStop(1, '#f7f8fa'); g.fillStyle = b; g.fillRect(0, V(118), W, V(124)); l.fillStyle = '#000'; l.fillRect(0, 0, W, Hh);
  for (const s of [1, -1]) { const at = (d: number) => V(s > 0 ? d : 360 - d);
    // The accent sweeps up from the belly into the tail.
    g.fillStyle = pop; g.beginPath(); g.moveTo(X(28), at(128)); g.bezierCurveTo(X(33), at(118), X(35), at(60), X(36.5), at(0)); g.lineTo(X(44), at(0)); g.lineTo(X(44), at(180)); g.lineTo(X(36), at(180)); g.bezierCurveTo(X(33), at(165), X(30), at(140), X(28), at(128)); g.fill();
    g.strokeStyle = 'rgba(70,80,95,.32)'; g.lineWidth = 1.4; for (let m = 7; m < 40; m += 2.6) { g.beginPath(); g.moveTo(X(m), at(4)); g.lineTo(X(m), at(176)); g.stroke(); }
    for (let m = 7.4; m < 35.5; m += 0.53) { if (Math.abs(m - 18.2) < 0.4 || Math.abs(m - 21.2) < 0.4) continue; g.fillStyle = '#c9ced6'; g.beginPath(); g.roundRect(X(m) - 14, at(74) - 17, 28, 34, 12); g.fill(); g.fillStyle = '#10151d'; g.beginPath(); g.roundRect(X(m) - 10, at(74) - 13, 20, 26, 9); g.fill(); if ((Math.sin(m * 91.7) + 1) / 2 > 0.28) { l.fillStyle = `rgba(255,${208 + (Math.sin(m * 37) * 20 | 0)},150,1)`; l.beginPath(); l.roundRect(X(m) - 9, at(74) - 12, 18, 24, 8); l.fill(); } }
    g.strokeStyle = 'rgba(60,70,85,.75)'; g.lineWidth = 3; for (const m of [6.1, 36.4]) { g.beginPath(); g.roundRect(X(m) - 36, at(83) - 95, 72, 170, 16); g.stroke(); } for (const m of [18.2, 21.2]) { g.beginPath(); g.roundRect(X(m) - 20, at(78) - 45, 40, 92, 10); g.stroke(); }
    // Flight deck.
    const w = (q: [number, number][]) => { g.fillStyle = '#0b0f16'; g.beginPath(); q.forEach(([m, d], i) => (i ? g.lineTo(X(m), at(d)) : g.moveTo(X(m), at(d)))); g.closePath(); g.fill(); g.strokeStyle = '#8e97a3'; g.lineWidth = 3; g.stroke(); };
    w([[1.75, 3], [2.55, 2.5], [2.75, 30], [1.95, 38]]); w([[2.0, 41], [2.8, 33], [3.35, 52], [2.55, 66]]); w([[2.7, 67], [3.42, 55], [4.0, 62], [3.5, 74]]); }
  const t = (c: HTMLCanvasElement, srgb = true) => { const x = new T.CanvasTexture(c); if (srgb) x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; x.wrapT = T.RepeatWrapping; return x; }; return [t(a), t(e)];
}
/** Flaps, spoilers and slats, drawn as fine lines over the wing. */
function panels() { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d')!; g.fillStyle = '#c9cfd6'; g.fillRect(0, 0, 512, 1024); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 90},${i % 2 ? 255 : 100},${i % 2 ? 255 : 115},.035)`; g.fillRect((i * 97) % 512, (i * 331) % 1024, 60, 34); } g.fillStyle = '#e4e8ec'; g.fillRect(0, 0, 62, 1024); g.strokeStyle = 'rgba(58,68,82,.5)'; g.lineWidth = 2; const l = (a: number, b: number, d: number, e: number) => { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); }; for (const u of [62, 338, 392]) l(u, 0, u, 1024); for (let y = 90; y < 1024; y += 118) { l(338, y, 512, y); l(0, y + 40, 62, y + 40); } g.strokeStyle = 'rgba(58,68,82,.2)'; g.lineWidth = 1.2; for (let y = 30; y < 1024; y += 47) l(62, y, 338, y); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
export interface Craft { group: T.Group; hull: T.Object3D; tick(t: number, night: number): void; paint(pop: string): void }
export function craft(pop: string): Craft {
  const group = new T.Group(), hull = new T.Group(); group.add(hull);
  let [map, glow] = skin(pop); const white = new T.MeshPhysicalMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.34, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  const wing = new T.MeshPhysicalMaterial({ map: panels(), roughness: 0.42, metalness: 0.28, clearcoat: 0.35, clearcoatRoughness: 0.3, side: T.DoubleSide }), accent = new T.MeshPhysicalMaterial({ color: pop, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12, side: T.DoubleSide }), nac = new T.MeshPhysicalMaterial({ color: 0xf3f5f7, roughness: 0.3, clearcoat: 0.8, side: T.DoubleSide }), metal = new T.MeshStandardMaterial({ color: 0xd7dbe0, roughness: 0.16, metalness: 1, side: T.DoubleSide }), dark = new T.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6, metalness: 0.6, side: T.DoubleSide });
  const add = (g: T.BufferGeometry, m: T.Material, to: T.Object3D = group) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; to.add(x); return x; };
  // Fuselage
  { const A = 64, S = 150, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let j = 0; j <= S; j++) { const k = j / S, s = LEN * (k < 0.25 ? 0.146 * Math.pow(k / 0.25, 1.7) : 0.146 + (k - 0.25) / 0.75 * 0.854), [r, y] = body(s); for (let i = 0; i <= A; i++) { const a = (i / A) * Math.PI * 2; pos.push(LEN / 2 - s, y + Math.cos(a) * r, Math.sin(a) * r); uv.push(s / LEN, 1 - i / A); } } for (let j = 0; j < S; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); add(g, white, hull); const f = new T.SphereGeometry(1, 40, 24); f.scale(6.4, 1.05, 2.35); f.translate(0.2, -1.55, 0); add(f, new T.MeshPhysicalMaterial({ color: 0xb9c0c9, roughness: 0.4, clearcoat: 0.4 }), hull); }
  const fan: T.Object3D[] = [];
  for (const s of [1, -1]) {
    add(loft([{ x: 5.4, y: -1.35, z: 0, c: 9.6, t: 0.13 }, { x: 4.2, y: -1.25, z: 2 * s, c: 8.2, t: 0.13 }, { x: 1.2, y: -0.75, z: 7 * s, c: 5.1, t: 0.115 }, { x: -4.6, y: 0.35, z: 17 * s, c: 1.75, t: 0.1 }, { x: -5.15, y: 0.62, z: 17.7 * s, c: 1.5, t: 0.09 }, { x: -5.9, y: 1.5, z: 18.15 * s, c: 1.15, t: 0.08 }, { x: -6.9, y: 2.9, z: 18.4 * s, c: 0.62, t: 0.08 }]), wing);
    add(loft([{ x: -15.6, y: 1.05, z: 0, c: 4.3, t: 0.1 }, { x: -18.9, y: 1.65, z: 6.3 * s, c: 1.5, t: 0.09 }]), wing);
    for (const z of [4.4, 8.6, 12.2]) { const g = new T.SphereGeometry(1, 16, 10); g.scale(1.55 - z * 0.05, 0.2, 0.17); g.translate(-3.45 - Math.max(0, z - 7) * 0.245, -1.62 + z * 0.104, z * s); add(g, wing); }
    // Engine
    const e = new T.Group(); e.position.set(3.6, -2.35, 6 * s); group.add(e);
    const L = (p: [number, number][], m: T.Material) => { const g = new T.LatheGeometry(p.map(([x, r]) => new T.Vector2(r, x)), 48); g.rotateZ(-Math.PI / 2); return add(g, m, e); };
    L([[-1.9, 0.82], [-1.2, 1.0], [0, 1.18], [1.3, 1.19], [1.95, 1.1]], nac); L([[1.95, 1.1], [2.14, 1.03], [2.17, 0.98], [2.1, 0.93], [1.85, 0.9]], metal); L([[1.85, 0.9], [1.0, 0.92], [0.95, 0.4]], dark); L([[-1.9, 0.82], [-1.75, 0.6], [-1.2, 0.58]], dark); L([[-1.2, 0.56], [-2.3, 0.44], [-2.6, 0.38]], metal); L([[-2.2, 0.32], [-3.3, 0.02]], metal);
    const F = new T.Group(); F.position.x = 1.02; for (let i = 0; i < 20; i++) { const b = new T.PlaneGeometry(0.17, 0.62); b.translate(0, 0.58, 0); b.rotateY(0.95); b.rotateX((i / 20) * Math.PI * 2); add(b, new T.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.9, roughness: 0.35, side: T.DoubleSide }), F); } const cone = new T.ConeGeometry(0.32, 0.55, 24); cone.rotateZ(-Math.PI / 2); cone.translate(0.25, 0, 0); add(cone, dark, F); e.add(F); fan.push(F);
    const py = new T.BoxGeometry(3.6, 0.8, 0.26); py.translate(-1.5, 1.35, 0); add(py, nac, e);
  }
  add(loft([{ x: -12.6, y: 1.5, z: 0, c: 8, t: 0.09 }, { x: -14.2, y: 2.6, z: 0, c: 6.3, t: 0.09 }, { x: -19.3, y: 8.4, z: 0, c: 2.5, t: 0.09 }], true), accent);
  // Lights
  const dot = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.18, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }, tex = dot();
  const lamp = (c: number, x: number, y: number, z: number, k: number) => { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.position.set(x, y, z); m.scale.setScalar(k); group.add(m); return m; };
  const nav = [lamp(0xff2a1a, -4.9, 0.6, -17.6, 1.2), lamp(0x18ff62, -4.9, 0.6, 17.6, 1.2), lamp(0xffffff, -22.2, 1.7, 0, 1.2)], strobe = [lamp(0xffffff, -5.4, 0.8, -17.9, 3), lamp(0xffffff, -5.4, 0.8, 17.9, 3)], beacon = [lamp(0xff3018, 1, 2.25, 0, 2.6), lamp(0xff3018, 1, -2.75, 0, 2.6)];
  // Contrails
  const trail = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float t, k; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main(){ float a = smoothstep(0., .5, v.y) * smoothstep(1., .5, v.y) * smoothstep(0., .05, v.x) * (1. - v.x); a *= .5 + .7 * n(vec2(v.x * 60. + t * 9., v.y * 5.)); gl_FragColor = vec4(vec3(k), a * .5); }' });
  for (const s of [1, -1]) for (const r of [0, 1]) { const g = new T.PlaneGeometry(260, 1, 40, 1); g.rotateY(Math.PI); const p = g.attributes.position as T.BufferAttribute; for (let i = 0; i < p.count; i++) { const u = (130 - p.getX(i)) / 260; p.setY(i, p.getY(i) * (1 + u * 7)); } if (r) g.rotateX(Math.PI / 2); g.translate(-131, -2.35, 6 * s); const m = new T.Mesh(g, trail); m.renderOrder = 3; group.add(m); }
  return { group, hull, paint(p) { const [m, e] = skin(p); map.dispose(); glow.dispose(); map = m; glow = e; white.map = m; white.emissiveMap = e; accent.color.set(p); }, tick(t, night) { fan.forEach((f) => { f.rotation.x = t * 23; }); white.emissiveIntensity = night * 1.5; nav.forEach((l) => { l.material.opacity = 0.25 + night * 0.75; }); const f = t % 1.25, s = f < 0.05 || (f > 0.14 && f < 0.19) ? 1 : 0; strobe.forEach((l) => { l.material.opacity = s * (0.4 + night * 0.3); }); beacon.forEach((l) => { l.material.opacity = t % 1.1 < 0.12 ? 0.35 + night * 0.65 : 0; }); trail.uniforms.t.value = t; trail.uniforms.k.value = 1 - night * 0.86; } };
}
