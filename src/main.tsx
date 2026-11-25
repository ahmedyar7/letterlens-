import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = createRoot(document.getElementById('root')!)

// App is loaded with a dynamic import. A startup error (e.g. missing .env.local keys, thrown by
// src/lib/firebase.ts when it loads) is then shown on screen instead of a blank page.
// A static import can't catch it, because the error happens while the module graph loads.
import('./App.tsx')
  .then(({ default: App }) =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch((e: unknown) => {
    console.error(e)
    root.render(
      <main className="mx-auto max-w-2xl space-y-2 p-6 font-sans text-sm">
        <h1 className="text-xl font-bold text-red-700">LetterLens could not start</h1>
        <pre className="whitespace-pre-wrap rounded border border-red-300 bg-red-50 p-3">
          {e instanceof Error ? e.message : String(e)}
        </pre>
      </main>,
    )
  })
