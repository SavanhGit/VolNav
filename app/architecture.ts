// A single indexed draw for the campus. The source footprints stay in MapLibre
// for picking, flat mode and fallback if custom geometry cannot be loaded.
import { MercatorCoordinate, type CustomLayerInterface } from "maplibre-gl";

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 coordinates;
layout(location=2) in vec3 color;
layout(location=3) in vec2 kindAndBuilding;
uniform mat4 matrix;
uniform float selected;
out vec2 uv;
out vec3 tint;
flat out int material;
flat out float isSelected;
void main() {
  gl_Position = matrix * vec4(position.xy / 8., position.z / 20., 1.);
  uv = coordinates / 100.;
  tint = color;
  material = int(kindAndBuilding.x);
  isSelected = float(selected == kindAndBuilding.y);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 tint;
flat in int material;
flat in float isSelected;
uniform float detail;
uniform float night;
out vec4 pixel;
void main() {
  vec3 c = tint;
  if (material == 4) {
    float opacity = mix(.19, .32, night);
    pixel = vec4(mix(c, vec3(.03), night) * opacity, opacity);
    return;
  }
  c = mix(c, c * vec3(.39,.47,.59), night);
  if (material == 1 || material == 2) {
    // Window bays use the wall's own coordinates so they align at corners.
    vec2 p = abs(fract(uv) - .5);
    vec2 aa = min(fwidth(uv) * .55, vec2(.25)) + .001;
    vec2 size = material == 2 ? vec2(.455,.415) : vec2(.233,.283);
    vec2 glass = 1. - smoothstep(size-aa, size+aa, p);
    vec3 pane = mix(vec3(.255,.36,.405), vec3(.59,.77,.81), fract(uv.y));
    float lit = step(.71, fract(dot(floor(uv), vec2(.381,.27))));
    pane = mix(pane, mix(vec3(.105,.16,.23), vec3(.98,.76,.4), lit), night);
    c = mix(c, pane, glass.x * glass.y * detail);
    c += .062 * smoothstep(.39,.49,p.y) * detail;
  } else if (material == 3) {
    vec2 p = (uv - .5) * vec2(1.48,1.);
    float r = length(p);
    if (r < .385) c = vec3(.23,.205,.18);
    if (r < .342) {
      c = vec3(1.,.937,.74);
      if ((r>.277 && cos(12.*atan(p.y,p.x))>.73) ||
          (abs(p.x)<.022 && p.y>-.015 && p.y<.265) ||
          (abs(p.y+.48*p.x)<.025 && p.x<.018 && p.x>-.17))
        c = vec3(.19,.21,.24);
    }
  }
  if (isSelected > .5 && material != 5 && material != 3) {
    float strength = material == 0 ? .42 : .27;
    c = mix(c, vec3(1.,.48,.032) * (.65 + .55*c.r), strength);
  }
  pixel = vec4(c, 1.);
}`;

function shader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw Error(reason ?? "Shader compilation failed");
  }
  return shader;
}

export async function loadArchitecture(signal: AbortSignal) {
  const response = await fetch("/architecture.bin", { signal });
  if (!response.ok || !response.body) throw Error("Missing campus geometry");
  const data = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const header = new DataView(data);
  if (header.getUint32(0) !== 0x564e4131) throw Error("Unknown campus model");
  const count = header.getUint32(4, true);
  const vertices = header.getUint32(8, true);
  const indices = header.getUint32(12, true);
  const start = 32 + count * 8;
  if (start + vertices * 16 + indices * 4 !== data.byteLength)
    throw Error("Incomplete campus model");
  const ids = Array.from({ length: count }, (_, i) =>
    Number(header.getBigInt64(32 + i * 8, true)),
  );
  const origin = MercatorCoordinate.fromLngLat([
    header.getFloat64(16, true),
    header.getFloat64(24, true),
  ]);
  const scale = origin.meterInMercatorCoordinateUnits();
  const points = new Uint8Array(data, start, vertices * 16);
  const triangles = new Uint32Array(data, start + vertices * 16, indices);
  return { ids, origin, scale, points, triangles };
}

export function architecture(
  model: Awaited<ReturnType<typeof loadArchitecture>>,
  state: { enabled: boolean; selected?: number },
  dark: boolean,
): CustomLayerInterface {
  const { ids, origin, scale, points, triangles } = model;
  const local = new Float32Array(16);
  let program: WebGLProgram, vao: WebGLVertexArrayObject;
  let vertexBuffer: WebGLBuffer, indexBuffer: WebGLBuffer;
  let matrix: WebGLUniformLocation,
    selected: WebGLUniformLocation,
    detail: WebGLUniformLocation;
  let zoom: () => number;
  return {
    id: "architecture",
    type: "custom",
    renderingMode: "3d",
    onAdd(map, context) {
      const gl = context as WebGL2RenderingContext;
      zoom = () => map.getZoom();
      program = gl.createProgram()!;
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
        const s = shader(gl, type, source);
        gl.attachShader(program, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) ?? "Shader link failed");
      gl.useProgram(program);
      matrix = gl.getUniformLocation(program, "matrix")!;
      selected = gl.getUniformLocation(program, "selected")!;
      detail = gl.getUniformLocation(program, "detail")!;
      gl.uniform1f(gl.getUniformLocation(program, "night"), Number(dark));
      vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      vertexBuffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      indexBuffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
      const attribute = (
        slot: number,
        size: number,
        type: number,
        offset: number,
        normalized = false,
      ) => {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, type, normalized, 16, offset);
      };
      attribute(0, 3, gl.SHORT, 0);
      attribute(1, 2, gl.SHORT, 6);
      attribute(2, 3, gl.UNSIGNED_BYTE, 10, true);
      attribute(3, 2, gl.UNSIGNED_BYTE, 13);
      gl.bindVertexArray(null);
    },
    render(context, { defaultProjectionData: { mainMatrix: m } }) {
      if (!state.enabled) return;
      const gl = context as WebGL2RenderingContext;
      // Translate in double precision before uploading Float32 values to the GPU.
      for (let i = 0; i < 4; i++) {
        local[i] = m[i] * scale;
        local[i + 4] = -m[i + 4] * scale;
        local[i + 8] = m[i + 8] * scale;
        local[i + 12] = m[i] * origin.x + m[i + 4] * origin.y + m[i + 12];
      }
      gl.useProgram(program);
      gl.uniformMatrix4fv(matrix, false, local);
      gl.uniform1f(
        selected,
        state.selected ? ids.indexOf(state.selected) + 1 || -1 : -1,
      );
      gl.uniform1f(detail, Math.max(0, Math.min(1, (zoom() - 14.9) / 2.25)));
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
    },
    onRemove(_map, context) {
      const gl = context as WebGL2RenderingContext;
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(program);
    },
  };
}
