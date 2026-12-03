type Props = {
  username: string
  url: string | null
  size?: number // pixels
}

// Round avatar; shows the first letter of the username when there is no photo.
export default function UserAvatar({ username, url, size = 40 }: Props) {
  const style = { width: size, height: size }
  if (url) {
    return <img src={url} alt="" style={style} className="rounded-full object-cover" loading="lazy" />
  }
  return (
    <span
      style={{ ...style, fontSize: size * 0.4 }}
      className="flex shrink-0 items-center justify-center rounded-full border border-line font-medium uppercase"
      aria-hidden
    >
      {username.charAt(0)}
    </span>
  )
}
