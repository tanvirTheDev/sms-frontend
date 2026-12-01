/** @format */
import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { ArrowLeft, Camera, CameraOff, QrCode, LogIn, LogOut } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useScanQr } from '@/features/attendance/hooks'
import type { QrScanResult } from '@/api/attendance'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'

export const Route = createFileRoute('/_authenticated/attendance/scan')({
  component: ScanKioskPage,
})

const ERROR_MESSAGES: Record<string, string> = {
  QR_INVALID: 'Not a valid attendance QR code',
  QR_REVOKED: 'Card revoked — older version, get a new card',
  QR_EXPIRED: 'Card expired — renew the ID card',
  QR_NOT_ENABLED: 'QR attendance not enabled in school settings',
  QR_ALREADY_COMPLETED: 'Already punched IN and OUT today',
  QR_DUPLICATE_SCAN: 'Duplicate scan — wait a moment',
  QR_SELF_ONLY: 'Students can only scan their own card',
  STUDENT_NOT_FOUND: 'Student not found or inactive',
  EMPTY_RESPONSE: 'Empty server response',
}

const FLASH_MS = 2500
const DEDUPE_MS = 5000

type Flash =
  | { ok: true; data: QrScanResult }
  | { ok: false; message: string }

function beep(ok: boolean) {
  try {
    const Ctx = window.AudioContext ?? (window as any).webkitAudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.frequency.value = ok ? 880 : 220
    osc.type = ok ? 'sine' : 'square'
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25)
    osc.start()
    osc.stop(ctx.currentTime + 0.25)
    osc.onended = () => ctx.close()
  } catch {
    // audio blocked — silent mode
  }
}

function ScanKioskPage() {
  const { user } = useAuthStore()
  const schoolId = user?.schoolId ?? ''

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const processingRef = useRef(false)
  const lastScanRef = useRef<{ payload: string; at: number } | null>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [flash, setFlash] = useState<Flash | null>(null)
  const [counts, setCounts] = useState({ in: 0, out: 0 })

  const { mutateAsync: scanQr } = useScanQr(schoolId)

  const requestWakeLock = useCallback(async () => {
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen')
    } catch {
      // unsupported or denied — kiosk still works
    }
  }, [])

  const handleDecode = useCallback(
    async (decodedText: string) => {
      if (processingRef.current) return
      const now = Date.now()
      const last = lastScanRef.current
      if (last && last.payload === decodedText && now - last.at < DEDUPE_MS) return

      processingRef.current = true
      lastScanRef.current = { payload: decodedText, at: now }
      try {
        scannerRef.current?.pause(true)
      } catch { /* not running */ }

      try {
        const data = await scanQr(decodedText)
        setCounts((c) => (data.punch === 'IN' ? { ...c, in: c.in + 1 } : { ...c, out: c.out + 1 }))
        setFlash({ ok: true, data })
        beep(true)
      } catch (e: any) {
        const raw: string = e?.response?.data?.message ?? e?.message ?? 'NETWORK_ERROR'
        setFlash({ ok: false, message: ERROR_MESSAGES[raw] ?? raw })
        beep(false)
      } finally {
        resumeTimerRef.current = setTimeout(() => {
          setFlash(null)
          processingRef.current = false
          try {
            scannerRef.current?.resume()
          } catch { /* not running */ }
        }, FLASH_MS)
      }
    },
    [scanQr],
  )

  // keep latest handler without re-binding camera callback
  const handlerRef = useRef(handleDecode)
  useEffect(() => { handlerRef.current = handleDecode }, [handleDecode])

  const startCamera = useCallback(async () => {
    if (scannerRef.current) return
    setCameraError(null)
    const scanner = new Html5Qrcode('qr-reader', false)
    scannerRef.current = scanner
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => { void handlerRef.current(decodedText) },
        () => { /* per-frame miss — ignore */ },
      )
      setCameraOn(true)
      void requestWakeLock()
    } catch {
      scannerRef.current = null
      setCameraError('Camera unavailable — allow camera permission (requires HTTPS or localhost), then press Start.')
    }
  }, [requestWakeLock])

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current
    if (!scanner) return
    try {
      await scanner.stop()
      scanner.clear()
    } catch { /* already stopped */ }
    scannerRef.current = null
    setCameraOn(false)
    await wakeLockRef.current?.release().catch(() => {})
    wakeLockRef.current = null
  }, [])

  useEffect(() => {
    void startCamera()
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && scannerRef.current) {
        void requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current)
      void stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="p-4 max-w-xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link to="/attendance">
            <Button size="sm" variant="ghost"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <QrCode className="h-5 w-5" /> QR Attendance Kiosk
          </h1>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Badge variant="outline" className="gap-1"><LogIn className="h-3 w-3" /> {counts.in}</Badge>
          <Badge variant="outline" className="gap-1"><LogOut className="h-3 w-3" /> {counts.out}</Badge>
        </div>
      </div>

      {/* Viewer */}
      <div className="relative rounded-xl overflow-hidden border bg-black min-h-80">
        <div id="qr-reader" className="w-full" />

        {!cameraOn && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white bg-zinc-900">
            {cameraError
              ? <p className="text-sm text-red-300 px-6 text-center max-w-sm">{cameraError}</p>
              : <p className="text-sm text-zinc-400">Starting camera…</p>}
            <Button size="sm" onClick={() => void startCamera()} disabled={!!scannerRef.current}>
              <Camera className="h-4 w-4 mr-1.5" /> Start camera
            </Button>
          </div>
        )}

        {/* Result flash */}
        {flash && (
          <div
            className={cn(
              'absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-6 transition-colors',
              flash.ok ? 'bg-emerald-600/95 text-white' : 'bg-red-600/95 text-white',
            )}
          >
            {flash.ok ? (
              <>
                <div className="h-20 w-20 rounded-full overflow-hidden bg-white/20 flex items-center justify-center text-3xl font-bold shrink-0">
                  {flash.data.photo
                    ? <img src={flash.data.photo} alt="" className="h-full w-full object-cover" />
                    : flash.data.studentName.charAt(0).toUpperCase()}
                </div>
                <p className="text-2xl font-bold leading-tight">{flash.data.studentName}</p>
                {flash.data.nameBn && <p className="text-lg opacity-90">{flash.data.nameBn}</p>}
                <p className="text-sm opacity-90">
                  Roll {flash.data.roll} · {flash.data.className} – {flash.data.sectionName}
                </p>
                <p className="text-4xl font-extrabold tracking-wide mt-1">
                  {flash.data.punch === 'IN' ? 'IN ✓' : 'OUT ✓'}
                </p>
                <p className="text-sm opacity-90">
                  {format(new Date(flash.data.time), 'hh:mm a')} · {flash.data.status}
                </p>
              </>
            ) : (
              <>
                <p className="text-3xl font-bold">✕</p>
                <p className="text-lg font-semibold max-w-xs">{flash.message}</p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          First scan of the day = IN, second = OUT. Hold the card QR inside the box.
        </p>
        {cameraOn && (
          <Button size="sm" variant="outline" onClick={() => void stopCamera()}>
            <CameraOff className="h-4 w-4 mr-1.5" /> Stop
          </Button>
        )}
      </div>
    </div>
  )
}
