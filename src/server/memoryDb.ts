import type { Timeline } from "@/lib/timeline"
import { createEmptyTimeline } from "@/lib/timeline"

export type Project = {
  id: string
  ownerUserId: string
  name: string
  createdAt: string
  updatedAt: string
}

export type Asset = {
  id: string
  ownerUserId: string
  projectId: string | null
  name: string
  mimeType: string
  sizeBytes: number | null
  createdAt: string
}

export type Transcription = {
  id: string
  ownerUserId: string
  assetId: string
  language: string | null
  text: string
  createdAt: string
}

export type Caption = {
  start: number
  end: number
  text: string
}

export type Captions = {
  id: string
  ownerUserId: string
  transcriptionId: string
  captions: Caption[]
  createdAt: string
}

export type TimelineRecord = {
  projectId: string
  ownerUserId: string
  timeline: Timeline
  updatedAt: string
}

export type RenderJobStatus = "queued" | "running" | "complete" | "failed"

export type RenderJob = {
  id: string
  ownerUserId: string
  projectId: string
  format: string
  status: RenderJobStatus
  progress: number
  createdAt: string
  updatedAt: string
  downloadUrl: string | null
  errorMessage: string | null
}

export type ExportType = "mp4" | "premiere" | "davinci" | "fcpx"
export type ExportStatus = "queued" | "running" | "ready" | "failed"

export type ExportJob = {
  id: string
  ownerUserId: string
  projectId: string
  type: ExportType
  status: ExportStatus
  createdAt: string
  updatedAt: string
  downloadUrl: string | null
  errorMessage: string | null
}

export type ShareLink = {
  id: string
  ownerUserId: string
  projectId: string
  url: string
  createdAt: string
}

export type PublishJob = {
  id: string
  ownerUserId: string
  projectId: string
  platform: "youtube"
  status: "queued" | "running" | "complete" | "failed"
  createdAt: string
  updatedAt: string
}

export const db = {
  projectsById: new Map<string, Project>(),
  assetsById: new Map<string, Asset>(),
  transcriptionsById: new Map<string, Transcription>(),
  captionsById: new Map<string, Captions>(),
  timelinesByProjectId: new Map<string, TimelineRecord>(),
  rendersById: new Map<string, RenderJob>(),
  exportsById: new Map<string, ExportJob>(),
  sharesById: new Map<string, ShareLink>(),
  publishJobsById: new Map<string, PublishJob>()
}

export function nowIso() {
  return new Date().toISOString()
}

export function createId(prefix: string) {
  return globalThis.crypto?.randomUUID?.() ?? `${prefix}_${Math.random().toString(16).slice(2)}`
}

export function getOrCreateTimelineRecord(ownerUserId: string, projectId: string): TimelineRecord {
  const existing = db.timelinesByProjectId.get(projectId)
  if (existing) return existing
  const created: TimelineRecord = {
    projectId,
    ownerUserId,
    timeline: createEmptyTimeline(),
    updatedAt: nowIso()
  }
  db.timelinesByProjectId.set(projectId, created)
  return created
}

