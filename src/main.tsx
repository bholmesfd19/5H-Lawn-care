import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import App from './App'
import './index.css'

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

function Root() {
  if (!clerkKey) {
    return (
      <div className="setup-screen">
        <div className="setup-card">
          <div className="brand-mark">5H</div>
          <p className="eyebrow">QUALITY YOU CAN SEE</p>
          <h1>Let’s get your workspace connected.</h1>
          <p>Add your Clerk Publishable Key to the local <code>.env</code> file to enable the secure owner sign-in.</p>
          <p className="setup-note">Your key stays in your environment settings. Never add a Clerk secret key or Supabase service-role key to this app.</p>
        </div>
      </div>
    )
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <App />
    </ClerkProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><Root /></React.StrictMode>,
)
