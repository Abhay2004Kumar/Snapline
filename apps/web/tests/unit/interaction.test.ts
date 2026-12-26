import { describe, expect, it } from "vitest";
import { BoxGeometry, Group, Mesh, Vector3 } from "three";
import { createResolver, targets } from "../../src/game/interactions/resolve";
import { createSession } from "../../src/store/gameView";

describe("interaction", () => {
  const ray = createResolver();
  const origin = new Vector3(0,1.61,1);
  const direction = targets.letter.point.clone().sub(origin).normalize();
  it("requires range and aim", () => {
    const room = new Group();
    expect(ray.pick(origin,direction,room)).toBe("letter");
    expect(ray.pick(origin,new Vector3(0,0,-1),room)).toBeNull();
    expect(ray.nearby(new Vector3(0,1.61,3.24),room)).toEqual([]);
    expect(ray.nearby(origin,room)).toEqual(["letter","painting"]);
    expect(ray.pick(new Vector3(0,1.6,-2.5),new Vector3(0,0,-1),room)).toBe("door");
  });
  it("never selects or auto-focuses an occluded letter", () => {
    const wall=new Mesh(new BoxGeometry(.1,3,4));
    wall.position.set(-.5,1,1);
    wall.updateMatrixWorld();
    expect(ray.pick(origin,direction,wall)).toBeNull();
    expect(ray.nearby(origin,wall)).not.toContain("letter");
    wall.geometry.dispose();
  });
  it("clears held keys and queued actions on pause and inspection", () => {
    const game=createSession();
    game.input.keys.add("KeyW");
    game.input.use=true;
    game.suspend("inspect","letter");
    expect(game.input.keys.size).toBe(0);
    expect(game.input.use).toBe(false);
    expect(game.view.getState().read).toBe(true);
    game.suspend("pause");
    game.input.keys.add("KeyD");
    game.resume();
    expect(game.input.keys.size).toBe(0);
    expect(game.view.getState().mode).toBe("explore");
    expect(createSession().view.getState().read).toBe(false);
  });
});
