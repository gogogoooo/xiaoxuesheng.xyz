'use client';

import {useEffect,useState} from 'react';
import {beamStrength} from '@/lib/radio-waves';

const angles=Array.from({length:73},(_,i)=>i*2.5-90);
const sensors=[{name:'正前方',x:320,y:78,angle:0},{name:'斜前方',x:478,y:150,angle:45}];
const diagonalPhase=180*Math.sin(Math.PI/4);

export function BeamFormation({onNext}:{onNext:()=>void}){
  const [count,setCount]=useState(1);
  const [staggered,setStaggered]=useState(false);
  const [radius,setRadius]=useState(0);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    if(!playing)return;
    const start=performance.now();
    let frame=0;
    function animate(now:number){
      const next=Math.max(0,Math.min(300,(now-start)*.11));
      setRadius(next);
      if(next<300)frame=requestAnimationFrame(animate);
      else setPlaying(false);
    }
    frame=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(frame);
  },[playing]);
  const phase=staggered?diagonalPhase:0;
  const delay=(index:number)=>staggered?index*7:0;
  const reachedSensors=radius>=224+delay(count-1);
  const point=(angle:number)=>{
    const a=angle*Math.PI/180;
    return `${320+radius*Math.sin(a)} ${302-radius*Math.cos(a)}`;
  };
  return <>
    <div className="radio-actions" aria-label="开启天线">
      {[1,2,5].map(number=><button key={number} aria-pressed={count===number} onClick={()=>{
        setCount(number);setStaggered(false);setRadius(0);setPlaying(false);
      }}>{number===1?'一根天线':number===2?'两根一起':'五根一起'}</button>)}
      <button className="radio-fire" onClick={()=>{setRadius(0);setPlaying(true);}} disabled={playing}>{playing?'正在发波':'发波'}</button>
    </div>
    {count>1&&<div className="radio-actions" aria-label="选择发波节奏">
      <button aria-pressed={!staggered} onClick={()=>{setStaggered(false);setRadius(0);setPlaying(false);}}>一起发波</button>
      <button aria-pressed={staggered} onClick={()=>{setStaggered(true);setRadius(0);setPlaying(false);}}>左边先发，右边稍后</button>
    </div>}
    <svg className="beam-formation" viewBox="0 0 640 350" role="img" aria-label="比较正前方和斜前方两盏接收灯">
      <defs><clipPath id="beam-formation-field"><rect width="640" height="302"/></clipPath></defs>
      <g clipPath="url(#beam-formation-field)">
        {Array.from({length:count},(_,i)=>radius>delay(i)&&<circle key={i} cx={320+(i-(count-1)/2)*36} cy="302" r={radius-delay(i)} fill="none" stroke="#92a9cc" opacity=".45" strokeWidth="2"/>)}
        {radius>delay(count-1)&&angles.map(angle=><path key={angle} d={`M${point(angle-1.25)} A${radius} ${radius} 0 0 1 ${point(angle+1.3)}`} fill="none" stroke="#61e7cf" strokeWidth="8" opacity={beamStrength(count,phase,angle)}/>)}
      </g>
      {sensors.map(({name,x,y,angle})=>{
        const strength=reachedSensors?beamStrength(count,phase,angle):0;
        return <g key={name}>
          <circle cx={x} cy={y} r="22" fill="#253446" stroke="#879bb5" strokeWidth="2"/>
          <circle cx={x} cy={y} r="18" fill="#ffda83" opacity={strength}/>
          <text x={x} y={y-32} textAnchor="middle" fill="#e6eef9" fontSize="21">{name}</text>
        </g>;
      })}
      {Array.from({length:count},(_,i)=><g key={i} transform={`translate(${320+(i-(count-1)/2)*36} 302)`}>
        <path d="M0 18V-8M-9 -8L0 1 9 -8" stroke="#e4eef9" strokeWidth="3" fill="none"/>
        <circle cy="18" r="4" fill={radius>delay(i)?'#61e7cf':'#546477'}/>
      </g>)}
    </svg>
    <section className="radio-controls">
      <output aria-live="polite">{reachedSensors
        ? count===1?'两盏灯一样亮。换成五根天线，再发一次。'
          :staggered?'去右边斜前方，左边的波要多走一点路。让左边先出发，右边晚一点，波峰就能在斜前方对齐，那盏灯更亮。'
          :'一起出发时，正前方的波峰对齐。试试「左边先发，右边稍后」，看哪盏灯会变亮。'
        : '点「发波」，等波纹到达两盏灯，再比一比谁更亮。'}</output>
      <div className="radio-actions"><button onClick={onNext}>接着试试让波束转向</button></div>
    </section>
  </>;
}
