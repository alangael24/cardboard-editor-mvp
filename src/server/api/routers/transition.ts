import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

const TRANSITIONS = [
  { type: "cut", name: "Cut" },
  { type: "fade", name: "Fade" },
  { type: "crossfade", name: "Crossfade" },
  { type: "wipe", name: "Wipe" }
]

export const transitionRouter = router({
  list: protectedProcedure.query(() => TRANSITIONS),

  add: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        fromClipId: z.string().min(1),
        toClipId: z.string().min(1),
        transitionType: z.string().min(1),
        duration: z.number().min(0.05).max(10).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const record = getOrCreateTimelineRecord(ctx.userId, input.projectId)
      if (record.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const next = structuredClone(record.timeline)
      for (const track of next.tracks) {
        const clip = track.clips.find((c) => c.id === input.fromClipId)
        if (!clip) continue
        clip.effects.push({
          id: createId("tr"),
          type: `transition.${input.transitionType}`,
          params: { toClipId: input.toClipId, duration: input.duration ?? 0.25 }
        })

        const updated = { ...record, timeline: next, updatedAt: nowIso() }
        db.timelinesByProjectId.set(input.projectId, updated)
        return updated
      }

      throw new TRPCError({ code: "NOT_FOUND", message: "fromClipId not found" })
    })
})

