// WebGL2, no more of it than is used: programs that build without holding the
// page up, pictures to draw into, and the one triangle that covers them.

/** Starts a program building. `settled` waits for it. */
export function program(gl, vertex, fragment, attributes = []) {
  const p = gl.createProgram(), shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([kind, source]) => {
    const s = gl.createShader(kind);
    gl.shaderSource(s, `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n${source}`);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  attributes.forEach((name, i) => gl.bindAttribLocation(p, i, name));
  gl.linkProgram(p);
  return { p, shaders, at: {} };
}

/** Every program built, or why one was not. */
export async function settled(gl, programs) {
  const quiet = gl.getExtension('KHR_parallel_shader_compile');
  for (const it of programs) {
    while (quiet && !gl.getProgramParameter(it.p, quiet.COMPLETION_STATUS_KHR)) await new Promise((on) => { setTimeout(on, 15); });
    if (!gl.getProgramParameter(it.p, gl.LINK_STATUS)) throw new Error([...it.shaders.map((s) => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(it.p)].filter(Boolean).join('\n') || 'a shader was lost');
    for (let i = 0; i < gl.getProgramParameter(it.p, gl.ACTIVE_UNIFORMS); i++) { const name = gl.getActiveUniform(it.p, i).name.replace('[0]', ''); it.at[name] = gl.getUniformLocation(it.p, name); }
  }
}

/** A picture, by its inner format. */
export function picture(gl, inner, w, h, filter = gl.NEAREST) {
  const [outer, type] = { [gl.RGBA16F]: [gl.RGBA, gl.HALF_FLOAT], [gl.R16F]: [gl.RED, gl.HALF_FLOAT], [gl.R8]: [gl.RED, gl.UNSIGNED_BYTE], [gl.R32UI]: [gl.RED_INTEGER, gl.UNSIGNED_INT], [gl.RGBA32UI]: [gl.RGBA_INTEGER, gl.UNSIGNED_INT], [gl.DEPTH_COMPONENT24]: [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[inner];
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, outer, type, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}

/** Somewhere to draw: colours, and depth if it is given. */
export function target(gl, colours, depth) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  colours.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers(colours.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  return f;
}

/** Triangles of ten numbers a corner, on the card: a place, a normal and four more. */
export function upload(gl, { base, vertices, n }) {
  const mesh = { vao: gl.createVertexArray(), b: gl.createBuffer(), base, n };
  gl.bindVertexArray(mesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  [[3, 0], [3, 12], [4, 24]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, at); });
  gl.bindVertexArray(null);
  return mesh;
}

/** Vertices of four words and their triangles, on the card. */
export function packed(gl, vertices, indices) {
  const mesh = { vao: gl.createVertexArray(), vertex: gl.createBuffer(), index: gl.createBuffer(), n: indices.length };
  gl.bindVertexArray(mesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertex);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
  gl.vertexAttribIPointer(0, 4, gl.UNSIGNED_SHORT, 16, 0);
  gl.vertexAttribPointer(1, 2, gl.SHORT, true, 16, 8);
  gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
  gl.bindVertexArray(null);
  return mesh;
}

export const bind = (gl, at, textures) => Object.entries(textures).forEach(([name, t], i) => {
  gl.activeTexture(gl.TEXTURE0 + i);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.uniform1i(at[name], i);
});

export const COVER = 'void main() { gl_Position = vec4(vec2(gl_VertexID == 1, gl_VertexID == 2) * 4.0 - 1.0, 0.0, 1.0); }';
/** `COVER`'s triangle; it needs no attributes. */
export const cover = (gl) => { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };
