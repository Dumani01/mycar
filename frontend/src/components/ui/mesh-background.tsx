import {useEffect,useRef,useState} from 'react';
import fragmentSource from './mesh-gradient.frag?raw';

const vertexSource='attribute vec2 a_position; void main(){gl_Position=vec4(a_position,0.0,1.0);}';
const color=(value:string,fallback:string) => {
  const hex=(/^#[\da-f]{6}$/i.test(value.trim())?value.trim():fallback).slice(1);
  return [0,2,4].map(index=>parseInt(hex.slice(index,index+2),16)/255);
};

/** Shader suministrado por el usuario, con los tokens de MyCar y deriva suave. */
export function MeshBackground() {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [state,setState]=useState<'fallback'|'webgl'|'static'>('fallback');
  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    let gl:WebGLRenderingContext|null=null;
    let program:WebGLProgram|null=null;
    let buffer:WebGLBuffer|null=null;
    let vertex:WebGLShader|null=null;
    let fragment:WebGLShader|null=null;
    let raf=0;
    let width=1,height=1;
    let elapsed=0,last=performance.now(),lastDraw=0;
    let targetX=0,targetY=0,x=0,y=0,presence=0,targetPresence=0;
    let uniforms:Record<string,WebGLUniformLocation|null>={};
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
    const cleanupGl=()=>{
      if(!gl)return;
      if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);
      if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);
      program=null;buffer=null;vertex=null;fragment=null;
    };
    const compile=(type:number,source:string)=>{
      const shader=gl!.createShader(type);
      if(!shader)throw new Error('Shader unavailable');
      gl!.shaderSource(shader,source);gl!.compileShader(shader);
      if(!gl!.getShaderParameter(shader,gl!.COMPILE_STATUS)){gl!.deleteShader(shader);throw new Error('Shader compile failed');}
      return shader;
    };
    const readPalette=()=>{
      if(!gl||!program)return;
      const css=getComputedStyle(document.documentElement);
      const palette=[color(css.getPropertyValue('--background'),'#09090b'),color(css.getPropertyValue('--muted'),'#17171b'),color(css.getPropertyValue('--chart-4'),'#3a2100'),color(css.getPropertyValue('--ring'),'#e3af35')];
      gl.uniform3fv(uniforms.u_colors,new Float32Array([...palette,...palette].flat()));
    };
    const setup=()=>{
      try{
        gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
        if(!gl)return false;
        vertex=compile(gl.VERTEX_SHADER,vertexSource);fragment=compile(gl.FRAGMENT_SHADER,fragmentSource);
        program=gl.createProgram();if(!program)throw new Error('Program unavailable');
        gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Program link failed');
        gl.useProgram(program);buffer=gl.createBuffer();if(!buffer)throw new Error('Buffer unavailable');
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const position=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
        uniforms=Object.fromEntries(['u_scene','u_shape','u_surface','u_finish','u_transform','u_space','u_cursor'].map(name=>[name,gl!.getUniformLocation(program!,name)]));
        uniforms.u_colors=gl.getUniformLocation(program,'u_colors[0]');
        readPalette();return true;
      }catch{cleanupGl();setState('fallback');return false;}
    };
    const draw=()=>{
      if(!gl||!program)return;
      gl.viewport(0,0,width,height);
      gl.uniform4f(uniforms.u_scene,width,height,-elapsed*.57,4);
      gl.uniform4f(uniforms.u_shape,1.26,.35,.28,0);
      gl.uniform4f(uniforms.u_surface,1.82,1.09,-.025,1.0);
      // Mantener el tono de los tokens: sin rotación hacia la paleta violeta del ejemplo.
      gl.uniform4f(uniforms.u_finish,0,.24,.006,.018);
      gl.uniform4f(uniforms.u_transform,3983,0,.075,1);
      gl.uniform4f(uniforms.u_space,.03,-.15,x,y);
      gl.uniform4f(uniforms.u_cursor,motion.matches?0:presence,4,.38,.54);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
    const resize=()=>{
      const bounds=canvas.getBoundingClientRect();
      const scale=Math.min(window.devicePixelRatio||1,1.25,1600/Math.max(1,bounds.width),1200/Math.max(1,bounds.height));
      width=Math.max(1,Math.round(bounds.width*scale));height=Math.max(1,Math.round(bounds.height*scale));
      canvas.width=width;canvas.height=height;draw();
    };
    const frame=(now:number)=>{
      if(document.hidden||motion.matches)return;
      const delta=Math.min((now-last)/1000,.1);last=now;elapsed+=delta;
      const smoothing=1-Math.exp(-delta*4);x+=(targetX-x)*smoothing;y+=(targetY-y)*smoothing;presence+=(targetPresence-presence)*smoothing;
      if(now-lastDraw>=1000/30){draw();lastDraw=now;}
      raf=requestAnimationFrame(frame);
    };
    const applyMotion=()=>{
      cancelAnimationFrame(raf);raf=0;
      if(!gl||!program)return;
      if(motion.matches){setState('static');elapsed=1.35;draw();}
      else{setState('webgl');last=performance.now();if(!document.hidden)raf=requestAnimationFrame(frame);}
    };
    const pointer=(event:PointerEvent)=>{
      if(!finePointer.matches||motion.matches)return;
      const bounds=canvas.getBoundingClientRect();targetX=((event.clientX-bounds.left)/bounds.width)*2-1;targetY=1-((event.clientY-bounds.top)/bounds.height)*2;targetPresence=1;
    };
    const leave=()=>{targetPresence=0;};
    const lost=(event:Event)=>{event.preventDefault();cancelAnimationFrame(raf);setState('fallback');};
    const restored=()=>{cleanupGl();if(setup()){resize();applyMotion();}};
    if(!setup())return()=>cleanupGl();
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize();applyMotion();
    const themeObserver=new MutationObserver(()=>{readPalette();draw();});themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class','style']});
    window.addEventListener('pointermove',pointer,{passive:true});document.documentElement.addEventListener('pointerleave',leave);
    document.addEventListener('visibilitychange',applyMotion);motion.addEventListener('change',applyMotion);
    canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
    return()=>{cancelAnimationFrame(raf);observer.disconnect();themeObserver.disconnect();window.removeEventListener('pointermove',pointer);document.documentElement.removeEventListener('pointerleave',leave);document.removeEventListener('visibilitychange',applyMotion);motion.removeEventListener('change',applyMotion);canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);cleanupGl();};
  },[]);
  return <div className="mesh-background" data-shader-state={state} aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
