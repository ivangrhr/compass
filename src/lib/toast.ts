import { toast as sonner } from "sonner"

const defaultOptions = { duration: 4000 as const }

/** Success feedback — uses global Sonner styling from `main.tsx`. */
export function toastSuccess(message: string) {
  sonner.success(message, defaultOptions)
}

/** Error feedback — concise, user-facing copy only. */
export function toastError(message: string) {
  sonner.error(message, defaultOptions)
}
