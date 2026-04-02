"use client"

import type { Clip } from "@/lib/timeline"

import Waveform from "@/app/app/Waveform"
import type {
  BasicEffect,
  BasicEffectBundle,
  Caption,
  EditorAsset,
  MediaSearchResult
} from "@/app/app/editor-shell/types"

type EditorSidebarProps = {
  assets: EditorAsset[]
  selectedAssetId: string | null
  selectedAsset: EditorAsset | null
  onSelectAsset: (assetId: string) => void
  onImportFiles: (files: FileList | null) => void
  onAddClipFromSelected: () => void
  canAddClip: boolean
  searchText: string
  onSearchTextChange: (value: string) => void
  onSearch: () => void
  searchResults: MediaSearchResult[]
  isSearching: boolean
  projectReady: boolean
  transcriptionText: string
  onTranscriptionTextChange: (value: string) => void
  onCreateTranscription: () => void
  isCreatingTranscription: boolean
  canCreateTranscription: boolean
  onGenerateCaptions: () => void
  isGeneratingCaptions: boolean
  canGenerateCaptions: boolean
  captions: Caption[]
  onCaptionTextChange: (index: number, text: string) => void
  selectedClip: Clip | null
  basicFx: BasicEffectBundle
  effectAtTime: BasicEffect
  previewTime: number
  onUpdateBasicParam: (key: keyof BasicEffect, value: number) => void
  onAddKeyframe: (key: keyof BasicEffect, value: number) => void
  onRemoveKeyframe: (key: keyof BasicEffect, t: number) => void
}

export default function EditorSidebar(props: EditorSidebarProps) {
  const {
    assets,
    selectedAssetId,
    selectedAsset,
    onSelectAsset,
    onImportFiles,
    onAddClipFromSelected,
    canAddClip,
    searchText,
    onSearchTextChange,
    onSearch,
    searchResults,
    isSearching,
    projectReady,
    transcriptionText,
    onTranscriptionTextChange,
    onCreateTranscription,
    isCreatingTranscription,
    canCreateTranscription,
    onGenerateCaptions,
    isGeneratingCaptions,
    canGenerateCaptions,
    captions,
    onCaptionTextChange,
    selectedClip,
    basicFx,
    effectAtTime,
    previewTime,
    onUpdateBasicParam,
    onAddKeyframe,
    onRemoveKeyframe
  } = props

  return (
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
            onChange={(event) => onImportFiles(event.target.files)}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        {assets.length === 0 ? <p className="text-sm text-zinc-400">Import a video or audio file to start.</p> : null}
        {assets.map((asset) => (
          <button
            key={asset.id}
            onClick={() => onSelectAsset(asset.id)}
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
        onClick={onAddClipFromSelected}
        disabled={!canAddClip}
        className="mt-4 w-full rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-zinc-950 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
      >
        Add clip to timeline
      </button>

      <div className="mt-6">
        <div className="mb-2 text-sm font-semibold text-zinc-200">Semantic search</div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!searchText.trim()) return
            onSearch()
          }}
        >
          <input
            value={searchText}
            onChange={(event) => onSearchTextChange(event.target.value)}
            placeholder='e.g. "laugh", "intro"'
            className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none placeholder:text-zinc-500 focus:border-white/30"
          />
          <button
            type="submit"
            className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-zinc-900 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
            disabled={isSearching || !projectReady}
            title={!projectReady ? "Project is still being created..." : ""}
          >
            {isSearching ? "..." : "Search"}
          </button>
        </form>
        {searchResults.length > 0 ? (
          <div className="mt-2 rounded-md border border-white/10 bg-black/20 p-2 text-xs">
            <div className="mb-1 font-semibold text-zinc-200">Results</div>
            <ul className="space-y-1 text-zinc-300">
              {searchResults.map((result) => (
                <li key={result.matchIndex} className="flex items-center justify-between gap-2">
                  <span className="truncate">{result.result}</span>
                  <span className="text-zinc-500">{result.matchType}</span>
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
            onChange={(event) => onTranscriptionTextChange(event.target.value)}
            placeholder="Paste a transcript stub here..."
            className="h-24 w-full rounded-md border border-white/10 bg-black/30 p-2 text-xs outline-none placeholder:text-zinc-500 focus:border-white/30"
          />

          <div className="flex gap-2">
            <button
              type="button"
              className="rounded-md bg-white px-3 py-2 text-xs font-semibold text-zinc-900 disabled:bg-white/10 disabled:text-zinc-400"
              disabled={!canCreateTranscription || isCreatingTranscription}
              onClick={onCreateTranscription}
            >
              {isCreatingTranscription ? "..." : "Create transcription"}
            </button>

            <button
              type="button"
              className="rounded-md bg-emerald-400 px-3 py-2 text-xs font-semibold text-zinc-950 disabled:bg-white/10 disabled:text-zinc-400"
              disabled={!canGenerateCaptions || isGeneratingCaptions}
              onClick={onGenerateCaptions}
            >
              {isGeneratingCaptions ? "..." : "Generate captions"}
            </button>
          </div>

          {captions.length > 0 ? (
            <div className="rounded-md border border-white/10 bg-black/20 p-2 text-[11px] text-zinc-200">
              <div className="mb-1 font-semibold">Caption editor (MVP)</div>
              <ul className="max-h-40 space-y-1 overflow-auto pr-1">
                {captions.slice(0, 50).map((caption, index) => (
                  <li key={`${caption.start}:${caption.end}:${index}`} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-zinc-500">
                      {caption.start.toFixed(1)}-{caption.end.toFixed(1)}
                    </span>
                    <input
                      value={caption.text}
                      onChange={(event) => onCaptionTextChange(index, event.target.value)}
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
          <p className="text-sm text-zinc-400">Select a clip in the timeline.</p>
        ) : (
          <div className="space-y-3 rounded-md border border-white/10 bg-black/20 p-3 text-xs">
            {(["brightness", "contrast", "saturation"] as const).map((key) => (
              <div key={key} className="grid grid-cols-[90px_1fr_56px] items-center gap-2">
                <div className="text-zinc-300">{key[0]!.toUpperCase() + key.slice(1)}</div>
                <input
                  type="range"
                  min={key === "brightness" ? -1 : 0}
                  max={key === "brightness" ? 1 : 2}
                  step={0.01}
                  value={basicFx.effect[key]}
                  onChange={(event) => onUpdateBasicParam(key, Number(event.target.value))}
                />
                <button
                  type="button"
                  className="rounded bg-white px-2 py-1 font-semibold text-zinc-900"
                  onClick={() => onAddKeyframe(key, basicFx.effect[key])}
                >
                  +KF
                </button>
              </div>
            ))}

            <div className="text-[11px] text-zinc-400">
              Render @t={previewTime.toFixed(2)}s: b={effectAtTime.brightness.toFixed(2)} c={effectAtTime.contrast.toFixed(2)} s={effectAtTime.saturation.toFixed(2)}
            </div>

            <div className="space-y-2">
              {(["brightness", "contrast", "saturation"] as const).map((key) => (
                <div key={key}>
                  <div className="mb-1 font-semibold text-zinc-200">Keyframes: {key}</div>
                  {basicFx.keyframes[key].length === 0 ? (
                    <div className="text-[11px] text-zinc-500">none</div>
                  ) : (
                    <ul className="space-y-1">
                      {basicFx.keyframes[key].map((keyframe) => (
                        <li
                          key={`${keyframe.t}:${keyframe.v}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="text-zinc-300">
                            {keyframe.t.toFixed(2)}s: {keyframe.v.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            className="rounded bg-white/10 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/15"
                            onClick={() => onRemoveKeyframe(key, keyframe.t)}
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
  )
}
