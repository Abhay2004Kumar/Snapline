import type { Session } from "../../store/gameView";
import { clampPitch } from "./controller";

const motionKeys = new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);

export function lockMouse(game: Session, canvas: HTMLCanvasElement) {
  const failed = () => game.view.setState({ fallback: true });
  try {
    // Firefox can return void. Handle both the asynchronous and event APIs.
    if (!canvas.requestPointerLock) return failed();
    canvas.requestPointerLock()?.catch(failed);
  } catch { failed(); }
}

export function resumeGame(game: Session) {
  game.resume();
  const canvas = document.querySelector<HTMLCanvasElement>("[data-mode] canvas");
  canvas?.focus({preventScroll:true});
  if (canvas && game.input.relock && game.view.getState().mode==="explore") lockMouse(game, canvas);
}

export function bindInput(game: Session, canvas: HTMLCanvasElement) {
  const { input, view } = game;
  const abort = new AbortController();
  const options = { signal: abort.signal };
  let drag: {x:number; y:number; moved:boolean} | null = null;
  const active = () => view.getState().mode === "explore";
  const pause = () => game.suspend("pause");

  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Explore the hallway. WASD to walk, arrows to look, F to focus, E to inspect.");
  const unsubscribe = view.subscribe((v, previous) => {
    if (v.mode === previous.mode) return;
    drag = null;
    if (!active() && document.pointerLockElement === canvas) document.exitPointerLock();
  });

  window.addEventListener("keydown", event => {
    if (game.story.store.getState().epilogue && view.getState().mode==="operate" &&
        (event.code==="KeyP" || event.code==="Escape") && !event.repeat) {
      event.preventDefault();
      pause();
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || !active()) return;
    if (event.code === "Escape" || event.code === "KeyP") {
      if (!event.repeat) pause();
      event.preventDefault();
    } else if (motionKeys.has(event.code)) {
      event.preventDefault();
      if (!event.repeat) input.keys.add(event.code);
    } else if (!event.repeat) {
      if (event.code === "KeyE") {
        const s=game.story.store.getState();
        if(s.near && s.settled && !s.opened && (!s.replay || s.part==="table")) game.suspend("operate");
        else input.use = true;
      }
      if (event.code === "KeyG") game.story.travel();
      if (event.code === "KeyF") input.focus = true;
      if (event.code === "KeyI" && view.getState().read) game.suspend("inspect","letter");
      if (event.code === "KeyH") game.story.hint();
      if (event.code === "KeyR") game.story.rewind(true);
      if (event.code === "KeyZ") game.story.rewind();
      if (event.code === "KeyB") game.story.play();
      if (event.code === "Digit1") game.guide("L");
      if (event.code === "Digit2") game.guide("R");
      if (event.code === "KeyV") game.glance();
    }
  }, options);
  window.addEventListener("keyup", e => input.keys.delete(e.code), options);
  window.addEventListener("blur",()=>game.suspend("pause",null,"blur"),options);
  document.addEventListener("visibilitychange", () => { if (document.hidden) game.suspend("pause",null,"hidden"); }, options);
  document.addEventListener("pointerlockerror", () => view.setState({fallback:true}), options);
  document.addEventListener("pointerlockchange", () => {
    drag = null;
    if (document.pointerLockElement === canvas) {
      if (!active()) return document.exitPointerLock();
      view.setState({ locked:true, fallback:false });
    } else if (view.getState().locked && active()) {
        game.suspend("pause",null,"lockLost");
    }
  }, options);

  function look(dx:number,dy:number) {
    const speed = .0026 * view.getState().sensitivity;
    input.yaw -= dx * speed;
    input.pitch = clampPitch(input.pitch - dy * speed);
  }
  canvas.addEventListener("pointerdown", event => {
    if (!active() || event.button !== 0) return;
    canvas.focus({preventScroll:true});
    if (document.pointerLockElement === canvas) {
      input.use = true;
      return;
    }
    drag = { x:event.clientX, y:event.clientY, moved:false };
    canvas.setPointerCapture(event.pointerId);
  }, options);
  canvas.addEventListener("pointermove", event => {
    if (!drag || !active()) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    drag = {x:event.clientX,y:event.clientY,moved:true};
    look(dx,dy);
  }, options);
  canvas.addEventListener("pointerup", event => {
    if (!drag || event.button!==0) return;
    const clicked = !drag.moved;
    drag = null;
    if (clicked && active()) {
      if (view.getState().target) input.use = true;
      else lockMouse(game,canvas);
    }
  }, options);
  canvas.addEventListener("pointercancel", () => { drag = null; }, options);
  document.addEventListener("mousemove", event => {
    if (active() && document.pointerLockElement === canvas) look(event.movementX,event.movementY);
  }, options);

  return () => {
    abort.abort();
    unsubscribe();
    game.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
}
