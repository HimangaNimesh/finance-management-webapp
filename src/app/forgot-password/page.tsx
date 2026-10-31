import Link from 'next/link'
import { forgotPassword } from '@/app/auth/actions'
import { SubmitButton } from '@/components/SubmitButton'
import { Wallet, ArrowLeft, Mail, CheckCircle } from 'lucide-react'

export default async function ForgotPasswordPage(props: {
  searchParams: Promise<{ message: string; success: string }>
}) {
  const searchParams = await props.searchParams
  const isSuccess = searchParams?.success === 'true'

  return (
    <div className="flex flex-1 flex-col justify-center px-6 py-12 lg:px-8 relative min-h-screen overflow-hidden">
      {/* Background gradients */}
      <div className="absolute top-0 -left-4 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob" />
      <div className="absolute top-0 -right-4 w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000" />
      <div className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center text-primary mb-6 animate-fade-in">
          <Wallet className="w-12 h-12" />
        </div>
        <h2
          className="mt-2 text-center text-3xl font-bold tracking-tight text-foreground animate-fade-in"
          style={{ animationDelay: '0.1s' }}
        >
          Reset your password
        </h2>
        <p
          className="mt-2 text-center text-sm text-muted-foreground animate-fade-in"
          style={{ animationDelay: '0.15s' }}
        >
          We&apos;ll send you a link to reset your password
        </p>
      </div>

      <div
        className="mt-8 sm:mx-auto sm:w-full sm:max-w-[400px] relative z-10 animate-fade-in"
        style={{ animationDelay: '0.2s' }}
      >
        <div className="glass px-6 py-10 shadow sm:rounded-2xl sm:px-10 border border-white/20">
          {isSuccess ? (
            /* Success state */
            <div className="text-center space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center animate-fade-in">
                  <CheckCircle className="w-8 h-8 text-success" />
                </div>
              </div>
              <h3 className="text-lg font-semibold text-foreground">Check your email</h3>
              <p className="text-sm text-muted-foreground">
                {searchParams.message || 'We sent a password reset link to your email address.'}
              </p>
              <p className="text-xs text-muted-foreground">
                Didn&apos;t receive it? Check your spam folder or{' '}
                <button
                  form="resend-form"
                  className="text-primary hover:text-indigo-500 transition-colors font-medium underline underline-offset-2"
                >
                  try again
                </button>
              </p>
              {/* Hidden resend form */}
              <form id="resend-form" action={forgotPassword} className="hidden" />
            </div>
          ) : (
            /* Form state */
            <form className="space-y-6" action={forgotPassword} id="forgot-password-form">
              <div>
                <label
                  className="block text-sm font-medium leading-6 text-foreground"
                  htmlFor="forgot-email"
                >
                  Email address
                </label>
                <div className="mt-2 relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <input
                    id="forgot-email"
                    name="email"
                    type="email"
                    required
                    className="block w-full rounded-md border-0 py-1.5 pl-9 pr-3 shadow-sm ring-1 ring-inset ring-muted placeholder:text-muted-foreground focus:ring-2 focus:ring-inset focus:ring-primary sm:text-sm sm:leading-6 bg-white/50 backdrop-blur-sm outline-none"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
              </div>

              {searchParams?.message && !isSuccess && (
                <p className="p-4 bg-destructive/10 text-destructive text-center text-sm rounded-md">
                  {searchParams.message}
                </p>
              )}

              <div>
                <SubmitButton
                  type="submit"
                  pendingText="Sending link..."
                  className="flex w-full justify-center rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-all hover-bounce"
                >
                  Send reset link
                </SubmitButton>
              </div>
            </form>
          )}

          <div className="mt-8 flex justify-center">
            <Link
              href="/login"
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
