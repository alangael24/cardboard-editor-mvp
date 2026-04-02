"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import * as Y from "yjs"
import { WebsocketProvider } from "y-websocket"

import type { Clip, Effect, Timeline } from "@/lib/timeline"
import { createEmptyTimeline } from "@/lib/timeline"

type SharedClip = {
  id: string
  sourceId: string
  label: string | null
  inPoint: number
  outPoint: number
  position: number
  effectsJson: string
}

export type CollabCursor = {
  clientId: number
  name: string
  color: string
  playhead: number
}

export type CollabStatus = "off" | "local" | "connecting" | "connected" | "disconnected" | "error"

function stableColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  const hue = h % 360
  return `hsl(${hue} 80% 60%)`
}

function parseEffects(effectsJson: string): Effect[] {
  try {
    const parsed = JSON.parse(effectsJson) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed as Effect[]
  } catch {
    return []
  }
}

function serializeEffects(effects: Effect[]) {
  return JSON.stringify(effects)
}

function mapToSharedClip(m: Y.Map<unknown>): SharedClip | null {
  const id = m.get("id")
  const sourceId = m.get("sourceId")
  if (typeof id !== "string" || typeof sourceId !== "string") return null

  const label = m.get("label")
  const inPoint = m.get("inPoint")
  const outPoint = m.get("outPoint")
  const position = m.get("position")
  const effectsJson = m.get("effects")

  return {
    id,
    sourceId,
    label: typeof label === "string" ? label : null,
    inPoint: typeof inPoint === "number" ? inPoint : 0,
    outPoint: typeof outPoint === "number" ? outPoint : 5,
    position: typeof position === "number" ? position : 0,
    effectsJson: typeof effectsJson === "string" ? effectsJson : "[]"
  }
}

function sharedToClip(sc: SharedClip): Clip {
  return {
    id: sc.id,
    sourceId: sc.sourceId,
    inPoint: sc.inPoint,
    outPoint: sc.outPoint,
    position: sc.position,
    effects: parseEffects(sc.effectsJson)
  }
}

function computeTimeline(clips: Clip[]): Timeline {
  const base = createEmptyTimeline()
  base.tracks[0]!.clips = clips
  base.duration = clips.reduce((max, c) => Math.max(max, c.position + Math.max(0, c.outPoint - c.inPoint)), 0)
  return base
}

export function useYTimeline(args: {
  room: string | null
  wsUrl: string | null
  user: { id: string; name: string } | null
}) {
  const { room, wsUrl, user } = args

  const [status, setStatus] = useState<CollabStatus>("off")
  const [timeline, setTimeline] = useState<Timeline>(() => createEmptyTimeline())
  const [cursors, setCursors] = useState<CollabCursor[]>([])
  const [localClientId, setLocalClientId] = useState<number | null>(null)

  const providerRef = useRef<WebsocketProvider | null>(null)
  const ydocRef = useRef<Y.Doc | null>(null)
  const yclipsRef = useRef<Y.Array<Y.Map<unknown>> | null>(null)
  const undoRef = useRef<Y.UndoManager | null>(null)

  const localName = user?.name ?? "anon"
  const localColor = useMemo(() => stableColor(user?.id ?? "anon"), [user?.id])

  useEffect(() => {
    if (!room) {
      setStatus("off")
      setTimeline(createEmptyTimeline())
      setCursors([])
      return
    }

    const ydoc = new Y.Doc()
    ydocRef.current = ydoc

    const yclips = ydoc.getArray<Y.Map<unknown>>("clips")
    yclipsRef.current = yclips

    const undo = new Y.UndoManager(yclips, { trackedOrigins: new Set([null]) })
    undoRef.current = undo

    const recompute = () => {
      const clips = yclips
        .toArray()
        .map(mapToSharedClip)
        .filter((x): x is SharedClip => x !== null)
        .map(sharedToClip)
        .sort((a, b) => a.position - b.position)
      setTimeline(computeTimeline(clips))
    }

    recompute()
    yclips.observeDeep(recompute)

    let awarenessCleanup: (() => void) | null = null

    if (wsUrl) {
      setStatus("connecting")
      const provider = new WebsocketProvider(wsUrl, room, ydoc, { connect: true })
      providerRef.current = provider

      provider.on("status", (event: { status: "connecting" | "connected" | "disconnected" }) => {
        setStatus(event.status)
      })

      const awareness = provider.awareness
      setLocalClientId(awareness.clientID)
      awareness.setLocalStateField("user", { id: user?.id ?? "anon", name: localName, color: localColor })
      awareness.setLocalStateField("cursor", { playhead: 0 })

      const updateCursors = () => {
        const list: CollabCursor[] = []
        for (const [clientId, state] of awareness.getStates().entries()) {
          const st = state as any
          const u = st?.user
          const c = st?.cursor
          if (!u || !c) continue
          const name = typeof u.name === "string" ? u.name : "anon"
          const color = typeof u.color === "string" ? u.color : stableColor(String(clientId))
          const playhead = typeof c.playhead === "number" ? c.playhead : 0
          list.push({ clientId, name, color, playhead })
        }
        setCursors(list)
      }

      awareness.on("change", updateCursors)
      updateCursors()

      awarenessCleanup = () => {
        try {
          awareness.off("change", updateCursors)
        } catch {
          // ignore
        }
      }
    } else {
      setStatus("local")
      setLocalClientId(null)
      setCursors([])
    }

    return () => {
      try {
        yclips.unobserveDeep(recompute)
      } catch {
        // ignore
      }
      try {
        awarenessCleanup?.()
      } catch {
        // ignore
      }
      providerRef.current?.destroy()
      ydoc.destroy()
      providerRef.current = null
      ydocRef.current = null
      yclipsRef.current = null
      undoRef.current = null
      setStatus("off")
      setCursors([])
      setLocalClientId(null)
    }
  }, [room, wsUrl, user?.id, localName, localColor])

  const addClip = useCallback((clip: Clip, label?: string | null) => {
    const yclips = yclipsRef.current
    if (!yclips) return
    const m = new Y.Map<unknown>()
    m.set("id", clip.id)
    m.set("sourceId", clip.sourceId)
    m.set("label", label ?? null)
    m.set("inPoint", clip.inPoint)
    m.set("outPoint", clip.outPoint)
    m.set("position", clip.position)
    m.set("effects", serializeEffects(clip.effects ?? []))
    yclips.push([m])
  }, [])

  const updateClip = useCallback((clipId: string, patch: Partial<Clip> & { label?: string | null }) => {
    const yclips = yclipsRef.current
    if (!yclips) return
    const target = yclips.toArray().find((m) => m.get("id") === clipId)
    if (!target) return
    if (typeof patch.sourceId === "string") target.set("sourceId", patch.sourceId)
    if (typeof patch.label === "string" || patch.label === null) target.set("label", patch.label)
    if (typeof patch.inPoint === "number") target.set("inPoint", patch.inPoint)
    if (typeof patch.outPoint === "number") target.set("outPoint", patch.outPoint)
    if (typeof patch.position === "number") target.set("position", patch.position)
    if (Array.isArray(patch.effects)) target.set("effects", serializeEffects(patch.effects))
  }, [])

  const removeClip = useCallback((clipId: string) => {
    const yclips = yclipsRef.current
    if (!yclips) return
    const arr = yclips.toArray()
    const idx = arr.findIndex((m) => m.get("id") === clipId)
    if (idx < 0) return
    yclips.delete(idx, 1)
  }, [])

  const replaceTimeline = useCallback((nextTimeline: Timeline, labels?: Record<string, string | null>) => {
    const yclips = yclipsRef.current
    const ydoc = ydocRef.current
    if (!yclips || !ydoc) {
      setTimeline(nextTimeline)
      return
    }

    ydoc.transact(() => {
      if (yclips.length > 0) yclips.delete(0, yclips.length)
      for (const clip of nextTimeline.tracks[0]?.clips ?? []) {
        const m = new Y.Map<unknown>()
        m.set("id", clip.id)
        m.set("sourceId", clip.sourceId)
        m.set("label", labels?.[clip.sourceId] ?? null)
        m.set("inPoint", clip.inPoint)
        m.set("outPoint", clip.outPoint)
        m.set("position", clip.position)
        m.set("effects", serializeEffects(clip.effects ?? []))
        yclips.push([m])
      }
    })
  }, [])

  const setPlayhead = useCallback((playhead: number) => {
    const provider = providerRef.current
    provider?.awareness.setLocalStateField("cursor", { playhead })
  }, [])

  const undo = useCallback(() => undoRef.current?.undo(), [])
  const redo = useCallback(() => undoRef.current?.redo(), [])

  return {
    status,
    localClientId,
    timeline,
    cursors,
    addClip,
    updateClip,
    removeClip,
    replaceTimeline,
    setPlayhead,
    undo,
    redo
  }
}
