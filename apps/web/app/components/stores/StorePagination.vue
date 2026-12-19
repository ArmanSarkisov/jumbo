<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { buildPaginationTokens } from '~/utils/pagination'

const props = defineProps<{
  page: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
}>()

const emit = defineEmits<{
  changePage: [page: number]
}>()

const { t } = useI18n()

const tokens = computed(() => buildPaginationTokens(props.page, props.totalPages, 1))
</script>

<template>
  <nav
    v-if="totalPages > 1"
    :aria-label="t('a11y.pagination')"
    class="mt-8 flex flex-col items-center justify-between gap-4 border-t border-jumbo-border pt-6 sm:flex-row"
  >
    <p class="text-sm font-medium text-jumbo-muted">
      {{ t('pagination.pageOf', { page, total: totalPages }) }}
    </p>

    <ul role="list" class="flex flex-wrap items-center gap-1.5">
      <li>
        <Button
          variant="outline"
          :disabled="!hasPreviousPage"
          class="text-sm"
          @click="emit('changePage', page - 1)"
        >
          <ChevronLeft class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('pagination.previous') }}</span>
        </Button>
      </li>

      <li v-for="(token, index) in tokens" :key="`${token}-${index}`">
        <span
          v-if="token === 'ellipsis'"
          aria-hidden="true"
          class="inline-flex min-h-10 min-w-8 items-center justify-center text-sm font-bold text-jumbo-muted"
        >
          …
        </span>
        <Button
          v-else
          variant="outline"
          :active="token === page"
          :aria-current="token === page ? 'page' : undefined"
          :aria-label="t('pagination.goToPage', { page: token })"
          class="min-w-10 text-sm"
          @click="emit('changePage', token)"
        >
          {{ token }}
        </Button>
      </li>

      <li>
        <Button
          variant="outline"
          :disabled="!hasNextPage"
          class="text-sm"
          @click="emit('changePage', page + 1)"
        >
          <span>{{ t('pagination.next') }}</span>
          <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </Button>
      </li>
    </ul>
  </nav>
</template>
