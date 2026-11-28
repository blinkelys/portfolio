
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ArrowUpRight } from 'lucide-vue-next'

const canvas = ref<HTMLCanvasElement | null>(null)
const hero = ref<HTMLElement | null>(null)

const animationProgress = ref(0)

const ANIMATION_DURATION = 3

const titleReveal = computed(() => {
  const start = 0.3
  const end = 0.85

  const value = Math.min(
    1,
    Math.max(0, (animationProgress.value - start) / (end - start)),
  )

  return 1 - Math.pow(1 - value, 3)
})

const titleOpacity = computed(() => {
  const value = Math.min(
    1,
    Math.max(0, (animationProgress.value - 0.3) / 0.2),
  )

  return value * value * (3 - 2 * value)
})

const heroStyle = computed(() => ({
  '--title-opacity': titleOpacity.value.toFixed(3),
  '--title-y': `${(1 - titleReveal.value) * 100}vh`,
  '--title-scale': (0.9 + titleReveal.value * 0.1).toFixed(3),
}))

let animationFrame = 0
let gl: WebGLRenderingContext | null = null
let program: WebGLProgram | null = null

let absorptionLocation: WebGLUniformLocation | null = null
let timeLocation: WebGLUniformLocation | null = null
let resolutionLocation: WebGLUniformLocation | null = null

let animationTime = 0
let lastFrameTime = 0
let isVisible = false
let observer: IntersectionObserver | null = null

const vertexShaderSource = `
attribute vec2 aPosition;

void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`

const fragmentShaderSource = `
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

  // One continuous beam expanding from the eclipse.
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

  // Enlarged eclipse and accretion ring.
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

function compileShader(
  context: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = context.createShader(type)

  if (!shader) {
    throw new Error('Unable to create WebGL shader.')
  }

  context.shaderSource(shader, source)
  context.compileShader(shader)

  if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
    const error = context.getShaderInfoLog(shader)
    context.deleteShader(shader)
    throw new Error(`Shader compilation failed: ${error}`)
  }

  return shader
}

function createProgram(context: WebGLRenderingContext): WebGLProgram {
  const vertexShader = compileShader(
    context,
    context.VERTEX_SHADER,
    vertexShaderSource,
  )

  const fragmentShader = compileShader(
    context,
    context.FRAGMENT_SHADER,
    fragmentShaderSource,
  )

  const shaderProgram = context.createProgram()

  if (!shaderProgram) {
    throw new Error('Unable to create WebGL program.')
  }

  context.attachShader(shaderProgram, vertexShader)
  context.attachShader(shaderProgram, fragmentShader)
  context.linkProgram(shaderProgram)

  context.deleteShader(vertexShader)
  context.deleteShader(fragmentShader)

  if (!context.getProgramParameter(shaderProgram, context.LINK_STATUS)) {
    const error = context.getProgramInfoLog(shaderProgram)
    context.deleteProgram(shaderProgram)
    throw new Error(`Program linking failed: ${error}`)
  }

  return shaderProgram
}

function resizeCanvas() {
  if (!canvas.value || !gl) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  const width = Math.floor(canvas.value.clientWidth * dpr)
  const height = Math.floor(canvas.value.clientHeight * dpr)

  if (canvas.value.width !== width || canvas.value.height !== height) {
    canvas.value.width = width
    canvas.value.height = height
  }

  gl.viewport(0, 0, width, height)
}

function render(timestamp: number) {
  if (!gl || !program || !isVisible) return

  if (lastFrameTime === 0) {
    lastFrameTime = timestamp
  }

  const delta = Math.min((timestamp - lastFrameTime) / 1000, 0.05)
  lastFrameTime = timestamp

  animationTime += delta

  const linearProgress = Math.min(1, animationTime / ANIMATION_DURATION)
  const easedProgress = 1 - Math.pow(1 - linearProgress, 3)

  animationProgress.value = easedProgress

  gl.useProgram(program)

  gl.uniform2f(
    resolutionLocation,
    canvas.value?.width ?? 1,
    canvas.value?.height ?? 1,
  )

  gl.uniform1f(timeLocation, animationTime)
  gl.uniform1f(absorptionLocation, easedProgress)

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  animationFrame = requestAnimationFrame(render)
}

function startAnimation() {
  if (!gl || !program || !isVisible || animationFrame) return

  lastFrameTime = 0
  animationFrame = requestAnimationFrame(render)
}

function stopAnimation() {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame)
    animationFrame = 0
  }

  lastFrameTime = 0
}

function handleVisibilityChange(visible: boolean) {
  isVisible = visible

  if (visible) {
    startAnimation()
  } else {
    stopAnimation()
  }
}

function initializeWebGL() {
  if (!canvas.value) return

  gl = canvas.value.getContext('webgl', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })

  if (!gl) {
    console.error('WebGL is not supported by this browser.')
    return
  }

  try {
    program = createProgram(gl)

    const vertices = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ])

    const buffer = gl.createBuffer()

    if (!buffer) {
      throw new Error('Unable to create WebGL buffer.')
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)

    gl.useProgram(program)

    const positionLocation = gl.getAttribLocation(program, 'aPosition')

    gl.enableVertexAttribArray(positionLocation)

    gl.vertexAttribPointer(
      positionLocation,
      2,
      gl.FLOAT,
      false,
      0,
      0,
    )

    absorptionLocation = gl.getUniformLocation(program, 'uAbsorption')
    timeLocation = gl.getUniformLocation(program, 'uTime')
    resolutionLocation = gl.getUniformLocation(program, 'uResolution')

    resizeCanvas()

    if (isVisible) {
      startAnimation()
    }
  } catch (error) {
    console.error('WebGL initialization failed:', error)
  }
}

function handleResize() {
  resizeCanvas()
}

onMounted(() => {
  initializeWebGL()

  window.addEventListener('resize', handleResize)

  if (hero.value) {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]

        if (entry) {
          handleVisibilityChange(entry.isIntersecting)
        }
      },
      {
        threshold: 0,
      },
    )

    observer.observe(hero.value)
  }
})

onUnmounted(() => {
  stopAnimation()

  observer?.disconnect()

  window.removeEventListener('resize', handleResize)

  if (gl && program) {
    gl.deleteProgram(program)
  }
})
</script>

<template>
  <main>
    <section
      ref="hero"
      class="hero"
      :style="heroStyle"
    >
      <div class="hero-sticky">
        <canvas
          ref="canvas"
          class="eclipse-canvas"
        />

        <nav class="hero-navigation">
          <a href="#about">ABOUT</a>
          <a href="#skills">SKILLS</a>
          <a href="#contact">
            CONTACT <ArrowUpRight :size="13" />
          </a>
        </nav>

        <div
          class="hero-title"
          aria-label="Martinus — Software Development, Live Production, Creative Technology"
        >
          <h1>Martinus</h1>

          <div class="hero-subpoints">
            <span>Software Development</span>
            <span>Live Production</span>
            <span>Creative Technology</span>
          </div>
        </div>
      </div>
    </section>

    <section id="about" class="content-section about-section">
      <div class="section-index">
        <span>01</span>
        <span>ABOUT</span>
      </div>

      <div class="about-grid">
        <div class="section-image">
          <img
            src="https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85"
            alt="Atmospheric night sky"
            loading="lazy"
          />
        </div>

        <div class="section-copy">
          <span class="eyebrow">A LITTLE ABOUT ME</span>

          <h2>
            CURIOUS BY<br />
            <span>NATURE.</span>
          </h2>

          <p>
            I'm Martinus. I work across software development,
            live production and creative technology.
          </p>

          <p>
            I enjoy building systems, solving complex problems
            and turning ambitious ideas into something real.
          </p>

          <a href="#contact" class="text-link">
            GET IN TOUCH
            <ArrowUpRight :size="16" />
          </a>
        </div>
      </div>
    </section>

    <section id="skills" class="content-section work-section">
      <div class="section-index">
        <span>02</span>
        <span>LIVE PRODUCTION</span>
      </div>

      <div class="work-grid">
        <div class="section-copy">
          <span class="eyebrow">LIGHTING / SYSTEMS / EVENTS</span>

          <h2>
            CREATING<br />
            <span>ATMOSPHERE.</span>
          </h2>

          <p>
            From lighting design to technical production,
            I work with the technology and people that bring
            live experiences to life.
          </p>

          <p>
            Every detail matters. Every show is an opportunity
            to create something memorable.
          </p>
        </div>

        <div class="section-image">
          <img
            src="https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1200&q=85"
            alt="Live concert production"
            loading="lazy"
          />
        </div>
      </div>
    </section>

    <section class="content-section work-section">
      <div class="section-index">
        <span>03</span>
        <span>DEVELOPMENT</span>
      </div>

      <div class="about-grid">
        <div class="section-image">
          <img
            src="https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=85"
            alt="Code on a computer screen"
            loading="lazy"
          />
        </div>

        <div class="section-copy">
          <span class="eyebrow">SOFTWARE / ENGINEERING</span>

          <h2>
            BUILDING<br />
            <span>SYSTEMS.</span>
          </h2>

          <p>
            I develop applications, infrastructure and tools
            designed to solve real problems.
          </p>

          <p>
            My work focuses on modern web technologies,
            backend architecture and self-hosted systems.
          </p>

          <a
            href="https://github.com/"
            target="_blank"
            rel="noopener noreferrer"
            class="text-link"
          >
            VIEW GITHUB
            <ArrowUpRight :size="16" />
          </a>
        </div>
      </div>
    </section>

    <section class="content-section work-section">
      <div class="section-index">
        <span>04</span>
        <span>CREATIVE WORK</span>
      </div>

      <div class="work-grid">
        <div class="section-copy">
          <span class="eyebrow">VISUALS / DESIGN / IDEAS</span>

          <h2>
            ALWAYS<br />
            <span>EXPLORING.</span>
          </h2>

          <p>
            Technology and creativity are not separate worlds.
            I enjoy experimenting with the space between them.
          </p>

          <p>
            Whether it's visual design, photography or
            interactive experiences, I'm always looking
            for something new to create.
          </p>
        </div>

        <div class="section-image">
          <img
            src="https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=85"
            alt="Creative lighting installation"
            loading="lazy"
          />
        </div>
      </div>
    </section>

    <section id="contact" class="contact-section">
      <div class="contact-top">
        <span class="eyebrow">HAVE SOMETHING IN MIND?</span>
        <span class="contact-index">END / 04</span>
      </div>

      <h2>
        LET'S MAKE<br />
        <span>SOMETHING.</span>
      </h2>

      <a
        href="mailto:martinus@blinkelys.com"
        class="contact-link"
      >
        MARTINUS@BLINKELYS.COM
        <ArrowUpRight :size="20" />
      </a>

      <div class="contact-footer">
        <div class="social-links">
          <a
            href="https://github.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
          >
            <span>GH</span>
          </a>

          <a
            href="https://linkedin.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
          >
            <span>IN</span>
          </a>

          <a
            href="https://instagram.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
          >
            <span>IG</span>
          </a>
        </div>

        <span>© 2026 MARTINUS</span>

        <a href="#" class="back-to-top">
          BACK TO TOP
          <ArrowUpRight :size="14" />
        </a>
      </div>
    </section>
  </main>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@300;400;500;600;700;800&display=swap');

:root {
  font-family: 'Manrope', sans-serif;
  color: #f5f1f7;
  background: #030204;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  scroll-behavior: smooth;
}

* {
  box-sizing: border-box;
}

html {
  background: #030204;
  scroll-behavior: smooth;
}

body {
  margin: 0;
  min-width: 320px;
  background: #030204;
}

a {
  color: inherit;
  text-decoration: none;
}

button,
a {
  -webkit-tap-highlight-color: transparent;
}

.hero {
  position: relative;
  width: 100%;
  height: 100svh;
  min-height: 560px;
  background: #030204;
  isolation: isolate;
}

.hero-sticky {
  position: relative;
  width: 100%;
  height: 100svh;
  min-height: 560px;
  overflow: hidden;
  background: #030204;
}

.eclipse-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.hero-navigation {
  position: fixed;
  z-index: 100;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: clamp(22px, 4vw, 55px);
  padding: 32px 5vw;
  font-family: 'DM Mono', monospace;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.16em;
  color: #fff;
  background: linear-gradient(
    to bottom,
    rgba(3, 2, 4, 0.8),
    rgba(3, 2, 4, 0.2),
    transparent
  );
  backdrop-filter: blur(5px);
  -webkit-backdrop-filter: blur(5px);
}

.hero-navigation a {
  display: flex;
  align-items: center;
  gap: 7px;
  color: rgba(255, 255, 255, 0.98);
  text-shadow: 0 1px 12px rgba(0, 0, 0, 0.9);
  transition: color 0.25s ease;
}

.hero-navigation a:hover {
  color: #ffc5b4;
}

.hero-title {
  position: absolute;
  z-index: 2;
  top: 50%;
  right: 24px;
  left: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  opacity: var(--title-opacity, 0);
  transform: translate3d(
    0,
    calc(-50% + var(--title-y, 100vh)),
    0
  ) scale(var(--title-scale, 0.9));
  transform-origin: center center;
  background: transparent;
  pointer-events: none;
  will-change: opacity, transform;
}

.hero-title h1 {
  margin: 0;
  font-size: clamp(64px, 11vw, 148px);
  line-height: 0.9;
  font-weight: 500;
  letter-spacing: -0.085em;
  color: #fff;
  text-shadow:
    0 4px 36px rgba(0, 0, 0, 0.5),
    0 0 70px rgba(0, 0, 0, 0.3);
}

.hero-subpoints {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px 30px;
  margin-top: 28px;
  color: rgba(255, 255, 255, 0.95);
  font-family: 'DM Mono', monospace;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.6;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  text-shadow:
    0 1px 8px rgba(0, 0, 0, 0.95),
    0 0 24px rgba(0, 0, 0, 0.8);
}

.hero-subpoints span + span::before {
  content: '/';
  margin-right: 30px;
  color: #f4a8ba;
}

.content-section {
  position: relative;
  padding: 150px 10vw;
  background: #050407;
}

.section-index {
  display: flex;
  justify-content: space-between;
  padding-bottom: 24px;
  margin-bottom: 65px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
  color: rgba(255, 255, 255, 0.4);
}

.about-grid,
.work-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 9vw;
  max-width: 1400px;
  margin: 0 auto;
}

.section-image {
  width: 100%;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: #100c16;
}

.section-image img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  filter: saturate(0.75) brightness(0.8);
  transition:
    transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1),
    filter 0.8s ease;
}

.section-image:hover img {
  transform: scale(1.035);
  filter: saturate(1) brightness(0.95);
}

.section-copy {
  max-width: 510px;
}

.eyebrow {
  display: block;
  color: #d68b9c;
  margin-bottom: 18px;
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
}

.section-copy h2,
.contact-section h2 {
  margin: 0 0 30px;
  font-size: clamp(42px, 6vw, 80px);
  line-height: 0.98;
  font-weight: 700;
  letter-spacing: -0.075em;
}

.section-copy h2 span,
.contact-section h2 span {
  color: #c783a5;
}

.section-copy p {
  max-width: 420px;
  color: rgba(255, 255, 255, 0.55);
  font-size: 14px;
  line-height: 1.9;
  margin: 0 0 18px;
}

.text-link {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.3);
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
  transition: color 0.2s ease;
}

.text-link:hover,
.back-to-top:hover {
  color: #d68b9c;
}

.work-section {
  padding-top: 100px;
}

.contact-section {
  min-height: 85svh;
  padding: 100px 10vw 35px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background:
    radial-gradient(
      ellipse at 50% 100%,
      rgba(115, 43, 92, 0.16),
      transparent 55%
    ),
    #030204;
}

.contact-top {
  display: flex;
  justify-content: space-between;
}

.contact-index {
  color: rgba(255, 255, 255, 0.4);
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
}

.contact-section h2 {
  font-size: clamp(65px, 12vw, 160px);
  margin: 100px 0 35px;
}

.contact-link {
  display: inline-flex;
  align-items: center;
  gap: 18px;
  width: fit-content;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.4);
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
  transition: color 0.2s ease;
}

.contact-link:hover {
  color: #d68b9c;
}

.contact-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-top: 100px;
  padding-top: 25px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.45);
  font-family: 'DM Mono', monospace;
  font-size: 10px;
  letter-spacing: 0.13em;
}

.social-links {
  display: flex;
  align-items: center;
  gap: 20px;
}

.social-links a {
  display: flex;
  transition: color 0.2s ease;
}

.social-links a:hover {
  color: #d68b9c;
}

.back-to-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 760px) {
  .hero-navigation {
    justify-content: center;
    gap: clamp(24px, 7vw, 40px);
    padding: 28px 5vw;
    font-size: 10px;
  }

  .hero-title {
    top: 50%;
  }

  .hero-title h1 {
    font-size: clamp(64px, 17vw, 104px);
  }

  .hero-subpoints {
    gap: 8px 14px;
    max-width: 340px;
    margin-top: 20px;
    font-size: 9px;
    letter-spacing: 0.1em;
  }

  .hero-subpoints span + span::before {
    margin-right: 14px;
  }

  .content-section {
    padding: 100px 7vw;
  }

  .section-index {
    margin-bottom: 40px;
  }

  .about-grid,
  .work-grid {
    grid-template-columns: 1fr;
    gap: 45px;
  }

  .work-grid .section-copy {
    order: 2;
  }

  .work-grid .section-image {
    order: 1;
  }

  .section-copy {
    max-width: 100%;
  }

  .section-copy h2 {
    font-size: clamp(44px, 12vw, 70px);
  }

  .section-image {
    aspect-ratio: 5 / 4;
  }

  .contact-section {
    padding: 75px 7vw 25px;
  }

  .contact-section h2 {
    font-size: clamp(58px, 14vw, 100px);
    margin: 100px 0 30px;
  }

  .contact-footer {
    flex-wrap: wrap;
    row-gap: 25px;
    font-size: 9px;
  }

  .social-links {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  .hero-title {
    opacity: 1;
    transform: translate3d(0, -50%, 0);
  }

  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
  }
}
</style>
