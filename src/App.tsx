import { useState } from 'react'
import { StatusButton, type ActionStatus } from '@/components/status-button'

export default function App() {
  const [status, setStatus] = useState<ActionStatus>('idle')

  const save = () => {
    setStatus('pending')
    setTimeout(() => setStatus(Math.random() > 0.3 ? 'success' : 'error'), 1400)
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Thenmozhi Korai Mats</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Vite + React 19 + Tailwind v4 + shadcn/ui, wired to the Hairline UI, 21st.dev and
        Playwright MCP servers.
      </p>
      <StatusButton
        status={status}
        labels={{ idle: 'Save changes' }}
        onClick={save}
        onReset={() => setStatus('idle')}
      />
    </main>
  )
}
