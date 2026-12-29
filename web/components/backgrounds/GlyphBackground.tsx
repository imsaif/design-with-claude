'use client';

/*
 * Glyph background: a field of random characters lit by drifting glows, a
 * cursor trail, and ripples on click. Rendered with one WebGL fragment shader.
 *
 * Adapted from Animate UI's "Glyph Background" by Elliot Sutton
 * (https://github.com/imskyleen/animate-ui), modified to drop the `motion` and
 * `@animate-ui/react` dependencies so it adds no library weight to /news.
 *
 * Copyright (c) 2025 Elliot Sutton. MIT + Commons Clause License Condition:
 * permission is granted to use, copy, modify, merge, publish, and distribute
 * the Software as part of an application, website, or product, provided this
 * notice is included; the components may not be sold or redistributed in their
 * original form, alone or in a bundle. THE SOFTWARE IS PROVIDED "AS IS",
 * WITHOUT WARRANTY OF ANY KIND.
 *
 * Colours come from tokens: glyphs use the container's text colour, ripples use
 * --accent-primary. Stops when off-screen or the tab is hidden; draws a single
 * still frame for reduced motion.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';

/** The field only runs on tablet and desktop widths; phones get a plain hero. */
const WIDE = '(min-width: 768px)';

const CHARACTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const MAX_WAVES = 12;
const TRAIL = 12;
const TRAIL_LIFE = 700;
const WAVE_LIFE = 4;
const WAVE_GAP = 0.3;
const WAVE_SPEED = 560;
const WAVE_SLOWDOWN = 0.66;
const WAVE_EDGE = 10;
const WAVE_TAIL = 30;
const DRIFT = [-30, 12] as const;
const ACTIVITY_DECAY = 900;

const VERTEX = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
uniform sampler2D atlas;
uniform vec2 size;
uniform vec2 cell;
uniform float dpr;
uniform float count;
uniform float time;
uniform float rest;
uniform float haze;
uniform float hoverInk;
uniform float activity;
uniform vec2 drift;
uniform vec3 color;
uniform vec3 accent;
uniform vec4 waves[${MAX_WAVES * 2}];
uniform vec4 trail[${TRAIL}];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float smoothNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float outline(float kind, float angle, float phase) {
  if (kind < 0.5) return 1.0;
  if (kind < 1.5) {
    float s = sin(angle);
    float c = cos(angle);
    return (2.0 - 2.0 * s + s * sqrt(abs(c)) / (s + 1.4)) * 0.42;
  }
  return 1.0 + 0.14 * sin(3.0 * angle + phase) + 0.08 * sin(5.0 * angle - phase * 1.3);
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 index = floor(pixel / cell);
  vec2 point = (index + 0.5) * cell / dpr;

  float ring = 0.0;
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    vec4 a = waves[i * 2];
    vec4 b = waves[i * 2 + 1];
    if (a.w <= 0.0) continue;
    vec2 v = point - a.xy;
    float angle = atan(-v.y, v.x);
    float shape = mix(1.0, outline(b.x, angle, b.z), b.y);
    shape *= 1.0 + 0.07 * sin(3.0 * angle + b.z + b.w) + 0.05 * sin(5.0 * angle - b.z * 1.7 - b.w * 1.3) + 0.03 * sin(9.0 * angle + b.w * 2.1);
    float d = length(v) - a.z * shape;
    float k = d > 0.0 ? d / ${WAVE_EDGE.toFixed(1)} : d / ${WAVE_TAIL.toFixed(1)};
    ring = max(ring, exp(-k * k) * a.w);
  }

  float hover = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec4 t = trail[i];
    if (t.w <= 0.0) continue;
    vec2 v = point - t.xy;
    hover += t.w * exp(-dot(v, v) / (2.0 * t.z * t.z));
  }
  hover = min(hover, 1.0);

  mat2 turn = mat2(0.82, 0.57, -0.57, 0.82);
  vec2 q = turn * (point - drift);
  float blob = smoothNoise(vec2(q.x / 140.0, q.y / 80.0) + vec2(time * 0.04, 0.0)) * 0.62
    + smoothNoise(vec2(q.x / 62.0, q.y / 36.0) + vec2(3.7, time * 0.06)) * 0.38;
  float grain = smoothNoise(vec2(q.x / 30.0, q.y / 14.0) + vec2(time * 0.2, 7.3));
  float cloud = blob * (0.82 + 0.24 * grain);
  float mask = pow(smoothstep(0.47 - 0.2 * activity, 0.84, cloud), 2.6);

  float seed = hash(index);
  float epoch = floor(time * 0.08 * (0.4 + seed) + seed * 97.0);
  float character = floor(hash(index + epoch * 0.137) * count);
  vec2 local = fract(pixel / cell);
  float ink = pow(texture2D(atlas, vec2((character + local.x) / count, local.y)).a, 1.7);

  float grey = ink * clamp(rest + haze * mask * (1.0 + 0.3 * activity) + hoverInk * hover * (0.6 + 0.4 * mask), 0.0, 1.0);
  float blue = ink * ring * 0.72;
  float alpha = grey + blue - grey * blue;
  vec3 tint = color * grey * (1.0 - blue) + accent * blue;
  gl_FragColor = vec4(tint, alpha);
}
`;

type Wave = { x: number; y: number; kind: number; phase: number; strength: number; born: number };

type Frame = {
  width: number;
  height: number;
  dpr: number;
  cell: [number, number];
  time: number;
  activity: number;
  drift: [number, number];
  color: [number, number, number];
  accent: [number, number, number];
  waves: Float32Array;
  trail: Float32Array;
};

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/** Resolve any CSS colour (including a resolved token value) to 0-1 RGB. */
function toRgb(color: string): [number, number, number] {
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return [0.5, 0.5, 0.5];
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const data = probe.getImageData(0, 0, 1, 1).data;
  return [data[0] / 255, data[1] / 255, data[2] / 255];
}

function drawAtlas(cellWidth: number, cellHeight: number, font: string) {
  const atlas = document.createElement('canvas');
  atlas.width = Math.ceil(cellWidth * CHARACTERS.length);
  atlas.height = Math.ceil(cellHeight);
  const context = atlas.getContext('2d')!;
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'white';
  for (let i = 0; i < CHARACTERS.length; i++) context.fillText(CHARACTERS[i], (i + 0.5) * cellWidth, cellHeight / 2);
  return atlas;
}

function createRenderer(gl: WebGLRenderingContext) {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    size: at('size'),
    cell: at('cell'),
    dpr: at('dpr'),
    time: at('time'),
    activity: at('activity'),
    drift: at('drift'),
    color: at('color'),
    accent: at('accent'),
    waves: at('waves'),
    trail: at('trail'),
  };
  gl.uniform1i(at('atlas'), 0);
  gl.uniform1f(at('count'), CHARACTERS.length);
  gl.uniform1f(at('rest'), 0.035); // dwc: a whisper everywhere, not only in the glows
  gl.uniform1f(at('haze'), 0.32); // dwc: between aiux news (0.18) and too strong (0.5)
  gl.uniform1f(at('hoverInk'), 0.45);

  return {
    atlas(image: HTMLCanvasElement) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    },
    draw(f: Frame) {
      gl.viewport(0, 0, f.width, f.height);
      gl.uniform2f(u.size, f.width, f.height);
      gl.uniform2f(u.cell, f.cell[0], f.cell[1]);
      gl.uniform1f(u.dpr, f.dpr);
      gl.uniform1f(u.time, f.time);
      gl.uniform1f(u.activity, f.activity);
      gl.uniform2f(u.drift, f.drift[0], f.drift[1]);
      gl.uniform3f(u.color, f.color[0], f.color[1], f.color[2]);
      gl.uniform3f(u.accent, f.accent[0], f.accent[1], f.accent[2]);
      gl.uniform4fv(u.waves, f.waves);
      gl.uniform4fv(u.trail, f.trail);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

interface GlyphBackgroundProps {
  className?: string;
  /** Classes for the canvas: its text colour sets the glyph colour. */
  canvasClassName?: string;
  /** Glyph size in CSS pixels. */
  fontSize?: number;
  children?: ReactNode;
}

/** Clicks on these should act normally and not also start a ripple. */
const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"]';

export default function GlyphBackground({ className = '', canvasClassName = '', fontSize = 10, children }: GlyphBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!wide) return; // No WebGL work at all on phones.
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    const renderer = gl ? createRenderer(gl) : null;
    if (!renderer) return; // No WebGL: the hero simply has no backdrop.

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cell: [number, number] = [7, 13];
    let frames = 0;
    let colorKey = '';
    let color: [number, number, number] = [0.5, 0.5, 0.5];
    let accent: [number, number, number] = [0.2, 0.3, 0.6];
    let time = 0; // ms of animation time; only advances while playing
    let waves: Wave[] = [];
    let trail: { x: number; y: number; t: number }[] = [];
    let energy = { value: 0, at: 0 };
    const waveData = new Float32Array(MAX_WAVES * 8);
    const trailData = new Float32Array(TRAIL * 4);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      const font = `${fontSize * dpr}px Menlo, ui-monospace, SFMono-Regular, Consolas, monospace`;
      const measure = document.createElement('canvas').getContext('2d')!;
      measure.font = font;
      cell = [Math.round(measure.measureText('0').width), Math.round(fontSize * 1.25 * dpr)];
      renderer.atlas(drawAtlas(cell[0], cell[1], font));
    };

    const draw = (looping: boolean) => {
      if (width === 0 || height === 0) return;
      // Re-read colours now and then, so a theme switch is picked up.
      if (!looping || frames++ % 30 === 0) {
        const style = getComputedStyle(canvas);
        const text = style.color;
        const accentToken = style.getPropertyValue('--accent-primary').trim() || text;
        const key = `${text}|${accentToken}`;
        if (key !== colorKey) {
          colorKey = key;
          color = toRgb(text);
          accent = toRgb(accentToken);
        }
      }
      const seconds = time / 1000;
      waves = waves.filter((w) => seconds - w.born < WAVE_LIFE);
      waveData.fill(0);
      waves.forEach((wave, i) => {
        const age = seconds - wave.born;
        if (age <= 0) return;
        const fade =
          Math.min(1, age / 0.05) * Math.exp(-Math.max(0, age - 0.4) / 1.3) * Math.min(1, (WAVE_LIFE - age) / 0.5);
        waveData.set(
          [
            wave.x,
            wave.y,
            (WAVE_SPEED * age) / (1 + WAVE_SLOWDOWN * age),
            fade * wave.strength,
            wave.kind,
            0.12 + 0.5 * Math.min(1, age / 2.2),
            wave.phase,
            age * 3,
          ],
          i * 8
        );
      });
      trailData.fill(0);
      trail.forEach((p, i) => {
        const age = (time - p.t) / TRAIL_LIFE;
        if (age < 0 || age >= 1) return;
        trailData.set([p.x, p.y, 40 + 25 * age, 0.3 * (1 - age) * (1 - age)], i * 4);
      });
      renderer.draw({
        activity: energy.value * Math.exp(-Math.max(0, time - energy.at) / ACTIVITY_DECAY),
        width: canvas.width,
        height: canvas.height,
        dpr,
        cell,
        time: seconds,
        drift: [DRIFT[0] * seconds, DRIFT[1] * seconds],
        color,
        accent,
        waves: waveData,
        trail: trailData,
      });
    };

    // Play only while on screen, the tab is visible and motion is allowed.
    let inView = false;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      time += Math.min(now - last, 64);
      last = now;
      draw(true);
      raf = requestAnimationFrame(tick);
    };
    const update = () => {
      const play = inView && document.visibilityState === 'visible' && !reduceQuery.matches;
      if (play && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      } else if (!play && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!play) draw(false);
    };

    const local = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onMove = (e: PointerEvent) => {
      if (!raf) return;
      const { x, y } = local(e);
      const prev = trail[trail.length - 1];
      const dist = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
      const current = energy.value * Math.exp(-Math.max(0, time - energy.at) / ACTIVITY_DECAY);
      energy = { value: Math.min(1, current + dist / 600), at: time };
      if (prev && dist < 18) return;
      trail = [...trail.filter((p) => time - p.t < TRAIL_LIFE).slice(1 - TRAIL), { x, y, t: time }];
    };
    const onDown = (e: PointerEvent) => {
      if (!raf || (e.target as Element).closest?.(INTERACTIVE)) return;
      const { x, y } = local(e);
      const kind = 1 + Math.floor(Math.random() * 2);
      const phase = Math.random() * Math.PI * 2;
      const born = time / 1000;
      waves = [
        ...waves.slice(2 - MAX_WAVES),
        { x, y, kind, phase, strength: 1, born },
        { x, y, kind, phase, strength: 0.55, born: born + WAVE_GAP },
      ];
    };

    resize();
    draw(false);
    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(false);
    });
    resizeObserver.observe(container);
    const viewObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    viewObserver.observe(container);
    document.addEventListener('visibilitychange', update);
    reduceQuery.addEventListener('change', update);
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerdown', onDown);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', update);
      reduceQuery.removeEventListener('change', update);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerdown', onDown);
    };
  }, [fontSize, wide]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 hidden h-full w-full md:block ${canvasClassName}`}
      />
      {/* Positioned so it paints above the canvas. */}
      <div className="relative">{children}</div>
    </div>
  );
}
