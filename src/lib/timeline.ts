export type Effect = {
  id: string
  type: string
  params: Record<string, unknown>
}

export type Clip = {
  id: string
  sourceId: string
  inPoint: number
  outPoint: number
  position: number
  effects: Effect[]
}

export type Track = {
  id: string
  type: "video" | "audio" | "text"
  clips: Clip[]
}

export type Timeline = {
  tracks: Track[]
  duration: number
  playhead: number
}

export function createEmptyTimeline(): Timeline {
  return {
    tracks: [
      {
        id: "track-1",
        type: "video",
        clips: []
      }
    ],
    duration: 0,
    playhead: 0
  }
}

