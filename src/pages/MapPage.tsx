import { strings } from '../constants/strings'

export default function MapPage() {
  return (
    <section>
      <h1 className="text-xl font-semibold">{strings.pages.mapTitle}</h1>
      <p className="mt-2 text-muted">{strings.pages.comingSoon}</p>
    </section>
  )
}
