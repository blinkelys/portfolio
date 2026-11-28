
<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight } from 'lucide-vue-next'

interface Props {
  id?: string
  index: string
  category: string
  eyebrow: string
  titleFirst: string
  titleSecond: string
  paragraphs: string[]
  image: string
  imageAlt: string
  imageSide?: 'left' | 'right'
  link?: {
    label: string
    href: string
    external?: boolean
  }
}

const props = withDefaults(defineProps<Props>(), {
  imageSide: 'left',
})

const imageOrder = computed(() =>
  props.imageSide === 'left'
    ? 'md:order-1'
    : 'md:order-2',
)

const copyOrder = computed(() =>
  props.imageSide === 'left'
    ? 'md:order-2'
    : 'md:order-1',
)
</script>

<template>
  <section
    :id="id"
    class="relative bg-[#050407] px-[10vw] py-[100px] md:py-[150px] max-md:px-[7vw]"
  >
    <div
      class="mb-10 flex justify-between border-b border-white/10 pb-6 font-mono text-[10px] tracking-[0.13em] text-white/40 md:mb-[65px]"
    >
      <span>{{ index }}</span>
      <span>{{ category }}</span>
    </div>

    <div
      class="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-[45px] md:grid-cols-2 md:gap-[9vw]"
    >
      <div
        :class="[
          'aspect-[5/4] w-full overflow-hidden bg-[#100c16] md:aspect-[4/5]',
          imageOrder,
        ]"
      >
        <img
          :src="image"
          :alt="imageAlt"
          loading="lazy"
          class="block h-full w-full object-cover brightness-80 saturate-[0.75] transition-[transform,filter] duration-[800ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] hover:scale-[1.035] hover:brightness-[0.95] hover:saturate-100"
        />
      </div>

      <div
        :class="[
          'max-w-[510px] max-md:max-w-full',
          copyOrder,
        ]"
      >
        <span
          class="mb-[18px] block font-mono text-[10px] tracking-[0.13em] text-[#d68b9c]"
        >
          {{ eyebrow }}
        </span>

        <h2
          class="mb-[30px] text-[clamp(44px,6vw,80px)] font-bold leading-[0.98] tracking-[-0.075em]"
        >
          {{ titleFirst }}<br />
          <span class="text-[#c783a5]">{{ titleSecond }}</span>
        </h2>

        <p
          v-for="(paragraph, paragraphIndex) in paragraphs"
          :key="paragraphIndex"
          class="mb-[18px] max-w-[420px] text-sm leading-[1.9] text-white/55"
        >
          {{ paragraph }}
        </p>

        <a
          v-if="link"
          :href="link.href"
          :target="link.external ? '_blank' : undefined"
          :rel="link.external ? 'noopener noreferrer' : undefined"
          class="mt-6 inline-flex items-center gap-3 border-b border-white/30 pb-[10px] font-mono text-[10px] tracking-[0.13em] transition-colors duration-200 hover:text-[#d68b9c]"
        >
          {{ link.label }}
          <ArrowUpRight :size="16" />
        </a>
      </div>
    </div>
  </section>
</template>
