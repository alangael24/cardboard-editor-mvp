import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

const zSearch = z.object({
  projectId: z.string().min(1).optional(),
  query: z.string().min(1).max(200)
})

export const mediaRouter = router({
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

      return { asset }
    }),

  search: protectedProcedure.input(zSearch).query(({ ctx, input }) => {
    const q = input.query.trim().toLowerCase()
    const projectId = input.projectId ?? null

    const assets = Array.from(db.assetsById.values())
      .filter((a) => a.ownerUserId === ctx.userId)
      .filter((a) => (projectId ? a.projectId === projectId : true))

    const transcriptMatches = Array.from(db.transcriptionsById.values())
      .filter((t) => t.ownerUserId === ctx.userId)
      .filter((t) => t.text.toLowerCase().includes(q))
      .map((t) => {
        const asset = db.assetsById.get(t.assetId)
        return asset ? { asset, matchType: "transcript" as const } : null
      })
      .filter((x): x is { asset: (typeof assets)[number]; matchType: "transcript" } => x !== null)

    const nameMatches = assets
      .filter((a) => a.name.toLowerCase().includes(q))
      .map((asset) => ({ asset, matchType: "name" as const }))

    const merged = [...nameMatches, ...transcriptMatches]
    const unique = new Map<string, (typeof merged)[number]>()
    for (const m of merged) unique.set(m.asset.id, m)

    const results = Array.from(unique.values())
      .slice(0, 10)
      .map((m, idx) => ({
        query: input.query,
        result: m.asset.name,
        timestamp: "00:00",
        original: m.asset.name,
        matchIndex: idx,
        matchType: m.matchType
      }))

    return { query: input.query, results }
  })
})
