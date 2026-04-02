"use client"

import type { Timeline } from "@/lib/timeline"
import type { CollabCursor, CollabStatus } from "@/lib/collab/useYTimeline"

import ProcessedPreview from "@/app/app/ProcessedPreview"
import TimelineView from "@/app/app/TimelineView"
import WorkflowPanel from "@/app/app/WorkflowPanel"
import { MockUserButton } from "@/app/app/editor-shell/mockUser"
import type { AiAgentResponse, AssetOption, BasicEffect, EditorAsset } from "@/app/app/editor-shell/types"

type EditorWorkspaceProps = {
  projectId: string | null
  collabStatus: CollabStatus
  onUndo: () => void
  onRedo: () => void
  selectedAsset: EditorAsset | null
  activeCaption: string | null
  effectAtTime: BasicEffect
  onPreviewTimeChange: (time: number) => void
  timeline: Timeline
  remoteCursors: CollabCursor[]
  previewTime: number
  selectedClipId: string | null
  onSelectClip: (clipId: string) => void
  onMoveClip: (clipId: string, position: number) => void
  aiText: string
  onAiTextChange: (value: string) => void
  onRunAgent: () => void
  isRunningAgent: boolean
  aiAgentResponse: AiAgentResponse
  workflowAssets: AssetOption[]
  selectedAssetId: string | null
  onApplyTimeline: (timeline: Timeline) => void
}

export default function EditorWorkspace(props: EditorWorkspaceProps) {
  const {
    projectId,
    collabStatus,
    onUndo,
    onRedo,
    selectedAsset,
    activeCaption,
    effectAtTime,
    onPreviewTimeChange,
    timeline,
    remoteCursors,
    previewTime,
    selectedClipId,
    onSelectClip,
    onMoveClip,
    aiText,
    onAiTextChange,
    onRunAgent,
    isRunningAgent,
    aiAgentResponse,
    workflowAssets,
    selectedAssetId,
    onApplyTimeline
  } = props

  return (
    <section className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-white/10 p-4">
        <div>
          <div className="text-sm text-zinc-400">Project</div>
          <div className="font-semibold">{projectId ? projectId.slice(0, 8) : "..."}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>collab:{collabStatus}</span>
            <span>·</span>
            <button
              type="button"
              className="rounded bg-white/10 px-2 py-1 text-zinc-200 hover:bg-white/15"
              onClick={onUndo}
              title="Undo (distributed)"
            >
              Undo
            </button>
            <button
              type="button"
              className="rounded bg-white/10 px-2 py-1 text-zinc-200 hover:bg-white/15"
              onClick={onRedo}
              title="Redo (distributed)"
            >
              Redo
            </button>
          </div>
          <MockUserButton />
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
                onTime={onPreviewTimeChange}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-zinc-400">
                Select a video to preview.
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-medium text-zinc-200">Timeline (CRDT)</div>
            <div className="text-xs text-zinc-400">duration: {timeline.duration.toFixed(2)}s</div>
          </div>

          <div className="mb-3 h-[120px]">
            <TimelineView
              timeline={timeline}
              playhead={previewTime}
              cursors={remoteCursors}
              selectedClipId={selectedClipId}
              onSelectClip={onSelectClip}
              onMoveClip={onMoveClip}
            />
          </div>

          <form
            className="mb-2 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!projectId || !aiText.trim()) return
              onRunAgent()
            }}
          >
            <input
              value={aiText}
              onChange={(event) => onAiTextChange(event.target.value)}
              placeholder='AI Agent: "remove silence", "edit like MrBeast", "add zoom"...'
              className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none placeholder:text-zinc-500 focus:border-white/30"
            />
            <button
              type="submit"
              disabled={!projectId || isRunningAgent}
              className="rounded-md bg-emerald-500 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
            >
              {isRunningAgent ? "Running..." : "Run Agent"}
            </button>
          </form>

          {aiAgentResponse ? (
            <div
              className={`rounded-md border p-3 text-sm ${
                aiAgentResponse.error ? "border-red-500/50 bg-red-500/10" : "border-emerald-500/50 bg-emerald-500/10"
              }`}
            >
              {aiAgentResponse.error ? (
                <div className="text-red-300">Error: {aiAgentResponse.error}</div>
              ) : (
                <>
                  {aiAgentResponse.message ? (
                    <div className="mb-2 text-zinc-200">{aiAgentResponse.message}</div>
                  ) : null}
                  {aiAgentResponse.actions && aiAgentResponse.actions.length > 0 ? (
                    <div>
                      <div className="mb-1 font-semibold text-emerald-300">Actions executed</div>
                      <ul className="space-y-1 text-xs">
                        {aiAgentResponse.actions.map((action, index) => (
                          <li key={index} className="flex gap-2 text-zinc-300">
                            <span className="font-mono text-emerald-400">{action.tool}</span>
                            <span className="truncate text-zinc-400">
                              {typeof action.result === "object"
                                ? JSON.stringify(action.result)
                                : String(action.result)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}

          <div className="mt-3">
            <WorkflowPanel
              projectId={projectId}
              assets={workflowAssets}
              selectedAssetId={selectedAssetId}
              onApplyTimeline={onApplyTimeline}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
