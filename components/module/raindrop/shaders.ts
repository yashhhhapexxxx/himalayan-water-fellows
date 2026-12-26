/**
 * The pictures are rendered from scanned soil, stone, slate and leaves (scripts/raindrop/), once dry and once wet.
 * A grey data picture holds six facts for every point: how near, when water reaches it, where thin water or a gap is,
 * how far along the flow, one more that depends on the picture, and whether it is under the ground. With them the wet
 * picture spreads over the dry one the way water does. Colours stay in sRGB, as on Home.
 */
export const quadVertex = /* glsl */ `
  varying vec2 vS;
  void main() { vS = vec2(uv.x, 1. - uv.y); gl_Position = vec4(position.xy, 0., 1.); }
`;

export const stageFragment = /* glsl */ `
  precision highp float;
  varying vec2 vS;
  uniform float uTime, uAspect, uMix, uVeil, uLift, uGrey;
  uniform sampler2D uNoise, uDryA, uWetA, uDataA, uSunA, uDryB, uWetB, uDataB, uSunB;
  uniform vec4 uViewA, uViewB;       // the part of the picture on screen: left, top, width, height
  uniform vec4 uStateA, uStateB;     // how wet, how much thin flow, how much sun, kind (0 mist, 1 picture, 2 sky, 3 close-up inside the ground)
  uniform vec4 uMoreA, uMoreB;       // how far the big gaps have drained, height of the water running over the top, distant mist, how much the gaps empty behind the moving edge
  uniform mat3 uFlow1A, uFlow2A, uFlow1B, uFlow2B;   // from a place in the picture to metres across and along the flowing surface
  uniform vec4 uPoolA, uPoolB;       // a drop's water lying on the soil: middle, half width, height, unused
  uniform vec2 uLean;
  const vec3 LOW = vec3(.69, .745, .79), HIGH = vec3(.985, .99, .985);

  float billow(vec2 p, float t) {
    vec2 bend = texture2D(uNoise, p * .31 + vec2(t * .011, -t * .006)).rg - .5;
    return texture2D(uNoise, p * .62 + bend * .22 + vec2(t * .017, t * .003)).r * .7
      + texture2D(uNoise, p * 1.9 + bend * .45 + vec2(t * .031, -t * .009)).g * .23
      + texture2D(uNoise, p * 5.3 + bend * .8 + vec2(t * .05, t * .012)).r * .07;
  }

  // Bright cloud all round us, lit from above; uGrey is the soft grey of its lower side
  vec3 mist(vec2 s) {
    vec2 air = (s - .5) * vec2(uAspect, 1.) + vec2(0., uLift);
    float n = billow(air * .55, uTime * 1.6), up = billow(air * .55 - vec2(.02, .10), uTime * 1.6), fine = billow(air * 1.5 + 4., uTime * 2.4);
    float lit = clamp(.62 + (n - up) * 2.2 + (fine - .5) * .22 - (s.y - .4) * .42, 0., 1.);
    return mix(mix(LOW, vec3(.60, .65, .70), uGrey), mix(HIGH, vec3(.86, .885, .90), uGrey), lit);
  }

  float fact(sampler2D data, vec2 uv, float plane) { return texture2D(data, vec2(uv.x, (plane + clamp(uv.y, .002, .998)) / 6.)).r; }

  vec3 inside(sampler2D dry, sampler2D wet, sampler2D data, vec2 uv, vec4 state, vec4 more, vec4 pool) {
    float arrive = fact(data, uv, 1.), gap = fact(data, uv, 2.), extra = fact(data, uv, 4.), under = step(.5, fact(data, uv, 5.));
    vec3 a = texture2D(dry, uv).rgb, b = texture2D(wet, uv).rgb;
    float now = state.x * 1.04 - .02, soaked = smoothstep(arrive - .008, arrive + .022, now) * under;
    // Big gaps empty first; thin films hold on where water touches a grain
    float drained = max(more.x, more.w * smoothstep(.05, .30, now - arrive)), keep = 1. - smoothstep(extra - .10, extra + .10, drained * .89 - .12);
    float drift = texture2D(uNoise, vec2(arrive * 5. - uTime * .07, uv.x * 3.1 + uv.y * 1.7)).r * .6 + texture2D(uNoise, vec2(arrive * 13. - uTime * .13, uv.y * 7. - uv.x * 5.)).g * .4;
    vec3 water = b * 1.02 + vec3(.95, .99, 1.) * (smoothstep(.56, .80, drift) * .22 * state.y + drained * .14 * smoothstep(.35, .8, extra));
    water = mix(water, vec3(.82, .94, 1.), .14 + .34 * more.x);
    vec3 c = mix(a, b, soaked * (1. - gap)); c = mix(c, a * mix(1., .84, soaked), gap); c = mix(c, water, gap * soaked * keep);
    c += vec3(.75, .90, 1.) * smoothstep(.012, 0., abs(now - arrive)) * gap * under * step(.01, state.x) * step(state.x, .985) * .22;   // the leading edge catches the light
    if (more.y + pool.z > .003) {
      // Water lying on top: a drop that has just landed, or rain that can't get in and slides away
      float wave = texture2D(uNoise, vec2(uv.x * 2.6 - uTime * .10, .3)).r * .6 + texture2D(uNoise, vec2(uv.x * 7. - uTime * .17, .7)).g * .4;
      float across = (uv.x - pool.x) / max(pool.y, 1e-4), heap = pool.z * pow(max(0., 1. - across * across), .62) * (1. + .10 * sin(uv.x * 190. + uTime * 3.));
      float tall = max(more.y * (.20 + .34 * wave), heap), top = .10 + tall, h = extra, on = (1. - smoothstep(top - .012, top + .012, h)) * (1. - under) * smoothstep(.055, .085, h) * smoothstep(.004, .03, tall);
      float streak = texture2D(uNoise, vec2(uv.x * 5. - uTime * .19 * step(.003, more.y), h * 1.3)).r, deep_ = clamp((top - h) / .22, 0., 1.);
      vec3 under_ = texture2D(dry, uv + vec2((streak - .5) * .008 - across * .012 * step(.001, heap), .004 + .010 * heap)).rgb;
      vec3 sheet = mix(under_, vec3(.70, .87, .95), .44 + .16 * (1. - deep_)) * (1. - .10 * deep_) + vec3(1.) * (smoothstep(.035, 0., abs(h - top)) * .55 + smoothstep(.60, .78, streak) * .30 * step(.003, more.y) + .5 * exp(-pow((across + .42) * 7., 2.) - pow((h - .10 - heap * .62) * 26., 2.)) * step(.03, heap));
      c = mix(c, sheet, on * .92);
    }
    return c;
  }

  vec4 picture(sampler2D dry, sampler2D wet, sampler2D data, sampler2D sunny, vec4 view, vec4 state, vec4 more, vec4 pool, mat3 flow1, mat3 flow2, vec2 s) {
    if (state.w < .5) return vec4(mist(s), 0.);
    vec2 flat_ = view.xy + s * view.zw, uv = flat_;
    if (state.w > 1.5 && state.w < 2.5) {   // the sky: its clouds slowly turn over
      vec2 q = vec2(billow(uv * 2.2, uTime * 1.3), billow(uv * 2.2 + 7., uTime * 1.3)) - .5;
      return vec4(texture2D(dry, uv + uLean * view.zw * .5 + q * .012).rgb, 0.);
    }
    for (int i = 0; i < 3; i++) uv = flat_ + uLean * view.zw * (fact(data, uv, 0.) - .35);
    float under = fact(data, uv, 5.);
    if (state.w > 2.5) return vec4(inside(dry, wet, data, uv, state, more, pool), under);
    float arrive = fact(data, uv, 1.), film = fact(data, uv, 2.) * state.y; vec3 lie = (fact(data, uv, 3.) > .5 ? flow2 : flow1) * vec3(uv, 1.);
    float now = state.x * 1.08 - .02, soaked = smoothstep(arrive - .02, arrive + .04, now);
    // Thin water sliding: ripples travel with the flow, bend what lies under them, and catch the sky
    vec2 way = lie.xy / lie.z; float bend_ = (texture2D(uNoise, way * .9 + 3.).g - .5) * .22;
    float ripple = (texture2D(uNoise, vec2(way.x * 2.1 + bend_, way.y * .55 - uTime * .22)).r * .55 + texture2D(uNoise, vec2(way.x * 5.3 + bend_ * 2., way.y * 1.25 - uTime * .46 + .3)).g * .45 - .5) * film;
    vec3 a = texture2D(dry, uv).rgb, b = texture2D(wet, uv + ripple * vec2(.010, .016)).rgb, c = mix(a, b, soaked);
    c += vec3(.92, .97, 1.) * smoothstep(.10, .36, ripple) * (.12 + dot(b, vec3(.3, .6, .1)) * .30) * soaked;
    c *= 1. - .16 * smoothstep(.05, .3, -ripple) * soaked;
    c *= 1. - smoothstep(.03, 0., abs(now - arrive)) * under * step(.02, state.x) * .16;    // the wet zone has a clear edge, as in real soil
    if (state.z > .001) c = mix(c, texture2D(sunny, uv).rgb, state.z);
    if (more.z > .001) {
      vec2 air = (s - .5) * vec2(uAspect, 1.) * .9 + uLean * .5; float m = smoothstep(.45, .95, billow(air * vec2(.8, 1.3) + vec2(7., 1.), uTime * 1.5));
      c = mix(c, vec3(.90, .93, .94), m * smoothstep(.5, .0, fact(data, uv, 0.)) * more.z * (1. - under));
    }
    return vec4(c, under);
  }

  void main() {
    vec4 a = vec4(0.), b = vec4(0.);
    // One picture melts into the next through cloud, never by a cut
    float n = billow((vS - .5) * vec2(uAspect, 1.) * .7 + vec2(2.3, uLift * .4), uTime * 1.6), turn = smoothstep(-.18, .18, uMix * 1.5 - .25 - n);
    if (turn < 1.) a = picture(uDryA, uWetA, uDataA, uSunA, uViewA, uStateA, uMoreA, uPoolA, uFlow1A, uFlow2A, vS);
    if (turn > 0.) b = picture(uDryB, uWetB, uDataB, uSunB, uViewB, uStateB, uMoreB, uPoolB, uFlow1B, uFlow2B, vS);
    vec4 c = mix(a, b, turn);
    float veil = clamp(uVeil + 4. * uMix * (1. - uMix) * .55 * smoothstep(.2, .7, n), 0., 1.);
    if (veil > .002) c = mix(c, vec4(mist(vS), 0.), smoothstep(0., 1., veil * 1.5 - (1. - n) * .5 * (1. - veil)));
    gl_FragColor = c;
  }
`;

/** Clouds we fly past: cut-outs of real 3D density (scripts/raindrop/cloud.py), four shapes in one picture. */
export const puffVertex = /* glsl */ `
  precision highp float;
  attribute vec4 place, look;        // middle, half width, half height / strength, shape 0-3, flip, how grey
  uniform float uAspect; varying vec2 vAt, vOwn; varying vec4 vLook;
  void main() {
    vec2 own = vec2(look.z > 0. ? uv.x : 1. - uv.x, 1. - uv.y), cell = vec2(mod(look.y, 2.), floor(look.y / 2.));
    vOwn = uv; vAt = (cell + .004 + own * .992) * .5; vLook = look;
    vec2 q = place.xy + (uv * 2. - 1.) * vec2(1., -1.) * place.zw; gl_Position = vec4(q.x / uAspect * 2., -q.y * 2., 0., 1.);
  }
`;
export const puffFragment = /* glsl */ `
  precision highp float; varying vec2 vAt, vOwn; varying vec4 vLook; uniform sampler2D uPuffs, uNoise; uniform float uTime;
  void main() {
    vec2 q = texture2D(uNoise, vOwn * .8 + vLook.y * .3 + uTime * .006).rg - .5;
    vec4 c = texture2D(uPuffs, vAt + q * .012); vec2 rim = min(vOwn, 1. - vOwn); c.a *= vLook.x; c *= smoothstep(0., .16, rim.x) * smoothstep(0., .10, rim.y);
    c.rgb = mix(c.rgb, c.rgb * vec3(.80, .835, .87), vLook.w); gl_FragColor = vec4(c.rgb * c.a, c.a);
  }
`;

/** Shows the stage picture; its alpha only says "inside the ground", for the rain. */
export const showFragment = /* glsl */ `
  precision highp float; varying vec2 vS; uniform sampler2D uStage;
  void main() { gl_FragColor = vec4(texture2D(uStage, vec2(vS.x, 1. - vS.y)).rgb, 1.); }
`;

/** Rain as falling drops seen by a camera, as on Home. None is drawn inside the ground. */
export const rainVertex = /* glsl */ `
  precision highp float;
  attribute vec4 seed; uniform float uTime, uAspect, uRain, uPixel, uSize;
  varying vec2 vAt, vScreen; varying float vLight;
  void main() {
    float z = 1.9 + pow(seed.z, 1.25) * 15., f = 1.35, drop = mix(.0008, .0021, seed.w * seed.w) * uSize, fall = mix(4.8, 7.4, seed.w) * (.72 + .28 * uSize);
    float gust = sin(uTime * .35 + z * .25) * .5 + sin(uTime * .83 + seed.x * 3.) * .25;
    vec2 v = vec2(.7 + gust * .6 + (fract(seed.x * 57.) - .5) * .6, fall), room = vec2(uAspect, 1.) * z / f * 1.25;
    vec2 p = vec2(seed.x * room.x + v.x * uTime, seed.y * room.y + v.y * uTime); p = (fract(p / room) - .5) * room;
    vec2 head = p * f / z, tail = (p - v * mix(.006, .015, fract(seed.y * 37.))) * f / z, along = normalize(head - tail), side = vec2(-along.y, along.x);
    float thin = drop * f / z, soft = abs(1. / z - 1. / 5.) * .0125 + .8 / uPixel, wide = thin * .5 + soft;
    vec2 at = mix(tail - along * soft, head + along * soft, uv.y) + side * (uv.x * 2. - 1.) * wide;
    vAt = uv * 2. - 1.; vScreen = vec2(at.x / uAspect + .5, at.y + .5);
    vLight = clamp(thin / wide, 0., 1.) * step(fract(seed.x * 91.7 + seed.y * 13.1), uRain) * smoothstep(16.8, 11., z) * mix(.45, 1.15, fract(seed.w * 23.));
    gl_Position = vec4(at.x / uAspect * 2., -at.y * 2., 0., 1.);
  }
`;
export const rainFragment = /* glsl */ `
  precision highp float; varying vec2 vAt, vScreen; varying float vLight; uniform sampler2D uStage;
  void main() {
    float inside = texture2D(uStage, vec2(vScreen.x, 1. - vScreen.y)).a;
    vec3 behind = texture2D(uStage, vec2(vScreen.x, 1. - vScreen.y), 5.).rgb; float pale = dot(behind, vec3(.3, .6, .1));
    float a = exp(-vAt.x * vAt.x * 4.5) * smoothstep(1., .35, abs(vAt.y)) * vLight * mix(1., .92, smoothstep(.6, .85, pale)) * (1. - smoothstep(.1, .6, inside));
    // Bright against the hillside, a little darker than a pale sky: water shows up either way
    vec3 c = mix(vec3(.93, .97, 1.), behind * vec3(.46, .60, .70), smoothstep(.62, .85, pale)); gl_FragColor = vec4(c * a, a);
  }
`;

/** Every drop, splash, ripple and mark is one flat square whose shader works out the shape. See Bead in story.ts. */
export const beadVertex = /* glsl */ `
  precision highp float;
  attribute vec4 place, look;        // x, y in screen heights from the middle, half width, half height / turn, strength, kind, extra
  uniform float uAspect; varying vec2 vP, vAt; varying vec4 vLook; varying vec2 vSize;
  void main() {
    vP = (uv * 2. - 1.) * vec2(1.25, -1.25); vLook = look; vSize = place.zw;
    float c = cos(look.x), s = sin(look.x); vec2 q = vP * place.zw; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + place.xy;
    vAt = vec2(q.x / uAspect + .5, q.y + .5); gl_Position = vec4(q.x / uAspect * 2., -q.y * 2., 0., 1.);
  }
`;
export const beadFragment = /* glsl */ `
  precision highp float; varying vec2 vP, vAt, vSize; varying vec4 vLook; uniform sampler2D uStage, uNoise; uniform float uAspect, uPixel, uTime;
  vec3 stage(vec2 s, float blur) { return texture2D(uStage, vec2(clamp(s.x, .01, .99), 1. - clamp(s.y, .01, .99)), blur).rgb; }
  void main() {
    float kind = vLook.z, a = vLook.y, extra = vLook.w; vec3 c = vec3(0.);
    if (kind < 2.5 || kind > 8.5) {
      // Water: 0 clear, 1 brown with soil, 2 a small part of the water inside the ground
      vec2 p = vP, half_ = vSize;
      if (extra < 0.) { float t = clamp((-p.y + .1) / 1.1, 0., 1.); p.x /= 1. - .72 * t * -extra; }  // only while it hangs from a leaf
      else if (kind < 8.5) p.y = p.y > 0. ? p.y * (1. + .34 * extra) : p.y * (1. - .08 * extra);                      // falling: flat below, domed above
      if (kind > 8.5) {
        // Two droplets touching: a neck opens between them and pulls them into one. extra holds how far apart they are and how big the second is
        half_ /= 2.2; p = vP * 2.2; float far = floor(extra) / 100., R = fract(extra) * 2., d1 = length(p) - 1., d2 = length(p - vec2(far, 0.)) - R, k = .34 * R * smoothstep(1. + R + .05, 1. + R - .25, far) + 1e-3;
        float m = clamp(.5 + .5 * (d1 - d2) / k, 0., 1.), sd = mix(d1, d2, m) - k * m * (1. - m);
        vec2 way = normalize(mix(normalize(p + 1e-4), normalize(p - vec2(far, 0.) + 1e-4), m) + 1e-4); p = way * clamp(1. + sd / mix(1., R, m), 0., 1.2);
        float co = cos(vLook.x), si = sin(vLook.x); p = vec2(p.x * co - p.y * si, p.x * si + p.y * co);   // the light stays where it is while the pair turns
      }
      float r = length(p), px = 1.6 / (uPixel * min(half_.x, half_.y));
      float shape = 1. - smoothstep(1. - px, 1. + px, r); if (shape < .003) discard;
      r = min(r, .999); float z = sqrt(1. - r * r); vec3 n = vec3(p, z);
      // A drop is a lens: the scene appears inside it upside down and small
      vec2 bend = -p * (.10 + .34 * r * r) * vec2(1. / uAspect, 1.) * smoothstep(0., .05, half_.y) - p * half_ * vec2(1. / uAspect, 1.) * 1.4;
      float detail = clamp(4.6 - log2(half_.y * uPixel) * .5, .5, 5.);
      vec3 through = stage(vAt + bend, detail);
      float dark = smoothstep(.50, .97, r) * (.42 + .34 * smoothstep(.5, -.9, p.y));
      c = mix(through, vec3(.62, .82, .95), .16) * (1.12 - .80 * dark) ; c = mix(c, vec3(.22, .47, .66), dark * .46);
      c += vec3(.72, .86, .94) * .62 * smoothstep(.50, .90, r) * smoothstep(.05, 1., p.y) * (1. - smoothstep(.93, 1., r));          // light gathered low in the drop
      float spark = exp(-dot(p - vec2(-.34, -.46), p - vec2(-.34, -.46)) * 46.) * 1.25 + .6 * exp(-dot((p - vec2(.42, .52)) * vec2(1., 1.6), (p - vec2(.42, .52)) * vec2(1., 1.6)) * 34.);
      c += vec3(1.) * spark + vec3(1.15) * smoothstep(.865, .93, r) * (1. - smoothstep(.955, .985, r)) * smoothstep(.030, .045, half_.y);   // a large drop has a bright rim, so it stands out
      if (kind > 1.5 && kind < 2.5) {
        // A streak of brighter water, thin at both ends and fading behind
        float lead = clamp(vP.x * .5 + .5, 0., 1.), thin = vP.y / (.12 + .78 * sin(3.1416 * clamp(lead, .02, .98))); shape = smoothstep(1., .35, abs(thin)) * (.35 + .65 * smoothstep(0., .6, lead)) * smoothstep(1.04, .72, r);
        vec3 tone = extra > 1.5 ? vec3(.83, .71, .57) : extra > .5 ? vec3(.76, .89, .96) : vec3(.93, .985, 1.); c = mix(stage(vAt, 1.), tone, .74);   // pale underground, clear or brown on top c = mix(c, vec3(.30, .52, .64), .30 * smoothstep(.35, .95, abs(thin)));
      }
      else if (kind > .5 && kind < 1.5) c = mix(c, vec3(.56, .45, .34) * (.70 + .50 * z), .56) + vec3(1., .96, .90) * spark * .5;
      a *= shape;
    } else if (kind < 3.5) {
      // A sign for "back to the air": soft dots under a small arrowhead. Real vapour can't be seen
      vec2 p = vP * vSize / vSize.x; float head = abs(p.y + 2.2 - abs(p.x) * .95), m = (1. - smoothstep(.16, .36, head)) * (1. - smoothstep(.62, .86, abs(p.x)));
      for (int i = 0; i < 3; i++) m = max(m, (1. - .26 * float(i)) * (1. - smoothstep(.20, .42, length(p - vec2(0., -.9 + 1.25 * float(i))))));
      a *= smoothstep(.0, .22, m); c = mix(vec3(.05, .17, .25), vec3(1.), smoothstep(.40, .70, m));
    } else if (kind < 4.5) {
      // Ripple on thin water: a ring, lit on the far side and dark on the near side
      float r = length(vP), ring = exp(-pow((r - extra) * 11., 2.)) + .5 * exp(-pow((r - extra * .55) * 13., 2.));
      a *= ring * (1. - extra) * (1. - smoothstep(.95, 1.1, r)); c = mix(vec3(.30, .36, .40), vec3(.96, .985, 1.), smoothstep(.5, -.5, vP.y));
    } else if (kind < 5.5) {
      // The thin sheet thrown up when a drop bursts: flares outwards, with a beaded rim
      float y = (1. - vP.y) * .5, age = extra, wide = mix(.42, .92, y * y) , r = abs(vP.x) / wide; if (y < 0. || y > 1.1 || r > 1.12) discard;
      float turn = asin(clamp(vP.x / wide, -1., 1.)), top = .72 + .16 * sin(turn * 9. + 1.3) + .10 * sin(turn * 17. + age * 4.);
      float body = smoothstep(top + .02, top - .02, y) * smoothstep(1.06, .98, r), rim = exp(-pow((y - top) * 20., 2.)) * smoothstep(1.1, .96, r), side = pow(clamp(r, 0., 1.), 5.) * body;
      float folds = texture2D(uNoise, vec2(turn * .45 + 3., y * .5 - age * .3)).r;
      vec3 through = stage(vAt + vec2(vP.x * .04, (folds - .5) * .07), 2.), sky = stage(vec2(vAt.x, .12), 6.);
      float lit = clamp(side * .8 + rim + smoothstep(.58, .8, folds) * body * .6, 0., 1.);
      c = mix(through * .86, sky * .9 + .14, lit * .7); a *= clamp(body * (.32 + .3 * folds) + side * .5 + rim * .8, 0., 1.);
    } else if (kind < 6.5) {
      // One dash of a possible route
      float cap = length(vec2(max(abs(vP.x) * vSize.x - vSize.x + vSize.y, 0.), vP.y * vSize.y)) / vSize.y; a *= 1. - smoothstep(.72, 1.02, cap); c = mix(vec3(.10, .20, .27), vec3(.90, .97, 1.), 1. - smoothstep(.42, .66, cap));
    } else { a *= smoothstep(1.1, .2, length(vP)); c = vec3(.10, .065, .04); }   // wet shadow under a drop, and the small crater
    gl_FragColor = vec4(c * a, a);
  }
`;
