import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { zTimeline } from "@/lib/timeline-schema"
import { protectedProcedure, router } from "@/server/trpc"
import { db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

export const timelineRouter = router({
  get: protectedProcedure
    .input(z.object({ projectId: z.string().min(1) }))
    .query(({ ctx, input }) => {
      const record = db.timelinesByProjectId.get(input.projectId)
      if (!record) return getOrCreateTimelineRecord(ctx.userId, input.projectId)
      if (record.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })
      return record
    }),

  update: protectedProcedure
    .input(z.object({ projectId: z.string().min(1), timeline: zTimeline }))
    .mutation(({ ctx, input }) => {
      const prev = db.timelinesByProjectId.get(input.projectId)
      if (prev && prev.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const next = {
        projectId: input.projectId,
        ownerUserId: ctx.userId,
        timeline: input.timeline,
        updatedAt: nowIso()
      }
      db.timelinesByProjectId.set(input.projectId, next)
      return next
    })
})
