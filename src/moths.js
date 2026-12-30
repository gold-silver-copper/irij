// Moths: lights that drift on the world's own currents, a few with wings. Each
// has a home in a box of air that comes round with the traveller, so there are
// always some near and none is ever made or lost in sight.

import { program } from './gl.js';

const COUNT = 4000, BOX = 512;

const MOTH_V = `uniform mat4 view; uniform vec3 origin, right, up; uniform float time, fine;
out vec2 at; out vec3 light; out vec2 wings;
float roll(uint n) { n ^= n >> 16u; n *= 0x7feb352du; n ^= n >> 15u; n *= 0x846ca68bu; n ^= n >> 16u; return float(n >> 8u) / 16777216.0; }
void main() {
  uint n = uint(gl_InstanceID) * 8u + 11u;
  // They keep in swarms of forty: a home for the swarm, and a place about it.
  uint swarm = uint(gl_InstanceID / 40) * 97u + 5u;
  vec3 home = vec3(roll(swarm), roll(swarm + 1u), roll(swarm + 2u)) * ${BOX}.0;
  vec3 own = vec3(roll(n), roll(n + 1u), roll(n + 2u)) - 0.5;
  float phase = roll(n + 3u), t = time * (0.10 + 0.08 * phase);
  vec3 p = home + own * 34.0 + 30.0 * sin(home.yzx * 0.0123 + time * 0.05)
    + (4.0 + 7.0 * phase) * vec3(sin(t * 7.0 + own.y * 40.0), 0.6 * sin(t * 9.0 + own.z * 40.0), cos(t * 6.0 + own.x * 40.0));
  vec3 v = mod(p - origin + ${BOX / 2}.0, ${BOX}.0) - ${BOX / 2}.0;
  float far = length(v);
  bool winged = phase < 0.22;
  float size = winged ? 1.1 : 0.34, least = far * fine * 1.8, thin = min(1.0, size / least);
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float beat = 6.0 * time + 120.0 * phase;
  wings = winged ? vec2(0.3 * sin(0.2 * beat), 0.35 + 0.34 * sin(beat)) : vec2(0.0);
  vec3 dye = mix(vec3(1.0, 0.62, 0.22), vec3(0.25, 0.85, 1.0), roll(swarm + 3u));
  light = dye * (winged ? 0.9 : 2.6) * thin * smoothstep(1.5, 9.0, far) * (1.0 - smoothstep(170.0, 250.0, far));
  gl_Position = view * vec4(v + (right * at.x + up * at.y) * max(size, least), 1.0);
}`;
const MOTH_F = `in vec2 at; in vec3 light; in vec2 wings; out vec4 ink;
void main() {
  float r2 = dot(at, at), shape = exp(-3.0 * r2);
  if (r2 > 1.0) discard;
  if (wings.y > 0.0) {
    float x = abs(at.x), crease = abs(at.y - wings.x * at.x + 0.17 - wings.y * x);
    shape = 1.0 - smoothstep(0.0, 0.56 - 0.46 * x, crease);
  }
  ink = vec4(light * shape, 0.0);
}`;

export class Moths {
  constructor(gl) { this.gl = gl; this.it = program(gl, MOTH_V, MOTH_F); }

  /** Into the near picture, over what is solid. `fine` is a pixel's width a metre off. */
  draw({ view, eye, right, up, now, fine }) {
    const { gl, it } = this;
    gl.useProgram(it.p);
    gl.uniformMatrix4fv(it.at.view, false, view);
    gl.uniform3fv(it.at.origin, eye.map((v) => v - Math.floor(v / BOX) * BOX));
    gl.uniform3fv(it.at.right, right);
    gl.uniform3fv(it.at.up, up);
    gl.uniform1f(it.at.time, (now / 1000) % 100000);
    gl.uniform1f(it.at.fine, fine);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.bindVertexArray(null);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
