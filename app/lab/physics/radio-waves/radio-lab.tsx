'use client';
import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {beamAngle, beamStrength, echoTimes, waveSpeed} from '@/lib/radio-waves';
import {BeamFormation} from './beam-formation';
import './radio-lab.css';

const origin = {x:320,y:340};
const initialBall = {x:410,y:130};
const stages = [
  ['看波怎么走','点发射，看波纹碰到球后返回。把球拖远，再试一次。'],
  ['波束怎么形成','先开一根天线，再让更多天线一起发波。看两盏灯有什么不同。'],
  ['让波束转向','拖动滑杆，让一排天线的波错开一点。亮的地方是波叠得更强的方向。'],
  ['用回波找小球','把球拖到一旁，调节方向再发射。对准时，回波更强。'],
];
const angleSamples = Array.from({length:91},(_,i)=>i*2-90);
const clamp = (value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

export default function RadioLab(){
  const [stage,setStage]=useState(0);
  const [phase,setPhase]=useState(0);
  const [ball,setBall]=useState(initialBall);
  const [time,setTime]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [slow,setSlow]=useState(false);
  const drag=useRef<number|null>(null);
  const distance=Math.hypot(ball.x-origin.x,ball.y-origin.y);
  const direction=Math.atan2(ball.x-origin.x,origin.y-ball.y)*180/Math.PI;
  const count=stage===0?1:5;
  const strength=beamStrength(count,phase,direction);
  const {hit,returnAt}=echoTimes(distance);
  const end=returnAt+.65;
  const received=time>=returnAt;
  const reached=time>=hit;
  const echoRadius=(time-hit)*waveSpeed;

  useEffect(()=>{
    if(!playing)return;
    let previous=performance.now();
    let frame=0;
    const advance=(now:number)=>{
      const delta=Math.min(.05,(now-previous)/1000)*(slow?.4:1);
      previous=now;
      setTime(value=>Math.min(end,value+delta));
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[playing,slow,end]);

  useEffect(()=>{
    if(playing&&time>=end)setPlaying(false);
  },[playing,time,end]);

  function reset(){
    setPlaying(false);
    setTime(0);
  }

  function moveBall(event:PointerEvent<SVGSVGElement>){
    const matrix=event.currentTarget.getScreenCTM();
    if(!matrix)return;
    const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    setBall({x:clamp(point.x,30,610),y:clamp(point.y,32,270)});
    reset();
  }

  function waveArc(radius:number,angle:number){
    const point=(degrees:number)=>{
      const a=degrees*Math.PI/180;
      return [origin.x+radius*Math.sin(a),origin.y-radius*Math.cos(a)];
    };
    return `M${point(angle-1).join(' ')} A${radius} ${radius} 0 0 1 ${point(angle+1.05).join(' ')}`;
  }

  return <main className="radio-lab">
    <header><a href="/lab/physics">返回物理实验</a><h1>无线电波与相控阵雷达</h1></header>
    <nav aria-label="演示步骤">{stages.map(([name],index)=><button key={name} aria-pressed={stage===index} onClick={()=>{setStage(index);reset();}}>{name}</button>)}</nav>
    <p>{stages[stage][1]}</p>
    {stage===1?<BeamFormation onNext={()=>{setStage(2);reset();}}/>:<>
    <svg viewBox="0 0 640 380" aria-label="无线电波实验场，可拖动小球" onPointerMove={event=>{if(drag.current===event.pointerId)moveBall(event);}} onLostPointerCapture={()=>{drag.current=null;}}>
      <defs><pattern id="radio-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#25364a"/></pattern></defs>
      <rect width="640" height="380" fill="url(#radio-grid)"/>
      {count>1&&angleSamples.map(angle=>{
        const amplitude=beamStrength(count,phase,angle);
        return <path key={angle} d={waveArc(146*amplitude+7,angle)} fill="none" stroke="#48d6cb" strokeWidth="5" opacity={.15+.8*amplitude}/>;
      })}
      {time>0 && (count===1
        ? <circle cx={origin.x} cy={origin.y} r={time*waveSpeed} fill="none" stroke="#5bdad1" strokeWidth="3"/>
        : <g fill="none" stroke="#5bdad1" strokeWidth="3">
          {angleSamples.map(angle=><path key={angle} d={waveArc(time*waveSpeed,angle)} opacity={beamStrength(count,phase,angle)}/>)}
          {Array.from({length:count},(_,i)=>{
            const offset=(i-2)*phase/360;
            const radius=((time*waveSpeed-offset*34)%34+34)%34;
            return <circle key={i} cx={origin.x+(i-2)*28} cy={origin.y} r={radius} opacity=".5"/>;
          })}
        </g>)}
      {reached&&strength>.015&&<circle cx={ball.x} cy={ball.y} r={Math.min(distance,echoRadius)} fill="none" stroke="#ffd37b" strokeWidth="3" opacity={(received?.25:.9)*Math.sqrt(strength)}/>}
      {received&&strength>.015&&<circle cx={origin.x} cy={origin.y} r="23" fill="none" stroke="#ffd37b" strokeWidth="4" opacity={Math.sqrt(strength)}/>}
      {Array.from({length:count},(_,i)=><g key={i} transform={`translate(${origin.x+(i-(count-1)/2)*28} ${origin.y})`}><path d="M0 14V-6M-8 -6L0 2 8 -6" stroke="#e4eef9" strokeWidth="3" fill="none"/><circle cy="14" r="3" fill="#5bdad1"/></g>)}
      <circle className="radio-ball" cx={ball.x} cy={ball.y} r="22" fill={reached?'#ffe09e':'#f5ad53'} stroke="#fff4dc" strokeWidth="2"
        tabIndex={0} aria-label="小球，使用方向键移动"
        onKeyDown={event=>{
          const moves:Record<string,[number,number]>={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,-14],ArrowDown:[0,14]};
          const move=moves[event.key];
          if(!move)return;
          event.preventDefault();
          setBall(value=>({x:clamp(value.x+move[0],30,610),y:clamp(value.y+move[1],32,270)}));
          reset();
        }}
        onPointerDown={event=>{drag.current=event.pointerId;event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId);}}/>
      <text x={ball.x} y={ball.y+5} textAnchor="middle" fill="#241c17" pointerEvents="none">球</text>
    </svg>
    <section className="radio-controls" aria-label="实验控制">
      {stage>0&&<label className="radio-slider">天线发射节奏 <input type="range" min="-120" max="120" step="2" value={phase} onChange={event=>{setPhase(Number(event.target.value));reset();}}/><span>{phase===0?'一起发射':phase>0?'向右扫':'向左扫'}</span></label>}
      <div className="radio-actions">
        <button className="radio-fire" onClick={()=>{setTime(0);setPlaying(true);}}>发射</button>
        <button disabled={time===0||received&&time>=end} onClick={()=>setPlaying(value=>!value)}>{playing?'暂停':'继续'}</button>
        <button onClick={()=>{setPlaying(false);setTime(value=>value===0?hit:value< hit?hit:value<returnAt?returnAt:0);}}>单步</button>
        <button aria-pressed={slow} onClick={()=>setSlow(value=>!value)}>慢放</button>
      </div>
      <output aria-live="polite">{received?(strength>.35?'收到清晰的回波':'回波很弱，试着对准小球'):reached?'波碰到小球，回波正在返回':time>0?'无线电波正在传播':'准备发射'}</output>
      <details><summary>查看角度和时间</summary>
        <p>{count>1?`波束方向 ${Math.round(beamAngle(phase))}° · `:''}相对回波强度 {Math.round(strength*100)}% · 往返动画时间 {returnAt.toFixed(1)} 秒（正常播放）</p>
        <p>这是放慢的二维教学模型。蓝绿色表示发射波，金色表示回波。这里的亮度表示相对强弱。</p>
      </details>
    </section>
    </>}
  </main>;
}
