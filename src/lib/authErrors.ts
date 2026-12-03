import { strings } from '../constants/strings'

// Turns Supabase/network errors into short messages for the user.
export function toAuthMessage(error: unknown): string {
  // Supabase errors are plain objects with a `message`, not always Error instances.
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error ?? '')
  const m = message.toLowerCase()
  const e = strings.auth.errors

  if (m.includes('failed to fetch') || m.includes('network')) return e.unreachable
  if (m.includes('invalid login credentials')) return e.invalidCredentials
  if (m.includes('email not confirmed')) return e.emailNotConfirmed
  if (m.includes('already registered') || m.includes('already been registered'))
    return e.emailTaken
  // The signup trigger fails when the username was taken in the meantime.
  if (m.includes('database error saving new user')) return e.usernameTaken
  if (m.includes('password')) return e.weakPassword
  if (m.includes('rate limit') || m.includes('too many')) return e.rateLimited
  return e.generic
}
