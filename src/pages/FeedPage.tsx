import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { strings } from '../constants/strings'

export default function FeedPage() {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{strings.pages.feedTitle}</h1>
        <Link to="/search" aria-label={strings.search.title} className="p-1">
          <Search size={22} />
        </Link>
      </div>
      <p className="mt-2 text-muted">{strings.pages.comingSoon}</p>
    </section>
  )
}
