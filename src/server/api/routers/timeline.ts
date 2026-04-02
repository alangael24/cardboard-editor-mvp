import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

const zEffect = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  params: z.record(z.unknown())
})

const zClip = z.object({
  id: z.string().min(1),
  sourceId: z.string().min(1),
  inPoint: z.number().nonnegative(),
  outPoint: z.number().nonnegative(),
  position: z.number().nonnegative(),
  effects: z.array(zEffect)
})

const zTrack = z.object({
  id: z.string().min(1),
  type: z.enum(["video", "audio", "text"]),
  clips: z.array(zClip)
})

const zTimeline = z.object({
  tracks: z.array(zTrack).min(1),
  duration: z.number().nonnegative(),
  playhead: z.number().nonnegative()
})

type Timeline = z.infer<typeof zTimeline>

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
