// The picture: triangles in one grey, lit flat, going off into the sky's own
// colour, and the rope. WebGL2 and nothing else.

import { cross, sub, unit } from './vec.js';

const HEAD = `#version 300 es
precision highp float;
const vec3 SUN = normalize(vec3(0.55, 0.62, -0.35));
vec3 sky(vec3 d) {
  vec3 c = mix(vec3(0.60, 0.57, 0.55), vec3(0.16, 0.19, 0.25), smoothstep(-0.05, 0.75, d.y));
  c = mix(c, vec3(0.10, 0.10, 0.12), smoothstep(0.0, 0.9, -d.y));
  return c + vec3(0.42, 0.30, 0.18) * pow(max(dot(d, SUN), 0.0), 24.0);
}
`;
const VIEW = 'uniform mat4 view; uniform vec3 eye;';
const SOLID_V = `${HEAD}${VIEW}
in vec3 at; out vec3 p;
void main() { p = at; gl_Position = view * vec4(at - eye, 1.0); }`;
// A face too steep to stand on and not too steep to ride carries level lines,
// every four metres and only where they stand well apart in the picture.
const SOLID_F = `${HEAD}uniform vec3 eye; in vec3 p; out vec4 ink;
void main() {
  vec3 d = p - eye, n = normalize(cross(dFdx(d), dFdy(d)));
  if (dot(n, d) > 0.0) n = -n;
  float far = length(d), y = p.y / 157.48, w = fwidth(y);
  vec3 c = vec3(0.30, 0.31, 0.33) * (0.34 + 0.30 * (n.y * 0.5 + 0.5)) + vec3(0.40, 0.35, 0.29) * max(dot(n, SUN), 0.0);
  float ride = step(0.3, n.y) * step(n.y, 0.7);
  float line = 1.0 - smoothstep(0.012 + w * 0.6, 0.012 + w * 1.6, abs(fract(y + 0.5) - 0.5));
  c = mix(c, vec3(0.92, 0.70, 0.40), ride * line * 0.75 * (1.0 - smoothstep(0.10, 0.35, w)));
  ink = vec4(mix(sky(d / far), c, exp(-pow(far / 42000.0, 2.0))), 1.0);
}`;
const SKY_V = `${HEAD}uniform mat4 back; in vec2 at; out vec3 d;
void main() { gl_Position = vec4(at, 1.0, 1.0); d = (back * vec4(at, 1.0, 1.0)).xyz; }`;
const SKY_F = `${HEAD}in vec3 d; out vec4 ink; void main() { ink = vec4(sky(normalize(d)), 1.0); }`;
const LINE_V = `${HEAD}uniform mat4 view; in vec3 at; void main() { gl_Position = view * vec4(at, 1.0); }`;
const LINE_F = `${HEAD}uniform vec3 colour; out vec4 ink; void main() { ink = vec4(colour, 1.0); }`;

function program(gl, v, f) {
  const p = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'at');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); }
  return { p, at };
}

const NEAR = 4, FAR = 250000;

export class Renderer {
  constructor(canvas, triangles) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL2.');
    Object.assign(this, { canvas, gl, solid: program(gl, SOLID_V, SOLID_F), sky: program(gl, SKY_V, SKY_F), line: program(gl, LINE_V, LINE_F) });
    const buffer = (size, data, use) => {
      const vao = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, use);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
      return { vao, b, n: data.length / size };
    };
    this.world = buffer(3, new Float32Array(triangles.flat(2)), gl.STATIC_DRAW);
    this.cover = buffer(2, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.strand = buffer(3, new Float32Array(3 * 2 * 64), gl.DYNAMIC_DRAW);
  }

  /** `lines` are strips of points from the eye, each with a width and a colour. */
  draw({ eye, yaw, pitch, fov, lines }) {
    const { gl, canvas } = this, k = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    const r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp], f = [sy * cp, sp, -cy * cp];
    const t = Math.tan(fov / 2), a = w / h, sx = 1 / (t * a), s = 1 / t, z = (FAR + NEAR) / (FAR - NEAR), q = (-2 * FAR * NEAR) / (FAR - NEAR);
    const view = [0, 1, 2].flatMap((i) => [r[i] * sx, u[i] * s, f[i] * z, f[i]]).concat([0, 0, q, 0]);
    // From a place in the picture back to a direction.
    const back = [...r.map((v) => v * t * a), 0, ...u.map((v) => v * t), 0, ...f, 0, 0, 0, 0, 1];
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.solid.p);
    gl.uniformMatrix4fv(this.solid.at.view, false, view);
    gl.uniform3fv(this.solid.at.eye, eye);
    gl.bindVertexArray(this.world.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.world.n);
    gl.useProgram(this.line.p);
    gl.uniformMatrix4fv(this.line.at.view, false, view);
    gl.bindVertexArray(this.strand.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strand.b);
    for (const { points, wide, colour } of lines) {
      const strip = points.flatMap((p, i) => {
        const way = sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]), side = unit(cross(way, p)) ?? r;
        // Never thinner than a pixel or so.
        const half = Math.max(wide / 2, (Math.hypot(...p) * t * 1.4) / h);
        return [...p.map((v, j) => v + side[j] * half), ...p.map((v, j) => v - side[j] * half)];
      });
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(strip));
      gl.uniform3fv(this.line.at.colour, colour);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 3);
    }
    gl.useProgram(this.sky.p);
    gl.uniformMatrix4fv(this.sky.at.back, false, back);
    gl.bindVertexArray(this.cover.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
