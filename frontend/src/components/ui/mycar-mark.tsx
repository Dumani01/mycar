import type {ImgHTMLAttributes} from 'react';

/** Transparent wheel and tire-smoke mark used across MyCar. */
export function MyCarMark(props:ImgHTMLAttributes<HTMLImageElement>){
  return <img src="/mycar-wheel-smoke.png" alt="Rueda cromada derrapando entre humo" draggable={false} {...props}/>;
}
