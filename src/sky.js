// The sky: a Mandelbox turned inside out, painted once into a map of the whole
// round and looked up after. Adapted from hyper-surf's sky.wgsl:
//
// MIT License. Copyright (c) 2026 zombkit
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions: The above copyright
// notice and this permission notice shall be included in all copies or
// substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
// WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
// TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE
// FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
// TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
// THE USE OR OTHER DEALINGS IN THE SOFTWARE.

export const SKY = [2048, 1024];
/** The sky at the horizon and overhead: what the far world fades into, and what lights it. */
export const HORIZON = 'vec3(0.033, 0.048, 0.139)', ZENITH = 'vec3(0.0178, 0.0259, 0.0751)';

export const SKY_F = `out vec4 ink;
const float TAU = 6.28318530718;
const vec4 SHAPE = vec4(0.42, 0.55, 0.30, 0.13);
vec3 hue(float t) { return max(${ZENITH} + vec3(0.0067, 0.0097, 0.0281) * cos(TAU * (t + vec3(0.10, 0.0, -0.105))), 0.0); }
vec2 folded(vec3 p) {
  float s = 2.0 + 0.9 * SHAPE.x + 0.08 * cos(TAU * SHAPE.z), least = 0.15 + 0.3 * SHAPE.y, dr = 1.0, trap = 1e3;
  vec3 z = p;
  for (int i = 0; i < 10; i++) {
    z = clamp(z, -1.0, 1.0) * 2.0 - z;
    float r2 = dot(z, z), f = r2 < least ? 1.0 / least : r2 < 1.0 ? 1.0 / r2 : 1.0;
    z = z * f * s + p; dr = dr * f * s + 1.0; trap = min(trap, r2);
  }
  return vec2(length(z) / dr, trap);
}
void main() {
  vec2 a = (gl_FragCoord.xy / vec2(${SKY[0]}.0, ${SKY[1]}.0) - 0.5) * vec2(TAU, TAU * 0.5);
  vec3 d = vec3(cos(a.y) * sin(a.x), sin(a.y), cos(a.y) * cos(a.x));
  float w = TAU * SHAPE.w, t = 0.02, glow = 0.0, trap = 1.0, steps = 0.0;
  vec3 way = vec3(mat2(cos(w), sin(w), -sin(w), cos(w)) * d.xz, d.y).xzy;
  bool hit = false;
  for (int i = 0; i < 90; i++) {
    vec3 p = way * t;
    float r2 = max(dot(p, p), 1e-6);
    vec2 e = folded(p / r2);
    float de = e.x * r2;
    trap = e.y;
    glow += exp(-de / (t * 0.012)) * 0.03;
    if (de < t * 0.0015) { hit = true; break; }
    t += de * 0.6; steps++;
    if (t > 3.0) break;
  }
  float work = steps / 90.0, at = 0.42 + 0.8 * sqrt(trap) + 0.5 * work, body = hit ? 0.3 + 0.7 * (1.0 - work) : 0.1;
  vec3 c = mix(hue(at) * (0.24 + body * 0.53) * 0.67 + hue(at + 0.5) * 0.34 * min(glow, 1.25), ${ZENITH}, 0.08) * (d.y > 0.0 ? 1.0 : 0.44);
  ink = vec4(mix(${HORIZON}, c, smoothstep(0.0, 0.24, abs(d.y))), 1.0);
}`;
