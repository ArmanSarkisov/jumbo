<script setup lang="ts">
const { locale, t } = useI18n()

useHead(() => ({
  htmlAttrs: {
    lang: locale.value === 'nl' ? 'nl-NL' : 'en-GB',
  },
  title: t('meta.title'),
  meta: [
    {
      name: 'description',
      content: t('meta.description'),
    },
  ],
}))
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-[#F5F5F5] text-[#1A1A1A]">
    <AppHeader />
    <div class="flex-1">
      <NuxtPage />
    </div>
    <AppFooter />
  </div>
</template>
