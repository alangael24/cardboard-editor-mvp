import type { Clip, Effect } from "@/lib/timeline"

import type { BasicEffect, BasicEffectBundle, BasicKeyframes, Keyframe } from "@/app/app/editor-shell/types"

export const BASIC_EFFECT_TYPE = "effect.basic"

export function createId(prefix: string) {
  return globalThis.crypto?.randomUUID?.() ?? `${prefix}_${Math.random().toString(16).slice(2)}`
}

function parseNum(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function parseKeyframes(value: unknown): Keyframe[] {
  if (!Array.isArray(value)) return []
  const out: Keyframe[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") continue
    const t = (item as Record<string, unknown>).t
    const v = (item as Record<string, unknown>).v
    if (typeof t === "number" && typeof v === "number") out.push({ t, v })
  }
  out.sort((a, b) => a.t - b.t)
  return out
}

export function evalKeyframes(keyframes: Keyframe[], base: number, t: number) {
  if (keyframes.length === 0) return base
  if (t <= keyframes[0]!.t) return keyframes[0]!.v

  const last = keyframes[keyframes.length - 1]!
  if (t >= last.t) return last.v

  for (let index = 0; index < keyframes.length - 1; index++) {
    const current = keyframes[index]!
    const next = keyframes[index + 1]!
    if (t < current.t || t > next.t) continue
    const progress = (t - current.t) / Math.max(1e-9, next.t - current.t)
    return current.v + (next.v - current.v) * progress
  }

  return base
}

export function getBasicEffectFromClip(clip: Clip | null): BasicEffectBundle {
  const fallback: BasicEffectBundle = {
    effect: { brightness: 0, contrast: 1, saturation: 1 },
    keyframes: { brightness: [], contrast: [], saturation: [] }
  }
  if (!clip) return fallback

  const fx = clip.effects.find((effect) => effect.type === BASIC_EFFECT_TYPE)
  if (!fx) return fallback

  const params = fx.params as Record<string, unknown>
  const keyframes = (params.keyframes ?? {}) as Record<string, unknown>

  return {
    effect: {
      brightness: parseNum(params.brightness, 0),
      contrast: parseNum(params.contrast, 1),
      saturation: parseNum(params.saturation, 1)
    },
    keyframes: {
      brightness: parseKeyframes(keyframes.brightness),
      contrast: parseKeyframes(keyframes.contrast),
      saturation: parseKeyframes(keyframes.saturation)
    }
  }
}

export function upsertBasicEffect(
  effects: Effect[],
  next: { effect?: Partial<BasicEffect>; keyframes?: Partial<BasicKeyframes> }
) {
  const idx = effects.findIndex((effect) => effect.type === BASIC_EFFECT_TYPE)
  const baseFx: Effect =
    idx >= 0
      ? effects[idx]!
      : {
          id: createId("fx"),
          type: BASIC_EFFECT_TYPE,
          params: { brightness: 0, contrast: 1, saturation: 1, keyframes: {} }
        }

  const baseParams = (baseFx.params ?? {}) as Record<string, unknown>
  const baseKeyframes = (baseParams.keyframes ?? {}) as Record<string, unknown>

  const mergedKeyframes = {
    brightness: next.keyframes?.brightness ?? (baseKeyframes.brightness as Keyframe[] | undefined) ?? [],
    contrast: next.keyframes?.contrast ?? (baseKeyframes.contrast as Keyframe[] | undefined) ?? [],
    saturation: next.keyframes?.saturation ?? (baseKeyframes.saturation as Keyframe[] | undefined) ?? []
  }

  const mergedFx: Effect = {
    ...baseFx,
    params: {
      ...baseParams,
      ...(next.effect ?? {}),
      keyframes: mergedKeyframes
    }
  }

  const out = [...effects]
  if (idx >= 0) out[idx] = mergedFx
  else out.push(mergedFx)
  return out
}
