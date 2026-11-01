'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/utils/supabase/server'

export async function login(formData: FormData) {
  const supabase = await createClient()

  // type-casting here for convenience
  // in practice, you should validate your inputs
  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    redirect('/login?message=Could not authenticate user')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const full_name = formData.get('full_name') as string

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name,
      }
    }
  })

  if (error) {
    redirect('/signup?message=Could not create user')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}

export async function forgotPassword(formData: FormData) {
  const supabase = await createClient()
  const email = formData.get('email') as string

  const headersList = await headers()
  // `origin` can be null in server actions; fall back to constructing from host
  const origin =
    headersList.get('origin') ??
    (() => {
      const host = headersList.get('host') ?? 'localhost:3000'
      const proto = host.startsWith('localhost') ? 'http' : 'https'
      return `${proto}://${host}`
    })()

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  })

  if (error) {
    console.error('[forgotPassword] Supabase error:', error.message)

    const isRateLimit =
      error.message.toLowerCase().includes('rate limit') ||
      error.message.toLowerCase().includes('email rate') ||
      error.message.toLowerCase().includes('too many requests') ||
      error.status === 429

    const friendlyMessage = isRateLimit
      ? 'Too many reset emails sent. Please wait an hour before trying again, or contact support.'
      : error.message || 'Could not send reset email. Please try again.'

    redirect(`/forgot-password?message=${encodeURIComponent(friendlyMessage)}`)
  }

  redirect('/forgot-password?message=Check your email for a password reset link&success=true')
}

export async function resetPassword(formData: FormData) {
  const supabase = await createClient()
  const password = formData.get('password') as string
  const confirmPassword = formData.get('confirmPassword') as string

  if (password !== confirmPassword) {
    redirect('/reset-password?message=Passwords do not match')
  }

  const { error } = await supabase.auth.updateUser({ password })

  if (error) {
    redirect('/reset-password?message=Could not update password. The link may have expired.')
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
