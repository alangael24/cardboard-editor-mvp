import type { Clip } from "@/lib/timeline"

export type EditorAsset = {
  id: string
  name: string
  mimeType: string
  url: string
  file: File
}

export type Caption = {
  start: number
  end: number
  text: string
}

export type BasicEffect = {
  brightness: number
  contrast: number
  saturation: number
}

export type Keyframe = {
  t: number
  v: number
}

export type BasicKeyframes = {
  brightness: Keyframe[]
  contrast: Keyframe[]
  saturation: Keyframe[]
}

export type BasicEffectBundle = {
  effect: BasicEffect
  keyframes: BasicKeyframes
}

export type AiAgentResponse = {
  message?: string
  actions?: Array<{ tool: string; result: unknown }>
  error?: string
} | null

export type MediaSearchResult = {
  result: string
  matchIndex: number
  matchType: string
}

export type AssetOption = Pick<EditorAsset, "id" | "name" | "mimeType">

export type SelectedClip = Clip | null
