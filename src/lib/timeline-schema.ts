import { z } from "zod"

export const zEffect = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  params: z.record(z.unknown())
})

export const zClip = z.object({
  id: z.string().min(1),
  sourceId: z.string().min(1),
  inPoint: z.number().nonnegative(),
  outPoint: z.number().nonnegative(),
  position: z.number().nonnegative(),
  effects: z.array(zEffect)
})

export const zTrack = z.object({
  id: z.string().min(1),
  type: z.enum(["video", "audio", "text"]),
  clips: z.array(zClip)
})

export const zTimeline = z.object({
  tracks: z.array(zTrack).min(1),
  duration: z.number().nonnegative(),
  playhead: z.number().nonnegative()
})
