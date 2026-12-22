<script setup lang="ts">
import { Globe, MapPin } from 'lucide-vue-next'

const { locale, locales, t } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()

const availableLocales = computed(() =>
  locales.value.map((item) => ({
    code: item.code,
    shortLabel: (item.code.split('-')[0] ?? item.code).toUpperCase(),
    name: item.name ?? item.code,
  })),
)
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-black/10 bg-jumbo-yellow shadow-xs">
    <a
      href="#main-heading"
      class="visually-hidden fixed left-3 top-3 z-50 rounded-lg bg-jumbo-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
    >
      {{ t('a11y.skipToContent') }}
    </a>

    <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
      <div class="flex items-center gap-3">
        <NuxtLink
          :to="localePath('/')"
          class="group flex items-center gap-2.5 rounded-lg py-0.5 text-jumbo-ink no-underline"
        >
          <span
            class="inline-flex h-10 items-center justify-center rounded-lg bg-jumbo-ink px-3 text-lg font-black tracking-tight text-jumbo-yellow transition-transform group-hover:scale-[1.02]"
          >
            JUMBO
          </span>
          <span class="flex flex-col leading-tight">
            <span class="text-base font-extrabold tracking-tight text-jumbo-ink sm:text-lg">
              {{ t('header.subtitle') }}
            </span>
            <span class="inline-flex items-center gap-1 text-xs font-semibold text-jumbo-ink/75">
              <MapPin class="h-3 w-3" aria-hidden="true" />
              {{ t('header.badge') }}
            </span>
          </span>
        </NuxtLink>
      </div>

      <nav :aria-label="t('a11y.primaryNav')" class="flex items-center gap-2">
        <div
          role="group"
          :aria-label="t('a11y.languageSwitcher')"
          class="inline-flex items-center rounded-full border border-jumbo-ink/20 bg-white/90 p-0.5 shadow-2xs"
        >
          <Globe class="ml-2 mr-1 h-4 w-4 text-jumbo-ink/70" aria-hidden="true" />
          <Button
            v-for="loc in availableLocales"
            :key="loc.code"
            variant="ghost"
            size="xs"
            pill
            :active="locale === loc.code"
            :to="switchLocalePath(loc.code)"
            :aria-current="locale === loc.code ? 'true' : undefined"
            :lang="loc.code"
            class="min-w-10 uppercase tracking-wide"
            :class="locale === loc.code ? '' : 'hover:bg-jumbo-yellow/30'"
          >
            {{ loc.shortLabel }}
          </Button>
        </div>
      </nav>
    </div>
  </header>
</template>
