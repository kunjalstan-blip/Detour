// The planet, drawn per pixel: NASA imagery by day, city lights by night, real sun, real air.
export const vert = `out vec2 q; void main(){ q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;
export const frag = /* glsl */ `
precision highp float; precision highp sampler2DArray; precision highp sampler3D;
in vec2 q; out vec4 o;
uniform sampler2D day, night, cloud; uniform sampler2DArray days, nights; uniform sampler3D noise;
uniform vec4 box[11]; uniform int nb; uniform vec3 C, X, Y, Z, S; uniform float c0, H, tanY, asp, shift, T, windowed, ready, exposure;
const float R = 6371., PI = 3.14159265;
const vec3 bR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const float bM = 3.2e-3, HR = 8., HM = 1.3;
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
/** Distance to a shell r above sea level: near and far. */
vec2 shell(vec3 d, float r){ float b = dot(C, d), k = c0 - r * (2. * R + r), D = b * b - k; if (D < 0.) return vec2(1e9, -1e9); D = sqrt(D); float t = b < 0. ? -b + D : -b - D; vec2 v = b < 0. ? vec2(k / t, t) : vec2(t, k / t); return v; }
/** How much air sunlight crosses to reach a point (Schueler's Chapman function). */
float air(float h, float mu, float Hs){ float x = (R + h) / Hs, c = sqrt(PI * .5 * x), a = c / ((c - 1.) * abs(mu) + 1.); if (mu >= 0.) return a; float s = sqrt(max(0., 1. - mu * mu)); return min(1e5, 2. * c * exp(min(12., x - x * s)) - a); }
vec3 sunAt(vec3 p, float h){ float mu = dot(normalize(p), S), a = HR * air(h, mu, HR) * exp(-h / HR), m = HM * air(h, mu, HM) * exp(-h / HM); return exp(-(bR * a + bM * 1.1 * m + vec3(.65e-3, 1.88e-3, .085e-3) * a * 1.9)); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
float edge(vec2 u){ vec2 e = smoothstep(vec2(0.), vec2(.07), u) * smoothstep(vec2(0.), vec2(.07), 1. - u); return e.x * e.y; }
vec3 ground(vec2 ll, vec2 dx, vec2 dy){
  vec3 c = textureGrad(day, vec2(ll.x / 360. + .5, .5 - ll.y / 180.), dx / vec2(360., -180.), dy / vec2(360., -180.)).rgb;
  if (ready > .5) for (int i = 0; i < 11; i++) { vec4 b = box[i]; vec2 s = vec2(b.z - b.x, b.w - b.y), u = vec2(ll.x - b.x, b.w - ll.y) / s; if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) c = mix(c, textureGrad(days, vec3(u, float(i)), dx / vec2(s.x, -s.y), dy / vec2(s.x, -s.y)).rgb, edge(u)); }
  return c;
}
float lights(vec2 ll, vec2 dx, vec2 dy){
  float c = textureGrad(night, vec2(ll.x / 360. + .5, .5 - ll.y / 180.), dx / vec2(360., -180.), dy / vec2(360., -180.)).r;
  if (ready > .5) for (int i = 0; i < nb; i++) { vec4 b = box[i]; vec2 s = vec2(b.z - b.x, b.w - b.y), u = vec2(ll.x - b.x, b.w - ll.y) / s; if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) c = mix(c, textureGrad(nights, vec3(u, float(i)), dx / vec2(s.x, -s.y), dy / vec2(s.x, -s.y)).r, edge(u)); }
  return c;
}
float fbm(vec3 p){ return texture(noise, p).r * .56 + texture(noise, p * 2.13).r * .28 + texture(noise, p * 4.37).r * .16; }
float fluff(vec3 p){ return texture(noise, p).r * .5 + texture(noise, p * 2.13).r * .26 + texture(noise, p * 4.37).r * .15 + texture(noise, p * 9.7).r * .09; }
vec2 geo(vec3 n){ return vec2(atan(n.y, n.x), asin(clamp(n.z, -1., 1.))) * 180. / PI; }
float cover(vec3 n){ vec2 l = geo(n); return textureLod(cloud, vec2(l.x / 360. + .5 + T * 1e-6, .5 - l.y / 180.), .6).r; }
/** Clouds near the plane have depth: a layer from 1.4 to 3.9 km you look down into. */
float puff(vec3 p, float h, float cv){ float y = clamp((h - 1.4) / 2.5, 0., 1.), shape = smoothstep(0., .22, y) * smoothstep(1., .35, y); vec3 w = p * .021 + vec3(T * 2e-4, 0., 0.); float n = fluff(w); return clamp((n * shape - (1. - cv)) * 6.5, 0., 1.) * (.55 + .45 * texture(noise, p * .31).r); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec3 d = normalize(X * q.x * asp * tanY + Y * (q.y - shift) * tanY - Z);
  vec2 g = shell(d, 0.), top = shell(d, 70.); bool hit = g.x > 0. && g.x < 1e8; float far = hit ? g.x : top.y, near = max(0., top.x);
  vec3 col = vec3(0.); float mu = dot(d, S);
  vec3 P = C + d * min(g.x, 1e5), n = normalize(P); vec2 ll = geo(n), dx = dFdx(ll), dy = dFdy(ll); if (abs(dx.x) > 90. || abs(dy.x) > 90. || !hit) { dx = vec2(.01); dy = vec2(.01); }
  dx = clamp(dx, -8., 8.); dy = clamp(dy, -8., 8.);
  if (hit) {
    vec3 raw = ground(ll, dx, dy), a = lin(raw); float wet = smoothstep(.02, .1, raw.b - max(raw.r, raw.g * .92)), nl = dot(n, S), lit = smoothstep(-.02, .25, nl);
    // A little fine grain where the photograph runs out of detail.
    float fine = fbm(P * .11) - .5; a *= 1. + fine * .5 * (1. - wet) * smoothstep(900., 60., g.x);
    a = mix(pow(a, vec3(1.08)) * 1.5, mix(a, vec3(.0025, .012, .034), .7), wet);
    vec3 sun = sunAt(P, .02), sky = vec3(.05, .085, .15) * smoothstep(-.16, .35, nl);
    float sh = 0.; if (windowed < .5) sh = smoothstep(.25, .85, cover(normalize(P + S * 9.))) * .6;
    col = a * (sun * max(nl, 0.) * 2.05 * (1. - sh) + sky * 1.1);
    vec3 hv = normalize(S - d); float sp = pow(max(dot(n, hv), 0.), 420.) * .42 * smoothstep(5200., 300., g.x) + pow(max(dot(n, hv), 0.), 60.) * .012; col += wet * sun * sp * lit * (1. - sh);
    float fr = pow(1. - max(dot(n, -d), 0.), 5.); col += wet * fr * vec3(.18, .28, .42) * smoothstep(-.1, .3, nl) * .5;
    float dark = smoothstep(.06, -.12, nl), L = lights(ll, dx, dy); float spark = .55 + 1.1 * smoothstep(.4, .8, texture(noise, P * .29).r * .55 + texture(noise, P * .71).r * .45); L = smoothstep(.12, 1., L); float ag = smoothstep(.02, .2, dot(n, -d)); col += dark * (ag * (pow(L, 1.7) * vec3(1., .5, .17) * .46 * spark + pow(L, 6.) * vec3(1., .78, .5) * .5 * spark) + (a * 1.7 + vec3(.007, .011, .02)) * vec3(.2, .3, .56));
  } else {
    // Stars, turning with the sky.
    float an = T * 7.27e-5, dk = windowed > .5 ? smoothstep(-.08, -.2, dot(normalize(C), S)) : 1.; vec3 sd = vec3(d.x * cos(an) - d.y * sin(an), d.x * sin(an) + d.y * cos(an), d.z) * 210., id = floor(sd); float h = hash(id); if (h > .991) { vec3 f = fract(sd) - .5; float m = (h - .991) / .009; col += smoothstep(.32, 0., length(f)) * (.09 + 1.7 * m * m * m * m * m) * dk * mix(vec3(1., .8, .62), vec3(.7, .84, 1.), hash(id + 7.)); }
    col += pow(max(0., 1. - abs(dot(d, normalize(vec3(-.87, -.2, .45)))) * 2.6), 3.) * vec3(.02, .021, .032) * dk + vec3(.0012, .0019, .0045) * windowed;
  }
  // Clouds: the whole-planet layer from high up, or a deck with real depth from the window.
  if (windowed < .5) {
    vec2 k = shell(d, 7.); if (k.x > 0. && k.x < 1e8) { vec3 p = C + d * k.x, m = normalize(p); float c = cover(m); float det = (texture(noise, p * .0061).r * .4 + texture(noise, p * .0173).r * .3 + texture(noise, p * .041).r * .2 + texture(noise, p * .097).r * .1) ; c = smoothstep(.1, .95, c * (.45 + 1.05 * det)) * .96; c *= mix(1., .5, smoothstep(700., 2400., k.x)); float nl = dot(m, S); vec3 w = sunAt(p, 7.) * (max(nl, 0.) * 1.15 + .08 * smoothstep(-.12, .1, nl)) + vec3(.07, .1, .16) * smoothstep(-.18, .3, nl) * .8 + vec3(.011, .015, .026); w *= .72 + .5 * c; col = mix(col, w, c * .93); }
  } else {
    vec2 a = shell(d, 3.9), b = shell(d, 1.4); float t0 = -1., t1 = -1.;
    if (H > 3.9) { if (a.x > 0. && a.x < 1e8) { t0 = a.x; t1 = b.x > 0. && b.x < 1e8 ? b.x : a.y; } } else if (H > 1.4) { t0 = 0.; t1 = b.x > 0. && b.x < 1e8 ? b.x : a.y; } else { t0 = b.y; t1 = a.y; }
    if (t0 >= 0. && t0 < 230.) { t1 = min(t1, t0 + 95.); const int K = 44; float jit = hash(vec3(gl_FragCoord.xy, fract(T))), tr = 1.; vec3 L = vec3(0.); float cv = .5 + .24 * cover(normalize(C + d * t0)); vec3 su = sunAt(C + d * t0, 3.) , am = vec3(.16, .23, .36) * smoothstep(-.18, .3, dot(normalize(C), S)) + vec3(.016, .021, .036); float hg = .3 + 1.9 * pow(max(mu, 0.), 7.);
      for (int i = 0; i < K; i++) { float f = (float(i) + jit) / float(K), t = mix(t0, t1, f * f), dt = (t1 - t0) * 2. * f / float(K); vec3 p = C + d * t; float h = length(p) - R, D = puff(p, h, cv); if (D > .01) { float s = puff(p + S * .5, h + .35, cv) + puff(p + S * 1.3, h + .9, cv); float tau = min(D * dt * 2.4, 6.), e = exp(-tau); vec3 li = su * (1.75 * exp(-s * 1.6) * (.55 + hg * .45) + .12) + am * .62 * (.55 + .8 * (h - 1.4) / 2.5); L += tr * (1. - e) * li; tr *= e; if (tr < .02) break; } }
      float fade = smoothstep(230., 120., t0); col = mix(col, col * tr + L, fade); }
  }
  // Air: Rayleigh and haze, marched from the eye to whatever it meets.
  if (far > near) { const int N = 14; vec3 sr = vec3(0.), sm = vec3(0.); float oR = 0., oM = 0., pt = near; float pr = .0597 * (1. + mu * mu), gg = .76, pm = .119 * (1. - gg * gg) * (1. + mu * mu) / ((2. + gg * gg) * pow(1. + gg * gg - 2. * gg * mu, 1.5));
    for (int i = 0; i < N; i++) { float f = float(i + 1) / float(N), t = mix(near, far, windowed > .5 ? f * f : f), dt = t - pt, tm = pt + dt * .5; pt = t; vec3 p = C + d * tm; float h = max(0., length(p) - R), r = exp(-h / HR) * dt, m = exp(-h / HM) * dt; oR += r * .5; oM += m * .5; vec3 a = sunAt(p, h) * exp(-(bR * oR + bM * 1.1 * oM)); oR += r * .5; oM += m * .5; sr += a * r; sm += a * m; }
    vec3 tr = exp(-(bR * oR + bM * 1.1 * oM)); col = col * tr + (sr * bR * pr + sm * bM * pm) * mix(7., 12., windowed);
    if (!hit) { float k = smoothstep(.99985, .99996, mu); col += tr * (k * vec3(60.) + pow(max(mu, 0.), 900.) * vec3(1.6, 1.3, .9) + pow(max(mu, 0.), 60.) * vec3(.12, .09, .05)); }
  }
  col = aces(col * exposure); col = pow(col, vec3(1. / 2.2)); float gy = dot(col, vec3(.3, .59, .11)); col = clamp(mix(vec3(gy), col, 1.16), 0., 1.); col = mix(col, col * col * (3. - 2. * col), .32); col += (hash(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.; o = vec4(col, 1.);
}`;
