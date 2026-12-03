import { MoreHorizontal } from 'lucide-react'
import { useState } from 'react'
import { strings } from '../constants/strings'

type Props = {
  busy: boolean
  archived: boolean
  onEdit: () => void
  onToggleArchive: () => void
  onDelete: () => void
}

// "⋯" on my own posts: Edit / Archive (or Unarchive) / Delete.
export default function PostOwnerMenu({ busy, archived, onEdit, onToggleArchive, onDelete }: Props) {
  const t = strings.editPost
  const [open, setOpen] = useState(false)

  const pick = (action: () => void) => () => {
    setOpen(false)
    action()
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-label={t.menu}
        aria-haspopup="menu"
        aria-expanded={open}
        className="p-1 text-muted disabled:opacity-50"
      >
        <MoreHorizontal size={20} />
      </button>
      {open && (
        <>
          {/* Invisible layer: tap anywhere else to close */}
          <button
            type="button"
            aria-label={strings.common.close}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div
            role="menu"
            className="absolute right-0 top-8 z-20 w-40 overflow-hidden rounded-md border border-line bg-bg text-sm shadow-lg"
          >
            <button type="button" role="menuitem" onClick={pick(onEdit)} className="block w-full px-4 py-2.5 text-left">
              {t.edit}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={pick(onToggleArchive)}
              className="block w-full border-t border-line px-4 py-2.5 text-left"
            >
              {archived ? t.unarchive : t.archive}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={pick(onDelete)}
              className="block w-full border-t border-line px-4 py-2.5 text-left"
            >
              {t.delete}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
