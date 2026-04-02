import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"
import type { ExportType } from "@/server/memoryDb"

function tickExportJob(id: string) {
  const job = db.exportsById.get(id)
  if (!job) return null
  if (job.status === "ready" || job.status === "failed") return job

  const startedAt = Date.parse(job.createdAt)
  const elapsed = Date.now() - startedAt
  const ready = elapsed >= 2500
  const updated = {
    ...job,
    status: ready ? ("ready" as const) : ("running" as const),
    updatedAt: nowIso(),
    downloadUrl: ready ? `https://example.invalid/export/${job.id}.${job.type}` : null
  }
  db.exportsById.set(id, updated)
  return updated
}

function createExport(ownerUserId: string, projectId: string, type: ExportType) {
  const id = createId("export")
  const ts = nowIso()
  const job = {
    id,
    ownerUserId,
    projectId,
    type,
    status: "queued" as const,
    createdAt: ts,
    updatedAt: ts,
    downloadUrl: null,
    errorMessage: null
  }
  db.exportsById.set(id, job)
  return tickExportJob(id)!
}

const zCreate = z.object({
  projectId: z.string().min(1),
  type: z.enum(["mp4", "premiere", "davinci", "fcpx"])
})

export const exportRouter = router({
  create: protectedProcedure.input(zCreate).mutation(({ ctx, input }) => {
    return createExport(ctx.userId, input.projectId, input.type)
  }),

  download: protectedProcedure
    .input(z.object({ exportId: z.string().min(1) }))
    .query(({ ctx, input }) => {
      const job = tickExportJob(input.exportId)
      if (!job || job.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })
      return job
    }),

  premiere: protectedProcedure.input(z.object({ projectId: z.string().min(1) })).mutation(({ ctx, input }) => {
    return createExport(ctx.userId, input.projectId, "premiere")
  }),

  davinci: protectedProcedure.input(z.object({ projectId: z.string().min(1) })).mutation(({ ctx, input }) => {
    return createExport(ctx.userId, input.projectId, "davinci")
  }),

  fcpx: protectedProcedure.input(z.object({ projectId: z.string().min(1) })).mutation(({ ctx, input }) => {
    return createExport(ctx.userId, input.projectId, "fcpx")
  })
})

