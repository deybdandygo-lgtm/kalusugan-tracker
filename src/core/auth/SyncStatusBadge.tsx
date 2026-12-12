import { Cloud, CloudOff, RefreshCw } from 'lucide-react'
import { useCloudSync } from './useCloudSync'

export default function SyncStatusBadge({ compact = false }: { compact?: boolean }) {
  const { status, errorMessage, retrySync } = useCloudSync()

  if (status === 'idle') return null

  if (status === 'syncing') {
    return (
      <span
        role="status"
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
        }`}
      >
        <RefreshCw size={compact ? 10 : 12} className="shrink-0 animate-spin" />
        <span>Syncing…</span>
      </span>
    )
  }

  if (status === 'synced') {
    return (
      <span
        role="status"
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
        }`}
      >
        <Cloud size={compact ? 10 : 12} className="shrink-0" />
        <span>Synced</span>
      </span>
    )
  }

  if (status === 'offline') {
    return (
      <span
        role="status"
        title="Changes are saved locally and will sync automatically when you reconnect."
        className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
        }`}
      >
        <CloudOff size={compact ? 10 : 12} className="shrink-0" />
        <span>{compact ? 'Offline' : 'Offline (Saved Locally)'}</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={() => void retrySync()}
      title={errorMessage ? `Sync issue: ${errorMessage}. Click to retry.` : 'Sync paused. Click to retry.'}
      className={`inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 font-medium text-rose-700 hover:bg-rose-100 ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs'
      }`}
    >
      <CloudOff size={compact ? 10 : 12} className="shrink-0" />
      <span>{compact ? 'Retry Sync' : 'Saved Locally · Retry Sync'}</span>
    </button>
  )
}
