'use client'

import React, { useEffect, useRef } from 'react'

type Kind = 'capsule' | 'tablet' | 'caplet'

const KIND_ID: Record<Kind, number> = { capsule: 0, tablet: 1, caplet: 2 }

// How each one is lying when it comes to rest (axis x, y, z and angle).
const REST: Record<Kind, [number, number, number, number]> = {
  capsule: [0.35, 0.25, 0.9, 0.7],
  tablet: [1, 0.45, 0.2, -0.75],
  caplet: [0.55, -0.3, -0.75, 0.8],
}

const VERTEX = 'attribute vec2 a; varying vec2 v; void main(){ v = a * 1.08; gl_Position = vec4(a, 0., 1.); }'

// The shapes are maths, not a 3D model, so there is no library or file to download.
const FRAGMENT = `
precision highp float;
varying vec2 v;
uniform mat3 rot;
uniform int kind;
uniform float px;

float capsule(vec3 p, float h, float r) { p.x -= clamp(p.x, -h, h); return length(p) - r; }

float shape(vec3 p) {
  if (kind == 0) {
    // The cap of a real capsule sits slightly over the body.
    return capsule(p, 0.5, 0.385 + 0.02 * smoothstep(-0.02, 0.0, p.x));
  }
  if (kind == 1) {
    vec2 d = vec2(length(p.xy) - 0.72, abs(p.z) - 0.17);
    float body = min(max(d.x, d.y), 0.) + length(max(d, 0.)) - 0.09;
    return max(body, 0.075 - length(vec2(p.y, abs(p.z) - 0.29)));
  }
  float body = capsule(p * vec3(1., 1., 1.35), 0.46, 0.38) / 1.35;
  return max(body, 0.06 - length(vec2(p.x, abs(p.z) - 0.3)));
}

void main() {
  vec3 dir = vec3(0., 0., -1.) * rot;
  vec3 p = vec3(v, 1.3) * rot;
  float t = 0., near = 1.;
  for (int i = 0; i < 40; i++) {
    float d = shape(p + dir * t);
    near = min(near, d);
    if (d < 0.002 || t > 2.6) break;
    t += d * 0.9;
  }
  float alpha = 1. - smoothstep(0.002, 0.002 + px, near);
  if (alpha <= 0.) { gl_FragColor = vec4(0.); return; }

  vec3 q = p + dir * min(t, 2.6);
  vec2 e = vec2(0.004, 0.);
  vec3 n = rot * normalize(vec3(
    shape(q + e.xyy) - shape(q - e.xyy),
    shape(q + e.yxy) - shape(q - e.yxy),
    shape(q + e.yyx) - shape(q - e.yyx)));

  vec3 maroon = vec3(0.56, 0.09, 0.15), cream = vec3(0.97, 0.94, 0.88), green = vec3(0.17, 0.52, 0.47);
  vec3 base = kind == 0 ? mix(cream, maroon, smoothstep(-0.012, 0.012, q.x)) : kind == 1 ? green : cream;
  float gloss = kind == 0 ? 1. : 0.35;

  float key = max(dot(n, normalize(vec3(-0.5, 0.75, 0.65))), 0.);
  float sky = 0.5 + 0.5 * n.y;
  vec3 c = base * (0.42 + 0.22 * sky + 0.5 * key);
  c += gloss * 0.75 * pow(max(dot(n, normalize(vec3(-0.32, 0.5, 0.95))), 0.), 70.);
  c += gloss * 0.16 * smoothstep(0.55, 0.95, n.y) * (1. - n.z);
  c = mix(c, base * 0.45, 0.35 * pow(1. - max(n.z, 0.), 3.));
  gl_FragColor = vec4(min(c, 1.) * alpha, alpha);
}`

type Quat = [number, number, number, number]

const turn = (x: number, y: number, z: number, angle: number): Quat => {
  const l = Math.hypot(x, y, z) || 1
  const s = Math.sin(angle / 2) / l
  return [x * s, y * s, z * s, Math.cos(angle / 2)]
}

const multiply = (a: Quat, b: Quat): Quat => {
  const q: Quat = [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ]
  const l = Math.hypot(...q)
  return q.map((n) => n / l) as Quat
}

const toMatrix = ([x, y, z, w]: Quat) => [
  1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
  2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
  2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
]

function createPainter(canvas: HTMLCanvasElement, kind: Kind) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  gl.uniform1i(gl.getUniformLocation(program, 'kind'), KIND_ID[kind])
  const rot = gl.getUniformLocation(program, 'rot')
  const px = gl.getUniformLocation(program, 'px')

  return (q: Quat) => {
    const side = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2))
    if (canvas.width !== side) canvas.width = canvas.height = side
    gl.viewport(0, 0, side, side)
    gl.uniform1f(px, 3 / side)
    gl.uniformMatrix3fv(rot, false, toMatrix(q))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

/**
 * A pill you can push around. It rolls the way it is dragged, glides when let go
 * and stays inside the nearest [data-pill-area]. Nothing is drawn while it lies still.
 */
export function Pill({ kind, className = '' }: { kind: Kind; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const box = boxRef.current!
    const canvas = canvasRef.current!
    const paint = createPainter(canvas, kind)
    if (!paint) {
      box.style.display = 'none'
      return
    }
    const area = box.closest('[data-pill-area]') ?? document.body
    let q = turn(...REST[kind])
    let x = 0, y = 0, vx = 0, vy = 0
    let frame = 0
    let last = 0
    let held: { id: number; px: number; py: number; at: number } | null = null

    const move = (dx: number, dy: number) => {
      // How far it may go is measured from where the page put it.
      const a = area.getBoundingClientRect()
      const b = box.getBoundingClientRect()
      const nx = Math.min(Math.max(dx, a.left - b.left), a.right - b.right)
      const ny = Math.min(Math.max(dy, a.top - b.top), a.bottom - b.bottom)
      if (nx !== dx) vx *= -0.5
      if (ny !== dy) vy *= -0.5
      x += nx
      y += ny
      const distance = Math.hypot(nx, ny)
      if (distance) q = multiply(turn(ny, nx, 0, distance / (box.clientWidth * 0.24)), q)
      box.style.transform = `translate(${x}px, ${y}px)`
      paint(q)
    }

    const glide = (now: number) => {
      const dt = Math.min(now - last, 32)
      last = now
      move(vx * dt, vy * dt)
      const drag = Math.exp(-dt / 260)
      vx *= drag
      vy *= drag
      frame = Math.hypot(vx, vy) > 0.01 ? requestAnimationFrame(glide) : 0
    }
    const start = () => {
      cancelAnimationFrame(frame)
      last = performance.now()
      frame = requestAnimationFrame(glide)
    }

    const down = (e: PointerEvent) => {
      if (e.button) return
      e.preventDefault()
      cancelAnimationFrame(frame)
      vx = vy = 0
      held = { id: e.pointerId, px: e.clientX, py: e.clientY, at: e.timeStamp }
      canvas.setPointerCapture(e.pointerId)
    }
    const drag = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      const dx = e.clientX - held.px
      const dy = e.clientY - held.py
      const dt = Math.max(e.timeStamp - held.at, 1)
      vx = vx * 0.6 + (dx / dt) * 0.4
      vy = vy * 0.6 + (dy / dt) * 0.4
      held = { id: e.pointerId, px: e.clientX, py: e.clientY, at: e.timeStamp }
      move(dx, dy)
    }
    const up = (e: PointerEvent) => {
      if (held?.id !== e.pointerId) return
      const still = e.timeStamp - held.at > 80
      held = null
      if (still) vx = vy = 0
      else if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) start()
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', drag)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    // Back to its own place when the layout changes, so it cannot be left off screen.
    let width = window.innerWidth
    const resize = () => {
      if (window.innerWidth === width) return
      width = window.innerWidth
      x = y = vx = vy = 0
      box.style.transform = ''
      paint(q)
    }
    window.addEventListener('resize', resize)
    paint(q)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', drag)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [kind])

  return (
    <div ref={boxRef} aria-hidden className={`absolute z-10 aspect-square ${className}`}>
      <div className="absolute inset-x-[14%] bottom-[10%] h-[34%] rounded-[50%] bg-ink/35 blur-md" />
      <canvas ref={canvasRef} className="relative w-full h-full cursor-grab active:cursor-grabbing touch-none" />
    </div>
  )
}
