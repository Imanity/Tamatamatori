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
