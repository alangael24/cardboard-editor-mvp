"use client"

import { useEffect, useMemo, useRef, useState } from "react"

// BYPASS: mock Clerk para testing sin auth
type MockUser = {
  id: string
  fullName: string | null
  username?: string | null
  primaryEmailAddress?: { emailAddress: string } | null
}

const useUser = () => ({
  user: {
    id: "test-user-123",
    fullName: "Test User",
    username: null,
    primaryEmailAddress: null
  } as MockUser,
  isLoaded: true
})
const UserButton = () => (
  <div className="h-8 w-8 rounded-full bg-emerald-500 flex items-center justify-center text-xs font-bold">T</div>
)

import type { Clip, Effect } from "@/lib/timeline"
import { trpc } from "@/trpc/react"
import { useYTimeline } from "@/lib/collab/useYTimeline"
import ProcessedPreview from "@/app/app/ProcessedPreview"
import TimelineView from "@/app/app/TimelineView"
import Waveform from "@/app/app/Waveform"
import WorkflowPanel from "@/app/app/WorkflowPanel"

type Asset = {
  id: string
  name: string
  mimeType: string
  url: string
  file: File
}

type Caption = {
  start: number
  end: number
  text: string
}

type BasicEffect = {
  brightness: number
  contrast: number
  saturation: number
}

type Keyframe = { t: number; v: number }
type BasicKeyframes = {
  brightness: Keyframe[]
  contrast: Keyframe[]
  saturation: Keyframe[]
}

const BASIC_EFFECT_TYPE = "effect.basic"

function createId(prefix: string) {
  return globalThis.crypto?.randomUUID?.() ?? `${prefix}_${Math.random().toString(16).slice(2)}`
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function parseNum(v: unknown, fallback: number) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback
}

function parseKeyframes(v: unknown): Keyframe[] {
  if (!Array.isArray(v)) return []
  const out: Keyframe[] = []
  for (const k of v) {
    if (!k || typeof k !== "object") continue
    const t = (k as any).t
    const val = (k as any).v
    if (typeof t === "number" && typeof val === "number") out.push({ t, v: val })
  }
  out.sort((a, b) => a.t - b.t)
  return out
}

function evalKeyframes(keyframes: Keyframe[], base: number, t: number) {
  if (keyframes.length === 0) return base
  if (t <= keyframes[0]!.t) return keyframes[0]!.v
  const last = keyframes[keyframes.length - 1]!
  if (t >= last.t) return last.v

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i]!
    const b = keyframes[i + 1]!
    if (t < a.t || t > b.t) continue
    const p = (t - a.t) / Math.max(1e-9, b.t - a.t)
    return a.v + (b.v - a.v) * p
  }
  return base
}

function getBasicEffectFromClip(clip: Clip | null): { effect: BasicEffect; keyframes: BasicKeyframes } {
  const fallback = {
    effect: { brightness: 0, contrast: 1, saturation: 1 },
    keyframes: { brightness: [], contrast: [], saturation: [] }
  }
  if (!clip) return fallback

  const fx = clip.effects.find((e) => e.type === BASIC_EFFECT_TYPE)
  if (!fx) return fallback

  const p = fx.params as any
  const k = p?.keyframes ?? {}
  return {
    effect: {
      brightness: parseNum(p?.brightness, 0),
      contrast: parseNum(p?.contrast, 1),
      saturation: parseNum(p?.saturation, 1)
    },
    keyframes: {
      brightness: parseKeyframes(k?.brightness),
      contrast: parseKeyframes(k?.contrast),
      saturation: parseKeyframes(k?.saturation)
    }
  }
}

function upsertBasicEffect(effects: Effect[], next: { effect?: Partial<BasicEffect>; keyframes?: Partial<BasicKeyframes> }) {
  const idx = effects.findIndex((e) => e.type === BASIC_EFFECT_TYPE)
  const baseFx: Effect =
    idx >= 0
      ? effects[idx]!
      : {
          id: createId("fx"),
          type: BASIC_EFFECT_TYPE,
          params: { brightness: 0, contrast: 1, saturation: 1, keyframes: {} }
        }

  const baseParams = (baseFx.params ?? {}) as any
  const baseKeyframes = (baseParams.keyframes ?? {}) as any

  const mergedKeyframes = {
    brightness: next.keyframes?.brightness ?? baseKeyframes.brightness ?? [],
    contrast: next.keyframes?.contrast ?? baseKeyframes.contrast ?? [],
    saturation: next.keyframes?.saturation ?? baseKeyframes.saturation ?? []
  }

  const mergedParams = {
    ...baseParams,
    ...(next.effect ?? {}),
    keyframes: mergedKeyframes
  }

  const mergedFx: Effect = { ...baseFx, params: mergedParams }

  const out = [...effects]
  if (idx >= 0) out[idx] = mergedFx
  else out.push(mergedFx)
  return out
}

export default function EditorClient() {
  const { user, isLoaded } = useUser()
  const collabUser = useMemo(() => {
    if (!isLoaded || !user) return null
    const name =
      user.fullName ??
      user.username ??
      user.primaryEmailAddress?.emailAddress ??
      user.id.slice(0, 6)
    return { id: user.id, name }
  }, [isLoaded, user])

  const [assets, setAssets] = useState<Asset[]>([])
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null)
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [projectId, setProjectId] = useState<string | null>(null)
  const [previewTime, setPreviewTime] = useState(0)

  const [aiText, setAiText] = useState("")
  const [aiAgentResponse, setAiAgentResponse] = useState<{
    message?: string
    actions?: Array<{ tool: string; result: any }>
    error?: string
  } | null>(null)

  const [searchText, setSearchText] = useState("")
  const [transcriptionText, setTranscriptionText] = useState("")
  const [transcriptionIdByAsset, setTranscriptionIdByAsset] = useState<Record<string, string>>({})
  const [captionsByAsset, setCaptionsByAsset] = useState<Record<string, Caption[]>>({})

  const projectCreate = trpc.project.create.useMutation()
  const storageUpload = trpc.storage.upload.useMutation()
  const transcriptionCreate = trpc.transcription.create.useMutation()
  const captionsGenerate = trpc.captions.generate.useMutation()
  const aiAgent = trpc.aiAgent.execute.useMutation()

  const mediaSearch = trpc.media.search.useQuery(
    { projectId: projectId ?? undefined, query: searchText || "x" },
    { enabled: false }
  )

  useEffect(() => {
    const cached = globalThis.localStorage?.getItem("cardboard:mvp:projectId")
    if (cached) {
      setProjectId(cached)
      return
    }

    projectCreate.mutate(
      { name: "Untitled" },
      {
        onSuccess: (p) => {
          globalThis.localStorage?.setItem("cardboard:mvp:projectId", p.id)
          setProjectId(p.id)
        }
      }
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const collab = useYTimeline({
    room: projectId,
    wsUrl: process.env.NEXT_PUBLIC_WS_URL ?? null,
    user: collabUser
  })

  const remoteCursors = useMemo(() => {
    return collab.cursors.filter((c) => c.clientId !== collab.localClientId)
  }, [collab.cursors, collab.localClientId])

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  )
  const workflowAssets = useMemo(
    () => assets.map((asset) => ({ id: asset.id, name: asset.name, mimeType: asset.mimeType })),
    [assets]
  )

  const clips = useMemo(() => collab.timeline.tracks[0]?.clips ?? [], [collab.timeline])
  const selectedClip = useMemo(() => clips.find((c) => c.id === selectedClipId) ?? null, [clips, selectedClipId])

  useEffect(() => {
    if (!selectedClipId) return
    if (clips.some((c) => c.id === selectedClipId)) return
    const t = setTimeout(() => {
      if (!clips.some((c) => c.id === selectedClipId)) setSelectedClipId(null)
    }, 250)
    return () => clearTimeout(t)
  }, [clips, selectedClipId])

  const basicFx = useMemo(() => getBasicEffectFromClip(selectedClip), [selectedClip])
  const effectAtTime: BasicEffect = useMemo(() => {
    const t = previewTime
    return {
      brightness: evalKeyframes(basicFx.keyframes.brightness, basicFx.effect.brightness, t),
      contrast: evalKeyframes(basicFx.keyframes.contrast, basicFx.effect.contrast, t),
      saturation: evalKeyframes(basicFx.keyframes.saturation, basicFx.effect.saturation, t)
    }
  }, [basicFx, previewTime])

  const activeCaption = useMemo(() => {
    if (!selectedAssetId) return null
    const caps = captionsByAsset[selectedAssetId]
    if (!caps) return null
    const c = caps.find((x) => previewTime >= x.start && previewTime < x.end)
    return c?.text ?? null
  }, [captionsByAsset, previewTime, selectedAssetId])

  const lastAwarenessTimeRef = useRef(0)
  useEffect(() => {
    const last = lastAwarenessTimeRef.current
    if (Math.abs(previewTime - last) < 0.05) return
    lastAwarenessTimeRef.current = previewTime
    collab.setPlayhead(previewTime)
  }, [collab, previewTime])

  async function onImportFiles(files: FileList | null) {
    if (!files || files.length === 0) return

    const nextAssets: Asset[] = []

    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file)
      let id = createId("asset")
      if (projectId) {
        try {
          const res = await storageUpload.mutateAsync({
            projectId,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size
          })
          id = res.asset.id
        } catch {
          // keep local id
        }
      }

      nextAssets.push({ id, name: file.name, mimeType: file.type, url, file })
    }

    setAssets((prev) => [...nextAssets, ...prev])
    if (!selectedAssetId) setSelectedAssetId(nextAssets[0]?.id ?? null)
  }

  function addClipFromSelected() {
    if (!selectedAsset) return
    const clip: Clip = {
      id: createId("clip"),
      sourceId: selectedAsset.id,
      inPoint: 0,
      outPoint: 5,
      position: collab.timeline.duration,
      effects: []
    }
    collab.addClip(clip, selectedAsset.name)
    setSelectedClipId(clip.id)
  }

  function updateBasicParam(key: keyof BasicEffect, value: number) {
    if (!selectedClip) return
    const nextEffects = upsertBasicEffect(selectedClip.effects, { effect: { [key]: value } as Partial<BasicEffect> })
    collab.updateClip(selectedClip.id, { effects: nextEffects })
  }

  function addKeyframeFor(key: keyof BasicEffect, value: number) {
    if (!selectedClip) return
    const current = getBasicEffectFromClip(selectedClip)
    const existing = current.keyframes[key].filter((k) => Math.abs(k.t - previewTime) > 1e-3)
    const next = [...existing, { t: previewTime, v: value }].sort((a, b) => a.t - b.t)
    const nextEffects = upsertBasicEffect(selectedClip.effects, { keyframes: { [key]: next } as Partial<BasicKeyframes> })
    collab.updateClip(selectedClip.id, { effects: nextEffects })
  }

  function removeKeyframeFor(key: keyof BasicEffect, t: number) {
    if (!selectedClip) return
    const current = getBasicEffectFromClip(selectedClip)
    const next = current.keyframes[key].filter((k) => Math.abs(k.t - t) > 1e-3)
    const nextEffects = upsertBasicEffect(selectedClip.effects, { keyframes: { [key]: next } as Partial<BasicKeyframes> })
    collab.updateClip(selectedClip.id, { effects: nextEffects })
  }

  return (
    <div className="grid h-full grid-cols-[360px_1fr] gap-0">
      <aside className="overflow-auto border-r border-white/10 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Media</h2>
          <label className="cursor-pointer rounded-md bg-white px-3 py-1 text-sm font-medium text-zinc-900">
            Import
            <input
              type="file"
              className="hidden"
              accept="video/*,audio/*"
              multiple
              onChange={(e) => void onImportFiles(e.target.files)}
            />
          </label>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {assets.length === 0 ? <p className="text-sm text-zinc-400">Importa un video o audio para empezar.</p> : null}
          {assets.map((asset) => (
            <button
              key={asset.id}
              onClick={() => setSelectedAssetId(asset.id)}
              className={[
                "rounded-md border px-3 py-2 text-left text-sm",
                asset.id === selectedAssetId ? "border-white/30 bg-white/10" : "border-white/10 hover:bg-white/5"
              ].join(" ")}
            >
              <div className="truncate font-medium">{asset.name}</div>
              <div className="truncate text-xs text-zinc-400">{asset.mimeType || "file"}</div>
            </button>
          ))}
        </div>

        <button
          onClick={addClipFromSelected}
          disabled={!selectedAsset}
          className="mt-4 w-full rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-zinc-950 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
        >
          Add clip to timeline
        </button>

        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold text-zinc-200">Semantic search</div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!searchText.trim()) return
              void mediaSearch.refetch()
            }}
          >
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder='e.g. "laugh", "intro"'
              className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none placeholder:text-zinc-500 focus:border-white/30"
            />
            <button
              type="submit"
              className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-zinc-900 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
              disabled={mediaSearch.isFetching || !projectId}
              title={!projectId ? "Creando proyecto…" : ""}
            >
              {mediaSearch.isFetching ? "…" : "Search"}
            </button>
          </form>
          {mediaSearch.data?.results?.length ? (
            <div className="mt-2 rounded-md border border-white/10 bg-black/20 p-2 text-xs">
              <div className="mb-1 font-semibold text-zinc-200">Results</div>
              <ul className="space-y-1 text-zinc-300">
                {mediaSearch.data.results.map((r) => (
                  <li key={r.matchIndex} className="flex items-center justify-between gap-2">
                    <span className="truncate">{r.result}</span>
                    <span className="text-zinc-500">{r.matchType}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="mt-6">
          <Waveform file={selectedAsset?.file ?? null} />
        </div>

        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold text-zinc-200">Captions</div>
          <div className="space-y-2">
            <textarea
              value={transcriptionText}
              onChange={(e) => setTranscriptionText(e.target.value)}
              placeholder="Pega aquí una transcripción (stub)…"
              className="h-24 w-full rounded-md border border-white/10 bg-black/30 p-2 text-xs outline-none placeholder:text-zinc-500 focus:border-white/30"
            />

            <div className="flex gap-2">
              <button
                type="button"
                className="rounded-md bg-white px-3 py-2 text-xs font-semibold text-zinc-900 disabled:bg-white/10 disabled:text-zinc-400"
                disabled={!selectedAssetId || transcriptionCreate.isPending}
                onClick={() => {
                  if (!selectedAssetId) return
                  transcriptionCreate.mutate(
                    { assetId: selectedAssetId, text: transcriptionText },
                    {
                      onSuccess: (t) =>
                        setTranscriptionIdByAsset((prev) => ({ ...prev, [selectedAssetId]: t.id }))
                    }
                  )
                }}
              >
                {transcriptionCreate.isPending ? "…" : "Create transcription"}
              </button>

              <button
                type="button"
                className="rounded-md bg-emerald-400 px-3 py-2 text-xs font-semibold text-zinc-950 disabled:bg-white/10 disabled:text-zinc-400"
                disabled={!selectedAssetId || captionsGenerate.isPending || !transcriptionIdByAsset[selectedAssetId ?? ""]}
                onClick={() => {
                  if (!selectedAssetId) return
                  const tid = transcriptionIdByAsset[selectedAssetId]
                  if (!tid) return
                  captionsGenerate.mutate(
                    { transcriptionId: tid },
                    { onSuccess: (c) => setCaptionsByAsset((prev) => ({ ...prev, [selectedAssetId]: c.captions })) }
                  )
                }}
              >
                {captionsGenerate.isPending ? "…" : "Generate captions"}
              </button>
            </div>

            {selectedAssetId && captionsByAsset[selectedAssetId]?.length ? (
              <div className="rounded-md border border-white/10 bg-black/20 p-2 text-[11px] text-zinc-200">
                <div className="mb-1 font-semibold">Caption editor (MVP)</div>
                <ul className="max-h-40 space-y-1 overflow-auto pr-1">
                  {captionsByAsset[selectedAssetId]!.slice(0, 50).map((c, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="w-20 shrink-0 text-zinc-500">
                        {c.start.toFixed(1)}–{c.end.toFixed(1)}
                      </span>
                      <input
                        value={c.text}
                        onChange={(e) => {
                          const text = e.target.value
                          setCaptionsByAsset((prev) => {
                            const next = structuredClone(prev)
                            const list = next[selectedAssetId]!
                            list[idx] = { ...list[idx]!, text }
                            return next
                          })
                        }}
                        className="w-full rounded border border-white/10 bg-black/30 px-2 py-1 outline-none focus:border-white/30"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 text-sm font-semibold text-zinc-200">Effects (basic)</div>
          {!selectedClip ? (
            <p className="text-sm text-zinc-400">Selecciona un clip en la timeline.</p>
          ) : (
            <div className="space-y-3 rounded-md border border-white/10 bg-black/20 p-3 text-xs">
              <div className="grid grid-cols-[90px_1fr_56px] items-center gap-2">
                <div className="text-zinc-300">Brightness</div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={basicFx.effect.brightness}
                  onChange={(e) => updateBasicParam("brightness", Number(e.target.value))}
                />
                <button
                  type="button"
                  className="rounded bg-white px-2 py-1 font-semibold text-zinc-900"
                  onClick={() => addKeyframeFor("brightness", basicFx.effect.brightness)}
                >
                  +KF
                </button>
              </div>

              <div className="grid grid-cols-[90px_1fr_56px] items-center gap-2">
                <div className="text-zinc-300">Contrast</div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.01}
                  value={basicFx.effect.contrast}
                  onChange={(e) => updateBasicParam("contrast", Number(e.target.value))}
                />
                <button
                  type="button"
                  className="rounded bg-white px-2 py-1 font-semibold text-zinc-900"
                  onClick={() => addKeyframeFor("contrast", basicFx.effect.contrast)}
                >
                  +KF
                </button>
              </div>

              <div className="grid grid-cols-[90px_1fr_56px] items-center gap-2">
                <div className="text-zinc-300">Saturation</div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.01}
                  value={basicFx.effect.saturation}
                  onChange={(e) => updateBasicParam("saturation", Number(e.target.value))}
                />
                <button
                  type="button"
                  className="rounded bg-white px-2 py-1 font-semibold text-zinc-900"
                  onClick={() => addKeyframeFor("saturation", basicFx.effect.saturation)}
                >
                  +KF
                </button>
              </div>

              <div className="text-[11px] text-zinc-400">
                Render @t={previewTime.toFixed(2)}s → b={effectAtTime.brightness.toFixed(2)} c={effectAtTime.contrast.toFixed(2)} s={effectAtTime.saturation.toFixed(2)}
              </div>

              <div className="space-y-2">
                {(["brightness", "contrast", "saturation"] as const).map((k) => (
                  <div key={k}>
                    <div className="mb-1 font-semibold text-zinc-200">Keyframes: {k}</div>
                    {basicFx.keyframes[k].length === 0 ? (
                      <div className="text-[11px] text-zinc-500">none</div>
                    ) : (
                      <ul className="space-y-1">
                        {basicFx.keyframes[k].map((kf) => (
                          <li key={`${kf.t}:${kf.v}`} className="flex items-center justify-between gap-2">
                            <span className="text-zinc-300">
                              {kf.t.toFixed(2)}s → {kf.v.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              className="rounded bg-white/10 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/15"
                              onClick={() => removeKeyframeFor(k, kf.t)}
                            >
                              remove
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      <section className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-white/10 p-4">
          <div>
            <div className="text-sm text-zinc-400">Project</div>
            <div className="font-semibold">{projectId ? projectId.slice(0, 8) : "…"}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>collab:{collab.status}</span>
              <span>·</span>
              <button
                type="button"
                className="rounded bg-white/10 px-2 py-1 text-zinc-200 hover:bg-white/15"
                onClick={collab.undo}
                title="Undo (distributed)"
              >
                Undo
              </button>
              <button
                type="button"
                className="rounded bg-white/10 px-2 py-1 text-zinc-200 hover:bg-white/15"
                onClick={collab.redo}
                title="Redo (distributed)"
              >
                Redo
              </button>
            </div>
            <UserButton />
          </div>
        </header>

        <div className="grid flex-1 grid-rows-[1fr_300px]">
          <div className="p-4">
            <div className="mb-2 text-sm font-medium text-zinc-200">Preview (Canvas/WebGL)</div>
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-white/10 bg-black">
              {selectedAsset?.mimeType.startsWith("video/") ? (
                <ProcessedPreview
                  src={selectedAsset.url}
                  caption={activeCaption}
                  effect={effectAtTime}
                  onTime={(t) => setPreviewTime(t)}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                  Selecciona un video para previsualizar.
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-white/10 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-sm font-medium text-zinc-200">Timeline (CRDT)</div>
              <div className="text-xs text-zinc-400">duration: {collab.timeline.duration.toFixed(2)}s</div>
            </div>

            <div className="mb-3 h-[120px]">
              <TimelineView
                timeline={collab.timeline}
                playhead={previewTime}
                cursors={remoteCursors}
                selectedClipId={selectedClipId}
                onSelectClip={(id) => {
                  setSelectedClipId(id)
                  const clip = clips.find((c) => c.id === id)
                  if (clip) setSelectedAssetId(clip.sourceId)
                }}
                onMoveClip={(id, pos) => collab.updateClip(id, { position: clamp(pos, 0, 3600) })}
              />
            </div>

            <form
              className="mb-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!projectId || !aiText.trim()) return
                setAiAgentResponse(null)
                aiAgent.mutate(
                  {
                    projectId,
                    command: aiText.trim(),
                    timeline: collab.timeline
                  },
                  {
                    onSuccess: (data) => {
                      setAiAgentResponse(data)
                      if (data.updatedTimeline) {
                        const labels = Object.fromEntries(assets.map((asset) => [asset.id, asset.name]))
                        collab.replaceTimeline(data.updatedTimeline, labels)
                      }
                      // El agente ya modificó el timeline - aquí podríamos sincronizar
                      // si updatedTimeline viene en la respuesta
                    },
                    onError: (err) => {
                      setAiAgentResponse({ error: err.message })
                    }
                  }
                )
              }}
            >
              <input
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                placeholder='AI Agent: "remove silence", "edit like MrBeast", "add zoom"...'
                className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none placeholder:text-zinc-500 focus:border-white/30"
              />
              <button
                type="submit"
                disabled={!projectId || aiAgent.isPending}
                className="rounded-md bg-emerald-500 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
              >
                {aiAgent.isPending ? "🤖..." : "🤖 Run Agent"}
              </button>
            </form>

            {aiAgentResponse ? (
              <div className={`rounded-md border p-3 text-sm ${aiAgentResponse.error ? "border-red-500/50 bg-red-500/10" : "border-emerald-500/50 bg-emerald-500/10"}`}>
                {aiAgentResponse.error ? (
                  <div className="text-red-300">❌ {aiAgentResponse.error}</div>
                ) : (
                  <>
                    {aiAgentResponse.message && (
                      <div className="mb-2 text-zinc-200">{aiAgentResponse.message}</div>
                    )}
                    {aiAgentResponse.actions && aiAgentResponse.actions.length > 0 && (
                      <div>
                        <div className="mb-1 font-semibold text-emerald-300">✅ Actions executed:</div>
                        <ul className="space-y-1 text-xs">
                          {aiAgentResponse.actions.map((action, idx) => (
                            <li key={idx} className="flex gap-2 text-zinc-300">
                              <span className="font-mono text-emerald-400">{action.tool}</span>
                              <span className="truncate text-zinc-400">
                                {typeof action.result === "object"
                                  ? action.result.message || JSON.stringify(action.result)
                                  : String(action.result)
                                }
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : null}

            <div className="mt-3">
              <WorkflowPanel
                projectId={projectId}
                assets={workflowAssets}
                selectedAssetId={selectedAssetId}
                onApplyTimeline={(nextTimeline) => {
                  const labels = Object.fromEntries(assets.map((asset) => [asset.id, asset.name]))
                  collab.replaceTimeline(nextTimeline, labels)
                  const firstClip = nextTimeline.tracks[0]?.clips[0] ?? null
                  setSelectedClipId(firstClip?.id ?? null)
                  setSelectedAssetId(firstClip?.sourceId ?? selectedAssetId)
                  setPreviewTime(0)
                }}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
