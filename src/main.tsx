import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AuthProvider, CloudSyncProvider } from './core/auth'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <CloudSyncProvider>
        <App />
      </CloudSyncProvider>
    </AuthProvider>
  </StrictMode>,
)
