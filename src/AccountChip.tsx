import { useEffect, useState } from 'react'
import { authReady, currentAccount, signInWithGoogle, signOut, type Account } from './auth'

/** Sign in with Google, or who is signed in with a way out. Used on every page outside the deck builder, which has its own. */
export default function AccountChip() {
  const [account, setAccount] = useState<Account | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let live = true
    currentAccount().then((a) => live && setAccount(a))
    return () => { live = false }
  }, [])
  if (!authReady) return null
  if (account) {
    return (
      <span className="who" data-noi18n>
        <span className="who-name" title={account.email}>{account.name.split(' ')[0]}</span>
        <button onClick={() => signOut().then(() => setAccount(null))}>Sign out</button>
      </span>
    )
  }
  return (
    <button className="signin" title={problem || undefined} onClick={() => signInWithGoogle().catch(() => setProblem('Sign-in did not start. Please try again.'))}>
      {problem ? 'Try again' : <><span className="si-long">Sign in with Google</span><span className="si-short">Sign in</span></>}
    </button>
  )
}
