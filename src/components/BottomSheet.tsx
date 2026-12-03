import { X } from 'lucide-react'
import { useEffect, useId, type ReactNode } from 'react'
import { strings } from '../constants/strings'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
}

// Generic bottom sheet: slides up, backdrop / X / Escape closes it, page behind does not scroll.
export default function BottomSheet({ title, onClose, children }: Props) {
  const titleId = useId()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button
        type="button"
        aria-label={strings.common.close}
        onClick={onClose}
        className="absolute inset-0 h-full w-full animate-fade-in bg-black/40 motion-reduce:animate-none"
      />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-xl animate-sheet-up flex-col rounded-t-2xl bg-bg pb-[env(safe-area-inset-bottom)] shadow-lg motion-reduce:animate-none">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" aria-hidden />
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <h2 id={titleId} className="min-w-0 flex-1 truncate font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={strings.common.close} className="p-1">
            <X size={22} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4">{children}</div>
      </div>
    </div>
  )
}
