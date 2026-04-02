import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

const EFFECTS = [
  { type: "blur", name: "Blur" },
  { type: "sharpen", name: "Sharpen" },
  { type: "vignette", name: "Vignette" },
  { type: "text.pop", name: "Text Pop" },
  { type: "color.grade", name: "Color Grade" }
]

function applyEffectToClip(projectId: string, clipId: string, effectType: string, params: Record<string, unknown>) {
  const record = db.timelinesByProjectId.get(projectId)
  if (!record) return null

  const next = structuredClone(record.timeline)
  for (const track of next.tracks) {
    const clip = track.clips.find((c) => c.id === clipId)
    if (!clip) continue
    clip.effects.push({ id: createId("fx"), type: effectType, params })
    return { nextTimeline: next }
  }
  return null
}

export const effectRouter = router({
  list: protectedProcedure.query(() => {
    return EFFECTS
  }),

  apply: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        clipId: z.string().min(1),
        effectType: z.string().min(1),
        params: z.record(z.unknown()).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const record = getOrCreateTimelineRecord(ctx.userId, input.projectId)
      if (record.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const applied = applyEffectToClip(input.projectId, input.clipId, input.effectType, input.params ?? {})
      if (!applied) throw new TRPCError({ code: "NOT_FOUND", message: "Clip not found" })

      const updated = { ...record, timeline: applied.nextTimeline, updatedAt: nowIso() }
      db.timelinesByProjectId.set(input.projectId, updated)
      return updated
    })
})

