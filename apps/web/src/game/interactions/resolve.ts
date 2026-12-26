import { Box3, Object3D, Raycaster, Vector3 } from "three";

export const REACH = 2.2;
type Triple = [number, number, number];

function anchor(label: string, center: Triple, dimensions: Triple) {
  const point = new Vector3(...center);
  return { label, point, bounds: new Box3().setFromCenterAndSize(point, new Vector3(...dimensions)) };
}

export const targets = {
  letter: anchor("Read Mum’s letter", [-1.21,.933,.55], [.43,.17,.36]),
  painting: anchor("Examine the painting", [1.46,1.99,.1], [.18,.92,1.22]),
  door: anchor("Try the front door", [0,1.2,-4.14], [1.34,2.3,.58]),
};
export type Target = keyof typeof targets;
const keys = Object.keys(targets) as Target[];

// Cheap proxy tests first. Check the visible model for occlusion only on a potential hit.
export function createResolver(opened=false) {
  const picker = new Raycaster();
  const hit = new Vector3();
  const toward = new Vector3();

  function pick(origin: Vector3, direction: Vector3, geometry: Object3D): Target | null {
    picker.set(origin, direction);
    let closest: Target | null = null;
    let distance = REACH;
    for (const id of keys) {
      if (opened && id==="door") continue;
      if (!picker.ray.intersectBox(targets[id].bounds, hit)) continue;
      const d = hit.distanceTo(origin);
      if (d <= distance) { closest = id; distance = d; }
    }
    if (!closest) return null;
    picker.far = Math.max(0, distance - .01);
    return picker.intersectObject(geometry, true).length ? null : closest;
  }

  function nearby(origin: Vector3, geometry: Object3D) {
    return keys.filter(id => {
      toward.subVectors(targets[id].point, origin).normalize();
      return pick(origin, toward, geometry) === id;
    }).sort((a,b) => targets[a].point.distanceToSquared(origin) - targets[b].point.distanceToSquared(origin));
  }
  return { pick, nearby };
}
