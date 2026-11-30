export function valueNoise1D(seed:number){
  const hash=(value:number)=>{const n=Math.sin(value*127.1+seed*311.7)*43758.5453;return n-Math.floor(n);};
  return (x:number)=>{const left=Math.floor(x),f=x-left,s=f*f*(3-2*f);return hash(left)*(1-s)+hash(left+1)*s;};
}
