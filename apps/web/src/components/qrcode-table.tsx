'use client'

import { getTableLink } from '@/lib/utils/table-link'
import QRCode from 'qrcode'
import { useEffect, useRef } from 'react'

interface QRCodeTableProps {
  token: string
  tableName: string
  width?: number
}

export default function QRCodeTable({ token, tableName, width = 250 }: QRCodeTableProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    canvas.height = width
    canvas.width = width

    const canvasContext = canvas.getContext('2d')
    if (!canvasContext) return

    canvasContext.fillStyle = '#fff'
    canvasContext.fillRect(0, 0, canvas.width, canvas.height)

    const virtualCanvas = document.createElement('canvas')

    QRCode.toCanvas(virtualCanvas, getTableLink(token), { width, margin: 4 }, (error: Error | null | undefined) => {
      if (error) {
        console.error(error)
        return
      }
      canvasContext.drawImage(virtualCanvas, 0, 0, width, width)
    })
  }, [token, width])

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div className="overflow-hidden rounded-md border border-border/50 bg-white p-0.5">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Mã QR gọi món tại ${tableName}`}
          style={{ width, height: width }}
          className="block rounded-sm"
        />
      </div>
      <div className="flex flex-col items-center gap-0.5 text-center">
        <span className="text-xs font-medium leading-tight">{tableName}</span>
        <span className="text-xs leading-tight text-muted-foreground">Quét mã QR để gọi món</span>
      </div>
    </div>
  )
}
