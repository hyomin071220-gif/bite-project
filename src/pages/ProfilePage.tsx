import ConnectionStatus from '../components/ConnectionStatus'
import { strings } from '../constants/strings'

export default function ProfilePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">{strings.pages.profileTitle}</h1>
      <p className="text-muted">{strings.pages.comingSoon}</p>
      {/* Temporary: lets us verify the Supabase connection during setup. */}
      <ConnectionStatus />
    </section>
  )
}
