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
import { RepositoryProvider } from './data/repositoryContext'
import { ToastProvider } from './components/ui/ToastProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RepositoryProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </RepositoryProvider>
    </AuthProvider>
  </StrictMode>,
)
