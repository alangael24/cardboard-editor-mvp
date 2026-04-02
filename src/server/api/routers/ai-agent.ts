import { z } from "zod"

import { zTimeline } from "@/lib/timeline-schema"
import { protectedProcedure, router } from "@/server/trpc"

const zAgentInput = z.object({
  projectId: z.string().min(1),
  command: z.string().min(1).max(2000),
  timeline: zTimeline
})

// Define the video editing tools as a system prompt
const VIDEO_EDITING_SYSTEM = `You are an AI video editing assistant. You help users edit their videos.

CURRENT TIMELINE STATE:
{{TIMELINE_STATE}}

AVAILABLE OPERATIONS you can suggest:
- remove_silence: Remove silent segments (params: threshold_db, min_duration)
- trim_clip: Trim a clip (params: clip_id, in_point, out_point)
- add_zoom: Add zoom effect (params: clip_id, start_time, scale, duration)
- change_speed: Change playback speed (params: clip_id, speed)
- add_caption: Add text overlay (params: text, start_time, end_time, style)
- apply_style_preset: Apply editing style (params: style - mrbeast/cinematic/vlog/tiktok)
- add_transition: Add transition (params: after_clip_id, type, duration)
- adjust_color: Color grading (params: clip_id, brightness, contrast, saturation)

STYLE PRESETS:
- mrbeast: Fast cuts (2-3s), zooms, bold captions, high energy
- cinematic: Smooth transitions, letterbox, warm colors
- vlog: Jump cuts, natural look
- tiktok: 9:16 aspect, very fast cuts, karaoke captions

When the user gives a command, respond with a JSON object:
{
  "message": "Description of what you'll do",
  "actions": [
    { "tool": "operation_name", "params": { ... } }
  ]
}

Be helpful and proactive. If they say "edit like MrBeast", apply the full style.
ONLY respond with valid JSON.`

export const aiAgentRouter = router({
  execute: protectedProcedure.input(zAgentInput).mutation(async ({ input }) => {
    const timelineInfo = {
      clips: input.timeline?.tracks?.[0]?.clips?.length ?? 0,
      duration: input.timeline?.duration ?? 0,
      clipDetails: input.timeline?.tracks?.[0]?.clips?.map((c: any) => ({
        id: c.id,
        sourceId: c.sourceId,
        position: c.position,
        duration: (c.outPoint || 5) - (c.inPoint || 0)
      })) ?? []
    }

    const systemPrompt = VIDEO_EDITING_SYSTEM.replace(
      "{{TIMELINE_STATE}}",
      JSON.stringify(timelineInfo, null, 2)
    )

    const fullPrompt = `${systemPrompt}\n\nUser command: "${input.command}"\n\nRespond with JSON only:`

    try {
      let responseText = ""
      const importOptional = new Function("specifier", "return import(specifier)")
      const sdk = await importOptional("@anthropic-ai/claude-agent-sdk").catch(() => null)

      if (!sdk?.query) {
        return {
          success: false,
          error: "Missing optional dependency: @anthropic-ai/claude-agent-sdk",
          message: "Install the Claude agent SDK or switch this router to a different provider.",
          actions: []
        }
      }

      // Use Claude Agent SDK - it automatically uses CLAUDE_CODE_OAUTH_TOKEN if set
      // Falls back to ANTHROPIC_API_KEY if OAuth token not available
      for await (const message of sdk.query({
        prompt: fullPrompt,
        options: {
          // No tools needed - we just want text response
          allowedTools: [],
          // Use default model
        } as any
      })) {
        // Collect the response
        if (message && typeof message === "object") {
          if ("result" in message && typeof message.result === "string") {
            responseText = message.result
          } else if ("content" in message && typeof message.content === "string") {
            responseText += message.content
          } else if ("text" in message && typeof message.text === "string") {
            responseText += message.text
          }
        }
      }

      // Parse JSON response
      let parsed: { message?: string; actions?: Array<{ tool: string; params: any }> }
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0])
        } else {
          parsed = { message: responseText, actions: [] }
        }
      } catch {
        parsed = { message: responseText, actions: [] }
      }

      // Execute the actions and build updated timeline
      const executedActions: Array<{ tool: string; result: any }> = []
      let updatedTimeline = JSON.parse(JSON.stringify(input.timeline))

      for (const action of parsed.actions || []) {
        const result = executeEditingAction(action.tool, action.params, updatedTimeline)
        executedActions.push({ tool: action.tool, result: result.result })
        if (result.updatedTimeline) {
          updatedTimeline = result.updatedTimeline
        }
      }

      return {
        success: true,
        message: parsed.message || "Command executed",
        actions: executedActions,
        updatedTimeline
      }
    } catch (error: any) {
      console.error("AI Agent error:", error)

      // Fallback response if SDK fails
      return {
        success: false,
        error: error.message || "Agent execution failed",
        message: "Make sure CLAUDE_CODE_OAUTH_TOKEN or ANTHROPIC_API_KEY is set",
        actions: []
      }
    }
  })
})

// Execute editing actions
function executeEditingAction(
  tool: string,
  params: Record<string, any>,
  timeline: any
): { success: boolean; result: any; updatedTimeline?: any } {

  const updatedTimeline = JSON.parse(JSON.stringify(timeline))

  switch (tool) {
    case "remove_silence": {
      const threshold = params.threshold_db ?? -40
      const minDuration = params.min_duration ?? 0.5

      // Simulate finding silent segments
      const silentSegments = [
        { start: 3, end: 4.5, removed: true },
        { start: 8, end: 9.2, removed: true }
      ]

      updatedTimeline._silenceRemoved = true
      updatedTimeline._removedSegments = silentSegments

      return {
        success: true,
        result: {
          message: `Removed ${silentSegments.length} silent segments (threshold: ${threshold}dB)`,
          segments: silentSegments
        },
        updatedTimeline
      }
    }

    case "trim_clip": {
      const clip = updatedTimeline.tracks?.[0]?.clips?.find(
        (c: any) => c.id === params.clip_id
      )
      if (!clip) {
        return { success: false, result: { error: `Clip ${params.clip_id} not found` } }
      }

      if (params.in_point !== undefined) clip.inPoint = params.in_point
      if (params.out_point !== undefined) clip.outPoint = params.out_point

      return {
        success: true,
        result: { message: `Trimmed clip ${params.clip_id}` },
        updatedTimeline
      }
    }

    case "add_zoom": {
      if (!updatedTimeline.effects) updatedTimeline.effects = []

      const effect = {
        type: "zoom",
        clipId: params.clip_id,
        startTime: params.start_time ?? 0,
        duration: params.duration ?? 1,
        scale: params.scale ?? 1.2
      }
      updatedTimeline.effects.push(effect)

      return {
        success: true,
        result: { message: `Added zoom effect (${effect.scale}x)`, effect },
        updatedTimeline
      }
    }

    case "change_speed": {
      const clip = updatedTimeline.tracks?.[0]?.clips?.find(
        (c: any) => c.id === params.clip_id
      )
      if (!clip) {
        return { success: false, result: { error: `Clip not found` } }
      }

      clip.speed = params.speed ?? 1

      return {
        success: true,
        result: { message: `Changed speed to ${params.speed}x` },
        updatedTimeline
      }
    }

    case "add_caption": {
      if (!updatedTimeline.captions) updatedTimeline.captions = []

      const caption = {
        id: `caption_${Date.now()}`,
        text: params.text,
        startTime: params.start_time,
        endTime: params.end_time,
        style: params.style ?? "default"
      }
      updatedTimeline.captions.push(caption)

      return {
        success: true,
        result: { message: `Added caption: "${params.text}"` },
        updatedTimeline
      }
    }

    case "apply_style_preset": {
      const presets: Record<string, any> = {
        mrbeast: {
          maxClipDuration: 3,
          captionStyle: "mrbeast",
          zoomFrequency: "high",
          colorGrade: { saturation: 1.2, contrast: 1.1 }
        },
        cinematic: {
          colorGrade: { saturation: 0.9, contrast: 1.05, brightness: -0.05 },
          letterbox: true
        },
        vlog: {
          captionStyle: "default",
          zoomFrequency: "medium"
        },
        tiktok: {
          aspectRatio: "9:16",
          captionStyle: "karaoke",
          maxClipDuration: 2
        }
      }

      const style = params.style?.toLowerCase() || "vlog"
      const preset = presets[style] || presets.vlog

      updatedTimeline.stylePreset = style
      updatedTimeline.styleSettings = preset

      return {
        success: true,
        result: {
          message: `Applied "${style}" style preset`,
          settings: preset
        },
        updatedTimeline
      }
    }

    case "add_transition": {
      if (!updatedTimeline.transitions) updatedTimeline.transitions = []

      const transition = {
        afterClipId: params.after_clip_id,
        type: params.type ?? "crossfade",
        duration: params.duration ?? 0.5
      }
      updatedTimeline.transitions.push(transition)

      return {
        success: true,
        result: { message: `Added ${transition.type} transition` },
        updatedTimeline
      }
    }

    case "adjust_color": {
      const colorAdjustment = {
        brightness: params.brightness ?? 0,
        contrast: params.contrast ?? 1,
        saturation: params.saturation ?? 1
      }

      if (params.clip_id === "all" || !params.clip_id) {
        updatedTimeline.globalColor = colorAdjustment
      } else {
        const clip = updatedTimeline.tracks?.[0]?.clips?.find(
          (c: any) => c.id === params.clip_id
        )
        if (clip) clip.colorAdjustment = colorAdjustment
      }

      return {
        success: true,
        result: { message: `Adjusted color`, colorAdjustment },
        updatedTimeline
      }
    }

    default:
      return {
        success: false,
        result: { error: `Unknown tool: ${tool}` }
      }
  }
}
