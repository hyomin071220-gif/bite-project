import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import RestaurantSearch from '../components/RestaurantSearch'
import { strings } from '../constants/strings'

export default function SearchPage() {
  const navigate = useNavigate()
  return (
    <section>
      <div className="mb-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={strings.search.back}
          className="-ml-1 p-1"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-semibold">{strings.search.title}</h1>
      </div>
      <RestaurantSearch autoFocus />
    </section>
  )
}
