
export const vertexShaderSource = `
attribute vec2 aPosition;

void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

export const fragmentShaderSource = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uAbsorption;

#define PI 3.14159265359

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;

  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p * frequency);
    frequency *= 2.05;
    amplitude *= 0.5;
  }

  return value;
}

float fbmWarped(vec2 p) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0)),
    fbm(p + vec2(5.2, 1.3))
  );

  vec2 r = vec2(
    fbm(p + 4.0 * q + vec2(1.7, 9.2)),
    fbm(p + 4.0 * q + vec2(8.3, 2.8))
  );

  return fbm(p + 4.0 * r);
}

float starField(vec2 p, float scale, float staticBias) {
  vec2 grid = p * scale;
  vec2 cell = floor(grid);
  vec2 local = fract(grid) - 0.5;

  float stars = 0.0;

  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 id = cell + offset;
      float random = hash21(id);

      vec2 starPosition =
        offset +
        vec2(hash21(id + 12.3), hash21(id + 45.6)) - 0.5;

      float distanceToStar = length(local - starPosition);
      float size = mix(0.004, 0.012, random);

      float star = 1.0 - smoothstep(size * 0.2, size, distanceToStar);

      float twinkle = mix(
        1.0,
        0.85 + 0.15 * sin(uTime * (0.7 + random) + random * 50.0),
        step(staticBias, random)
      );

      stars += star * twinkle * step(0.91, random);
    }
  }

  return stars;
}

float shootingStars(vec2 p) {
  float result = 0.0;

  for (int i = 0; i < 3; i++) {
    float id = float(i);
    float duration = 13.0 + id * 5.0;
    float cycle = mod(uTime + id * 7.3, duration);
    float active = step(8.0, cycle);

    float progress = clamp((cycle - 8.0) / 1.5, 0.0, 1.0);

    float startX = -1.45 + id * 1.05;
    float startY = 0.94 - id * 0.13;

    vec2 start = vec2(startX, startY);
    vec2 direction = normalize(vec2(1.0, -0.48));
    vec2 head = start + direction * progress * 2.0;
    vec2 relative = p - head;

    float along = dot(relative, direction);
    float across = abs(relative.x * direction.y - relative.y * direction.x);

    float trail = exp(-pow(across * 230.0, 2.0));
    trail *= exp(max(along, 0.0) * 10.0);
    trail *= step(-0.24, along);
    trail *= step(along, 0.008);

    float headGlow = exp(-length(relative) * 150.0);
    float visibility = active * (1.0 - smoothstep(1.25, 1.5, cycle - 8.0));

    result += (trail * 0.24 + headGlow * 0.7) * visibility;
  }

  return result;
}

float gerstnerWaves(vec2 pos, float time, out float foamHint) {
  float height = 0.0;
  foamHint = 0.0;

  {
    vec2 dir = normalize(vec2(1.0, 0.35));
    float freq = 1.65;
    float amp = 0.32;
    float phase = dot(dir, pos) * freq + time * 1.15;
    float s = sin(phase);

    height += amp * s;
    foamHint += amp * max(s, 0.0);
  }

  {
    vec2 dir = normalize(vec2(0.75, -0.55));
    float freq = 2.4;
    float amp = 0.20;
    float phase = dot(dir, pos) * freq + time * 1.45;
    float s = sin(phase);

    height += amp * s;
    foamHint += amp * max(s, 0.0) * 0.7;
  }

  {
    vec2 dir = normalize(vec2(-0.4, 0.85));
    float freq = 3.6;
    float amp = 0.13;
    float phase = dot(dir, pos) * freq + time * 1.75;
    float s = sin(phase);

    height += amp * s;
    foamHint += amp * max(s, 0.0) * 0.5;
  }

  {
    vec2 dir = normalize(vec2(0.9, 0.25));
    float freq = 5.5;
    float amp = 0.08;
    float phase = dot(dir, pos) * freq + time * 2.1;

    height += amp * sin(phase);
  }

  {
    vec2 dir = normalize(vec2(-0.6, 0.7));
    float freq = 8.2;
    float amp = 0.045;
    float phase = dot(dir, pos) * freq + time * 2.6;

    height += amp * sin(phase);
  }

  return height;
}

vec3 renderEnvironment(vec2 p) {
  float y = p.y;
  float horizon = 0.02;

  vec3 skyTop = vec3(0.88, 0.48, 0.36);
  vec3 skyUpper = vec3(0.94, 0.58, 0.43);
  vec3 skyMiddle = vec3(0.82, 0.30, 0.43);
  vec3 skyHorizon = vec3(0.72, 0.16, 0.40);

  float upperGradient = smoothstep(0.15, 0.95, y);

  vec3 sky = mix(skyHorizon, skyMiddle, smoothstep(-0.15, 0.35, y));
  sky = mix(sky, skyUpper, smoothstep(0.15, 0.65, y));
  sky = mix(sky, skyTop, upperGradient * 0.45);

  float atmosphere = exp(-pow((y - horizon) * 2.8, 2.0));
  sky += vec3(0.25, 0.08, 0.09) * atmosphere * 0.22;

  float stars = starField(p + vec2(0.0, uTime * 0.003), 32.0, 0.97);
  stars += starField(p + vec2(5.0, 2.0), 65.0, 0.93) * 0.25;

  float upperMask = smoothstep(horizon, 0.55, y);
  sky += vec3(0.8, 0.72, 0.68) * stars * upperMask * 0.55;

  float shooting = shootingStars(p);
  sky += vec3(1.0, 0.72, 0.57) * shooting * upperMask * 0.8;

  float oceanMask = 1.0 - smoothstep(horizon - 0.01, horizon + 0.015, y);
  float oceanY = max(horizon - y, 0.0);
  float depth = smoothstep(0.0, 1.4, oceanY);

  float waveTime = uTime * 0.55;
  vec2 wavePos = vec2(p.x * 2.2, oceanY * 2.8);

  float foamHint = 0.0;
  float gerstner = gerstnerWaves(wavePos, waveTime, foamHint);

  vec2 detailCoord = wavePos * 1.6 + vec2(0.0, waveTime * 0.35);
  float detail = (fbmWarped(detailCoord) - 0.5) * 0.28;

  float chop = (noise(wavePos * 9.0 + vec2(waveTime * 1.6, 0.0)) - 0.5) * 0.07;

  float surface = gerstner + detail * (0.45 + depth * 0.55) + chop;

  vec3 oceanDeep = vec3(0.035, 0.015, 0.09);
  vec3 oceanMid = vec3(0.09, 0.022, 0.145);
  vec3 oceanNear = vec3(0.175, 0.035, 0.18);

  vec3 ocean = mix(oceanDeep, oceanMid, smoothstep(0.0, 0.5, depth));
  ocean = mix(ocean, oceanNear, smoothstep(0.4, 1.15, depth) * 0.7);

  float reflection = exp(-abs(p.x) * 2.2) * exp(-oceanY * 2.1);
  float reflectionVariation = 0.4 + surface * 0.35 + noise(wavePos * 1.5) * 0.3;

  ocean += vec3(0.62, 0.12, 0.28) * reflection * reflectionVariation * 0.38;

  float crest = smoothstep(0.22, 0.55, surface);
  float crestBreak = smoothstep(0.3, 0.75, fbm(wavePos * 3.2 + uTime * 0.1));

  float foam = crest * crestBreak;
  foam *= smoothstep(0.0, 0.85, depth);
  foam *= 0.25 + depth * 0.75;

  float foamLines = smoothstep(
    0.65,
    0.95,
    sin(wavePos.x * 18.0 + surface * 12.0 - waveTime * 1.2) * 0.5
    + noise(wavePos * 5.5) * 0.5
  );

  ocean += vec3(0.48, 0.22, 0.42) * foam * (0.22 + foamLines * 0.35);

  float glint = smoothstep(
    0.62,
    0.95,
    sin(wavePos.x * 32.0 + waveTime * 0.9 + oceanY * 14.0 + surface * 8.0) * 0.5
    + noise(wavePos * 7.0) * 0.5
  );

  glint *= smoothstep(0.08, 0.9, depth);
  glint *= 0.15 + crest * 0.85;

  ocean += vec3(0.62, 0.28, 0.48) * glint * 0.16;

  float trough = smoothstep(0.0, -0.25, surface);
  ocean *= 1.0 - trough * 0.18 * depth;

  vec3 scene = mix(sky, ocean, oceanMask);

  float horizonGlow = exp(-abs(y - horizon) * 18.0);
  scene += vec3(0.42, 0.09, 0.18) * horizonGlow * 0.2;

  return scene;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float aspect = uResolution.x / uResolution.y;

  vec2 p = uv * 2.0 - 1.0;
  p.x *= aspect;

  float radius = length(p);
  float angle = atan(p.y, p.x);

  float absorption = clamp(uAbsorption, 0.0, 1.0);
  float collapse = pow(absorption, 1.15);

  float sceneScale = mix(1.0, 0.006, collapse);

  float twist = collapse * 22.0 * (1.0 - smoothstep(0.0, 1.8, radius));
  float lensing = collapse * 0.72 / (radius + 0.10);

  float upperWeight = smoothstep(-0.05, 0.6, p.y);

  float waveA = sin(angle * 3.0 + uTime * 0.55 + radius * 4.2);
  float waveB = sin(angle * 5.5 - uTime * 0.38 + radius * 7.0);
  float waveC = sin(angle * 8.0 + uTime * 0.72 + radius * 11.0);

  float oceanWarp =
    (waveA * 0.55 + waveB * 0.32 + waveC * 0.18) *
    collapse * upperWeight;

  float ringProtect = smoothstep(0.12, 0.30, radius);
  float warpStrength = mix(0.0, 1.0, ringProtect);

  float spiralWarp =
    collapse *
    (1.0 - smoothstep(0.0, 1.5, radius)) *
    (0.25 + 0.75 * smoothstep(0.05, 0.65, radius));

  float warpedAngle =
    angle +
    (twist + lensing * 0.22 + oceanWarp * 0.3 + spiralWarp * 4.0) *
    warpStrength;

  float sourceRadius = radius / max(sceneScale, 0.001);

  float radialDistortion =
    sin(warpedAngle * 2.0 + uTime * 0.25) * 0.065 +
    sin(warpedAngle * 4.5 - uTime * 0.4) * 0.038 +
    sin(warpedAngle * 7.0 + uTime * 0.55) * 0.022;

  sourceRadius +=
    radialDistortion *
    collapse *
    (0.55 + upperWeight * 0.9) *
    warpStrength;

  vec2 sourceP = vec2(cos(warpedAngle), sin(warpedAngle)) * sourceRadius;

  vec3 scene = renderEnvironment(sourceP);

  float compressionBoundary = sceneScale * 1.8;

  float environmentMask = 1.0 - smoothstep(
    compressionBoundary * 0.82,
    compressionBoundary,
    radius
  );

  float finalFade = 1.0 - smoothstep(0.82, 0.96, absorption);
  scene *= environmentMask * finalFade;

  float beamStart = 3.0;
  float beamDuration = 0.35;

  float beamProgress = clamp(
    (uTime - beamStart) / beamDuration,
    0.0,
    1.0
  );

  float beamExtent = (aspect + 0.2) * beamProgress;

  float beamHorizontal = 1.0 - smoothstep(
    beamExtent - 0.002,
    beamExtent + 0.002,
    abs(p.x)
  );

  float beamVertical = 1.0 - smoothstep(
    0.004,
    0.007,
    abs(p.y - 0.015)
  );

  float beamGradient = 1.0 - smoothstep(
    0.0,
    aspect + 0.2,
    abs(p.x)
  );

  float beam = beamHorizontal * beamVertical * beamGradient;

  float beamActive = smoothstep(
    beamStart,
    beamStart + 0.025,
    uTime
  );

  scene += vec3(1.0) * beam * beamActive;

  float orbRadius = 0.205;

  float eventHorizon = 1.0 - smoothstep(
    orbRadius - 0.002,
    orbRadius + 0.004,
    radius
  );

  float ringRadius = 0.24;

  float ringDistance = abs(radius - ringRadius);
  float ring = exp(-ringDistance * 48.0);
  ring *= 0.45 + absorption * 0.55;

  float outerGlow = exp(-abs(radius - 0.29) * 15.0);
  outerGlow *= 0.3 + absorption * 0.7;

  float innerGlow = exp(-abs(radius - 0.21) * 38.0);
  innerGlow *= absorption;

  vec3 brightOrange = vec3(1.0, 0.55, 0.22);
  vec3 warmPink = vec3(0.95, 0.30, 0.48);
  vec3 deepPurple = vec3(0.52, 0.18, 0.98);

  float orangeWeight = 0.55 + 0.45 * sin(angle * 2.0 + uTime * 0.15);
  float purpleWeight = 1.0 - orangeWeight * 0.7;

  vec3 ringColor = mix(brightOrange, warmPink, 0.35);
  ringColor = mix(ringColor, deepPurple, purpleWeight * 0.55);
  ringColor = mix(ringColor, brightOrange, orangeWeight * 0.4);

  float radialMix = smoothstep(0.20, 0.29, radius);
  ringColor = mix(ringColor, deepPurple, radialMix * 0.25);

  float ringNoise = noise(vec2(angle * 8.0, uTime * 0.25));
  ring *= 0.7 + ringNoise * 0.3;

  vec3 glow = ringColor * (
    ring * 0.95 +
    outerGlow * 0.22 +
    innerGlow * 0.55
  );

  float collapseFlash = exp(-pow((absorption - 0.91) * 18.0, 2.0));
  glow += ringColor * collapseFlash * outerGlow * 0.45;

  vec3 color = scene + glow;
  color = mix(color, vec3(0.001, 0.001, 0.003), eventHorizon);

  gl_FragColor = vec4(color, 1.0);
}
`
