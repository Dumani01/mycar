export type SpringState={x:number;v:number};
export type SpringConfig={stiffness:number;damping:number;mass:number};
export function stepSpring(state:SpringState,target:number,config:SpringConfig,dt:number){
  const seconds=Math.max(0,Math.min(dt,.05));const steps=Math.max(1,Math.ceil(seconds/.012));const step=seconds/steps;
  for(let i=0;i<steps;i++){const acceleration=(-config.stiffness*(state.x-target)-config.damping*state.v)/config.mass;state.v+=acceleration*step;state.x+=state.v*step;}
  if(Math.abs(state.x-target)<.0001&&Math.abs(state.v)<.0001){state.x=target;state.v=0;}
}
