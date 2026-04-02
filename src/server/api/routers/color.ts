import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

const zGrade = z
  .object({
    exposure: z.number().min(-5).max(5).optional(),
    contrast: z.number().min(-2).max(2).optional(),
    saturation: z.number().min(0).max(3).optional(),
    temperature: z.number().min(-1).max(1).optional(),
    tint: z.number().min(-1).max(1).optional(),
    highlights: z.number().min(-1).max(1).optional(),
    shadows: z.number().min(-1).max(1).optional()
  })
  .strict()

export const colorRouter = router({
  grade: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        clipId: z.string().min(1),
        grade: zGrade
      })
    )
    .mutation(({ ctx, input }) => {
      const record = getOrCreateTimelineRecord(ctx.userId, input.projectId)
      if (record.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const next = structuredClone(record.timeline)
      for (const track of next.tracks) {
        const clip = track.clips.find((c) => c.id === input.clipId)
        if (!clip) continue
        clip.effects.push({ id: createId("grade"), type: "color.grade", params: input.grade })
        const updated = { ...record, timeline: next, updatedAt: nowIso() }
        db.timelinesByProjectId.set(input.projectId, updated)
        return updated
      }

      throw new TRPCError({ code: "NOT_FOUND", message: "clipId not found" })
    })
})

