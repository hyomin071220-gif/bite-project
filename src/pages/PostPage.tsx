import { strings } from '../constants/strings'

export default function PostPage() {
  return (
    <section>
      <h1 className="text-xl font-semibold">{strings.pages.postTitle}</h1>
      <p className="mt-2 text-muted">{strings.pages.comingSoon}</p>
    </section>
  )
}
