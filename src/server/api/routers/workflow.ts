import { TRPCError } from "@trpc/server"
import { z } from "zod"

import {
  WORKFLOW_ASPECT_RATIOS,
  WORKFLOW_STYLE_PRESETS,
  buildTimelineFromEditSpec,
  buildWorkflowDraft
} from "@/lib/workflow"
import { db, nowIso } from "@/server/memoryDb"
import { protectedProcedure, router } from "@/server/trpc"

const zEditSpecSegment = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  purpose: z.enum(["hook", "problem", "benefit", "demo", "proof", "story", "cta"]),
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

const zEditSpec = z.object({
  goal: z.enum(["sale", "awareness", "education"]),
  aspectRatio: z.enum(WORKFLOW_ASPECT_RATIOS),
  durationSec: z.number().positive(),
  stylePreset: z.enum(WORKFLOW_STYLE_PRESETS),
  referenceSummary: z.string(),
  referenceProfile: z.object({
    stylePreset: z.enum(WORKFLOW_STYLE_PRESETS),
    pace: z.enum(["fast", "medium", "slow"]),
    hookType: z.enum(["problem", "benefit", "social_proof", "demo", "story"]),
    captionStyle: z.enum(["bold_center", "karaoke", "lower_third", "minimal"]),
    visualTone: z.enum(["native", "clean", "premium", "dramatic"]),
    musicEnergy: z.enum(["high", "medium", "low"]),
    ctaStyle: z.enum(["hard_sell", "soft_sell", "brand"]),
    shotPreference: z.array(z.string()),
    structure: z.array(z.string())
  }),
  timeline: z.array(zEditSpecSegment),
  stockRequests: z.array(
    z.object({
      purpose: z.enum(["hook", "problem", "benefit", "demo", "proof", "story", "cta"]),
      query: z.string().min(1),
      reason: z.string().min(1)
    })
  )
})

function getProjectForUser(userId: string, projectId: string) {
  const project = db.projectsById.get(projectId)
  if (!project || project.ownerUserId !== userId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Project not found." })
  }
  return project
}

function getLatestTranscriptionText(userId: string, assetId: string) {
  const records = Array.from(db.transcriptionsById.values())
    .filter((entry) => entry.ownerUserId === userId && entry.assetId === assetId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  return records[0]?.text ?? null
}

export const workflowRouter = router({
  generate: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        brief: z.string().min(1).max(4000),
        referenceNotes: z.string().max(4000).optional(),
        referenceAssetId: z.string().min(1).optional(),
        selectedAssetIds: z.array(z.string().min(1)).optional(),
        aspectRatio: z.enum(WORKFLOW_ASPECT_RATIOS).optional(),
        durationSec: z.number().int().min(8).max(90).optional(),
        stylePreset: z.enum(WORKFLOW_STYLE_PRESETS).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      getProjectForUser(ctx.userId, input.projectId)

      const projectAssets = Array.from(db.assetsById.values())
        .filter((asset) => asset.ownerUserId === ctx.userId)
        .filter((asset) => asset.projectId === input.projectId)

      const selectedAssetIds = input.selectedAssetIds ? new Set(input.selectedAssetIds) : null

      const candidateAssets = projectAssets
        .filter((asset) => (selectedAssetIds ? selectedAssetIds.has(asset.id) : true))
        .map((asset) => {
          const transcriptionText = getLatestTranscriptionText(ctx.userId, asset.id)
          const keywordHints = [asset.name]
          if (transcriptionText) keywordHints.push(transcriptionText.slice(0, 160))
          return {
            id: asset.id,
            name: asset.name,
            mimeType: asset.mimeType,
            transcriptionText,
            keywordHints
          }
        })

      let referenceNotes = input.referenceNotes?.trim() ?? ""
      if (input.referenceAssetId) {
        const referenceAsset = db.assetsById.get(input.referenceAssetId)
        if (!referenceAsset || referenceAsset.ownerUserId !== ctx.userId) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Reference asset not found." })
        }

        const transcriptionText = getLatestTranscriptionText(ctx.userId, referenceAsset.id)
        const referenceHints = [
          `Reference asset: ${referenceAsset.name}`,
          transcriptionText ? `Reference transcript excerpt: ${transcriptionText.slice(0, 200)}` : null
        ]
          .filter((entry): entry is string => Boolean(entry))
          .join("\n")

        referenceNotes = [referenceNotes, referenceHints].filter(Boolean).join("\n").trim()
      }

      return buildWorkflowDraft({
        brief: input.brief,
        referenceNotes,
        assets: candidateAssets,
        aspectRatio: input.aspectRatio,
        durationSec: input.durationSec,
        stylePreset: input.stylePreset
      })
    }),

  apply: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        editSpec: zEditSpec
      })
    )
    .mutation(({ ctx, input }) => {
      getProjectForUser(ctx.userId, input.projectId)

      for (const segment of input.editSpec.timeline) {
        if (segment.source !== "owned" || !segment.assetId) continue
        const asset = db.assetsById.get(segment.assetId)
        if (!asset || asset.ownerUserId !== ctx.userId) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Asset ${segment.assetId} is not available for this workflow.`
          })
        }
      }

      const { timeline, unresolvedSegments } = buildTimelineFromEditSpec(input.editSpec)
      db.timelinesByProjectId.set(input.projectId, {
        projectId: input.projectId,
        ownerUserId: ctx.userId,
        timeline,
        updatedAt: nowIso()
      })

      return {
        timeline,
        unresolvedSegments,
        appliedClipCount: timeline.tracks[0]?.clips.length ?? 0
      }
    })
})
