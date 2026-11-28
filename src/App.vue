
<script setup lang="ts">
import EclipseHero from './components/Hero.vue'
import PortfolioSection from './components/Content.vue'
import ContactSection from './components/Contact.vue'
import Navbar from './components/Navbar.vue';

import aboutImage from "./assets/about.webp";
import productionImage from "./assets/1.webp";
import photographyImage from "./assets/3.webp";
</script>

<template>
  <Navbar />
  <main class="min-h-screen bg-[#030204] text-[#f5f1f7]">
    <EclipseHero />

    <PortfolioSection
      id="about"
      index="01"
      category="ABOUT"
      eyebrow="A LITTLE ABOUT ME"
      title-first="ALWAYS IN"
      title-second="PERSUIT."
      :image="aboutImage"
      image-alt="Concert image"
      image-side="left"
      :paragraphs="[
        `I'm Martinus. My name is Norwegian and hard to pronounce, so call me Martin. I own a full scale production company in central Norway and provide professional services across the world..`,
        `In addition I do software engineering and for example build all the systems that my company uses internally.`,
      ]"
    />

    <PortfolioSection
      id="skills"
      index="02"
      category="LIVE PRODUCTION"
      eyebrow="LIGHTING / SYSTEMS / EVENTS"
      title-first="PUSHING THE"
      title-second="LIMITS."
      :image="productionImage"
      image-alt="Live concert production"
      image-side="right"
      :paragraphs="[
        `Live production has been a part of my life since I was a kid. I've always been fascinated by all the moving parts of a show, and I found out early on that this was what I wanted to do.`,
        `I always strive to create the best possible solutions, creative designs and push the limits of what is possible within the constraints I am given.`,
      ]"
      :link="{
        label: 'blinkelys.com',
        href: 'https://blinkelys.com',
        external: true,
      }"
    />

    <PortfolioSection
      index="03"
      category="DEVELOPMENT"
      eyebrow="SOFTWARE / ENGINEERING"
      title-first="BUILDING"
      title-second="SYSTEMS."
      image="https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=85"
      image-alt="Code on a computer screen"
      image-side="left"
      :paragraphs="[
       `I develop applications, infrastructure and tools designed to solve real problems. My work focuses on modern web technologies, backend architecture and self-hosted systems.`,
        `My main focus is building tools for the production industry. I have built warehouse systems, CRM´s, packing tools and more.`,
      ]"
      :link="{
        label: 'VIEW GITHUB',
        href: 'https://github.com/blinkelys',
        external: true,
      }"
    />

    <PortfolioSection
      index="04"
      category="CREATIVE WORK"
      eyebrow="VISUALS / DESIGN / IDEAS"
      title-first="ALWAYS"
      title-second="EXPLORING."
      :image="photographyImage"
      image-alt="Creative lighting installation"
      image-side="right"
      :paragraphs="[
        `Technology is only one part of my life. I enjoy exploring new hobbies and discovering more about myself and the world.`,
        `Something I´ve recently picked up is photography. I see the world trough my own lense, and photography has helped share my vision.`,
      ]"
    />

    <ContactSection
      email="martinus@blinkelys.com"
      :year="2026"
    />
  </main>
</template>
