import { useEffect, useRef, useState } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import { Camera, CameraOff } from 'lucide-react'

const REGION_ID = 'barcode-scanner-region'

/** Camera barcode scanner. Calls onDetected once per start; reports errors via onError (e.g. permission denied). */
export default function BarcodeScanner({
  onDetected,
  onError,
}: {
  onDetected: (code: string) => void
  onError: (message: string) => void
}) {
  const [running, setRunning] = useState(false)
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const handled = useRef(false)

  const stop = async () => {
    const s = scannerRef.current
    scannerRef.current = null
    if (!s) return
    try {
      if (s.isScanning) await s.stop()
      s.clear()
    } catch {
      /* already stopped */
    }
  }

  useEffect(() => {
    return () => {
      void stop()
    }
  }, [])

  const start = async () => {
    handled.current = false
    setRunning(true)
    // Wait for the region div to render.
    await new Promise((r) => setTimeout(r, 0))
    try {
      // Loaded on demand so the library stays out of the main bundle.
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode')
      const scanner = new Html5Qrcode(REGION_ID, {
        verbose: false,
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
        ],
      })
      scannerRef.current = scanner
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (text) => {
          if (handled.current) return
          handled.current = true
          void stop().then(() => {
            setRunning(false)
            onDetected(text)
          })
        },
        () => {
          /* per-frame decode misses are expected */
        },
      )
    } catch (err) {
      await stop()
      setRunning(false)
      const msg = err instanceof Error ? err.message : String(err)
      const denied = /permission|denied|notallowed/i.test(msg)
      onError(
        denied
          ? 'Camera permission was denied. Type the barcode number below instead.'
          : `Could not start the camera (${msg}). Type the barcode number below instead.`,
      )
    }
  }

  return (
    <div className="space-y-3">
      <div
        id={REGION_ID}
        className={`overflow-hidden rounded-xl bg-black ${running ? 'min-h-48' : 'hidden'}`}
      />
      {running ? (
        <button
          type="button"
          onClick={() => void stop().then(() => setRunning(false))}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <CameraOff size={16} /> Stop camera
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void start()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Camera size={16} /> Scan with camera
        </button>
      )}
    </div>
  )
}
