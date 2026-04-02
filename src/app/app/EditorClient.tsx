"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import EditorSidebar from "@/app/app/editor-shell/EditorSidebar"
import EditorWorkspace from "@/app/app/editor-shell/EditorWorkspace"
import { createId, evalKeyframes, getBasicEffectFromClip, upsertBasicEffect } from "@/app/app/editor-shell/basicEffects"
import { useMockUser } from "@/app/app/editor-shell/mockUser"
import type { AiAgentResponse, BasicEffect, Caption, EditorAsset } from "@/app/app/editor-shell/types"
import type { Clip } from "@/lib/timeline"
import { trpc } from "@/trpc/react"
import { useYTimeline } from "@/lib/collab/useYTimeline"

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export default function EditorClient() {
  const { user, isLoaded } = useMockUser()
  const collabUser = useMemo(() => {
    if (!isLoaded || !user) return null
    const name =
      user.fullName ??
      user.username ??
      user.primaryEmailAddress?.emailAddress ??
      user.id.slice(0, 6)
    return { id: user.id, name }
  }, [isLoaded, user])

  const [assets, setAssets] = useState<EditorAsset[]>([])
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null)
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [projectId, setProjectId] = useState<string | null>(null)
  const [previewTime, setPreviewTime] = useState(0)
  const [aiText, setAiText] = useState("")
  const [aiAgentResponse, setAiAgentResponse] = useState<AiAgentResponse>(null)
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
        onSuccess: (project) => {
          globalThis.localStorage?.setItem("cardboard:mvp:projectId", project.id)
          setProjectId(project.id)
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

  const remoteCursors = useMemo(
    () => collab.cursors.filter((cursor) => cursor.clientId !== collab.localClientId),
    [collab.cursors, collab.localClientId]
  )

  const selectedAsset = useMemo(
    () => assets.find((asset) => asset.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  )
  const workflowAssets = useMemo(
    () => assets.map((asset) => ({ id: asset.id, name: asset.name, mimeType: asset.mimeType })),
    [assets]
  )
  const assetLabels = useMemo(
    () => Object.fromEntries(assets.map((asset) => [asset.id, asset.name])),
    [assets]
  )
  const clips = useMemo(() => collab.timeline.tracks[0]?.clips ?? [], [collab.timeline])
  const selectedClip = useMemo(() => clips.find((clip) => clip.id === selectedClipId) ?? null, [clips, selectedClipId])
  const captions = useMemo(
    () => (selectedAssetId ? captionsByAsset[selectedAssetId] ?? [] : []),
    [captionsByAsset, selectedAssetId]
  )

  useEffect(() => {
    if (!selectedClipId) return
    if (clips.some((clip) => clip.id === selectedClipId)) return
    const timer = setTimeout(() => {
      if (!clips.some((clip) => clip.id === selectedClipId)) setSelectedClipId(null)
    }, 250)
    return () => clearTimeout(timer)
  }, [clips, selectedClipId])

  const basicFx = useMemo(() => getBasicEffectFromClip(selectedClip), [selectedClip])
  const effectAtTime: BasicEffect = useMemo(() => {
    return {
      brightness: evalKeyframes(basicFx.keyframes.brightness, basicFx.effect.brightness, previewTime),
      contrast: evalKeyframes(basicFx.keyframes.contrast, basicFx.effect.contrast, previewTime),
      saturation: evalKeyframes(basicFx.keyframes.saturation, basicFx.effect.saturation, previewTime)
    }
  }, [basicFx, previewTime])

  const activeCaption = useMemo(() => {
    const caption = captions.find((entry) => previewTime >= entry.start && previewTime < entry.end)
    return caption?.text ?? null
  }, [captions, previewTime])

  const lastAwarenessTimeRef = useRef(0)
  useEffect(() => {
    const last = lastAwarenessTimeRef.current
    if (Math.abs(previewTime - last) < 0.05) return
    lastAwarenessTimeRef.current = previewTime
    collab.setPlayhead(previewTime)
  }, [collab, previewTime])

  async function onImportFiles(files: FileList | null) {
    if (!files || files.length === 0) return

    const nextAssets: EditorAsset[] = []
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file)
      let id = createId("asset")

      if (projectId) {
        try {
          const result = await storageUpload.mutateAsync({
            projectId,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            sizeBytes: file.size
          })
          id = result.asset.id
        } catch {
          // Keep the local asset id when the upload stub fails.
        }
      }

      nextAssets.push({ id, name: file.name, mimeType: file.type, url, file })
    }

    setAssets((previous) => [...nextAssets, ...previous])
    setSelectedAssetId((current) => current ?? nextAssets[0]?.id ?? null)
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
    const effects = upsertBasicEffect(selectedClip.effects, { effect: { [key]: value } })
    collab.updateClip(selectedClip.id, { effects })
  }

  function addKeyframeFor(key: keyof BasicEffect, value: number) {
    if (!selectedClip) return
    const current = getBasicEffectFromClip(selectedClip)
    const nextKeyframes = [...current.keyframes[key].filter((item) => Math.abs(item.t - previewTime) > 1e-3), { t: previewTime, v: value }]
      .sort((a, b) => a.t - b.t)
    const effects = upsertBasicEffect(selectedClip.effects, { keyframes: { [key]: nextKeyframes } })
    collab.updateClip(selectedClip.id, { effects })
  }

  function removeKeyframeFor(key: keyof BasicEffect, t: number) {
    if (!selectedClip) return
    const current = getBasicEffectFromClip(selectedClip)
    const nextKeyframes = current.keyframes[key].filter((item) => Math.abs(item.t - t) > 1e-3)
    const effects = upsertBasicEffect(selectedClip.effects, { keyframes: { [key]: nextKeyframes } })
    collab.updateClip(selectedClip.id, { effects })
  }

  function updateCaptionText(index: number, text: string) {
    if (!selectedAssetId) return
    setCaptionsByAsset((previous) => {
      const next = structuredClone(previous)
      const list = next[selectedAssetId] ?? []
      if (!list[index]) return previous
      list[index] = { ...list[index]!, text }
      next[selectedAssetId] = list
      return next
    })
  }

  function runAiAgent() {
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
          if (data.updatedTimeline) collab.replaceTimeline(data.updatedTimeline, assetLabels)
        },
        onError: (error) => {
          setAiAgentResponse({ error: error.message })
        }
      }
    )
  }

  function applyGeneratedTimeline(nextTimeline: typeof collab.timeline) {
    collab.replaceTimeline(nextTimeline, assetLabels)
    const firstClip = nextTimeline.tracks[0]?.clips[0] ?? null
    setSelectedClipId(firstClip?.id ?? null)
    setSelectedAssetId(firstClip?.sourceId ?? selectedAssetId)
    setPreviewTime(0)
  }

  return (
    <div className="grid h-full grid-cols-[360px_1fr] gap-0">
      <EditorSidebar
        assets={assets}
        selectedAssetId={selectedAssetId}
        selectedAsset={selectedAsset}
        onSelectAsset={setSelectedAssetId}
        onImportFiles={(files) => void onImportFiles(files)}
        onAddClipFromSelected={addClipFromSelected}
        canAddClip={Boolean(selectedAsset)}
        searchText={searchText}
        onSearchTextChange={setSearchText}
        onSearch={() => void mediaSearch.refetch()}
        searchResults={mediaSearch.data?.results ?? []}
        isSearching={mediaSearch.isFetching}
        projectReady={Boolean(projectId)}
        transcriptionText={transcriptionText}
        onTranscriptionTextChange={setTranscriptionText}
        onCreateTranscription={() => {
          if (!selectedAssetId) return
          transcriptionCreate.mutate(
            { assetId: selectedAssetId, text: transcriptionText },
            {
              onSuccess: (transcription) => {
                setTranscriptionIdByAsset((previous) => ({ ...previous, [selectedAssetId]: transcription.id }))
              }
            }
          )
        }}
        isCreatingTranscription={transcriptionCreate.isPending}
        canCreateTranscription={Boolean(selectedAssetId)}
        onGenerateCaptions={() => {
          if (!selectedAssetId) return
          const transcriptionId = transcriptionIdByAsset[selectedAssetId]
          if (!transcriptionId) return
          captionsGenerate.mutate(
            { transcriptionId },
            {
              onSuccess: (result) => {
                setCaptionsByAsset((previous) => ({ ...previous, [selectedAssetId]: result.captions }))
              }
            }
          )
        }}
        isGeneratingCaptions={captionsGenerate.isPending}
        canGenerateCaptions={Boolean(selectedAssetId && transcriptionIdByAsset[selectedAssetId])}
        captions={captions}
        onCaptionTextChange={updateCaptionText}
        selectedClip={selectedClip}
        basicFx={basicFx}
        effectAtTime={effectAtTime}
        previewTime={previewTime}
        onUpdateBasicParam={updateBasicParam}
        onAddKeyframe={addKeyframeFor}
        onRemoveKeyframe={removeKeyframeFor}
      />

      <EditorWorkspace
        projectId={projectId}
        collabStatus={collab.status}
        onUndo={collab.undo}
        onRedo={collab.redo}
        selectedAsset={selectedAsset}
        activeCaption={activeCaption}
        effectAtTime={effectAtTime}
        onPreviewTimeChange={setPreviewTime}
        timeline={collab.timeline}
        remoteCursors={remoteCursors}
        previewTime={previewTime}
        selectedClipId={selectedClipId}
        onSelectClip={(clipId) => {
          setSelectedClipId(clipId)
          const clip = clips.find((item) => item.id === clipId)
          if (clip) setSelectedAssetId(clip.sourceId)
        }}
        onMoveClip={(clipId, position) => collab.updateClip(clipId, { position: clamp(position, 0, 3600) })}
        aiText={aiText}
        onAiTextChange={setAiText}
        onRunAgent={runAiAgent}
        isRunningAgent={aiAgent.isPending}
        aiAgentResponse={aiAgentResponse}
        workflowAssets={workflowAssets}
        selectedAssetId={selectedAssetId}
        onApplyTimeline={applyGeneratedTimeline}
      />
    </div>
  )
}
