import express,{type ErrorRequestHandler,type Request,type Response} from "express";
import {randomUUID,timingSafeEqual} from "node:crypto";
import {parse} from "cookie";
import {rateLimit} from "express-rate-limit";
import {registration,batch,receipt,range} from "@after-you/contracts";
import {retention,type Store} from "./db";
import {services,Problem,digest} from "./service";
import {report} from "./report";

export type Settings={origin:string;group:string;key?:string;limit?:number};
export function createApp(store:Store,settings:Settings){
  const app=express();
  app.disable("x-powered-by");
  app.set("etag",false);
  const service=services(store,settings.group);
  const secure=settings.origin.startsWith("https:");
  const name=secure?"__Host-ay":"ay_local";
  const cookie={secure,httpOnly:true,sameSite:"strict" as const,path:"/"};
  const token=(req:Request)=>parse(req.headers.cookie??"")[name];
  function fail(res:Response,status:number,error:string){
    return res.status(status).json({error,requestId:res.get("X-Request-ID")});
  }
  app.use((req,res,next)=>{
    res.set({"Cache-Control":"private, no-store","X-Request-ID":randomUUID(),"X-Content-Type-Options":"nosniff"});
    if(req.method!=="GET" && req.method!=="HEAD" && req.headers.origin!==settings.origin)
      return void fail(res,403,"origin_denied");
    next();
  });
  app.use(rateLimit({windowMs:60_000,limit:settings.limit??600,standardHeaders:"draft-7",legacyHeaders:false,
    validate:{xForwardedForHeader:false},handler:(_req,res)=>fail(res,429,"slow_down")}));
  const json=(limit:string)=>[
    ((req,res,next)=>{if(!req.is("application/json")) return void fail(res,415,"json_required");next();}) as express.RequestHandler,
    express.json({limit,inflate:false})
  ];
  app.get("/api/health",(_req,res)=>{res.json({ok:true});});
  app.post("/api/sessions",...json("2kb"),async(req,res)=>{
    const body=registration.safeParse(req.body);
    if(!body.success) throw new Problem(400,"invalid_session");
    const opened=await service.open(body.data,token(req));
    if(opened.credential) res.cookie(name,opened.credential,{...cookie,maxAge:retention});
    res.status(opened.status).json({sessionId:opened.sessionId});
  });
  app.delete("/api/sessions",async(req,res)=>{
    await service.revoke(token(req));
    res.clearCookie(name,cookie).status(204).end();
  });
  app.post("/api/analytics",...json("32kb"),async(req,res)=>{
    const body=batch.safeParse(req.body);
    if(!body.success) throw new Problem(400,"invalid_events");
    res.json(await service.ingest(body.data,token(req)));
  });
  app.post("/api/feedback",...json("4kb"),async(req,res)=>{
    const body=receipt.safeParse(req.body);
    if(!body.success) throw new Problem(400,"invalid_feedback");
    res.status(await service.submit(body.data,token(req))).json({submissionId:body.data.submissionId});
  });
  app.get("/api/reports/summary",async(req,res)=>{
    const bearer=req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    if(!bearer) throw new Problem(401,"operator_required");
    if(!settings.key || !timingSafeEqual(Buffer.from(digest(bearer)),Buffer.from(digest(settings.key))))
      throw new Problem(403,"operator_denied");
    const q=range.safeParse(req.query);
    if(!q.success) throw new Problem(400,"invalid_range");
    const now=new Date(),from=new Date(q.data.from??(+now-retention)),to=new Date(q.data.to??+now);
    if(+from<+now-retention || to>now || from>=to) throw new Problem(400,"invalid_range");
    res.json(await report(store,settings.group,from,to,now));
  });
  app.use((_req,res)=>{fail(res,404,"unknown_route");});
  const handler:ErrorRequestHandler=(err,_req,res,_next)=>{
    if(err instanceof Problem) fail(res,err.status,err.message);
    else if(err.status===413) fail(res,413,"too_large");
    else if(err.status===415) fail(res,415,"json_required");
    else if(err.status===400) fail(res,400,"invalid_json");
    else fail(res,503,"unavailable");
  };
  app.use(handler);
  return app;
}
