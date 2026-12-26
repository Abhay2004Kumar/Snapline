import type { KinematicCharacterController, RigidBody, World } from "@dimforge/rapier3d-compat";
import { FLOOR, STEP } from "../physics/probe";

export const RADIUS = .32;
export const HALF_HEIGHT = .55;
const SKIN = .01;
export const EYE_OFFSET = 1.6 - RADIUS - HALF_HEIGHT - SKIN;
export const SPAWN: [number, number, number] = [0, FLOOR + RADIUS + HALF_HEIGHT + SKIN, 3.24];
export const SPEED = 3.2;
const PITCH_LIMIT = 85 * Math.PI / 180;

export function createController(world: World) {
  const controller = world.createCharacterController(SKIN);
  controller.enableSnapToGround(.15);
  controller.enableAutostep(.2, .2, false);
  return controller;
}

export function direction(keys: ReadonlySet<string>, yaw: number) {
  const strafe = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  const forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  const distance = SPEED * STEP / Math.max(1, Math.hypot(strafe, forward));
  return {
    x: (Math.cos(yaw) * strafe - Math.sin(yaw) * forward) * distance,
    z: (-Math.sin(yaw) * strafe - Math.cos(yaw) * forward) * distance,
  };
}

export function clampPitch(angle: number) {
  return Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, angle));
}

// Called once per Rapier step. The character controller sweeps the actual capsule.
export function walk(body: RigidBody, controller: KinematicCharacterController,
                     keys: ReadonlySet<string>, yaw: number, velocityY: number) {
  const position = body.translation();
  if (position.y < -1 || position.z>8 || position.z< -7 || position.x< -2.8 || position.x>6.1) {
    body.setTranslation({ x: SPAWN[0], y: SPAWN[1], z: SPAWN[2] }, true);
    return 0;
  }
  const nextY = Math.max(-12, velocityY - 9.81 * STEP);
  const delta = direction(keys, yaw);
  controller.computeColliderMovement(body.collider(0), { ...delta, y: nextY * STEP });
  const move = controller.computedMovement();
  body.setNextKinematicTranslation({
    x: position.x + move.x, y: position.y + move.y, z: position.z + move.z,
  });
  return controller.computedGrounded() ? 0 : nextY;
}
