// The application's landmark models in the library's terms.
import type { Landmark } from "keshiki-engine/core/buildings/landmark";
import { RAD } from "keshiki-engine/core/math/vec3";
import type { LandmarkDefinition, LandmarkGeometry } from "../../domain/buildings/landmarks.ts";

/** Lattices, shells and masonry; everything else is an ordinary tower with windows. */
const WINDOWLESS = new Set(["eiffel-tower", "tokyo-tower", "tokyo-skytree", "cn-tower", "oriental-pearl", "kobe-port-tower",
  "sydney-opera-house", "osaka-castle", "big-ben"]);
/** Position and normal of a vertex, six numbers. */
const STRIDE = 6;

export function sceneLandmark(target: LandmarkDefinition, { vertices, indices }: LandmarkGeometry, name: string): Landmark {
  const positions = new Float32Array(vertices.length / 2);
  for (let i = 0; i < vertices.length / STRIDE; i++) positions.set(vertices.subarray(i * STRIDE, i * STRIDE + 3), i * 3);
  return {
    id: target.id, name, latitude: target.latitude * RAD, longitude: target.longitude * RAD,
    positions, indices: outwards(vertices, indices), looks: WINDOWLESS.has(target.id) ? { class: "roof" } : {},
  };
}

// TTLM v1 has no materials. These exports preserve the Blender node order (no
// welding or simplification). Bind the ranges to the decoded mesh so a later
// export cannot inherit stale offsets or draw a second grid over real windows.
const SURFACES = new Map([
  ["chrysler-building", {
    hash: "f294f46cbc49f346f914e28a0da542c7c7178ba05a51d6e5a90a98a88e1e33a9",
    parts: [
      { suffix: "-glass", vertices: 17648, triangles: 8704, color: "#344659" },
      { suffix: "-masonry", vertices: 2664, triangles: 1528, color: "#d8cbb7" },
      { suffix: "", vertices: 30956, triangles: 24332, color: "#dae2e6" },
    ],
  }],
  ["metlife-building", {
    hash: "f06d628a95e2e8b43b63f0c2339105a9295a86440c0cd3714484c23be5095c0e",
    parts: [
      { suffix: "-glass", vertices: 35120, triangles: 17564, color: "#526377" },
      { suffix: "", vertices: 59138, triangles: 29578, color: "#dfd8c8" },
      { suffix: "-metal", vertices: 3752, triangles: 1896, color: "#303744" },
      { suffix: "-signs", vertices: 850, triangles: 426, color: "#fffefd" },
      { suffix: "-blue", vertices: 14, triangles: 10, color: "#007abc" },
      { suffix: "-green", vertices: 14, triangles: 10, color: "#92c853" },
    ],
  }],
  ["empire-state-building", {
    hash: "f00c1c3083145ff6ae9f2fb45ba9b0ae84526cf23b83f82b9df7785014b2d0cf",
    parts: [
      { suffix: "-glass", vertices: 26240, triangles: 13372, color: "#364354" },
      { suffix: "-limestone", vertices: 5264, triangles: 2696, color: "#dcccb4" },
      { suffix: "", vertices: 4176, triangles: 4140, color: "#4e545a" },
      { suffix: "-aluminum", vertices: 25760, triangles: 14116, color: "#abb5bd" },
    ],
  }],
]);

/** One download and one entry in the readout. The highest part keeps the public id. */
export function sceneSurfaces(target: LandmarkDefinition, model: Landmark): Landmark[] {
  const layout = SURFACES.get(target.id);
  const depth = target.bounds.foundationDepth;
  if (!layout || !depth || target.asset.decodedSha256 !== layout.hash) return [model];
  let vertex = 0, index = 0;
  return layout.parts.map(({ suffix, vertices, triangles, color }) => {
    // Keshiki settles the lowest vertices of each landmark onto the ground.
    // Give each part a common footing inside the existing foundation. The
    // downward-facing triangle is underground and omitted by the library.
    const positions = new Float32Array((vertices + 3) * 3);
    positions.set(model.positions.subarray(vertex * 3, (vertex + vertices) * 3));
    const z = -depth;
    positions.set([0, 0, z, 0, 0.1, z, 0.1, 0, z], vertices * 3);
    const indices = new Uint32Array((triangles + 1) * 3);
    for (let i = 0; i < triangles * 3; i++) indices[i] = model.indices[index + i] - vertex;
    indices.set([vertices, vertices + 1, vertices + 2], triangles * 3);
    vertex += vertices;
    index += triangles * 3;
    return { ...model, id: model.id + suffix, positions, indices, looks: { class: "roof", facade_color: color } };
  });
}

/** The library takes the outside from the winding; a few triangles of the source models contradict their normals. */
function outwards(vertices: Float32Array, indices: Uint32Array) {
  const wound = indices.slice();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) => indices[i + corner] * STRIDE);
    const edge = (to: number) => [0, 1, 2].map((axis) => vertices[to + axis] - vertices[a + axis]);
    const [u, v] = [edge(b), edge(c)];
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const stored = [3, 4, 5].map((axis) => vertices[a + axis] + vertices[b + axis] + vertices[c + axis]);
    if (face.reduce((sum, value, axis) => sum + value * stored[axis], 0) < 0) [wound[i + 1], wound[i + 2]] = [wound[i + 2], wound[i + 1]];
  }
  return wound;
}
