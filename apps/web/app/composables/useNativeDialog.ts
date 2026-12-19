import type { Ref } from 'vue'

function isPointerOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect()
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
}

/**
 * Manages a native `<dialog>` element's open state with Safari light-dismiss
 * fallback for `closedby="any"` (per Modern Web Guidance).
 */
export function useNativeDialog(
  dialogRef: Ref<HTMLDialogElement | null>,
  isOpen: Ref<boolean>,
  onClose: () => void,
) {
  let pressedOutside = false

  watch(
    isOpen,
    async (open) => {
      await nextTick()
      const el = dialogRef.value
      if (!el) return

      if (open && !el.open) {
        el.showModal()
      } else if (!open && el.open) {
        el.close()
      }
    },
    { immediate: true },
  )

  function handlePointerDown(event: PointerEvent) {
    const el = dialogRef.value
    if (!el || 'closedBy' in HTMLDialogElement.prototype) return
    pressedOutside = isPointerOutsideDialog(event, el)
  }

  function handlePointerUp(event: PointerEvent) {
    const el = dialogRef.value
    if (!el || 'closedBy' in HTMLDialogElement.prototype) return
    if (pressedOutside && isPointerOutsideDialog(event, el)) {
      el.close()
    }
    pressedOutside = false
  }

  function handleNativeClose() {
    if (dialogRef.value) {
      dialogRef.value.returnValue = ''
    }
    onClose()
  }

  function close() {
    dialogRef.value?.close()
  }

  return {
    close,
    handleNativeClose,
    handlePointerDown,
    handlePointerUp,
  }
}
