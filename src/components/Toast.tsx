// Short message above the bottom navigation. The parent decides when to hide it.
export default function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4"
    >
      {message && (
        <p className="animate-fade-in rounded-full bg-fg px-4 py-2 text-sm text-bg shadow-lg motion-reduce:animate-none">
          {message}
        </p>
      )}
    </div>
  )
}
