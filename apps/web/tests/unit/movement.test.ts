import { beforeAll, describe, expect, it } from "vitest";
import RAPIER from "@dimforge/rapier3d-compat";
import { clampPitch, createController, direction, HALF_HEIGHT, RADIUS, SPAWN, SPEED, walk } from "../../src/game/player/controller";
import { flatBounds, obstacles } from "../../src/game/physics/hallBounds";
import { STEP } from "../../src/game/physics/probe";

beforeAll(async () => { await RAPIER.init(); });

function simulate(keys: string[], steps: number, x = 0, z = SPAWN[2], bounds=obstacles) {
  const world = new RAPIER.World({x: 0, y: -9.81, z: 0});
  try {
    world.timestep = STEP;
    for (const {center,half} of bounds) {
      world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...center));
    }
    const player = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(x, SPAWN[1], z));
    world.createCollider(RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS), player);
    const controller = createController(world);
    world.step();
    let vy = 0;
    const held = new Set(keys);
    for (let i=0;i<steps;i++) {
      vy = walk(player, controller, held, 0, vy);
      world.step();
    }
    return player.translation();
  } finally { world.free(); }
}

describe("first-person motion", () => {
  it("opens the archive, alcove and exit only at their own milestones",()=>{
    const table=flatBounds(false,false,false);
    const archive=flatBounds(true,false,false);
    const portrait=flatBounds(true,true,false);
    const exit=flatBounds(true,true,true);
    expect(simulate(["KeyD"],86,0,-5.33,table).x).toBeLessThan(2.5);
    expect(simulate(["KeyD"],86,0,-5.33,archive).x).toBeGreaterThan(4);
    expect(simulate(["KeyS"],160,4.4,-5.22,archive).z).toBeLessThan(-3.5);
    expect(simulate(["KeyS"],160,4.4,-5.22,portrait).z).toBeGreaterThan(2.8);
    expect(simulate(["KeyS"],60,4.4,3,portrait).z).toBeLessThan(4.3);
    expect(simulate(["KeyS"],60,4.4,3,exit).z).toBeGreaterThan(5.08);
  });
  it("normalizes diagonal speed and cancels opposing inputs", () => {
    const {x,z} = direction(new Set(["KeyW","KeyD"]), .7);
    expect(Math.hypot(x,z)).toBeCloseTo(SPEED * STEP);
    expect(direction(new Set(["KeyW","KeyS"]), 0).z).toBeCloseTo(0);
    expect(direction(new Set(["KeyW"]), Math.PI/2).x).toBeCloseTo(-SPEED * STEP);
    expect(clampPitch(4)).toBeCloseTo(85*Math.PI/180);
    expect(clampPitch(-4)).toBeCloseTo(-85*Math.PI/180);
  });
  it("travels 3.2 m in one second without sinking", () => {
    const pos = simulate(["KeyW"],60);
    expect(pos.z).toBeCloseTo(SPAWN[2]-3.2,2);
    expect(pos.y).toBeCloseTo(SPAWN[1],2);
  });
  it("stops at all four walls", () => {
    expect(simulate(["KeyA"],90).x).toBeCloseTo(-1.11,2);
    expect(simulate(["KeyD"],90).x).toBeCloseTo(1.11,2);
    expect(simulate(["KeyW"],200).z).toBeCloseTo(-3.58,2);
    expect(simulate(["KeyS"],60).z).toBeCloseTo(4.01,2);
  });
  it("cannot walk through the console or mounted lamp", () => {
    expect(simulate(["KeyW"],90,-1).z).toBeCloseTo(1.33,2);
    expect(simulate(["KeyA"],60,0,0).x).toBeCloseTo(-.64,2);
    expect(simulate(["KeyD"],60,0,-2.13).x).toBeLessThan(.9);
  });
  it("slides along a wall instead of freezing on diagonal contact", () => {
    const pos=simulate(["KeyW","KeyD"],65);
    expect(pos.x).toBeCloseTo(1.11,2);
    expect(pos.z).toBeLessThan(1);
  });
});
