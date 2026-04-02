import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"
import type { Project } from "@/server/memoryDb"

export const projectRouter = router({
  list: protectedProcedure.query(({ ctx }) => {
    return Array.from(db.projectsById.values()).filter((p) => p.ownerUserId === ctx.userId)
  }),

  get: protectedProcedure.input(z.object({ projectId: z.string().min(1) })).query(({ ctx, input }) => {
    const project = db.projectsById.get(input.projectId)
    if (!project || project.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })
    return project
  }),

  create: protectedProcedure
    .input(
      z
        .object({
          name: z.string().min(1).max(80).optional()
        })
        .optional()
    )
    .mutation(({ ctx, input }) => {
      const id = createId("proj")
      const ts = nowIso()
      const project: Project = {
        id,
        ownerUserId: ctx.userId,
        name: input?.name ?? "Untitled",
        createdAt: ts,
        updatedAt: ts
      }
      db.projectsById.set(id, project)
      return project
    })
})
