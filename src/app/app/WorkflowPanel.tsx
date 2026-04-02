"use client"

import { useEffect, useMemo, useState } from "react"

import type { Timeline } from "@/lib/timeline"
import {
  WORKFLOW_ASPECT_RATIOS,
  WORKFLOW_STYLE_PRESETS,
  type WorkflowAspectRatio,
  type WorkflowDraft,
  type WorkflowStylePreset
} from "@/lib/workflow-contracts"
import { trpc } from "@/trpc/react"

type AssetOption = {
  id: string
  name: string
  mimeType: string
}

type WorkflowPanelProps = {
  projectId: string | null
  assets: AssetOption[]
  selectedAssetId: string | null
  onApplyTimeline: (timeline: Timeline) => void
}

const STYLE_LABELS: Record<WorkflowStylePreset, string> = {
  ugc_problem_solution: "UGC problem/solution",
  product_demo: "Product demo",
  testimonial: "Testimonial",
  listicle: "Listicle",
  cinematic: "Cinematic"
}

export default function WorkflowPanel(props: WorkflowPanelProps) {
  const { projectId, assets, selectedAssetId, onApplyTimeline } = props
  const [brief, setBrief] = useState("")
  const [referenceNotes, setReferenceNotes] = useState("")
  const [referenceAssetId, setReferenceAssetId] = useState<string>("")
  const [assetScope, setAssetScope] = useState<"all" | "selected">("all")
  const [aspectRatio, setAspectRatio] = useState<WorkflowAspectRatio>("9:16")
  const [durationSec, setDurationSec] = useState("20")
  const [stylePreset, setStylePreset] = useState<WorkflowStylePreset | "">("")
  const [draft, setDraft] = useState<WorkflowDraft | null>(null)
  const [applyMessage, setApplyMessage] = useState<string | null>(null)

  const workflowGenerate = trpc.workflow.generate.useMutation()
  const workflowApply = trpc.workflow.apply.useMutation()

  useEffect(() => {
    if (!selectedAssetId) return
    setReferenceAssetId((current) => current || selectedAssetId)
  }, [selectedAssetId])

  useEffect(() => {
    if (!referenceAssetId) return
    const exists = assets.some((asset) => asset.id === referenceAssetId)
    if (!exists) setReferenceAssetId(selectedAssetId ?? "")
  }, [assets, referenceAssetId, selectedAssetId])

  const selectedAssetIds = useMemo(() => {
    if (assetScope === "selected") return selectedAssetId ? [selectedAssetId] : []
    return assets.map((asset) => asset.id)
  }, [assetScope, assets, selectedAssetId])

  return (
    <div className="rounded-md border border-white/10 bg-black/20 p-3 text-xs text-zinc-200">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="font-semibold text-zinc-100">Workflow planner</div>
          <div className="text-[11px] text-zinc-500">Reference analysis / edit spec / apply to timeline</div>
        </div>
        <div className="rounded bg-white/10 px-2 py-1 text-[11px] text-zinc-300">
          {draft?.editSpec.stylePreset ? STYLE_LABELS[draft.editSpec.stylePreset] : "No plan"}
        </div>
      </div>

      <div className="space-y-2">
        <textarea
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="Brief: what is the video trying to do?"
          className="h-20 w-full rounded-md border border-white/10 bg-black/30 p-2 outline-none placeholder:text-zinc-500 focus:border-white/30"
        />

        <textarea
          value={referenceNotes}
          onChange={(e) => setReferenceNotes(e.target.value)}
          placeholder="Reference notes: pace, hook, captions, vibe, CTA..."
          className="h-20 w-full rounded-md border border-white/10 bg-black/30 p-2 outline-none placeholder:text-zinc-500 focus:border-white/30"
        />

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <div className="text-[11px] text-zinc-400">Reference asset</div>
            <select
              value={referenceAssetId}
              onChange={(e) => setReferenceAssetId(e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-2 outline-none focus:border-white/30"
            >
              <option value="">None</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <div className="text-[11px] text-zinc-400">Asset scope</div>
            <select
              value={assetScope}
              onChange={(e) => setAssetScope(e.target.value as "all" | "selected")}
              className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-2 outline-none focus:border-white/30"
            >
              <option value="all">All imported assets</option>
              <option value="selected">Only selected asset</option>
            </select>
          </label>

          <label className="space-y-1">
            <div className="text-[11px] text-zinc-400">Aspect ratio</div>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as WorkflowAspectRatio)}
              className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-2 outline-none focus:border-white/30"
            >
              {WORKFLOW_ASPECT_RATIOS.map((ratio) => (
                <option key={ratio} value={ratio}>
                  {ratio}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <div className="text-[11px] text-zinc-400">Duration</div>
            <input
              value={durationSec}
              onChange={(e) => setDurationSec(e.target.value)}
              inputMode="numeric"
              className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-2 outline-none placeholder:text-zinc-500 focus:border-white/30"
              placeholder="20"
            />
          </label>

          <label className="col-span-2 space-y-1">
            <div className="text-[11px] text-zinc-400">Style preset override</div>
            <select
              value={stylePreset}
              onChange={(e) => setStylePreset(e.target.value as WorkflowStylePreset | "")}
              className="w-full rounded-md border border-white/10 bg-black/30 px-2 py-2 outline-none focus:border-white/30"
            >
              <option value="">Auto-detect</option>
              {WORKFLOW_STYLE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {STYLE_LABELS[preset]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!projectId || !brief.trim() || workflowGenerate.isPending}
            className="rounded-md bg-white px-3 py-2 font-semibold text-zinc-900 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
            onClick={() => {
              if (!projectId || !brief.trim()) return
              setApplyMessage(null)
              workflowGenerate.mutate(
                {
                  projectId,
                  brief: brief.trim(),
                  referenceNotes: referenceNotes.trim() || undefined,
                  referenceAssetId: referenceAssetId || undefined,
                  selectedAssetIds,
                  aspectRatio,
                  durationSec: Number(durationSec) || undefined,
                  stylePreset: stylePreset || undefined
                },
                {
                  onSuccess: (result) => setDraft(result)
                }
              )
            }}
          >
            {workflowGenerate.isPending ? "Generating..." : "Generate edit spec"}
          </button>

          <button
            type="button"
            disabled={!projectId || !draft || workflowApply.isPending}
            className="rounded-md bg-emerald-400 px-3 py-2 font-semibold text-zinc-950 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
            onClick={() => {
              if (!projectId || !draft) return
              workflowApply.mutate(
                {
                  projectId,
                  editSpec: draft.editSpec
                },
                {
                  onSuccess: (result) => {
                    onApplyTimeline(result.timeline)
                    const unresolved = result.unresolvedSegments.length
                    setApplyMessage(
                      unresolved > 0
                        ? `Applied ${result.appliedClipCount} owned clips. ${unresolved} beats still need stock or new assets.`
                        : `Applied ${result.appliedClipCount} clips to the timeline.`
                    )
                  }
                }
              )
            }}
          >
            {workflowApply.isPending ? "Applying..." : "Apply to timeline"}
          </button>
        </div>

        {workflowGenerate.error ? (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 p-2 text-red-200">
            {workflowGenerate.error.message}
          </div>
        ) : null}

        {workflowApply.error ? (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 p-2 text-red-200">
            {workflowApply.error.message}
          </div>
        ) : null}

        {applyMessage ? (
          <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-2 text-emerald-200">
            {applyMessage}
          </div>
        ) : null}

        {draft ? (
          <div className="space-y-3 rounded-md border border-white/10 bg-black/30 p-3">
            <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-400">
              <div>Goal: <span className="text-zinc-200">{draft.editSpec.goal}</span></div>
              <div>Duration: <span className="text-zinc-200">{draft.editSpec.durationSec}s</span></div>
              <div>Ratio: <span className="text-zinc-200">{draft.editSpec.aspectRatio}</span></div>
              <div>Assets ranked: <span className="text-zinc-200">{draft.selectedAssets.length}</span></div>
            </div>

            <div>
              <div className="mb-1 font-semibold text-zinc-100">Reference profile</div>
              <div className="rounded border border-white/10 bg-black/30 p-2 text-[11px] text-zinc-300">
                {draft.editSpec.referenceSummary}
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-zinc-400">
                <span className="rounded bg-white/10 px-2 py-1">pace: {draft.editSpec.referenceProfile.pace}</span>
                <span className="rounded bg-white/10 px-2 py-1">hook: {draft.editSpec.referenceProfile.hookType}</span>
                <span className="rounded bg-white/10 px-2 py-1">captions: {draft.editSpec.referenceProfile.captionStyle}</span>
                <span className="rounded bg-white/10 px-2 py-1">tone: {draft.editSpec.referenceProfile.visualTone}</span>
              </div>
            </div>

            {draft.warnings.length > 0 ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-amber-100">
                {draft.warnings.map((warning, index) => (
                  <div key={index}>{warning}</div>
                ))}
              </div>
            ) : null}

            <div>
              <div className="mb-1 font-semibold text-zinc-100">Timeline beats</div>
              <ul className="space-y-2">
                {draft.editSpec.timeline.map((segment) => (
                  <li key={segment.id} className="rounded border border-white/10 bg-black/20 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-zinc-100">{segment.label}</div>
                      <div className="text-[11px] text-zinc-400">
                        {segment.startSec.toFixed(1)}s - {(segment.startSec + segment.durationSec).toFixed(1)}s
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-400">
                      {segment.source === "owned"
                        ? `owned asset: ${assets.find((asset) => asset.id === segment.assetId)?.name ?? segment.assetId}`
                        : `stock query: ${segment.query}`}
                    </div>
                    {segment.captions.length > 0 ? (
                      <div className="mt-1 text-[11px] text-zinc-300">caption: {segment.captions.join(" / ")}</div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>

            {draft.editSpec.stockRequests.length > 0 ? (
              <div>
                <div className="mb-1 font-semibold text-zinc-100">Missing shots</div>
                <ul className="space-y-1 text-[11px] text-zinc-300">
                  {draft.editSpec.stockRequests.map((request, index) => (
                    <li key={`${request.query}:${index}`} className="rounded border border-white/10 bg-black/20 p-2">
                      <div>{request.query}</div>
                      <div className="text-zinc-500">{request.reason}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
