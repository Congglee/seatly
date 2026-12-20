import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'

interface VietQrCodeProps {
  value: string
  size?: number
  className?: string
  alt?: string
}

export default function VietQrCode({ value, size = 200, className, alt = 'Mã QR VietQR' }: VietQrCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isReady, setIsReady] = useState(false)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let cancelled = false
    const renderSize = size * 2

    setIsReady(false)
    setHasError(false)

    QRCode.toCanvas(
      canvas,
      value,
      {
        width: renderSize,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      },
      (error: Error | null | undefined) => {
        if (cancelled) return
        if (error) {
          setHasError(true)
          return
        }
        // qrcode sets inline pixel dimensions on the canvas, which would overflow the wrapper and clip the QR.
        canvas.style.removeProperty('width')
        canvas.style.removeProperty('height')
        setIsReady(true)
      },
    )

    return () => {
      cancelled = true
    }
  }, [size, value])

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-2',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        className={cn('size-full object-contain transition-opacity', isReady ? 'opacity-100' : 'opacity-0')}
      />
      {!isReady && !hasError ? <Skeleton className="absolute inset-2 rounded-md" /> : null}
      {hasError ? (
        <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs text-muted-foreground">
          Không thể tạo mã QR
        </span>
      ) : null}
    </div>
  )
}
