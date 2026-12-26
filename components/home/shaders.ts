/**
 * The valley is two photographs, each split into a far picture and near trees, set at different distances.
 * Mist moves between those distances. All of it is weather in the air; none of it shows where water goes.
 * Colours stay in the pictures' own sRGB, so the scene matches the plain photographs it fades in over.
 */

const COMMON = /* glsl */ `
  precision highp float;
  uniform float uTime, uAspect, uLine;  // uLine: the ridge is above this height, the forest below
  uniform vec4 uRidge, uForest;       // far picture: across, down, zoom / near trees use the .w zoom
  uniform vec2 uRidgeNear, uForestNear;
  uniform float uRidgeAspect, uForestAspect;
  uniform sampler2D uRidgeBack, uForestBack;

  // Same rule as .plane in film.css: cover the screen, then travel "across/down" from edge to edge.
  vec2 plane(vec2 s, float shape, vec2 at, float zoom) {
    vec2 fit = uAspect > shape ? vec2(1., shape / uAspect) : vec2(uAspect / shape, 1.);
    vec2 view = fit / zoom;
    return at * (1. - view) + s * view;
  }
`;

export const quadVertex = /* glsl */ `
  varying vec2 vS;
  void main() { vS = vec2(uv.x, 1. - uv.y); gl_Position = vec4(position.xy, 0., 1.); }
`;

export const valleyFragment = /* glsl */ `
  ${COMMON}
  varying vec2 vS;
  uniform sampler2D uRidgeTree, uRidgeDepth, uForestTree, uForestDepth, uNoise;
  uniform vec2 uLean;                 // the camera leans with the pointer
  uniform float uLift, uPart, uRain, uRidgeCropX, uRidgeCropW;
  uniform vec2 uSun;                  // where the passing light is, and how strong

  const vec3 SHADE = vec3(.69, .735, .715), LIT = vec3(1., .975, .92);  // morning cloud: silver below, warm white above

  float bell(float x) { return exp(-x * x); }

  // Billows: noise bent by slower noise, so edges curl like mist rather than sliding like a picture.
  float billow(vec2 p, float t) {
    vec2 bend = texture2D(uNoise, p * .31 + vec2(t * .011, -t * .006)).rg - .5;
    float big = texture2D(uNoise, p * .62 + bend * .22 + vec2(t * .017, t * .003)).r;
    float small = texture2D(uNoise, p * 1.9 + bend * .45 + vec2(t * .031, -t * .009)).g;
    float wisp = texture2D(uNoise, p * 5.3 + bend * .8 + vec2(t * .05, t * .012)).r;
    return big * .7 + small * .23 + wisp * .07;
  }

  // One bank of mist: x = how much covers, y = how lit it is on the side facing the bright sky.
  vec2 bank(vec2 p, float t, float amount, float softness) {
    float n = billow(p, t);
    float towards = billow(p + vec2(-.05, -.075), t);
    return vec2(smoothstep(1. - amount, 1. - amount + softness, n), clamp(.5 + (n - towards) * 2.6, 0., 1.));
  }

  vec3 over(vec3 under, vec3 mist, float a) { return mix(under, mist, a); }

  // Real mist in the photograph, made to drift: two copies travel and cross-fade, so it never jumps.
  vec3 drifting(sampler2D pic, vec2 uv, vec2 speed, float where) {
    float a = fract(uTime * .045), b = fract(uTime * .045 + .5);
    vec2 bend = (texture2D(uNoise, uv * 1.4 + uTime * .006).rg - .5) * .022;
    vec2 v = (speed + bend) * where;
    return mix(texture2D(pic, uv - v * (a - .5)).rgb, texture2D(pic, uv - v * (b - .5)).rgb, abs(a * 2. - 1.));
  }

  vec3 ridge(vec2 s, vec2 air) {
    vec2 uv = plane(s, uRidgeAspect, uRidge.xy, uRidge.z);
    uv += uLean * .006 * (1. - texture2D(uRidgeDepth, uv).r);
    float x = uRidgeCropX + uv.x * uRidgeCropW;
    float line = uv.y + .27 * x - .4;                       // the mist line runs up the slope to the right
    vec3 c = drifting(uRidgeBack, uv, vec2(.05, -.012), smoothstep(.2, -.02, line));
    vec3 glow = textureLod(uRidgeBack, uv + vec2(0., -.06), 6.).rgb;

    // Weather keeps off the headline until its words have gone
    float words = smoothstep(.34, .46, s.y) * (1. - smoothstep(.12, .26, uLift));

    // Mist lying in the valley, behind the near trees
    vec2 m = bank(air * vec2(1., 1.5) + vec2(0., uLift * .4), uTime * 1.2, .52, .5);
    float lying = m.x * smoothstep(-.05, .16, line) * smoothstep(.75, .3, line);
    c = over(c, mix(glow * .9, glow * 1.08 + .05, m.y), lying * .5 * (1. - .8 * words));

    vec2 nuv = plane(s, uRidgeAspect, uRidgeNear, uRidge.w);
    float d = texture2D(uRidgeDepth, nuv).g;
    nuv += uLean * (.004 + .013 * d);
    float gust = texture2D(uNoise, vec2(nuv.x * .8 - uTime * .035, .3)).r - .5;
    nuv.x += (gust * .0032 + sin(uTime * 1.3 + nuv.x * 40. + nuv.y * 13.) * .00035) * smoothstep(1., .35, nuv.y);
    vec4 t = texture2D(uRidgeTree, nuv);
    // A break in the cloud passes over: leaves that catch light catch more of it
    float patchy = texture2D(uNoise, vec2(x * .5 - uTime * .008, uv.y * .5)).r;
    float sun = uSun.y * bell((s.x - uSun.x) / .3) * smoothstep(.25, .75, patchy + .12);
    sun *= smoothstep(1.02, .5, s.y);                        // the slope's foot stays in shade, behind the words
    sun *= 1. - .85 * words;
    float leaf = dot(t.rgb, vec3(.3, .6, .1));
    t.rgb += (t.rgb * vec3(.62, .52, .16) + leaf * leaf * vec3(.42, .34, .1)) * sun * (1. - leaf * .7);
    c += (1. - c) * sun * .12;
    c = c * (1. - t.a) + t.rgb;

    // Thin mist threading between the near trees, in front of the farther ones only
    vec2 k = bank(air * vec2(1.5, 2.6) + vec2(3.1, uLift * .9), uTime * 1.9, .5, .55);
    c = over(c, mix(glow * .86, glow * 1.04, k.y), k.x * .3 * t.a * smoothstep(.75, .42, d) * smoothstep(.95, .4, nuv.y) * (1. - .85 * words));
    return c;
  }

  vec3 forest(vec2 s, vec2 air) {
    vec2 uv = plane(s, uForestAspect, uForest.xy, uForest.z);
    float d = texture2D(uForestDepth, uv).r;
    uv += uLean * .014 * (d - .15);
    vec3 c = texture2D(uForestBack, uv).rgb;
    vec3 glow = textureLod(uForestBack, uv + vec2(.03, -.1), 6.).rgb;

    // Mist between trunks: the farther the trunk, the more it hides
    vec2 m = bank(air * vec2(.9, 1.3) + vec2(7., uLift * .5), uTime * 1.5, .6, .5);
    float far = smoothstep(.42, .04, d);
    c = over(c, mix(glow * .94, glow * 1.06 + .02, m.y), m.x * far * .55);

    // Soft shafts from the break in the canopy
    vec2 from = uv - vec2(.66, -.25);
    float ray = texture2D(uNoise, vec2(atan(from.x, from.y) * .85 + uTime * .004, .7)).r;
    float shaft = smoothstep(.52, .82, ray) * smoothstep(1.25, .25, length(from)) * (.35 + .65 * m.x);
    c += (1. - c) * vec3(1., .9, .66) * shaft * (.5 + .5 * uSun.y * bell((s.x - uSun.x) / .45)) * mix(.35, 1., far);

    vec2 nuv = plane(s, uForestAspect, uForestNear, uForest.w) + uLean * .026;
    float crown = smoothstep(.85, .2, nuv.y);
    nuv += vec2(sin(uTime * .9 + nuv.y * 7. + nuv.x * 5.), cos(uTime * 1.1 + nuv.x * 9.)) * vec2(.0011, .0006) * crown;
    vec4 t = texture2D(uForestTree, nuv);
    c = c * (1. - t.a) + t.rgb;

    vec2 k = bank(air * vec2(1.2, 2.1) + vec2(1.7, uLift), uTime * 2.1, .46, .6);
    c = over(c, mix(glow * .9, glow * 1.04, k.y), k.x * .3 * smoothstep(.35, .95, s.y));
    return c;
  }

  void main() {
    vec2 s = vS;
    vec2 air = (s - .5) * vec2(uAspect, 1.) * .9 + uLean * .03;
    vec3 c;

    // The layer of cloud we sink through. The ridge stays in sight above it while the forest opens below.
    if (uLine > 1.95) c = ridge(s, air);
    else if (uLine < -.95) c = forest(s, air);
    else {
      vec2 a = bank(air * vec2(.62, .8) + vec2(.4, uLift * .7), uTime * 2., .62, .75);
      vec2 b = bank(air * vec2(1.2, 1.6) + vec2(5.2, uLift * 1.5), uTime * 3., .58, .7);
      float below = s.y - uLine + (billow(air * .55 + vec2(2.3, uLift * .5), uTime * 1.6) - .5) * .9 + (s.x - .5) * .12;
      float turn = smoothstep(-.09, .09, below);
      c = turn <= 0. ? ridge(s, air) : turn >= 1. ? forest(s, air) : mix(ridge(s, air), forest(s, air), turn);
      float core = bell(below / .27), loose = bell(below / .5);
      float high = smoothstep(1.2, -.2, s.y + (s.x - .42) * .3);
      vec3 deep = mix(SHADE, LIT, clamp(high * .72 + (a.y - .5) * .55 + .05, 0., 1.));
      vec3 close = mix(SHADE * .94, LIT, clamp(high * .62 + (b.y - .5) * .6, 0., 1.));
      c = over(c, deep, clamp(core * 1.12 + (a.x - .45) * loose * .8, 0., 1.));
      c = over(c, close, b.x * loose * .5);
    }

    if (uPart > .001) {
      // The opening: mist lies over the lower left, then parts to both sides as the headline arrives
      vec2 p = bank(air * vec2(1.1, 1.7) + vec2(2. + uPart * .5, 0.), uTime * 3., .72, .55);
      float open = smoothstep(.0, .5, abs(s.x - .34) + .1 - (1. - uPart) * .95 + (p.x - .5) * .3);
      c = over(c, mix(SHADE, LIT, p.y), p.x * uPart * .8 * smoothstep(.2, .75, s.y));
    }

    // Rain too far away to see as drops: faint slanting curtains, only visible against the dark slope
    vec2 q = vec2((s.x - .5) * uAspect + s.y * .24, s.y);
    float sheet = texture2D(uNoise, vec2(q.x * 7., q.y * .3 - uTime * 1.3)).r * .6 + texture2D(uNoise, vec2(q.x * 15. + .4, q.y * .55 - uTime * 2.1)).g * .4;
    float squall = smoothstep(.35, .75, texture2D(uNoise, q * vec2(.35, .12) + vec2(-uTime * .02, .6)).g);
    float dark = 1. - smoothstep(.2, .62, c.g);
    c += vec3(.8, .78, .7) * smoothstep(.42, .8, sheet) * (.3 + squall) * dark * uRain * .1;

    c *= 1. - .1 * pow(length((s - vec2(.5, .46)) * vec2(1.05, 1.)), 2.6);
    gl_FragColor = vec4(c, 1.);
  }
`;

/**
 * Rain as falling drops seen by a camera: each is a short blur along its path, thinner and fainter with
 * distance, soft when it is nearer than the focus. A drop bends the scene and shows it upside down, so each
 * one takes its light from the blurred picture above it. No two share a size, speed or distance.
 */
export const rainVertex = /* glsl */ `
  ${COMMON}
  attribute vec4 seed;
  uniform float uRain, uPixel;        // uPixel: screen height in real pixels
  varying vec2 vAt; varying float vLight; varying vec2 vScreen;
  void main() {
    float z = 1.9 + pow(seed.z, 1.25) * 15.;
    float f = 1.35;                   // focal length in screen heights
    float drop = mix(.0007, .0019, seed.w * seed.w);
    float fall = mix(5.2, 8.8, seed.w);
    float gust = sin(uTime * .35 + z * .25) * .5 + sin(uTime * .83 + seed.x * 3.) * .25;
    vec2 v = vec2(1.9 + gust * 1.1 + (fract(seed.x * 57.) - .5) * .7, fall);
    vec2 room = vec2(uAspect, 1.) * z / f * 1.25;
    vec2 p = vec2(seed.x * room.x + v.x * uTime, seed.y * room.y + v.y * uTime);
    p = (fract(p / room) - .5) * room;
    vec2 head = p * f / z, tail = (p - v * mix(.008, .021, fract(seed.y * 37.))) * f / z;  // motion blur
    vec2 along = normalize(head - tail), side = vec2(-along.y, along.x);
    float thin = drop * f / z;
    float soft = abs(1. / z - 1. / 5.) * .0125 + .8 / uPixel;     // out-of-focus spread
    float wide = thin * .5 + soft;
    vec2 at = mix(tail - along * soft, head + along * soft, uv.y) + side * (uv.x * 2. - 1.) * wide;
    vAt = uv * 2. - 1.;
    vScreen = vec2(at.x / uAspect + .5, at.y + .5);
    vLight = clamp(thin / wide, 0., 1.) * step(fract(seed.x * 91.7 + seed.y * 13.1), uRain) * smoothstep(16.8, 11., z) * mix(.45, 1.15, fract(seed.w * 23.));
    gl_Position = vec4(at.x / uAspect * 2., -at.y * 2., 0., 1.);
  }
`;

export const rainFragment = /* glsl */ `
  ${COMMON}
  varying vec2 vAt; varying float vLight; varying vec2 vScreen;
  void main() {
    vec2 above = vec2(vScreen.x, max(.04, (1. - vScreen.y) * .55));
    vec3 bent = vScreen.y < uLine
      ? textureLod(uRidgeBack, plane(above, uRidgeAspect, uRidge.xy, uRidge.z), 5.).rgb
      : textureLod(uForestBack, plane(above, uForestAspect, uForest.xy, uForest.z), 5.).rgb;
    float across = exp(-vAt.x * vAt.x * 4.5), along = smoothstep(1., .35, abs(vAt.y));
    // Light added more than it hides: a drop shows against dark trees and almost vanishes against bright cloud
    float a = across * along * vLight * .62;
    gl_FragColor = vec4((bent * .75 + .16) * a, a * .55);
  }
`;
