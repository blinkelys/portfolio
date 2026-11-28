
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ArrowDown } from 'lucide-vue-next'
import {
  fragmentShaderSource,
  vertexShaderSource,
} from '../shaders/eclipse'

const canvas = ref<HTMLCanvasElement | null>(null)
const hero = ref<HTMLElement | null>(null)
const animationProgress = ref(0)

const ANIMATION_DURATION = 3

const titleReveal = computed(() => {
  const start = 0.9
  const end = 1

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

const showArrow = computed(() => animationProgress.value >= 1)

const heroStyle = computed(() => ({
  '--title-opacity': titleOpacity.value.toFixed(3),
  '--title-y': `${(1 - titleReveal.value) * 100}vh`,
  '--title-scale': (0.9 + titleReveal.value * 0.1).toFixed(3),
}))

let animationFrame = 0
let gl: WebGLRenderingContext | null = null
let program: WebGLProgram | null = null
let vertexBuffer: WebGLBuffer | null = null

let absorptionLocation: WebGLUniformLocation | null = null
let timeLocation: WebGLUniformLocation | null = null
let resolutionLocation: WebGLUniformLocation | null = null

let animationTime = 0
let lastFrameTime = 0
let isVisible = false
let observer: IntersectionObserver | null = null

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
    context.deleteShader(vertexShader)
    context.deleteShader(fragmentShader)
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

    vertexBuffer = gl.createBuffer()

    if (!vertexBuffer) {
      throw new Error('Unable to create WebGL buffer.')
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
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
      { threshold: 0 },
    )

    observer.observe(hero.value)
  }
})

onUnmounted(() => {
  stopAnimation()
  observer?.disconnect()

  window.removeEventListener('resize', handleResize)

  if (gl) {
    if (program) gl.deleteProgram(program)
    if (vertexBuffer) gl.deleteBuffer(vertexBuffer)

    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
})
</script>

<template>
  <section
    ref="hero"
    :style="heroStyle"
    class="relative isolate h-svh min-h-[560px] w-full overflow-hidden bg-[#030204]"
  >
    <canvas
      ref="canvas"
      class="absolute inset-0 block h-full w-full"
    />



    <div
      class="pointer-events-none absolute left-6 right-6 top-1/2 z-10 flex -translate-y-1/2 flex-col items-center py-8 text-center will-change-[opacity,transform]"
      :style="{
        opacity: 'var(--title-opacity, 0)',
        transform: `translate3d(0, calc(-50% + var(--title-y, 100vh)), 0) scale(var(--title-scale, 0.9))`,
      }"
      aria-label="Martinus — Software Development, Live Production, Creative Technology"
    >
      <h1
        class="m-0 text-[clamp(64px,11vw,148px)] font-medium leading-[0.9] text-white [text-shadow:0_4px_36px_rgba(0,0,0,0.5),0_0_70px_rgba(0,0,0,0.3)] max-[760px]:text-[clamp(64px,17vw,104px)]"
      >
        Martinus
      </h1>

      <div
        class="mt-7 flex flex-wrap items-center justify-center gap-x-[30px] gap-y-3 font-mono text-[11px] font-medium uppercase leading-relaxed tracking-[0.15em] text-white/95 [text-shadow:0_1px_8px_rgba(0,0,0,0.95),0_0_24px_rgba(0,0,0,0.8)] max-[760px]:mt-5 max-[760px]:max-w-[340px] max-[760px]:gap-x-[14px] max-[760px]:gap-y-2 max-[760px]:text-[9px] max-[760px]:tracking-[0.1em]"
      >
        <span>Software Development</span>

        <span class="before:mr-[30px] before:text-[#f4a8ba] before:content-['/'] max-[760px]:before:mr-[14px]">
          Live Production
        </span>

        <span class="before:mr-[30px] before:text-[#f4a8ba] before:content-['/'] max-[760px]:before:mr-[14px]">
          Creative Technology
        </span>
      </div>
    </div>

    <a
      href="#about"
      aria-label="Scroll down to About"
      :class="[
        'absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-3 text-white/70 transition-all duration-1000 ease-out hover:text-white',
        showArrow
          ? 'translate-y-0 opacity-100 delay-300'
          : 'translate-y-4 opacity-0 pointer-events-none',
      ]"
    >
      <span class="font-mono text-[9px] tracking-[0.2em]">
        SCROLL TO EXPLORE
      </span>

      <ArrowDown
        :size="20"
        :stroke-width="1.5"
        class="animate-bounce"
      />
    </a>
  </section>
</template>
