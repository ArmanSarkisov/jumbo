<script setup lang="ts">
const { locale, t } = useI18n()

useHead(() => ({
  htmlAttrs: {
    lang: locale.value,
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
  <div class="flex min-h-dvh flex-col bg-jumbo-surface text-jumbo-ink">
    <AppHeader />
    <div class="flex-1">
      <NuxtPage />
    </div>
    <AppFooter />
  </div>
</template>
