import {it,expect} from "vitest";
import {Mesh,Vector3} from "three";
import {rider} from "../../src/snapline/rider";
import {newRun} from "../../src/snapline/run";
import {wake} from "../../src/snapline/wake";
import {interceptor} from "../../src/snapline/drone";

it("keeps the skate blades level and on the deck while cornering",()=>{
 const skater=rider(),run=newRun();
 run.speed=17;
 for(let frame=0;frame<48;frame++){
   run.travel=frame*.32;
   run.angle=frame*.1;
   run.lean=Math.sin(frame*.23);
   skater.pose(run,frame/60,false);
   skater.root.updateMatrixWorld();
   for(const boot of skater.boots){
     for(const z of [-.25,.18]){
       const blade=new Vector3(0,-.141,z).applyMatrix4(boot.matrixWorld);
       expect(blade.y).toBeCloseTo(.001,4);
     }
   }
 }
});

it("attaches each wake to the heel in midair and clears it on restart",()=>{
 const skater=rider(),run=newRun();
 const trails=skater.boots.map((boot,i)=>wake(boot,i===0?-1:1));
 for(let frame=0;frame<60;frame++){
   run.z-=.25;run.y=Math.sin(frame*Math.PI/60);
   skater.pose(run,frame/60,false);
   skater.root.updateMatrixWorld();
   trails.forEach((trail,i)=>{
     trail.draw(false,17,false);
     const vertices=trail.mesh.geometry.getAttribute("position");
     const center=new Vector3().fromBufferAttribute(vertices,0)
       .lerp(new Vector3().fromBufferAttribute(vertices,1),.5);
     const heel=new Vector3(0,-.111,.184).applyMatrix4(skater.boots[i].matrixWorld);
     expect(center.distanceTo(heel)).toBeLessThan(.00001);
   });
 }
 for(const trail of trails){
   const g=trail.mesh.geometry;
   expect(g.drawRange.count).toEqual(g.index?.count);
   trail.draw(false,0,true);
   expect(g.drawRange.count).toBe(0);
 }
});

it("batches suit details by joint and keeps the drone hull in one mesh",()=>{
 const skater=rider();
 let count=0;
 skater.root.traverse(obj=>{if(obj instanceof Mesh)count++});
 expect(count).toBeLessThanOrEqual(14);
 const {hull}=interceptor();
 expect(hull.groups).toHaveLength(0);
 expect(hull.getAttribute("coating").count).toBe(hull.getAttribute("position").count);
 expect(hull.getAttribute("normal").array.every(Number.isFinite)).toBe(true);
});
