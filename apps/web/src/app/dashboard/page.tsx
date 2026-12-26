"use client";
import {useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import type {Ratings,Report} from "@after-you/contracts";
import "./report.css";

const ratio=(n:number,d:number)=>d?Math.round(100*n/d)+"%":"—";
const average=(n:number,d:number)=>d?(n/d).toFixed(1):"—";
const duration=(n:number|null)=>n===null?"—":Math.floor(n/60000)+"m "+String(Math.floor(n/1000)%60).padStart(2,"0")+"s";
const labels={runner:"Wet runner",duet:"The duet",portrait:"Last portrait"};

function Responses({title,r}:{title:string;r:Ratings}){
  const mean=(values:number[])=>average(values.reduce((sum,n,i)=>sum+n*(i+1),0),r.count);
  return <article><h3>{title} <em>{r.count}</em></h3>
    <p>Would play again <b>{ratio(r.yes,r.count)}</b></p>
    {(["enjoyment","difficulty"] as const).map(field=><div key={field} className="histogram">
      <p>{field==="enjoyment"?"Enjoyment":"Difficulty"} <b>{mean(r[field])} / 5</b></p>
      {r[field].map((n,i)=><div key={i}>{i+1}<meter min={0} max={Math.max(...r[field],1)} value={n}/>{n}</div>)}
    </div>)}
    <p>Favorite puzzle</p>
    <small>Runner {r.favorites[0]} · Duet {r.favorites[1]} · Portrait {r.favorites[2]}</small>
    <p>Performance</p>
    <small>Smooth {r.performance[0]} · Occasional pauses {r.performance[1]} · Frequent pauses {r.performance[2]}</small>
  </article>;
}
function Results({r}:{r:Report}){
  return <>
    <p className="label">{r.from.slice(0,10)} to {r.to.slice(0,10)} UTC · {r.untracked} sessions missing a start</p>
    <div className="totals">
      <article><span>Browser profiles</span><strong>{r.profiles}</strong><small>Estimated players</small></article>
      <article><span>Completion</span><strong>{ratio(r.completed,r.starts)}</strong><small>{r.completed} of {r.starts} starts</small></article>
      <article><span>Median play time</span><strong>{duration(r.medianMs)}</strong><small>Completed · Aim for 10–15 min</small></article>
      <article><span>Inactive</span><strong>{r.inactive}</strong><small>No activity for 24 hours</small></article>
    </div>
    <h2>Where they stopped</h2>
    <div className="ledger"><table><thead><tr>
      {["Puzzle","Reach","Solved","Mean attempts","Solved / open¹","Failed tests","Used hints","Tier 1 / 2","Stuck"].map(name=><th key={name}>{name}</th>)}
    </tr></thead><tbody>{r.puzzles.map(p=><tr key={p.station}>
      <th>{labels[p.station]}</th><td>{p.started} / {r.starts}</td>
      <td>{p.completed} / {p.started} <b>{ratio(p.completed,p.started)}</b></td>
      <td>{average(p.attempts,p.started)}</td>
      <td>{average(p.solvedAttempts,p.completed)} / {average(p.attempts-p.solvedAttempts,p.started-p.completed)}</td>
      <td>{p.failed}</td><td>{p.hinted} / {p.started}</td><td>{p.hints.join(" / ")}</td><td>{p.stuck}</td>
    </tr>)}</tbody></table></div>
    <small>¹ Mean attempts for solved and unfinished puzzles. Stuck means three failures and at least 90 active seconds.</small>
    <div className="pair">
      <article><h3>Mean active time</h3>
        {(["completed","restarted","inactive"] as const).map(k=><p key={k}>{k} ({r[k]}) <b>{duration(r.meanMs[k])}</b></p>)}
        <p>Still in progress <b>{r.ongoing}</b></p>
      </article>
      <article><h3>Last checkpoint before inactivity</h3>
        {Object.entries(r.abandoned).map(([name,n])=><p key={name}>{name}<b>{n}</b></p>)}
        {!r.inactive && <p>No inactive runs in this window.</p>}
      </article>
    </div>
    <h2>Letters from the landing</h2>
    <div className="pair"><Responses title="Linked feedback" r={r.linked}/><Responses title="Standalone feedback" r={r.standalone}/></div>
    <small>Runs are grouped by start date. Feedback is counted by submission date. Only consenting sessions contribute play data. Interrupted connections can leave gaps.</small>
  </>;
}

export default function Dashboard(){
  const [report,setReport]=useState<Report|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const token=useRef("");
  async function load(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    if(!token.current) token.current=String(form.get("token")??"").trim();
    const days=Number(form.get("days"));
    const query=days===30?"":"?from="+encodeURIComponent(new Date(Date.now()-days*86400000).toISOString());
    setBusy(true);setMessage("");
    try{
      const result=await fetch("/api/reports/summary"+query,{cache:"no-store",headers:{Authorization:"Bearer "+token.current}});
      if(!result.ok) throw Error(result.status===401||result.status===403?"Access denied. Check the operator token.":"The report is unavailable. Try again.");
      setReport(await result.json());
    }catch(err){
      setReport(null);token.current="";
      setMessage(err instanceof Error?err.message:"Unable to read report.");
    }finally{setBusy(false);}
  }
  return <main className="pilot">
    <header><Link href="/after-you">After You</Link><span>Chapter I &nbsp; / &nbsp; Private pilot</span></header>
    <div className={report?"":"locked"}>
      <span className="label">Field notes &nbsp; / &nbsp; 01</span>
      <h1>Pilot report</h1>
      <form onSubmit={load}>
        {!report && <label>Operator token<input name="token" type="password" required autoComplete="off"/></label>}
        <select name="days" aria-label="Reporting period" defaultValue="30">
          {[1,7,14,30].map(n=><option key={n} value={n}>Last {n} {n===1?"day":"days"}</option>)}
        </select>
        <button disabled={busy}>{busy?"Reading…":report?"Refresh":"View report"}</button>
        {report && <button type="button" disabled={busy} onClick={()=>{token.current="";setReport(null);}}>Lock</button>}
      </form>
      {message && <p role="alert">{message}</p>}
      {report?<Results r={report}/>:<small>Restricted to the pilot operator. The token stays in this tab until you lock or leave.</small>}
    </div>
  </main>;
}
