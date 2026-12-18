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
    class="mt-8 flex flex-col items-center justify-between gap-4 border-t border-[#E5E5E5] pt-6 sm:flex-row"
  >
    <p class="text-sm font-medium text-[#525252]">
      {{ t('pagination.pageOf', { page, total: totalPages }) }}
    </p>

    <ul role="list" class="flex flex-wrap items-center gap-1.5">
      <li>
        <button
          type="button"
          :disabled="!hasPreviousPage"
          class="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-[#D4D4D4] bg-white px-3 py-2 text-sm font-bold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-45"
          @click="emit('changePage', page - 1)"
        >
          <ChevronLeft class="h-4 w-4" aria-hidden="true" />
          <span>{{ t('pagination.previous') }}</span>
        </button>
      </li>

      <li v-for="(token, index) in tokens" :key="`${token}-${index}`">
        <span
          v-if="token === 'ellipsis'"
          aria-hidden="true"
          class="inline-flex min-h-10 min-w-8 items-center justify-center text-sm font-bold text-[#525252]"
        >
          …
        </span>
        <button
          v-else
          type="button"
          :aria-current="token === page ? 'page' : undefined"
          :aria-label="t('pagination.goToPage', { page: token })"
          class="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-sm font-bold transition-colors"
          :class="
            token === page
              ? 'border-[#1A1A1A] bg-[#1A1A1A] text-[#FDC513]'
              : 'border-[#D4D4D4] bg-white text-[#1A1A1A] hover:border-[#1A1A1A] hover:bg-[#FEF8E1]'
          "
          @click="emit('changePage', token)"
        >
          {{ token }}
        </button>
      </li>

      <li>
        <button
          type="button"
          :disabled="!hasNextPage"
          class="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-[#D4D4D4] bg-white px-3 py-2 text-sm font-bold text-[#1A1A1A] transition-colors hover:border-[#1A1A1A] hover:bg-[#FEF8E1] disabled:cursor-not-allowed disabled:opacity-45"
          @click="emit('changePage', page + 1)"
        >
          <span>{{ t('pagination.next') }}</span>
          <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </nav>
</template>
