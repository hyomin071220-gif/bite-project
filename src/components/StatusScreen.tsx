import { strings } from '../constants/strings'

type Props = {
  message: string
  onRetry?: () => void
  onLogout?: () => void
}

// Full-page message for loading or error states.
export default function StatusScreen({ message, onRetry, onLogout }: Props) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-bg px-6 text-center">
      <p className="text-muted">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-line px-4 py-2 text-sm"
        >
          {strings.common.retry}
        </button>
      )}
      {onLogout && (
        <button type="button" onClick={onLogout} className="text-sm text-muted underline">
          {strings.auth.logout}
        </button>
      )}
    </div>
  )
}
