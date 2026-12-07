import {initialScene, type Part, type Scene} from './circuit.ts';

export const experiments = [
  {id:'lamp', name:'点亮灯泡', hint:'点一下开关，试试灯泡会不会亮。'},
  {id:'fan', name:'风扇转起来', hint:'合上开关。交换电机的两根线，观察风扇方向。'},
  {id:'magnet', name:'磁铁与小磁针', hint:'拖动磁针或选中磁铁旋转，观察指针。'},
  {id:'coil', name:'让线圈变成磁铁', hint:'合上开关，再断开。看看线圈附近的磁针。'},
] as const;
export type Experiment = typeof experiments[number]['id'];
type Point = {x:number;y:number};

export function experiment(id:Experiment):Scene {
  if(id==='magnet') return {parts:[
    {id:'magnet',kind:'magnet',x:480,y:340},
    {id:'needle-a',kind:'compass',x:480,y:155},
    {id:'needle-b',kind:'compass',x:710,y:340},
  ],wires:[]};
  const scene=initialScene();
  if(id==='fan') scene.parts[1].kind='motor';
  if(id==='coil'){
    scene.parts[1].kind='coil';
    scene.parts[1].turns=100;
    scene.parts.push({id:'needle',kind:'compass',x:900,y:190});
  }
  return scene;
}

function magneticMoment(part:Part, currents:Record<string,number>){
  if(part.kind==='magnet') return 1;
  if(part.kind==='coil') return (currents[part.id]??0)*(part.turns??100)/15;
  return 0;
}

// Softened dipole field in a two-dimensional slice. Magnitudes are relative.
export function magneticField(parts:Part[], currents:Record<string,number>, point:Point):Point {
  let x=0,y=0;
  for(const part of parts){
    const strength=magneticMoment(part,currents);
    if(!strength)continue;
    const radians=(part.rotation??0)*Math.PI/180;
    const mx=Math.cos(radians),my=Math.sin(radians);
    const dx=(point.x-part.x)/100,dy=(point.y-part.y)/100;
    const radiusSquared=dx*dx+dy*dy+.16;
    const projection=3*(mx*dx+my*dy)/radiusSquared;
    const scale=strength/radiusSquared**1.5;
    x+=(projection*dx-mx)*scale;
    y+=(projection*dy-my)*scale;
  }
  return {x,y};
}

export function fieldPaths(parts:Part[],currents:Record<string,number>): string[] {
  const sources=parts.filter(part=>Math.abs(magneticMoment(part,currents))>.001);
  return sources.slice(0,12).flatMap(source=>Array.from({length:8},(_,i)=>{
    const angle=(i+.5)*Math.PI/4;
    const seed={x:source.x+82*Math.cos(angle),y:source.y+82*Math.sin(angle)};
    const trace=(sign:number)=>{
      const points:Point[]=[];
      let point=seed;
      for(let step=0;step<65;step++){
        const {x,y}=magneticField(sources,currents,point);
        const magnitude=Math.hypot(x,y);
        if(magnitude<.002||point.x<0||point.y<0||point.x>4000||point.y>2640)break;
        points.push(point);
        point={x:point.x+sign*10*x/magnitude,y:point.y+sign*10*y/magnitude};
      }
      return points;
    };
    return [...trace(-1).reverse(),...trace(1).slice(1)]
      .map((p,j)=>`${j?'L':'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  })).filter(Boolean);
}
