import type { Timeline } from "@/lib/timeline"
import { createEmptyTimeline } from "@/lib/timeline"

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

export type EditSpecSegmentPurpose =
  | "hook"
  | "problem"
  | "benefit"
  | "demo"
  | "proof"
  | "story"
  | "cta"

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

type StyleBlueprint = {
  purpose: EditSpecSegmentPurpose
  label: string
  weight: number
}

type StylePresetConfig = {
  defaultGoal: WorkflowGoal
  defaultDurationSec: number
  referenceProfile: Omit<ReferenceProfile, "stylePreset">
  blueprint: StyleBlueprint[]
}

const STYLE_PRESET_CONFIGS: Record<WorkflowStylePreset, StylePresetConfig> = {
  ugc_problem_solution: {
    defaultGoal: "sale",
    defaultDurationSec: 20,
    referenceProfile: {
      pace: "fast",
      hookType: "problem",
      captionStyle: "bold_center",
      visualTone: "native",
      musicEnergy: "high",
      ctaStyle: "hard_sell",
      shotPreference: ["face-to-camera", "product close-up", "before/after", "over-shoulder demo"],
      structure: ["hook", "problem", "demo", "proof", "cta"]
    },
    blueprint: [
      { purpose: "hook", label: "Pattern break hook", weight: 0.18 },
      { purpose: "problem", label: "Show the problem", weight: 0.2 },
      { purpose: "demo", label: "Show product in action", weight: 0.28 },
      { purpose: "proof", label: "Result or social proof", weight: 0.18 },
      { purpose: "cta", label: "Direct call to action", weight: 0.16 }
    ]
  },
  product_demo: {
    defaultGoal: "education",
    defaultDurationSec: 30,
    referenceProfile: {
      pace: "medium",
      hookType: "demo",
      captionStyle: "lower_third",
      visualTone: "clean",
      musicEnergy: "medium",
      ctaStyle: "soft_sell",
      shotPreference: ["product hero", "macro texture", "hands using product", "step-by-step"],
      structure: ["hook", "benefit", "demo", "proof", "cta"]
    },
    blueprint: [
      { purpose: "hook", label: "Show the product fast", weight: 0.14 },
      { purpose: "benefit", label: "State the main benefit", weight: 0.18 },
      { purpose: "demo", label: "Walk through the demo", weight: 0.36 },
      { purpose: "proof", label: "Highlight the outcome", weight: 0.18 },
      { purpose: "cta", label: "Soft CTA or offer", weight: 0.14 }
    ]
  },
  testimonial: {
    defaultGoal: "awareness",
    defaultDurationSec: 25,
    referenceProfile: {
      pace: "medium",
      hookType: "social_proof",
      captionStyle: "karaoke",
      visualTone: "native",
      musicEnergy: "low",
      ctaStyle: "soft_sell",
      shotPreference: ["talking head", "reaction shot", "supporting b-roll", "product usage"],
      structure: ["hook", "story", "demo", "proof", "cta"]
    },
    blueprint: [
      { purpose: "hook", label: "Open with the strongest claim", weight: 0.16 },
      { purpose: "story", label: "Tell the customer story", weight: 0.28 },
      { purpose: "demo", label: "Support with b-roll", weight: 0.22 },
      { purpose: "proof", label: "Land the outcome", weight: 0.18 },
      { purpose: "cta", label: "Trust-building CTA", weight: 0.16 }
    ]
  },
  listicle: {
    defaultGoal: "awareness",
    defaultDurationSec: 24,
    referenceProfile: {
      pace: "fast",
      hookType: "benefit",
      captionStyle: "bold_center",
      visualTone: "clean",
      musicEnergy: "medium",
      ctaStyle: "brand",
      shotPreference: ["text-led card", "quick product angle", "rhythmic close-up", "short b-roll loop"],
      structure: ["hook", "benefit", "benefit", "proof", "cta"]
    },
    blueprint: [
      { purpose: "hook", label: "List teaser", weight: 0.16 },
      { purpose: "benefit", label: "Point one", weight: 0.21 },
      { purpose: "benefit", label: "Point two", weight: 0.21 },
      { purpose: "proof", label: "Point three or proof", weight: 0.24 },
      { purpose: "cta", label: "Wrap with CTA", weight: 0.18 }
    ]
  },
  cinematic: {
    defaultGoal: "awareness",
    defaultDurationSec: 30,
    referenceProfile: {
      pace: "slow",
      hookType: "story",
      captionStyle: "minimal",
      visualTone: "premium",
      musicEnergy: "low",
      ctaStyle: "brand",
      shotPreference: ["wide establishing", "detail macro", "slow push-in", "hero reveal"],
      structure: ["hook", "story", "benefit", "proof", "cta"]
    },
    blueprint: [
      { purpose: "hook", label: "Atmospheric opener", weight: 0.14 },
      { purpose: "story", label: "Build the narrative", weight: 0.28 },
      { purpose: "benefit", label: "Introduce the product value", weight: 0.18 },
      { purpose: "proof", label: "Hero payoff", weight: 0.24 },
      { purpose: "cta", label: "Brand CTA", weight: 0.16 }
    ]
  }
}

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ")
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items))
}

function extractKeywords(...chunks: Array<string | null | undefined>) {
  const stopwords = new Set([
    "a",
    "an",
    "and",
    "as",
    "at",
    "con",
    "de",
    "del",
    "el",
    "en",
    "for",
    "how",
    "la",
    "las",
    "los",
    "of",
    "para",
    "por",
    "que",
    "the",
    "this",
    "una",
    "uno",
    "un",
    "with",
    "y"
  ])

  return unique(
    chunks
      .flatMap((chunk) => normalizeText(chunk ?? "").split(/\s+/))
      .map((word) => word.trim())
      .filter((word) => word.length >= 3 && !stopwords.has(word))
      .slice(0, 24)
  )
}

function roundToTenth(value: number) {
  return Math.round(value * 10) / 10
}

function clipPreviewRange(index: number, durationSec: number) {
  const inPointSec = roundToTenth((index % 4) * 0.6)
  return {
    inPointSec,
    outPointSec: roundToTenth(inPointSec + durationSec)
  }
}

function scoreAsset(asset: Omit<WorkflowAssetSummary, "score">, keywords: string[]) {
  const haystack = `${asset.name} ${asset.transcriptionText ?? ""} ${asset.keywordHints.join(" ")}`.toLowerCase()
  let score = asset.mimeType.startsWith("video/") ? 3 : 1
  for (const keyword of keywords) {
    if (haystack.includes(keyword)) score += 2
  }
  if (asset.name.toLowerCase().includes("hook")) score += 2
  if (asset.name.toLowerCase().includes("demo")) score += 2
  if (asset.name.toLowerCase().includes("testimonial")) score += 2
  return score
}

function guessStylePreset(brief: string, referenceNotes: string) {
  const text = normalizeText(`${brief} ${referenceNotes}`)
  if (/(testimonial|review|creator|founder|customer story)/.test(text)) return "testimonial"
  if (/(cinematic|premium|luxury|film|hero)/.test(text)) return "cinematic"
  if (/(list|top 3|top three|reasons|tips)/.test(text)) return "listicle"
  if (/(demo|tutorial|how to|feature|walkthrough)/.test(text)) return "product_demo"
  return "ugc_problem_solution"
}

function guessGoal(brief: string, stylePreset: WorkflowStylePreset): WorkflowGoal {
  const text = normalizeText(brief)
  if (/(buy|sale|sell|offer|purchase|venta|compra)/.test(text)) return "sale"
  if (/(learn|educate|tutorial|guide|explica)/.test(text)) return "education"
  return STYLE_PRESET_CONFIGS[stylePreset].defaultGoal
}

function summarizeReference(brief: string, referenceNotes: string, stylePreset: WorkflowStylePreset) {
  const notes = referenceNotes.trim()
  if (notes) return notes.slice(0, 280)
  const fallback = `No structured reference notes supplied. Using ${stylePreset} heuristics based on the brief: ${brief.trim()}`
  return fallback.slice(0, 280)
}

function buildCaption(purpose: EditSpecSegmentPurpose, brief: string, goal: WorkflowGoal) {
  const conciseBrief = brief.trim().replace(/\s+/g, " ").slice(0, 72)
  switch (purpose) {
    case "hook":
      return conciseBrief ? [`${conciseBrief}?`] : ["Stop scrolling"]
    case "problem":
      return ["This is the problem"]
    case "benefit":
      return ["Why this matters"]
    case "demo":
      return ["Watch the product in action"]
    case "proof":
      return ["Real result"]
    case "story":
      return ["Here is what changed"]
    case "cta":
      if (goal === "sale") return ["Shop now"]
      if (goal === "education") return ["Learn more"]
      return ["See the full story"]
    default:
      return []
  }
}

function buildStockQuery(purpose: EditSpecSegmentPurpose, brief: string) {
  const keywords = extractKeywords(brief).slice(0, 4).join(" ")
  switch (purpose) {
    case "hook":
      return `${keywords} fast visual hook`
    case "problem":
      return `${keywords} pain point close up`
    case "benefit":
      return `${keywords} product benefit lifestyle`
    case "demo":
      return `${keywords} product demo hands`
    case "proof":
      return `${keywords} result reaction`
    case "story":
      return `${keywords} creator talking head`
    case "cta":
      return `${keywords} product hero shot`
    default:
      return keywords || "product video"
  }
}

function allocateDurations(totalDurationSec: number, blueprint: StyleBlueprint[]) {
  const totalWeight = blueprint.reduce((sum, segment) => sum + segment.weight, 0)
  const durations: number[] = []
  let remaining = roundToTenth(totalDurationSec)

  for (let index = 0; index < blueprint.length; index++) {
    const segmentsLeft = blueprint.length - index
    if (segmentsLeft === 1) {
      durations.push(roundToTenth(remaining))
      break
    }

    const minRemaining = (segmentsLeft - 1) * 1.2
    const ideal = roundToTenth((totalDurationSec * blueprint[index]!.weight) / totalWeight)
    const duration = Math.max(1.2, Math.min(ideal, roundToTenth(remaining - minRemaining)))
    durations.push(duration)
    remaining = roundToTenth(remaining - duration)
  }

  return durations
}

export function buildWorkflowDraft(args: {
  brief: string
  referenceNotes?: string
  assets: Array<Omit<WorkflowAssetSummary, "score">>
  aspectRatio?: WorkflowAspectRatio
  durationSec?: number
  stylePreset?: WorkflowStylePreset
}) {
  const brief = args.brief.trim()
  const referenceNotes = args.referenceNotes?.trim() ?? ""
  const stylePreset = args.stylePreset ?? guessStylePreset(brief, referenceNotes)
  const config = STYLE_PRESET_CONFIGS[stylePreset]
  const goal = guessGoal(brief, stylePreset)
  const aspectRatio = args.aspectRatio ?? "9:16"
  const durationSec = Math.max(8, Math.min(90, args.durationSec ?? config.defaultDurationSec))
  const referenceSummary = summarizeReference(brief, referenceNotes, stylePreset)
  const referenceProfile: ReferenceProfile = {
    stylePreset,
    ...config.referenceProfile
  }

  const keywords = extractKeywords(brief, referenceNotes)
  const selectedAssets = args.assets
    .map((asset) => ({
      ...asset,
      score: scoreAsset(asset, keywords)
    }))
    .sort((a, b) => b.score - a.score)

  const durations = allocateDurations(durationSec, config.blueprint)
  const stockRequests: WorkflowStockRequest[] = []
  const warnings: string[] = []

  if (!referenceNotes) {
    warnings.push("No reference notes were provided, so the analysis is using preset heuristics.")
  }

  if (selectedAssets.length === 0) {
    warnings.push("No owned assets are attached to this plan. The timeline will be stock placeholders only.")
  }

  const timeline: EditSpecSegment[] = []
  let cursor = 0

  for (let index = 0; index < config.blueprint.length; index++) {
    const blueprint = config.blueprint[index]!
    const duration = durations[index] ?? 2
    const asset = selectedAssets[index] ?? selectedAssets[index % Math.max(selectedAssets.length, 1)]
    const captions = buildCaption(blueprint.purpose, brief, goal)
    const notes = [
      `Follow ${stylePreset} pacing.`,
      `Lean into ${referenceProfile.visualTone} framing.`,
      `Use ${referenceProfile.captionStyle} captions if text is shown.`
    ]

    if (asset) {
      const range = clipPreviewRange(index, duration)
      timeline.push({
        id: `segment_${index + 1}`,
        label: blueprint.label,
        purpose: blueprint.purpose,
        source: "owned",
        assetId: asset.id,
        startSec: roundToTenth(cursor),
        durationSec: duration,
        inPointSec: range.inPointSec,
        outPointSec: range.outPointSec,
        query: null,
        captions,
        notes: [...notes, `Primary asset: ${asset.name}`]
      })
    } else {
      const query = buildStockQuery(blueprint.purpose, brief)
      stockRequests.push({
        purpose: blueprint.purpose,
        query,
        reason: `No owned asset matched the "${blueprint.label}" beat.`
      })
      timeline.push({
        id: `segment_${index + 1}`,
        label: blueprint.label,
        purpose: blueprint.purpose,
        source: "stock",
        assetId: null,
        startSec: roundToTenth(cursor),
        durationSec: duration,
        inPointSec: null,
        outPointSec: null,
        query,
        captions,
        notes
      })
    }

    cursor = roundToTenth(cursor + duration)
  }

  const editSpec: EditSpec = {
    goal,
    aspectRatio,
    durationSec,
    stylePreset,
    referenceSummary,
    referenceProfile,
    timeline,
    stockRequests
  }

  return {
    brief,
    selectedAssets,
    editSpec,
    warnings
  } satisfies WorkflowDraft
}

export function buildTimelineFromEditSpec(editSpec: EditSpec) {
  const timeline = createEmptyTimeline()
  const unresolvedSegments: EditSpecSegment[] = []

  timeline.tracks[0]!.clips = editSpec.timeline
    .filter((segment) => {
      if (segment.source === "owned" && segment.assetId) return true
      unresolvedSegments.push(segment)
      return false
    })
    .map((segment) => ({
      id: `clip_${segment.id}`,
      sourceId: segment.assetId!,
      inPoint: segment.inPointSec ?? 0,
      outPoint: segment.outPointSec ?? segment.durationSec,
      position: segment.startSec,
      effects: []
    }))
    .sort((a, b) => a.position - b.position)

  timeline.duration = timeline.tracks[0]!.clips.reduce(
    (max, clip) => Math.max(max, clip.position + Math.max(0, clip.outPoint - clip.inPoint)),
    0
  )

  return { timeline, unresolvedSegments }
}
