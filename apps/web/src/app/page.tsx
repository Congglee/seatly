'use client'

import { Button } from '@/components/ui/button'
import type { HealthResponse } from '@seatly/shared'
import { useEffect, useState } from 'react'

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

export default function Home() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`${apiUrl}/health`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        return (await response.json()) as HealthResponse
      })
      .then(setHealth)
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : 'Unknown error')
      })
  }, [])

  return (
    <main className="min-h-screen bg-slate-950 p-8 text-slate-100">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-slate-400">Seatly</p>
        <h1 className="mt-2 text-3xl font-semibold">Monorepo scaffold</h1>
        <p className="mt-4 text-slate-300">Web app đang chạy. Kiểm tra API bên dưới.</p>
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-sm">
          {health ? (
            <span className="text-emerald-400">
              API {health.status} · {health.service} · {health.timestamp}
            </span>
          ) : error ? (
            <span className="text-red-400">API offline: {error}</span>
          ) : (
            <span className="text-slate-400">Đang kiểm tra API...</span>
          )}
        </div>
        <div className="mt-6">
          <Button asChild>
            <a href={`${apiUrl}/docs`} target="_blank" rel="noreferrer">
              Mở API docs
            </a>
          </Button>
        </div>
      </div>
    </main>
  )
}
