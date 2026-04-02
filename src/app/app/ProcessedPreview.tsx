"use client"

import { useEffect, useMemo, useRef, useState } from "react"

type BasicEffect = {
  brightness: number
  contrast: number
  saturation: number
}

type Props = {
  src: string | null
  caption: string | null
  effect: BasicEffect
  onTime?: (t: number) => void
  onDuration?: (d: number) => void
}

const VERT = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`

const FRAG = `
precision mediump float;
uniform sampler2D u_texture;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
varying vec2 v_texCoord;

vec3 adjustContrast(vec3 c, float contrast) {
  return (c - 0.5) * contrast + 0.5;
}

vec3 adjustSaturation(vec3 c, float saturation) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return mix(vec3(l), c, saturation);
}

void main() {
  vec4 col = texture2D(u_texture, v_texCoord);
  col.rgb += u_brightness;
  col.rgb = adjustContrast(col.rgb, u_contrast);
  col.rgb = adjustSaturation(col.rgb, u_saturation);
  gl_FragColor = col;
}
`

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error("Failed to create shader")
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS)
  if (!ok) {
    const msg = gl.getShaderInfoLog(shader) ?? "Shader compile failed"
    gl.deleteShader(shader)
    throw new Error(msg)
  }
  return shader
}

function createProgram(gl: WebGLRenderingContext) {
  const vs = createShader(gl, gl.VERTEX_SHADER, VERT)
  const fs = createShader(gl, gl.FRAGMENT_SHADER, FRAG)
  const program = gl.createProgram()
  if (!program) throw new Error("Failed to create program")
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  const ok = gl.getProgramParameter(program, gl.LINK_STATUS)
  if (!ok) {
    const msg = gl.getProgramInfoLog(program) ?? "Program link failed"
    gl.deleteProgram(program)
    throw new Error(msg)
  }
  return program
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export default function ProcessedPreview({ src, caption, effect, onTime, onDuration }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const glRef = useRef<WebGLRenderingContext | null>(null)
  const programRef = useRef<WebGLProgram | null>(null)
  const textureRef = useRef<WebGLTexture | null>(null)
  const effectRef = useRef<BasicEffect>({ brightness: 0, contrast: 1, saturation: 1 })

  const [ready, setReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [exportLabel, setExportLabel] = useState<string | null>(null)

  const effectClamped = useMemo(() => {
    return {
      brightness: Math.max(-1, Math.min(1, effect.brightness)),
      contrast: Math.max(0, Math.min(2, effect.contrast)),
      saturation: Math.max(0, Math.min(2, effect.saturation))
    }
  }, [effect.brightness, effect.contrast, effect.saturation])

  useEffect(() => {
    effectRef.current = effectClamped
  }, [effectClamped])

  useEffect(() => {
    setReady(false)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
  }, [src])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = canvas.getContext("webgl", { premultipliedAlpha: false })
    if (!gl) return
    glRef.current = gl

    const program = createProgram(gl)
    programRef.current = program

    gl.useProgram(program)

    const posLoc = gl.getAttribLocation(program, "a_position")
    const texLoc = gl.getAttribLocation(program, "a_texCoord")

    const buffer = gl.createBuffer()
    if (!buffer) return
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)

    // positions + texcoords (two triangles)
    const data = new Float32Array([
      -1, -1, 0, 1,
      1, -1, 1, 1,
      -1, 1, 0, 0,
      -1, 1, 0, 0,
      1, -1, 1, 1,
      1, 1, 1, 0
    ])
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)

    gl.enableVertexAttribArray(posLoc)
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0)

    gl.enableVertexAttribArray(texLoc)
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8)

    const tex = gl.createTexture()
    if (!tex) return
    textureRef.current = tex
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }, [])

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const gl = glRef.current
    const program = programRef.current
    const texture = textureRef.current
    if (!video || !canvas || !gl || !program || !texture) return

    const brightnessLoc = gl.getUniformLocation(program, "u_brightness")
    const contrastLoc = gl.getUniformLocation(program, "u_contrast")
    const saturationLoc = gl.getUniformLocation(program, "u_saturation")
    const texSamplerLoc = gl.getUniformLocation(program, "u_texture")

    if (texSamplerLoc) gl.uniform1i(texSamplerLoc, 0)

    const drawFrame = () => {
      if (!video.videoWidth || !video.videoHeight) return

      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        gl.viewport(0, 0, canvas.width, canvas.height)
      }

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
      } catch {
        return
      }

      const eff = effectRef.current
      if (brightnessLoc) gl.uniform1f(brightnessLoc, eff.brightness)
      if (contrastLoc) gl.uniform1f(contrastLoc, eff.contrast)
      if (saturationLoc) gl.uniform1f(saturationLoc, eff.saturation)

      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }

    let cancelled = false
    let raf = 0

    const loop = () => {
      if (cancelled) return
      drawFrame()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  async function togglePlay() {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      try {
        await video.play()
      } catch {
        // ignore
      }
    } else {
      video.pause()
    }
  }

  async function exportWebm() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    setExporting(true)
    setExportLabel("webm")
    try {
      const canvasStream = canvas.captureStream(30)
      const audioTracks = typeof (video as any).captureStream === "function" ? (video as any).captureStream().getAudioTracks() : []
      const stream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks])

      const preferred = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ]
      const mimeType = preferred.find((t) => MediaRecorder.isTypeSupported(t)) ?? ""
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)

      const chunks: BlobPart[] = []
      recorder.addEventListener("dataavailable", (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data)
      })

      const done = new Promise<Blob>((resolve) => {
        recorder.addEventListener("stop", () => {
          resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }))
        })
      })

      video.currentTime = 0
      await video.play()
      recorder.start(250)

      await new Promise<void>((resolve) => {
        const onEnded = () => resolve()
        video.addEventListener("ended", onEnded, { once: true })
      })

      recorder.stop()
      const blob = await done
      downloadBlob(blob, "export.webm")
    } finally {
      setExporting(false)
      setExportLabel(null)
    }
  }

  async function exportMp4Experimental() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    if (typeof (globalThis as any).VideoEncoder !== "function" || typeof (globalThis as any).VideoFrame !== "function") {
      alert("WebCodecs VideoEncoder/VideoFrame no disponible en este navegador.")
      return
    }

    setExporting(true)
    setExportLabel("mp4")
    try {
      const mod: any = await import("mp4-muxer")
      const Muxer = mod.Muxer ?? mod.default?.Muxer ?? mod.default
      const ArrayBufferTarget = mod.ArrayBufferTarget ?? mod.default?.ArrayBufferTarget
      if (!Muxer || !ArrayBufferTarget) throw new Error("mp4-muxer API not found")

      const fps = 30
      const seconds = Math.max(0.5, Math.min(5, duration || 5))

      const target = new ArrayBufferTarget()
      const muxer = new Muxer({
        target,
        video: {
          codec: "avc",
          width: canvas.width || 1280,
          height: canvas.height || 720,
          frameRate: fps
        },
        fastStart: "in-memory"
      })

      const encoderConfig: VideoEncoderConfig = {
        codec: "avc1.42E01E",
        width: canvas.width || 1280,
        height: canvas.height || 720,
        bitrate: 2_000_000,
        framerate: fps
      }

      const support = await (globalThis as any).VideoEncoder.isConfigSupported(encoderConfig)
      if (!support?.supported) throw new Error("H.264 encode not supported")

      const encoder = new (globalThis as any).VideoEncoder({
        output: (chunk: EncodedVideoChunk, meta: any) => muxer.addVideoChunk(chunk, meta),
        error: (e: any) => {
          throw e
        }
      })
      encoder.configure(encoderConfig)

      const seekTo = (t: number) =>
        new Promise<void>((resolve) => {
          const onSeeked = () => resolve()
          video.addEventListener("seeked", onSeeked, { once: true })
          video.currentTime = t
        })

      video.pause()
      await seekTo(0)

      for (let i = 0; i < Math.floor(seconds * fps); i++) {
        const t = i / fps
        await seekTo(t)
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

        const timestampUs = Math.round((i * 1_000_000) / fps)
        const frame = new (globalThis as any).VideoFrame(canvas, { timestamp: timestampUs })
        encoder.encode(frame, { keyFrame: i % fps === 0 })
        frame.close()
      }

      await encoder.flush()
      encoder.close()
      muxer.finalize()

      const buf =
        target.buffer ??
        target.arrayBuffer ??
        target.data ??
        (target instanceof ArrayBuffer ? target : null)
      if (!buf) throw new Error("No output buffer")

      downloadBlob(new Blob([buf], { type: "video/mp4" }), "export.mp4")
    } catch (e) {
      console.error(e)
      alert("Export MP4 falló (experimental). Revisa consola.")
    } finally {
      setExporting(false)
      setExportLabel(null)
    }
  }

  return (
    <div className="relative h-full w-full">
      <video
        ref={videoRef}
        src={src ?? undefined}
        className="hidden"
        playsInline
        onLoadedMetadata={(e) => {
          const v = e.currentTarget
          setReady(true)
          setDuration(v.duration || 0)
          onDuration?.(v.duration || 0)
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime
          setCurrentTime(t)
          onTime?.(t)
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      <canvas ref={canvasRef} className="h-full w-full bg-black" />

      {caption ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-6">
          <div className="max-w-[90%] rounded-md bg-black/70 px-4 py-2 text-center text-lg font-semibold text-white">
            {caption}
          </div>
        </div>
      ) : null}

      <div className="absolute left-3 top-3 flex items-center gap-2 rounded-md border border-white/10 bg-black/50 px-2 py-1 text-xs text-zinc-200">
        <span>{ready ? "ready" : "loading…"}</span>
        <span>·</span>
        <span>
          {currentTime.toFixed(2)} / {duration ? duration.toFixed(2) : "—"}s
        </span>
        <span>·</span>
        <button
          type="button"
          onClick={togglePlay}
          disabled={!ready}
          className="rounded bg-white px-2 py-0.5 font-semibold text-zinc-900 disabled:bg-white/10 disabled:text-zinc-400"
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, duration)}
          step={0.01}
          value={currentTime}
          onChange={(e) => {
            const v = videoRef.current
            if (!v) return
            v.currentTime = Number(e.target.value)
          }}
          className="w-40"
          disabled={!ready}
          aria-label="Seek"
        />
        <button
          type="button"
          onClick={exportWebm}
          disabled={!ready || exporting}
          className="rounded bg-emerald-400 px-2 py-0.5 font-semibold text-zinc-950 disabled:bg-white/10 disabled:text-zinc-400"
        >
          {exporting && exportLabel === "webm" ? "Exporting…" : "Export .webm"}
        </button>
        <button
          type="button"
          onClick={exportMp4Experimental}
          disabled={!ready || exporting}
          className="rounded bg-white/10 px-2 py-0.5 font-semibold text-zinc-200 hover:bg-white/15 disabled:bg-white/10 disabled:text-zinc-400"
          title="VideoEncoder + mp4-muxer (experimental)"
        >
          {exporting && exportLabel === "mp4" ? "Exporting…" : "Export .mp4 (exp)"}
        </button>
      </div>
    </div>
  )
}
