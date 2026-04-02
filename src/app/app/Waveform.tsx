"use client"

import { useEffect, useRef, useState } from "react"

type Props = {
  file: File | null
}

type Peak = number

function computePeaks(samples: Float32Array, buckets: number): Peak[] {
  if (buckets <= 0) return []
  const step = Math.max(1, Math.floor(samples.length / buckets))
  const peaks: Peak[] = []
  for (let i = 0; i < buckets; i++) {
    const start = i * step
    const end = Math.min(samples.length, start + step)
    let max = 0
    for (let j = start; j < end; j++) max = Math.max(max, Math.abs(samples[j] ?? 0))
    peaks.push(max)
  }
  return peaks
}

export default function Waveform({ file }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!file) {
      setStatus("idle")
      return
    }

    let cancelled = false
    setStatus("loading")

    ;(async () => {
      try {
        const buf = await file.arrayBuffer()
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)()
        const audioBuffer = await audioCtx.decodeAudioData(buf.slice(0))
        const channel = audioBuffer.getChannelData(0)
        const peaks = computePeaks(channel, 400)

        if (cancelled) return

        const w = canvas.clientWidth || 400
        const h = canvas.clientHeight || 64
        canvas.width = w
        canvas.height = h

        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = "rgba(255,255,255,0.08)"
        ctx.fillRect(0, 0, w, h)

        ctx.strokeStyle = "rgba(52, 211, 153, 0.9)"
        ctx.lineWidth = 1
        ctx.beginPath()
        const mid = h / 2
        for (let i = 0; i < peaks.length; i++) {
          const x = (i / (peaks.length - 1)) * w
          const y = peaks[i]! * (h / 2)
          ctx.moveTo(x, mid - y)
          ctx.lineTo(x, mid + y)
        }
        ctx.stroke()

        setStatus("ready")
        void audioCtx.close()
      } catch {
        if (!cancelled) setStatus("error")
      }
    })()

    return () => {
      cancelled = true
    }
  }, [file])

  return (
    <div className="rounded-md border border-white/10 bg-black/20 p-2">
      <div className="mb-1 flex items-center justify-between text-xs text-zinc-300">
        <span>Waveform</span>
        <span className="text-zinc-500">{status}</span>
      </div>
      <canvas ref={canvasRef} className="h-16 w-full rounded bg-black" />
      <div className="mt-1 text-[10px] text-zinc-500">
        {file ? "Nota: decodeAudioData puede fallar en algunos videos; funciona mejor con audio/*." : "Selecciona un archivo."}
      </div>
    </div>
  )
}

