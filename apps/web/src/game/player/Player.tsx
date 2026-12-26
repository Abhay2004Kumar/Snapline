import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, useAfterPhysicsStep, useBeforePhysicsStep, useRapier, type RapierRigidBody } from "@react-three/rapier";
import { Camera, Group, Vector3 } from "three";
import { createResolver, targets } from "../interactions/resolve";
import type { Session } from "../../store/gameView";
import { bindInput } from "./input";
import { clampPitch, createController, EYE_OFFSET, HALF_HEIGHT, RADIUS, SPAWN, walk } from "./controller";

function createLook(game: Session, model: Group) {
  const resolver = createResolver(game.story.store.getState().stage==="seated");
  const direction = new Vector3();
  const { input, view } = game;
  return (camera: Camera, dt: number) => {
    const state = view.getState();
    const delta = Math.min(.05, dt) * 1.55 * state.sensitivity;
    input.yaw += (Number(input.keys.has("ArrowLeft")) - Number(input.keys.has("ArrowRight"))) * delta;
    input.pitch = clampPitch(input.pitch +
      (Number(input.keys.has("ArrowUp")) - Number(input.keys.has("ArrowDown"))) * delta);

    const candidates = resolver.nearby(camera.position, model);
    if (input.focus && candidates.length) {
      const current = state.target ? candidates.indexOf(state.target) : -1;
      const id = candidates[(current+1) % candidates.length];
      direction.subVectors(targets[id].point,camera.position).normalize();
      input.yaw = Math.atan2(-direction.x,-direction.z);
      input.pitch = clampPitch(Math.asin(direction.y));
    }
    input.focus = false;
    camera.rotation.set(input.pitch,input.yaw,0,"YXZ");
    camera.getWorldDirection(direction);
    const target = resolver.pick(camera.position,direction,model);
    const nearby = candidates.length;
    if (target!==state.target || nearby!==state.nearby) view.setState({target,nearby});
    if (input.use && target) game.suspend("inspect",target);
    input.use=false;
  };
}

export function Player({game, model}:{game:Session;model:Group}) {
  const {world} = useRapier();
  const body = useRef<RapierRigidBody>(null);
  const head = useRef<Group>(null);
  const controller = useRef<ReturnType<typeof createController> | null>(null);
  const velocity = useRef(0);
  const canvas = useThree(s=>s.gl.domElement);
  const updateLook = useMemo(()=>createLook(game,model),[game,model]);
  const {input,view} = game;

  useLayoutEffect(()=>{
    const instance = createController(world);
    controller.current = instance;
    return () => {
      controller.current = null;
      world.removeCharacterController(instance);
    };
  },[world]);
  useEffect(()=>bindInput(game,canvas),[game,canvas]);

  useBeforePhysicsStep(()=>{
    const mode=view.getState().mode;
    if ((mode!=="explore" && mode!=="operate") || !body.current || !controller.current) return;
    const anchor=game.story.takePosition();
    if(anchor) {
      const next={x:anchor.x,z:anchor.z,y:SPAWN[1]};
      if(anchor.yaw!==undefined) {
        game.face(anchor.yaw,anchor.z>0 && anchor.z<1?-.45:anchor.z>0?-.22:-.34);
      }
      body.current.setTranslation(next,true);
      body.current.setNextKinematicTranslation(next);
      velocity.current=0;
      return;
    }
    if(mode==="explore") velocity.current = walk(body.current, controller.current, input.keys, input.yaw, velocity.current);
  });
  useAfterPhysicsStep(()=>{
    if(!body.current || !["explore","operate"].includes(view.getState().mode)) return;
    const {x,z}=body.current.translation();
    game.story.position(x,z);
  });

  useFrame(({camera},dt)=>{
    const state = view.getState();
    if (state.mode !== "explore" || !head.current) return;
    // The child transform includes Rapier's visual interpolation between ticks.
    head.current.getWorldPosition(camera.position);
    updateLook(camera,dt);
  });

  return <RigidBody ref={body} type="kinematicPosition" position={SPAWN} colliders={false}>
    <CapsuleCollider args={[HALF_HEIGHT,RADIUS]}/>
    <group ref={head} position={[0,EYE_OFFSET,0]}/>
  </RigidBody>;
}
