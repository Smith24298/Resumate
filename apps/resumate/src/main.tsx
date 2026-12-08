// Provider order: auth restores the session first, the repository supplies data
// access to both React and the Zustand autosave store, and toasts back feedback.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-700.css'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './context/AuthProvider'
import { ThemeProvider } from './context/ThemeProvider'
import { RepositoryProvider } from './data/repositoryContext'
import { ToastProvider } from './components/ui/ToastProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <ThemeProvider>
        <RepositoryProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </RepositoryProvider>
      </ThemeProvider>
    </AuthProvider>
  </StrictMode>,
)
