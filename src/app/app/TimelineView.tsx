"use client"

import type { PointerEvent } from "react"
import { useMemo, useRef, useState } from "react"

import type { Clip, Timeline } from "@/lib/timeline"
import type { CollabCursor } from "@/lib/collab/useYTimeline"

type Props = {
  timeline: Timeline
  playhead: number
  cursors: CollabCursor[]
  selectedClipId: string | null
  onSelectClip: (clipId: string) => void
  onMoveClip: (clipId: string, position: number) => void
}

const PX_PER_SEC = 80
const TRACK_H = 64

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

export default function TimelineView({
  timeline,
  playhead,
  cursors,
  selectedClipId,
  onSelectClip,
  onMoveClip
}: Props) {
  const clips = timeline.tracks[0]?.clips ?? []
  const duration = Math.max(timeline.duration, 10)

  const widthPx = Math.max(600, duration * PX_PER_SEC + 200)

  const [dragging, setDragging] = useState<{
    clipId: string
    startClientX: number
    startPos: number
    moved: boolean
  } | null>(null)

  const trackRef = useRef<HTMLDivElement | null>(null)

  const grid = useMemo(() => {
    const seconds = Math.ceil(duration)
    return Array.from({ length: seconds + 1 }, (_, i) => i)
  }, [duration])

  function onClipPointerDown(e: PointerEvent<HTMLButtonElement>, clip: Clip) {
    e.preventDefault()
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDragging({ clipId: clip.id, startClientX: e.clientX, startPos: clip.position, moved: false })
    onSelectClip(clip.id)
  }

  function onClipPointerMove(e: PointerEvent<HTMLButtonElement>) {
    if (!dragging) return
    const dx = e.clientX - dragging.startClientX
    const dt = dx / PX_PER_SEC
    const nextPos = clamp(dragging.startPos + dt, 0, 60 * 60)
    const moved = dragging.moved || Math.abs(dx) > 2
    setDragging((s) => (s ? { ...s, moved } : s))
    onMoveClip(dragging.clipId, nextPos)
  }

  function onClipPointerUp(e: PointerEvent<HTMLButtonElement>) {
    if (!dragging) return
    try {
      ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
    setDragging(null)
  }

  return (
    <div className="h-full w-full overflow-auto rounded-lg border border-white/10 bg-white/5">
      <div className="relative" style={{ width: widthPx, height: TRACK_H }}>
        {/* grid */}
        {grid.map((sec) => (
          <div key={sec} className="absolute top-0 h-full border-l border-white/10" style={{ left: sec * PX_PER_SEC }}>
            <div className="absolute top-1 -translate-x-1/2 text-[10px] text-zinc-400">{sec}s</div>
          </div>
        ))}

        {/* local playhead */}
        <div className="absolute top-0 h-full w-px bg-emerald-300" style={{ left: playhead * PX_PER_SEC }} />

        {/* remote cursors */}
        {cursors.map((c) => (
          <div key={c.clientId} className="absolute top-0 h-full w-px" style={{ left: c.playhead * PX_PER_SEC, backgroundColor: c.color }}>
            <div className="absolute top-0 left-1 whitespace-nowrap rounded bg-black/70 px-1 py-0.5 text-[10px]" style={{ color: c.color }}>
              {c.name}
            </div>
          </div>
        ))}

        <div ref={trackRef} className="absolute inset-0">
          {clips.map((clip) => {
            const len = Math.max(0.2, clip.outPoint - clip.inPoint)
            const left = clip.position * PX_PER_SEC
            const w = Math.max(24, len * PX_PER_SEC)
            const isSelected = clip.id === selectedClipId
            return (
              <button
                key={clip.id}
                type="button"
                onPointerDown={(e) => onClipPointerDown(e, clip)}
                onPointerMove={onClipPointerMove}
                onPointerUp={onClipPointerUp}
                className={[
                  "absolute top-7 h-8 rounded-md border px-2 text-left text-xs",
                  isSelected ? "border-emerald-300 bg-emerald-300/20" : "border-white/10 bg-black/30 hover:bg-black/40"
                ].join(" ")}
                style={{ left, width: w }}
                title={clip.sourceId}
              >
                <div className="truncate font-semibold">{clip.sourceId.slice(0, 8)}</div>
                <div className="truncate text-[10px] text-zinc-400">
                  {clip.position.toFixed(2)}s · {(clip.outPoint - clip.inPoint).toFixed(2)}s
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

