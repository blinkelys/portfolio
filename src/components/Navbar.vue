<template>
    <nav
      class="fixed left-0 right-0 top-0 z-[100] flex items-center justify-end gap-[clamp(22px,4vw,55px)] bg-gradient-to-b from-[rgba(3,2,4,0.8)] via-[rgba(3,2,4,0.2)] to-transparent px-[5vw] py-8 font-mono text-[11px] font-medium tracking-[0.16em] text-white backdrop-blur-[5px] max-[760px]:justify-center max-[760px]:gap-[clamp(24px,7vw,40px)] max-[760px]:py-7 max-[760px]:text-[10px]"
    >
      <a
        href="#about"
        class="text-white transition-colors duration-300 hover:text-[#ffc5b4]"
      >
        ABOUT
      </a>

      <a
        href="#skills"
        class="text-white transition-colors duration-300 hover:text-[#ffc5b4]"
      >
        SKILLS
      </a>

      <a
        href="#contact"
        class="flex items-center gap-[7px] text-white transition-colors duration-300 hover:text-[#ffc5b4]"
      >
        CONTACT
        <ArrowUpRight :size="13" />
      </a>
    </nav>
</template>