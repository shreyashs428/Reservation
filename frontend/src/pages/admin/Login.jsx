import { Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Alert, Button, Card, Field, Page, cx } from '../../components/ui'
import { api } from '../../lib/api'

export default function Login({ onSuccess, notice }) {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [shaking, setShaking] = useState(false)
  const inputRef = useRef(null)
  const id = useId()

  // Put the cursor in the field on desktop; on phones that would pop the keyboard over the page.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus()
  }, [])

  const fail = (message) => {
    setError(message)
    setShaking(true)
    inputRef.current?.focus()
    inputRef.current?.select()
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!password) {
      fail('Enter the owner password.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await api.admin.login(password)
      onSuccess(password)
    } catch (err) {
      setBusy(false)
      fail(err.status === 401 ? 'That password is not correct. Please try again.' : err.message)
    }
  }

  return (
    <Page className="container-page flex justify-center py-10 sm:py-20">
      <div className="w-full max-w-sm">
        <Card
          className={cx('p-6 sm:p-8', shaking && 'animate-shake')}
          onAnimationEnd={(e) => e.target === e.currentTarget && setShaking(false)}
        >
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-200">
            <LockKeyhole aria-hidden className="h-5 w-5" />
          </span>
          <h1 className="display mt-5 text-[32px] leading-tight">Owner sign in</h1>
          <p className="mt-2 text-sm leading-6 text-ink-muted">Reply to booking requests and block dates for the family.</p>

          {notice && (
            <Alert tone={notice.tone} className="mt-5">
              {notice.text}
            </Alert>
          )}

          <form onSubmit={submit} noValidate className="mt-6">
            <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
              Owner password
            </label>
            <div className="relative">
              <Field
                ref={inputRef}
                id={id}
                type={visible ? 'text' : 'password'}
                icon={KeyRound}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError(null)
                }}
                error={error}
                inputClassName="pr-11"
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                aria-controls={id}
                className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 hover:text-ink"
              >
                {visible ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
              </button>
            </div>
            <Button type="submit" block className="mt-5" loading={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 flex gap-2 border-t border-line pt-5 text-[13px] leading-5 text-ink-subtle">
            <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            Only the owner has this password. Guests send requests without an account.
          </p>
        </Card>
      </div>
    </Page>
  )
}
