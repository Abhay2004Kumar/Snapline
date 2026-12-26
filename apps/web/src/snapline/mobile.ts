// Separate thumb displacement from the 60 Hz simulation and the UI refresh rate.
export function stickAxes(dx:number,dy:number,radius:number){
  const scale=Math.max(radius,Math.hypot(dx,dy),1);
  const x=dx/scale,y=dy/scale;
  const turn=Math.sign(x)*Math.min(1,Math.max(0,(Math.abs(x)-.13)/.64));
  const drive=y<-.2?1:y>.28?-1:0;
  return {x,y,turn,drive};
}

export function mobileBudget(width:number,height:number,dpr:number,quality:number){
  const ratio=Math.min(dpr,1.5,Math.sqrt(820000/(width*height)))*quality;
  return {ratio,reflection:quality<.9?.28:.36};
}

// Require sustained slow frames before downscaling. Restore detail more slowly.
export function mobileQuality(){
  let elapsed=0,frames=0,fast=0,quality=1;
  return (dt:number)=>{
    elapsed+=dt;frames++;
    if(elapsed>=2){
      const fps=frames/elapsed;
      fast=fps>=54?fast+1:0;
      if(fps<37)quality=Math.max(.7,quality-.15);
      if(fast>=4){quality=Math.min(1,quality+.15);fast=0;}
      frames=elapsed=0;
    }
    return quality;
  };
}
