import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

export const storageRouter = router({
  upload: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1).optional(),
        fileName: z.string().min(1),
        mimeType: z.string().min(1),
        sizeBytes: z.number().int().nonnegative().optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const assetId = createId("asset")
      const asset = {
        id: assetId,
        ownerUserId: ctx.userId,
        projectId: input.projectId ?? null,
        name: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes ?? null,
        createdAt: nowIso()
      }
      db.assetsById.set(assetId, asset)

      return {
        asset,
        // Stub: in production this would be a presigned URL to S3/GCS/etc.
        uploadUrl: `https://example.invalid/upload/${assetId}`,
        method: "PUT" as const,
        headers: { "Content-Type": input.mimeType }
      }
    })
})

