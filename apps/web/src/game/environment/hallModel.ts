import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, SRGBColorSpace, Texture, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type V = [number, number, number];
type Finish = "wood" | "paper" | "rug" | "painting" | "brass" | "trim" | "lamp" | "glass" | "plaster";
const tile: Partial<Record<Finish, [number, number]>> = {
  paper: [0, 1], wood: [1, 1], rug: [0, 0], painting: [1, 0],
};

// Bake the stationary dressing into one mesh per finish, preserving material UVs.
export function buildHall(atlas: Texture, opened=false) {
  atlas.colorSpace = SRGBColorSpace;
  atlas.anisotropy = 4;
  const batches = new Map<Finish, BufferGeometry[]>();
  function add(shape: BufferGeometry, finish: Finish, at: V, yaw = 0, tint = "#ffffff") {
    shape.rotateY(yaw).translate(...at);
    const uv = shape.getAttribute("uv");
    const quadrant = tile[finish];
    if (quadrant) {
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (quadrant[0] + .012 + .976 * uv.getX(i)) / 2,
                    (quadrant[1] + .012 + .976 * uv.getY(i)) / 2);
      }
    }
    const list = batches.get(finish) ?? [];
    // Vertex tint varies repeated boards and gives the joinery recessed panels.
    const color = new Color(tint);
    const positions = shape.getAttribute("position");
    const colors = positions.clone();
    for (let i = 0; i < positions.count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    shape.setAttribute("color", colors);
    list.push(shape);
    batches.set(finish, list);
  }
  function box(f: Finish, p: V, size: V, yaw = 0, tint?: string) {
    add(new BoxGeometry(...size), f, p, yaw, tint);
  }
  function knob(p: V, r: number) {
    add(new SphereGeometry(r, 14, 10), "brass", p);
  }

  box("plaster", [0, 3.25, 0], [3.4, .1, 9]);
  for (let j = 0; j < 16; j++) {
    box("wood", [-1.5 + j * .2, -.05, 0], [.198,.09,9], 0, ["#c1b1a0","#aa927a","#b9aa97"][j%3]);
  }
  for (const x of [-.43,.43]) {
    for (let i = 0; i < 4; i++) box("rug", [x,0,2.15-i*1.62],[.851,.018,1.614]);
  }
  box("brass",[0,.013,-.52],[1.74,.009,.04]);

  // A glazed landing window closes the end that was behind the fixed camera.
  box("paper",[0,1.6,4.49],[3.24,3.2,.08]);
  box("wood",[0,.48,4.41],[3.2,1,.08]);
  box("wood",[0,1,4.39],[3.2,.09,.14]);
  box("wood",[0,2.04,4.39],[1.76,1.94,.11]);
  box("trim",[0,2.04,4.32],[1.6,1.81,.045]);
  for (let i=0; i<4; i++) {
    for (let j=0; j<3; j++) {
      box("glass",[(i-1.5)*.38,1.48+j*.56,4.295],[.341,.52,.02]);
    }
  }
  box("wood",[0,1.1,4.3],[1.91,.085,.23]);
  box("wood",[0,3.03,4.3],[1.95,.11,.22]);

  for (const side of [-1,1]) {
    for (let i = 0; i < 5; i++) {
      box("paper",[side*1.62,2.08,-3.6+i*1.8],[.05,2.25,1.8]);
    }
    box("wood",[side*1.605,.5,0],[.065,1,9]);
    for (let i = 0; i < 15; i++) {
      const z = -4.2+i*.6;
      box("trim",[side*1.56,.51,z],[.03,.77,.51]);
      box("wood",[side*1.54,.51,z],[.02,.72,.46],0,"#ad988b");
      box("wood",[side*1.523,.51,z],[.016,.62,.36]);
    }
    for (const [y,w,h] of [[.065,.15,.13],[.16,.11,.025],[.94,.11,.045],[1,.16,.072],
      [1.044,.13,.012],[3.06,.11,.075],[3.13,.19,.08],[3.19,.27,.06]]) {
      box(h===.012?"brass":"wood",[side*1.57,y,0],[w,h,9]);
    }
    for (const z of [-3.4,1.5,4.2]) {
      box("wood",[side*1.525,1.57,z],[.17,3.14,.16]);
      box("trim",[side*1.43,1.57,z],[.03,3.14,.09]);
      for (const y of [.12,1,2.96]) box("wood",[side*1.515,y,z],[.23,.15,.22]);
    }
    if (side < 0) {
      // The stopped clock distinguishes this wall from the photograph opposite.
      const z = -1.48, y = 2.02;
      for (const [x,radius,finish] of [
        [-1.56,.41,"wood"],[-1.51,.38,"brass"],[-1.48,.36,"trim"],[-1.46,.33,"plaster"]
      ] as const) {
        add(new CylinderGeometry(radius,radius,.045,48).rotateZ(Math.PI/2),finish,[x,y,z]);
      }
      for (let i=0;i<12;i++) {
        const a = i*Math.PI/6;
        add(new BoxGeometry(.01,.043,.012).rotateX(a),"trim",
          [-1.43,y+.28*Math.cos(a),z+.28*Math.sin(a)]);
      }
      for (const [angle,length] of [[-1.24,.17],[2.13,.26]]) {
        const hand = new BoxGeometry(.012,length,.018).translate(0,length/2,0).rotateX(angle);
        add(hand,"trim",[-1.42,y,z]);
      }
      knob([-1.41,y,z],.023);
      continue;
    }
    // Gilded landscape, with individually stepped frame profiles.
    const z = .1;
    for (const [depth,h,w,f] of [
      [1.56,1.03,1.31,"trim"],[1.53,.99,1.27,"brass"],[1.505,.93,1.21,"wood"],
      [1.48,.86,1.14,"brass"],[1.46,.82,1.1,"painting"],
    ] as const) box(f,[side*depth,1.99,z],[.033,h,w]);
  }

  // Transom, mouldings and a front door slightly ajar.
  for (const x of [-1.15,1.15]) box("paper",[x,1.62,-4.5],[.96,3.24,.08]);
  box("wood",[0,3.025,-4.48],[1.65,.35,.14]);
  if (opened) box("glass",[0,2.62,-4.63],[1.45,.51,.04]);
  else box("glass",[0,1.43,-4.63],[1.45,2.86,.04]);
  for (const x of [-.76,.76]) {
    box("wood",[x,1.46,-4.4],[.22,2.92,.26]);
    box("trim",[x,1.46,-4.245],[.13,2.92,.045]);
    box("brass",[x,1.46,-4.21],[.011,2.92,.018]);
  }
  for (const y of [2.37,2.88,3]) box("wood",[0,y,-4.37],[1.84,.112,.29]);
  for (const x of [-.36,0,.36]) box("trim",[x,2.62,-4.54],[.045,.47,.06]);
  const yaw = -.31;
  function door(f: Finish, x:number, y:number, d:number, size:V) {
    const p = new Vector3(x,y,d).applyAxisAngle(new Vector3(0,1,0),yaw);
    box(f,[p.x-.645,p.y,p.z-4.4],size,yaw);
  }
  if (!opened) {
    door("wood",.63,1.195,0,[1.26,2.32,.085]);
    for (const x of [.32,.94]) {
      for (const [y,h] of [[.54,.76],[1.72,1.02]]) {
        door("trim",x,y,.053,[.511,h,.04]);
        door("wood",x,y,.086,[.476,h-.04,.035]);
        door("wood",x,y,.108,[.387,h-.14,.03]);
      }
    }
    door("brass",.63,1.065,.07,[.46,.095,.035]);
    door("trim",.63,1.067,.091,[.39,.052,.014]);
    knob([.43,1.045,-3.915],.061);
  } else {
    // Dining room beyond the opened threshold.
    box("wood",[0,-.05,-7.5],[5.6,.09,6.1]);
    box("rug",[0,0,-7.68],[4.5,.018,4.32]);
    box("plaster",[0,3.25,-7.5],[5.6,.1,6.1]);
    for(let i=0;i<3;i++) box("paper",[(i-1)*1.86,1.6,-10.5],[1.86,3.2,.06]);
    box("wood",[0,.5,-10.44],[5.56,1,.08]);
    box("wood",[0,1,-10.42],[5.56,.05,.14]);
    for (const side of [-1,1]) {
      box("paper",[side*1.72,1.6,-4.54],[2.1,3.2,.06]);
      for(let i=0;i<3;i++) {
        if(side<0 || i>0) box("paper",[side*2.79,1.6,-5.5-i*2],[.06,3.2,2]);
      }
      box("wood",[side*2.74,.5,side<0?-7.5:-8.5],[.08,1,side<0?6:4]);
      box("wood",[side*2.72,1,side<0?-7.5:-8.5],[.14,.05,side<0?6:4]);
      for (let i=0;i<9;i++) {
        const x=side*(.8+i*.1);
        box("rug",[x,1.59,-10.14+(i%2)*.06],[.113,3,.14],0,"#812a34");
      }
      for(const z of [-7.73,-8.6]) {
        add(new CylinderGeometry(.075,.044,.77,12),"wood",[side*1.15,.385,z]);
        knob([side*1.15,.17,z],.07);
      }
      // Two settings, every piece paired apart from the lit taper.
      add(new CylinderGeometry(.19,.16,.024,40),"brass",[side*.68,.852,-7.87]);
      add(new CylinderGeometry(.18,.17,.009,40),"plaster",[side*.68,.868,-7.87]);
      add(new CylinderGeometry(.07,.05,.13,24),"plaster",[side*1.04,.908,-7.93]);
      add(new CylinderGeometry(.065,.065,.004,24),"trim",[side*1.04,.973,-7.93]);
      for(const offset of [-.24,.24]) box("brass",[side*.68+offset,.848,-7.85],[.024,.012,.30]);
      const x=side*.255;
      add(new CylinderGeometry(.053,.097,.028,20),"brass",[x,.86,-8.11]);
      add(new CylinderGeometry(.018,.034,.215,18),"brass",[x,.96,-8.11]);
      knob([x,1.027,-8.11],.041);
      add(new CylinderGeometry(.059,.048,.032,20),"brass",[x,1.08,-8.11]);
      add(new CylinderGeometry(.025,.029,.28,14),"plaster",[x,1.225,-8.11]);
      add(new CylinderGeometry(.003,.005,.025,8),"trim",[x,1.374,-8.11]);
      if(side<0) add(new SphereGeometry(.016,12,10).scale(1,2.5,1),"lamp",[x,1.412,-8.11]);
    }
    box("trim",[0,1.95,-10.34],[2.22,2.07,.11]);
    for (let i=0;i<4;i++) for (let j=0;j<3;j++) {
      box("glass",[(i-1.5)*.49,1.35+j*.59,-10.26],[.44,.535,.02]);
    }
    box("wood",[0,.768,-8.18],[2.83,.115,1.32]);
    box("plaster",[0,.83,-8.18],[2.87,.018,1.36]);
    box("rug",[0,.841,-8.18],[.7,.004,1.36],0,"#9c4345");
    add(new CylinderGeometry(.014,.014,.94,12),"brass",[0,2.73,-8.2]);
    add(new CylinderGeometry(.16,.48,.31,40),"lamp",[0,2.16,-8.2]);
    add(new CylinderGeometry(.49,.49,.03,40),"brass",[0,2.01,-8.2]);

    // The print drawer opens onto a second corridor facing back toward the landing.
    box("wood",[4.42,-.05,.7],[3.24,.09,14.4]);
    box("plaster",[4.42,3.25,.7],[3.24,.1,14.4]);
    for(const z of [-6.5,7.8]) box("paper",[4.4,1.6,z],[3.24,3.2,.1]);
    for(const x of [2.8,6]) {
      for(let i=0;i<7;i++) {
        if(i===0 && x<3) continue;
        const z=-5.5+i*2.06;
        box("paper",[x,1.6,z],[.08,3.2,2.06],0,"#aabfcc");
        box("wood",[x,.49,z],[.13,.98,2.06]);
        box("brass",[x,1,z],[.18,.022,2.06]);
        box("wood",[x,1.6,z-1],[.23,3.2,.08]);
      }
    }
    for(const z of [-5.42,-2.81,-.24,2.36,5.1]) {
      box("rug",[4.4,.002,z],[2.2,.017,2.55],0,"#83636a");
      add(new CylinderGeometry(.17,.25,.17,20),"lamp",[4.4,2.97,z]);
      add(new CylinderGeometry(.265,.265,.026,20),"brass",[4.4,2.88,z]);
    }
    for(const x of [3.18,5.62]) {
      box("wood",[x,1.55,4.41],[.94,3.1,.13]);
      for(let i=-4;i<=4;i++) box("rug",[x+.1*i,1.48,4.2+.06*(i%2)],[.11,2.95,.16],0,"#bd3e53");
      box("brass",[x,1.13,4.1],[.89,.036,.077]);
    }
    for(const x of [3.61,5.19]) box("brass",[x,1.5,4.19],[.055,3,.08]);
    box("wood",[4.4,2.85,4.38],[1.62,.7,.24]);
    box("brass",[4.4,.015,2.86],[.046,.02,1.16]);
    for(const x of [3.99,4.81]) box("brass",[x,.017,2.86],[.63,.017,.83]);
    // Raised drawers and suspended silver prints against the back wall.
    box("wood",[5.77,.53,-5.43],[.65,1.06,1.78]);
    for(let i=0;i<4;i++) for(const z of [-5.84,-5.02]){
      box("trim",[5.42,.16+i*.25,z],[.087,.22,.76]);
      knob([5.35,.16+i*.25,z],.038);
    }
    for(const x of [3.58,4.36,5.14]){
      box("plaster",[x,1.85,-6.4],[.64,.76,.016]);
      box("painting",[x,1.89,-6.38],[.56,.58,.015],0,"#acb7b7");
    }
    for(const z of [-5.8,-5.32,-4.91]){
      box("plaster",[5.65,1.095,z],[.32,.025,.29],z*.45);
      box("painting",[5.65,1.11,z],[.28,.008,.24],z*.45);
    }
    for(const z of [-1.8,-.5,.8]) {
      box("brass",[2.91,1.78,z],[.055,.87,.74]);
      box("painting",[2.95,1.78,z],[.04,.77,.64],0,"#af9e97");
    }
    box("trim",[5.57,1.43,1.05],[.46,.33,.36]);
    box("brass",[5.57,1.43,1.24],[.42,.29,.045]);
    add(new CylinderGeometry(.105,.088,.16,24).rotateX(Math.PI/2),"trim",[5.57,1.43,1.31]);
    for(const a of [0,2.094,4.188]) add(new CylinderGeometry(.024,.012,1.32,10).rotateX(.18),"wood",
      [5.57-.12*Math.sin(a),.65,1.05-.12*Math.cos(a)],a);
    box("trim",[4.4,1.73,7.64],[2.45,2.34,.15]);
    for(let i=-1;i<=1;i++)for(const y of [1.18,2.27])
      box("glass",[4.4+i*.78,y,7.54],[.71,1.01,.04]);
    box("brass",[3.14,1.02,6.07],[.085,.071,2.88]);
  }

  // Console table, drawer, turned legs, a stack of letters.
  box("wood",[-1.29,.822,.18],[.61,.08,1.64]);
  box("wood",[-1.29,.702,.18],[.54,.18,1.52]);
  box("trim",[-1,.702,.18],[.035,.13,1.22]);
  for (const z of [-.43,.79]) {
    knob([-.96,.698,z+.09],.034);
    for (const x of [-1.46,-1.086]) {
      add(new CylinderGeometry(.058,.025,.64,12),"wood",[x,.32,z+.09]);
      knob([x,.1,z+.09],.044);
    }
  }
  for (let j=0;j<4;j++) box("plaster",[-1.22,.87+.01*j,.55],[.29,.01,.21],j*.09);
  // A folded ivory envelope with two seams and a garnet wax seal.
  box("plaster",[-1.21,.91,.55],[.32,.012,.216],0,"#ffe5b7");
  for (const side of [-1,1]) {
    box("wood",[-1.21+side*.078,.917,.50],[.189,.001,.003],side*.595);
  }
  add(new CylinderGeometry(.027,.03,.008,20),"wood",[-1.21,.921,.55],0,"#ff3333");
  add(new CylinderGeometry(.023,.023,.01,20),"wood",[-1.21,.925,.55],0,"#ff6060");

  // Fluted shades are emissive. Actual local lights are bound in Hall.tsx.
  for (const [x,y,z] of lampCenters) {
    const table = x<0;
    const baseY = table ? .875 : y-.38;
    if (!table) box("brass",[1.39,baseY,z],[.39,.04,.04]);
    add(new CylinderGeometry(.093,.138,.065,24),"brass",[x,baseY+.029,z]);
    add(new CylinderGeometry(.019,.034,y-baseY,16),"brass",[x,(y+baseY)/2,z]);
    knob([x,y-.235,z],.07);
    const shade = new CylinderGeometry(.109,.223,.295,64);
    const p = shade.getAttribute("position");
    for(let i=0;i<p.count;i++){
      const phase = Math.atan2(p.getX(i),p.getZ(i));
      const r = 1+.046*Math.cos(phase*32);
      p.setXYZ(i,p.getX(i)*r,p.getY(i),p.getZ(i)*r);
    }
    shade.computeVertexNormals();
    add(shade,"lamp",[x,y,z]);
    for (const [dy,r] of [[.15,.117],[-.15,.236]]) {
      add(new CylinderGeometry(r,r,.014,48),"brass",[x,y+dy,z]);
    }
  }
  const group = new Group();
  for (const [finish,pieces] of batches) {
    const material = new MeshStandardMaterial({
      vertexColors:true, map:tile[finish]?atlas:null,
      color:({wood:0xb69682, trim:0x41251e, brass:0xb07c3c, plaster:0x9f9587,
        paper:0xb8aaa4, painting:0xffffff, rug:0xcab19e, lamp:0xffbf61, glass:0x5685a1})[finish],
      roughness:finish==="brass"?.3:finish==="wood"?.44:.9,
      metalness:finish==="brass"?.45:0,
      emissive:finish==="lamp"?0xff922d:finish==="glass"?0x93d7f5:0,
      emissiveIntensity:finish==="lamp"?1.6:opened && finish==="glass"?.14:1,
    });
    const mesh = new Mesh(mergeGeometries(pieces),material);
    mesh.name = finish;
    group.add(mesh);
    pieces.forEach(piece=>piece.dispose());
  }
  return group;
}

export const lampCenters: V[] = [[-1.27,1.54,-.05],[1.23,2,-2.13]];
