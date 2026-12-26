import {useId} from "react";
import {marks,type Pose} from "@/game/puzzles/portrait";

function Coat({x,home,pale=false}:{x:number;home:boolean;pale?:boolean}){
  return <g transform={`translate(${x} 0) scale(${home?1:-1} 1)`} fill={pale?"#5d5141":"#201e1b"} stroke="#907e65" strokeWidth="1.2">
    <path d="M-18 79 Q-15 68 16 79 L23 94 46 106 34 174 48 237 Q15 248 -46 237 L-34 167 -47 106 -24 95Z"/>
    <path d="M-18 79 L3 117 17 79 Q-1 73 -18 79" fill="#0e1011"/>
    <path d="M-18 80 L-28 104 -17 108 -23 114 7 152 3 117Z M17 79 L27 106 19 110 22 118 7 143 3 117Z" fill="#40382f"/>
    <path d="M7 150 L7 240 M-33 167 L34 167 M-34 172 L35 172 M-33 194 L-11 200 M19 199 L33 192" fill="none"/>
    <path d="M-47 106 Q-54 122 -55 153 L-63 216 -42 220 -31 150"/>
    {home?<g>
      <path d="M40 109 Q52 105 56 126 L62 138 69 93 89 98 Q88 171 66 178 Q50 182 31 140"/>
      <path d="M68 101L89 105 89 95 69 91Z" fill="#beaa8b"/>
      <path d="M70 92Q63 83 60 69L64 67 72 75 73 50 77 49 78 68 83 44 87 45 85 69 92 48 96 51 91 73 101 60 104 64 91 92 87 96Z" fill="#292723"/>
      <path d="M72 98l5-4 4 6 5-4" stroke="#812922" strokeWidth="2.8"/>
    </g>:<g>
      <path d="M46 106 Q55 127 55 173 L61 221 39 222 31 143"/>
      <path d="M39 210L60 208 62 220 39 222Z" fill="#beaa8b"/>
      <path d="M43 216l4-4 4 6 6-5" stroke="#812922" strokeWidth="3"/>
      {Array.from({length:30},(_,i)=><path key={i} d={`M${(i*13)%74-37} ${120+i*17%104}l-1 9`} opacity={.5}/>)}
    </g>}
    {[154,184,214].map(y=><circle key={y} cx="2" cy={y} r="2.5" fill="#b8996f"/>)}
  </g>;
}

export function Print({guest,pose,developed,date}:{guest:number;pose:Pose|null;developed:boolean;date:string}){
  const id=useId().replaceAll(":","");
  const at=[49,168,332,451];
  const overlap=pose===guest;
  return <figure className={"print "+(developed?"developed":"")}>
    <svg viewBox="0 0 500 287" role="img" aria-label={`Guest at ${marks[guest]}. You at ${pose?marks[pose]:"the camera"}.`}>
      <defs>
        <radialGradient id={id+"light"}><stop stopColor="#efdfba"/><stop offset="1" stopColor="#716352"/></radialGradient>
        <filter id={id+"grain"}><feTurbulence baseFrequency=".63" type="fractalNoise" numOctaves="2" stitchTiles="stitch"/></filter>
      </defs>
      <rect width="500" height="287" fill={`url(#${id}light)`}/>
      <path d="M70 0H430V230H70Z M95 10H405V230H95Z" fillRule="evenodd" fill="#41372c"/>
      <path d="M250 0V287 M70 134H430 M70 52H430" stroke="#453d33" strokeWidth="6"/>
      <path d="M0 226H500V287H0Z" fill="#39332e"/>
      {Array.from({length:15},(_,i)=><path key={i} d={`M${66+i*26} 227L${i*44-58} 287`} stroke="#756450"/>)}
      {Array.from({length:62},(_,i)=><path key={i} d={`M${99+i*33%308} ${i*23%198}l-3 21`} stroke="#ede2ce" opacity=".34"/>)}
      {[0,1].map(i=><g key={i} transform={i?"translate(500 0) scale(-1 1)":""}>
        <path d="M0 0H124Q112 88 65 150L94 274 0 280Z" fill="#312925"/>
        {[0,1,2,3,4].map(j=><path key={j} d={`M${30+j*21} 0Q${24+j*18} 85 ${25+j*9} 150L${28+j*13} 275`} fill="none" stroke="#71604b" strokeWidth="6"/>)}
        <path d="M0 146L70 139 67 156 0 162Z" fill="#a6926d"/>
      </g>)}
      {pose && <Coat x={at[pose]} home={pose===1}/>}
      {developed && guest>0 && guest<3 && <g opacity={overlap?.62:1}><Coat x={at[guest]+(overlap?18:0)} home={guest===1} pale={overlap}/></g>}
      {(!developed || guest===0 || guest===3) && <g fill="#ead5aa" transform={`translate(${at[guest]} 242) rotate(-12)`}>
        <ellipse rx="10" ry="17"/><circle cy="21" r="7"/>
      </g>}
      <rect width="500" height="287" filter={`url(#${id}grain)`} opacity=".19"/>
    </svg>
    <figcaption>{date}</figcaption>
  </figure>;
}
