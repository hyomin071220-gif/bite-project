import { strings } from '../constants/strings'

export default function FeedPage() {
  return (
    <section>
      <h1 className="text-xl font-semibold">{strings.pages.feedTitle}</h1>
      <p className="mt-2 text-muted">{strings.pages.comingSoon}</p>
    </section>
  )
}
