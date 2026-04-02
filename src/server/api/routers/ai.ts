import { TRPCError } from "@trpc/server"
import { z } from "zod"
import Anthropic from "@anthropic-ai/sdk"

import { protectedProcedure, router } from "@/server/trpc"

const zCommandInput = z.object({
  projectId: z.string().min(1),
  text: z.string().min(1).max(2000)
})

type EditOperation =
  | { type: "silence.remove"; payload: { thresholdDb?: number } }
  | { type: "clip.trim"; payload: { clipId: string; inPoint?: number; outPoint?: number } }
  | { type: "note"; payload: { message: string } }

function fallbackPlan(text: string): { operations: EditOperation[] } {
  const t = text.toLowerCase()
  if (t.includes("remove silence") || t.includes("quita silencios") || t.includes("elimina silencios")) {
    return { operations: [{ type: "silence.remove", payload: {} }] }
  }
  return { operations: [{ type: "note", payload: { message: "No AI key configured; returning fallback plan." } }] }
}

async function runAiPlan(args: { projectId: string; task: string; text: string }) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) return fallbackPlan(args.text)

  const client = new Anthropic({ apiKey })

  const system = [
    "You are an assistant for a browser video editor.",
    "Return a JSON object with shape: { operations: [{ type: string, payload: object }] }.",
    "Keep operations minimal and deterministic.",
    `Task: ${args.task}`
  ].join("\n")

  const msg = await client.messages.create({
    model: "claude-3-5-sonnet-latest",
    max_tokens: 600,
    system,
    messages: [
      {
        role: "user",
        content: `ProjectId: ${args.projectId}\nInput: ${args.text}`
      }
    ]
  })

  const text = msg.content
    .map((c) => (c.type === "text" ? c.text : ""))
    .join("")
    .trim()

  const zPlan = z.object({
    operations: z.array(
      z.object({
        type: z.string().min(1),
        payload: z.record(z.unknown())
      })
    )
  })

  try {
    const parsed = JSON.parse(text) as unknown
    return zPlan.parse(parsed)
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "AI response was not valid JSON plan."
    })
  }
}

export const aiRouter = router({
  commands: protectedProcedure.input(zCommandInput).mutation(({ input }) => {
    return runAiPlan({ projectId: input.projectId, task: "natural-language command", text: input.text })
  }),

  firstCut: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        goal: z.string().max(2000).optional()
      })
    )
    .mutation(({ input }) => {
      return runAiPlan({
        projectId: input.projectId,
        task: "firstCut",
        text: input.goal ?? "Create a reasonable first cut from the available clips."
      })
    }),

  reorder: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        criteria: z.string().max(2000).optional()
      })
    )
    .mutation(({ input }) => {
      return runAiPlan({
        projectId: input.projectId,
        task: "reorder",
        text: input.criteria ?? "Reorder clips to improve pacing and narrative."
      })
    }),

  trim: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        style: z.string().max(2000).optional()
      })
    )
    .mutation(({ input }) => {
      return runAiPlan({
        projectId: input.projectId,
        task: "trim",
        text: input.style ?? "Trim clips to remove dead air and tighten cuts."
      })
    }),

  highlight: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        query: z.string().min(1).max(2000)
      })
    )
    .mutation(({ input }) => {
      return runAiPlan({ projectId: input.projectId, task: "highlight", text: input.query })
    }),

  broll: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        topic: z.string().min(1).max(2000)
      })
    )
    .mutation(({ input }) => {
      return runAiPlan({ projectId: input.projectId, task: "broll", text: input.topic })
    })
})
