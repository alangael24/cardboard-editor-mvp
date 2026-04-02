export const WORKFLOW_STYLE_PRESETS = [
  "ugc_problem_solution",
  "product_demo",
  "testimonial",
  "listicle",
  "cinematic"
] as const

export const WORKFLOW_ASPECT_RATIOS = ["9:16", "16:9"] as const

export type WorkflowStylePreset = (typeof WORKFLOW_STYLE_PRESETS)[number]
export type WorkflowAspectRatio = (typeof WORKFLOW_ASPECT_RATIOS)[number]

export type WorkflowGoal = "sale" | "awareness" | "education"
export type WorkflowPace = "fast" | "medium" | "slow"
export type WorkflowHookType = "problem" | "benefit" | "social_proof" | "demo" | "story"
export type WorkflowCaptionStyle = "bold_center" | "karaoke" | "lower_third" | "minimal"
export type WorkflowVisualTone = "native" | "clean" | "premium" | "dramatic"
export type WorkflowMusicEnergy = "high" | "medium" | "low"
export type WorkflowCtaStyle = "hard_sell" | "soft_sell" | "brand"

export type WorkflowAssetSummary = {
  id: string
  name: string
  mimeType: string
  transcriptionText: string | null
  keywordHints: string[]
  score: number
}

export type EditSpecSegmentPurpose =
  | "hook"
  | "problem"
  | "benefit"
  | "demo"
  | "proof"
  | "story"
  | "cta"

export type WorkflowStockRequest = {
  purpose: EditSpecSegmentPurpose
  query: string
  reason: string
}

export type ReferenceProfile = {
  stylePreset: WorkflowStylePreset
  pace: WorkflowPace
  hookType: WorkflowHookType
  captionStyle: WorkflowCaptionStyle
  visualTone: WorkflowVisualTone
  musicEnergy: WorkflowMusicEnergy
  ctaStyle: WorkflowCtaStyle
  shotPreference: string[]
  structure: string[]
}

export type EditSpecSegment = {
  id: string
  label: string
  purpose: EditSpecSegmentPurpose
  source: "owned" | "stock"
  assetId: string | null
  startSec: number
  durationSec: number
  inPointSec: number | null
  outPointSec: number | null
  query: string | null
  captions: string[]
  notes: string[]
}

export type EditSpec = {
  goal: WorkflowGoal
  aspectRatio: WorkflowAspectRatio
  durationSec: number
  stylePreset: WorkflowStylePreset
  referenceSummary: string
  referenceProfile: ReferenceProfile
  timeline: EditSpecSegment[]
  stockRequests: WorkflowStockRequest[]
}

export type WorkflowDraft = {
  brief: string
  selectedAssets: WorkflowAssetSummary[]
  editSpec: EditSpec
  warnings: string[]
}
