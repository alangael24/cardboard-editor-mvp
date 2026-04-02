import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

function tickRenderJob(id: string) {
  const job = db.rendersById.get(id)
  if (!job) return null
  if (job.status === "complete" || job.status === "failed") return job

  const startedAt = Date.parse(job.createdAt)
  const elapsed = Date.now() - startedAt
  const progress = Math.max(0, Math.min(1, elapsed / 5000))

  const status: "complete" | "running" = progress >= 1 ? "complete" : "running"
  const updated = {
    ...job,
    status,
    progress,
    updatedAt: nowIso(),
    downloadUrl: progress >= 1 ? `https://example.invalid/render/${job.id}.${job.format}` : null
  }
  db.rendersById.set(id, updated)
  return updated
}

export const renderRouter = router({
  start: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        format: z.string().min(1).default("mp4")
      })
    )
    .mutation(({ ctx, input }) => {
      const id = createId("render")
      const ts = nowIso()
      const job = {
        id,
        ownerUserId: ctx.userId,
        projectId: input.projectId,
        format: input.format,
        status: "queued" as const,
        progress: 0,
        createdAt: ts,
        updatedAt: ts,
        downloadUrl: null,
        errorMessage: null
      }
      db.rendersById.set(id, job)
      return tickRenderJob(id)!
    }),

  status: protectedProcedure.input(z.object({ renderId: z.string().min(1) })).query(({ ctx, input }) => {
    const job = tickRenderJob(input.renderId)
    if (!job || job.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })
    return job
  })
})
