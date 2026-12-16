/*
  Owner area (/admin).
  The owner password is checked by POST /api/admin/login and then remembered in sessionStorage
  ("vr_admin_key") until the browser tab is closed, so a reload does not ask for it again.
  Every admin API call sends it as the X-Admin-Key header; a 401 anywhere signs the owner out.
*/
import { useCallback, useEffect, useState } from 'react'
import { Card, Page, Skeleton } from '../components/ui'
import { api } from '../lib/api'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import Dashboard from './admin/Dashboard'
import Login from './admin/Login'
import { clearKey, readKey, saveKey } from './admin/utils'

export default function Admin() {
  useDocumentTitle('Owner area · 74, Vrindavan')
  const [key, setKey] = useState(readKey)
  const [authed, setAuthed] = useState(false)
  const [checking, setChecking] = useState(() => !!readKey())
  const [notice, setNotice] = useState(null)

  // Check a remembered password once on load.
  useEffect(() => {
    const stored = readKey()
    if (!stored) return
    let alive = true
    api.admin
      .login(stored)
      .then(() => alive && setAuthed(true))
      .catch((e) => {
        if (e.status === 401) clearKey()
        if (!alive) return
        if (e.status === 401) {
          setKey('')
          setNotice({ tone: 'warn', text: 'The saved password no longer works. Please sign in again.' })
        } else {
          setNotice({ tone: 'error', text: e.message })
        }
      })
      .finally(() => alive && setChecking(false))
    return () => {
      alive = false
    }
  }, [])

  const signIn = useCallback((k) => {
    saveKey(k)
    setKey(k)
    setNotice(null)
    setAuthed(true)
  }, [])

  const logout = useCallback((reason) => {
    clearKey()
    setKey('')
    setAuthed(false)
    setNotice(
      reason === 'expired'
        ? { tone: 'warn', text: 'You were signed out because the owner password was not accepted. Please sign in again.' }
        : { tone: 'success', text: 'You have logged out.' },
    )
  }, [])

  if (checking) return <CheckingSession />
  if (!authed) return <Login onSuccess={signIn} notice={notice} />
  return <Dashboard adminKey={key} onLogout={logout} />
}

function CheckingSession() {
  return (
    <Page className="container-page flex justify-center py-10 sm:py-20">
      <h1 className="sr-only">Owner area</h1>
      <Card className="w-full max-w-sm p-6 sm:p-8" aria-busy="true">
        <span className="sr-only" role="status">
          Checking your saved sign-in
        </span>
        <Skeleton className="h-11 w-11 rounded-xl" />
        <Skeleton className="mt-5 h-8 w-48" />
        <Skeleton className="mt-3 h-4 w-full" />
        <Skeleton className="mt-8 h-10 w-full" />
        <Skeleton className="mt-5 h-10 w-full" />
      </Card>
    </Page>
  )
}
