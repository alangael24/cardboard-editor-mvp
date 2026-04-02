import { TRPCError } from "@trpc/server"
import { z } from "zod"

import type { Clip } from "@/lib/timeline"
import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, getOrCreateTimelineRecord, nowIso } from "@/server/memoryDb"

export const musicRouter = router({
  add: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        assetId: z.string().min(1),
        at: z.number().nonnegative().optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const asset = db.assetsById.get(input.assetId)
      if (!asset || asset.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const record = getOrCreateTimelineRecord(ctx.userId, input.projectId)
      if (record.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const next = structuredClone(record.timeline)

      let audioTrack = next.tracks.find((t) => t.type === "audio")
      if (!audioTrack) {
        audioTrack = { id: createId("track"), type: "audio", clips: [] }
        next.tracks.push(audioTrack)
      }

      const position = input.at ?? next.duration
      const clip: Clip = {
        id: createId("clip"),
        sourceId: asset.id,
        inPoint: 0,
        outPoint: 10,
        position,
        effects: []
      }

      audioTrack.clips.push(clip)
      next.duration = Math.max(next.duration, clip.position + (clip.outPoint - clip.inPoint))

      const updated = { ...record, timeline: next, updatedAt: nowIso() }
      db.timelinesByProjectId.set(input.projectId, updated)
      return updated
    })
})

