// Local room testing needs neither MongoDB nor the archived analytics service.
import express from "express";
import {attachRooms} from "./rooms";
const app=express();
app.get("/api/health",(_,res)=>{res.json({ok:true});});
const server=app.listen(Number(process.env.PORT||4000),"127.0.0.1");
const stop=attachRooms(server,process.env.WEB_ORIGIN||"http://127.0.0.1:3000");
server.on("listening",()=>console.log("Local multiplayer ready"));
process.once("SIGTERM",()=>{stop();server.close();});
process.once("SIGINT",()=>{stop();server.close();});
