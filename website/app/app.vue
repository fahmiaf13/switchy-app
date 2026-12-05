<script setup lang="ts">
import type { TextKey } from "~/composables/useLang";
import { REPO_URL, RELEASES_URL } from "~/composables/useRelease";

const { lang, t, setLang, restoreLang } = useLang();
const { version, assets, os, loaded, primary, load } = useRelease();
const base = useRuntimeConfig().app.baseURL;
const logo = `${base}logo.png`;

onMounted(() => {
  restoreLang();
  load();
});

const osName = computed(() => (os.value === "windows" ? "Windows" : os.value === "macos" ? "macOS" : ""));
const downloadUrl = computed(() => primary.value?.url ?? RELEASES_URL);
const downloadText = computed(() => (primary.value ? t("hero.download", { os: osName.value }) : t("hero.downloadAll")));
const downloadIcon = computed(() =>
  primary.value?.os === "windows" ? "icon-[ph--windows-logo-bold]" : primary.value?.os === "macos" ? "icon-[ph--apple-logo-bold]" : "icon-[ph--download-simple-bold]",
);

const features: { icon: string; title: TextKey; text: TextKey; tint: string }[] = [
  { icon: "icon-[ph--keyboard-bold]", title: "features.keymap.title", text: "features.keymap.text", tint: "bg-mustard" },
  { icon: "icon-[ph--lightbulb-filament-bold]", title: "features.lighting.title", text: "features.lighting.text", tint: "bg-tomato text-cream" },
  { icon: "icon-[ph--shield-check-bold]", title: "features.safe.title", text: "features.safe.text", tint: "bg-cream-300" },
  { icon: "icon-[ph--plug-bold]", title: "features.hotplug.title", text: "features.hotplug.text", tint: "bg-cream-300" },
  { icon: "icon-[ph--translate-bold]", title: "features.lang.title", text: "features.lang.text", tint: "bg-mustard" },
  { icon: "icon-[ph--lightning-bold]", title: "features.light.title", text: "features.light.text", tint: "bg-tomato text-cream" },
];

const steps: { icon: string; title: TextKey; text: TextKey }[] = [
  { icon: "icon-[ph--usb-bold]", title: "how.step1.title", text: "how.step1.text" },
  { icon: "icon-[ph--cursor-click-bold]", title: "how.step2.title", text: "how.step2.text" },
  { icon: "icon-[ph--file-code-bold]", title: "how.step3.title", text: "how.step3.text" },
];

const faqs: [TextKey, TextKey][] = [
  ["faq.q1", "faq.a1"],
  ["faq.q2", "faq.a2"],
  ["faq.q3", "faq.a3"],
  ["faq.q4", "faq.a4"],
];

const nav: [string, TextKey][] = [
  ["#features", "nav.features"],
  ["#how", "nav.how"],
  ["#faq", "nav.faq"],
];
</script>

<template>
  <div class="min-h-screen">
    <!-- Header -->
    <header class="sticky top-0 z-20 border-b-[3px] border-ink bg-cream/90 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
        <a href="#" class="flex items-center gap-2 text-xl font-black">
          <img :src="logo" alt="" class="size-9" />
          Switchy
        </a>
        <nav class="hidden gap-5 text-sm font-extrabold md:flex">
          <a v-for="[href, key] in nav" :key="href" :href="href" class="hover:underline decoration-[3px] decoration-mustard underline-offset-4">{{ t(key) }}</a>
        </nav>
        <div class="ml-auto flex items-center gap-2">
          <div class="flex rounded-xl border-[3px] border-ink bg-white p-0.5 shadow-pop-sm" role="group" aria-label="Language">
            <button
              v-for="l in (['en', 'id'] as const)"
              :key="l"
              class="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-extrabold uppercase"
              :class="lang === l ? 'bg-mustard' : 'hover:bg-cream-200'"
              :aria-pressed="lang === l"
              @click="setLang(l)"
            >
              <span :class="l === 'en' ? 'icon-[circle-flags--gb]' : 'icon-[circle-flags--id]'" class="size-4" aria-hidden="true" />
              {{ l }}
            </button>
          </div>
          <a :href="REPO_URL" target="_blank" rel="noopener" class="hidden rounded-xl border-[3px] border-ink bg-white p-2 shadow-pop-sm sm:flex" aria-label="GitHub">
            <span class="icon-[ph--github-logo-bold] size-5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>

    <main>
      <!-- Hero -->
      <section class="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1fr_1.15fr]">
        <div class="flex flex-col items-start gap-6">
          <span class="rotate-[-2deg] rounded-full border-[3px] border-ink bg-mustard px-3 py-1 text-xs font-black uppercase tracking-wide shadow-pop-sm">
            {{ t("hero.badge") }}
          </span>
          <h1 class="text-5xl leading-[1.05] font-black tracking-tight sm:text-6xl">{{ t("hero.title") }}</h1>
          <p class="max-w-xl text-lg font-semibold text-ink-soft">{{ t("hero.text") }}</p>
          <div class="flex flex-wrap items-center gap-3">
            <a :href="downloadUrl" class="btn bg-mustard text-lg" :target="primary ? undefined : '_blank'" rel="noopener">
              <span :class="downloadIcon" class="size-6" aria-hidden="true" />
              {{ downloadText }}
            </a>
            <a :href="REPO_URL" target="_blank" rel="noopener" class="btn bg-white">
              <span class="icon-[ph--github-logo-bold] size-5" aria-hidden="true" />
              {{ t("hero.github") }}
            </a>
          </div>
          <p v-if="loaded" class="text-sm font-bold text-ink-soft">
            <template v-if="version">
              {{ t("hero.version", { v: version }) }}
              <template v-if="assets.length > 1">
                ·
                <a :href="RELEASES_URL" target="_blank" rel="noopener" class="underline decoration-2 underline-offset-2">{{ t("hero.otherOs") }}</a>
              </template>
            </template>
            <template v-else>{{ t("hero.noRelease") }}</template>
          </p>
        </div>

        <div class="card rotate-[1deg] bg-cream-200 p-4 sm:p-6">
          <KeyboardPreview>
            <template #hint>
              <span class="flex items-center gap-1">
                <span class="icon-[ph--hand-pointing-bold] size-4" aria-hidden="true" />
                {{ t("preview.hint") }}
              </span>
            </template>
          </KeyboardPreview>
        </div>
      </section>

      <!-- Features -->
      <section id="features" class="scroll-mt-20 border-y-[3px] border-ink bg-paper">
        <div class="mx-auto max-w-6xl px-5 py-20">
          <h2 class="mb-10 text-center text-4xl font-black">{{ t("features.title") }}</h2>
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <article v-for="f in features" :key="f.title" class="card flex flex-col gap-3">
              <span class="flex size-12 items-center justify-center rounded-xl border-[3px] border-ink shadow-pop-sm" :class="f.tint">
                <span :class="f.icon" class="size-6" aria-hidden="true" />
              </span>
              <h3 class="text-lg font-black">{{ t(f.title) }}</h3>
              <p class="font-semibold text-ink-soft">{{ t(f.text) }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- How it works -->
      <section id="how" class="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <h2 class="mb-10 text-center text-4xl font-black">{{ t("how.title") }}</h2>
        <ol class="grid gap-6 md:grid-cols-3">
          <li v-for="(s, i) in steps" :key="s.title" class="card relative flex flex-col gap-3 pt-8">
            <span class="absolute -top-5 left-5 flex size-10 items-center justify-center rounded-full border-[3px] border-ink bg-mustard text-lg font-black shadow-pop-sm">
              {{ i + 1 }}
            </span>
            <span :class="s.icon" class="size-8" aria-hidden="true" />
            <h3 class="text-lg font-black">{{ t(s.title) }}</h3>
            <p class="font-semibold text-ink-soft">{{ t(s.text) }}</p>
          </li>
        </ol>
      </section>

      <!-- FAQ -->
      <section id="faq" class="scroll-mt-20 border-y-[3px] border-ink bg-paper">
        <div class="mx-auto max-w-3xl px-5 py-20">
          <h2 class="mb-10 text-center text-4xl font-black">{{ t("faq.title") }}</h2>
          <div class="flex flex-col gap-4">
            <details v-for="[q, a] in faqs" :key="q" class="group card p-0">
              <summary class="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-lg font-black">
                {{ t(q) }}
                <span class="icon-[ph--caret-down-bold] size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p class="px-6 pb-5 font-semibold text-ink-soft">{{ t(a) }}</p>
            </details>
          </div>
        </div>
      </section>

      <!-- Call to action -->
      <section class="mx-auto max-w-6xl px-5 py-20">
        <div class="card flex flex-col items-center gap-5 bg-mustard px-6 py-14 text-center shadow-pop-lg">
          <img :src="logo" alt="" class="size-20 animate-wobble" />
          <h2 class="text-4xl font-black">{{ t("cta.title") }}</h2>
          <p class="max-w-lg text-lg font-semibold">{{ t("cta.text") }}</p>
          <a :href="downloadUrl" class="btn bg-white text-lg" :target="primary ? undefined : '_blank'" rel="noopener">
            <span :class="downloadIcon" class="size-6" aria-hidden="true" />
            {{ downloadText }}
          </a>
        </div>
      </section>
    </main>

    <footer class="border-t-[3px] border-ink">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm font-bold text-ink-soft">
        <span class="flex items-center gap-2">
          <img :src="logo" alt="" class="size-6" />
          Switchy · {{ t("footer.made", { author: "fahmiaf13" }) }}
        </span>
        <a :href="REPO_URL" target="_blank" rel="noopener" class="flex items-center gap-1 hover:text-ink">
          <span class="icon-[ph--github-logo-bold] size-4" aria-hidden="true" />
          GitHub
        </a>
      </div>
    </footer>
  </div>
</template>
