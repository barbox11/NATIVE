import { ref } from 'vue'

export type ToastTone = 'info' | 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

const toasts = ref<ToastItem[]>([])
let sequence = 0

export function useToast() {
  function dismiss(id: number) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function push(message: string, tone: ToastTone = 'info') {
    const id = ++sequence
    toasts.value = [...toasts.value, { id, message, tone }]
    window.setTimeout(() => dismiss(id), 4200)
  }

  return { toasts, push, dismiss }
}
