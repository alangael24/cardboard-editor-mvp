import { z } from "zod"

import { WORKFLOW_ASPECT_RATIOS, WORKFLOW_STYLE_PRESETS } from "@/lib/workflow-contracts"

export const zEditSpecSegmentPurpose = z.enum(["hook", "problem", "benefit", "demo", "proof", "story", "cta"])
export const zWorkflowGoal = z.enum(["sale", "awareness", "education"])
export const zWorkflowPace = z.enum(["fast", "medium", "slow"])
export const zWorkflowHookType = z.enum(["problem", "benefit", "social_proof", "demo", "story"])
export const zWorkflowCaptionStyle = z.enum(["bold_center", "karaoke", "lower_third", "minimal"])
export const zWorkflowVisualTone = z.enum(["native", "clean", "premium", "dramatic"])
export const zWorkflowMusicEnergy = z.enum(["high", "medium", "low"])
export const zWorkflowCtaStyle = z.enum(["hard_sell", "soft_sell", "brand"])

export const zReferenceProfile = z.object({
  stylePreset: z.enum(WORKFLOW_STYLE_PRESETS),
  pace: zWorkflowPace,
  hookType: zWorkflowHookType,
  captionStyle: zWorkflowCaptionStyle,
  visualTone: zWorkflowVisualTone,
  musicEnergy: zWorkflowMusicEnergy,
  ctaStyle: zWorkflowCtaStyle,
  shotPreference: z.array(z.string()),
  structure: z.array(z.string())
})

export const zWorkflowAssetSummary = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  mimeType: z.string().min(1),
  transcriptionText: z.string().nullable(),
  keywordHints: z.array(z.string()),
  score: z.number()
})

export const zWorkflowStockRequest = z.object({
  purpose: zEditSpecSegmentPurpose,
  query: z.string().min(1),
  reason: z.string().min(1)
})

export const zEditSpecSegment = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  purpose: zEditSpecSegmentPurpose,
  source: z.enum(["owned", "stock"]),
  assetId: z.string().min(1).nullable(),
  startSec: z.number().nonnegative(),
  durationSec: z.number().positive(),
  inPointSec: z.number().nonnegative().nullable(),
  outPointSec: z.number().nonnegative().nullable(),
  query: z.string().nullable(),
  captions: z.array(z.string()),
  notes: z.array(z.string())
})

export const zEditSpec = z.object({
  goal: zWorkflowGoal,
  aspectRatio: z.enum(WORKFLOW_ASPECT_RATIOS),
  durationSec: z.number().positive(),
  stylePreset: z.enum(WORKFLOW_STYLE_PRESETS),
  referenceSummary: z.string(),
  referenceProfile: zReferenceProfile,
  timeline: z.array(zEditSpecSegment),
  stockRequests: z.array(zWorkflowStockRequest)
})

export const zWorkflowDraft = z.object({
  brief: z.string().min(1),
  selectedAssets: z.array(zWorkflowAssetSummary),
  editSpec: zEditSpec,
  warnings: z.array(z.string())
})

export const zWorkflowGenerateInput = z.object({
  projectId: z.string().min(1),
  brief: z.string().min(1).max(4000),
  referenceNotes: z.string().max(4000).optional(),
  referenceAssetId: z.string().min(1).optional(),
  selectedAssetIds: z.array(z.string().min(1)).optional(),
  aspectRatio: z.enum(WORKFLOW_ASPECT_RATIOS).optional(),
  durationSec: z.number().int().min(8).max(90).optional(),
  stylePreset: z.enum(WORKFLOW_STYLE_PRESETS).optional()
})

export const zWorkflowApplyInput = z.object({
  projectId: z.string().min(1),
  editSpec: zEditSpec
})
