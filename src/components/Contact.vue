
<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'

interface SocialLink {
  label: string
  abbreviation: string
  href: string
}

withDefaults(
  defineProps<{
    email?: string
    year?: number
    socials?: SocialLink[]
  }>(),
  {
    email: 'martinus@blinkelys.com',
    year: 2026,
    socials: () => [
      {
        label: 'GitHub',
        abbreviation: 'GH',
        href: 'https://github.com/blinkelys',
      },
      {
        label: 'LinkedIn',
        abbreviation: 'IN',
        href: 'https://www.linkedin.com/in/martinus-tomren-slemmen-7244a1340/',
      },
      {
        label: 'Instagram',
        abbreviation: 'IG',
        href: 'https://www.instagram.com/aldrinokklys/',
      },
      {
        label: "Facebook",
        abbreviation: "FB",
        href: "https://www.facebook.com/aldrinokklys"
      }
    ],
  },
)
</script>

<template>
  <footer
    id="contact"
    class="flex min-h-[85svh] flex-col justify-between bg-[radial-gradient(ellipse_at_50%_100%,rgba(115,43,92,0.16),transparent_55%),#030204] px-[10vw] pb-[35px] pt-[75px] md:pt-[100px] max-md:px-[7vw]"
  >
    <div class="flex justify-between">
      <span class="font-mono text-[10px] tracking-[0.13em] text-[#d68b9c]">
        HAVE SOMETHING IN MIND?
      </span>

      <span class="font-mono text-[10px] tracking-[0.13em] text-white/40">
        END / 04
      </span>
    </div>

    <div class="my-[100px]">
      <h2
        class="mb-[35px] text-[clamp(58px,12vw,160px)] font-bold leading-[0.98] tracking-[-0.075em]"
      >
        LET'S<br />
        <span class="text-[#c783a5]">CONNECT.</span>
      </h2>

      <a
        :href="`mailto:${email}`"
        class="inline-flex w-fit items-center gap-[18px] border-b border-white/40 pb-[14px] font-mono text-[10px] tracking-[0.13em] transition-colors duration-200 hover:text-[#d68b9c]"
      >
        {{ email.toUpperCase() }}
        <ArrowUpRight :size="20" />
      </a>
    </div>

    <div
      class="mt-auto flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-[25px] font-mono text-[10px] tracking-[0.13em] text-white/45 max-md:gap-y-[25px] max-md:text-[9px]"
    >
      <div class="flex items-center gap-5 max-md:w-full">
        <a
          v-for="social in socials"
          :key="social.label"
          :href="social.href"
          :aria-label="social.label"
          target="_blank"
          rel="noopener noreferrer"
          class="transition-colors duration-200 hover:text-[#d68b9c]"
        >
          {{ social.abbreviation }}
        </a>
      </div>

      <span>© {{ year }} MARTINUS</span>

      <a
        href="#"
        class="flex items-center gap-2 transition-colors duration-200 hover:text-[#d68b9c]"
      >
        BACK TO TOP
        <ArrowUpRight :size="14" />
      </a>
    </div>
  </footer>
</template>
