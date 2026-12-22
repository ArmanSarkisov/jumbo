<script setup lang="ts">
const { t } = useI18n()
</script>

<template>
  <footer class="mt-12 border-t border-jumbo-border bg-white">
    <div
      class="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-jumbo-muted sm:flex-row sm:items-center sm:px-6 lg:px-8"
    >
      <p class="font-medium text-jumbo-ink">
        {{ t('footer.note') }}
      </p>
      <p>
        {{ t('footer.timezoneNote') }}
      </p>
    </div>
  </footer>
</template>
