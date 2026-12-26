import {z} from "zod";

const version=z.literal(1);
const id=z.uuid();
const activeMs=z.int().min(0).max(86_400_000);
export const stations=["runner","duet","portrait"] as const;
export const milestones=["entrance","seated","answered","release","proof","complete"] as const;
const station=z.enum(stations);
const checkpoint=z.enum(milestones);
const attempt={station,attemptId:id};
const lastCheckpoint={lastCheckpoint:checkpoint};
const event=<T extends string,P extends z.ZodRawShape>(type:T,payload:P)=>
  z.strictObject({eventId:id,activeMs,type:z.literal(type),payload:z.strictObject(payload)});

export const metric=z.discriminatedUnion("type",[
  event("game_started",{quality:z.enum(["low","balanced","high"])}),
  event("game_paused",{reason:z.enum(["menu","blur","hidden","lockLost"])}),
  event("puzzle_started",{station}),
  event("puzzle_attempted",attempt),
  event("puzzle_completed",attempt),
  event("puzzle_failed",{...attempt,reason:z.enum(["blocked","phrase","framing"])}),
  event("hint_requested",{station,tier:z.union([z.literal(1),z.literal(2)])}),
  event("player_stuck",{station,failureCount:z.int().min(3).max(10000),interval:z.literal("90s+")}),
  event("checkpoint_reached",{checkpoint}),
  event("session_active",lastCheckpoint),
  event("player_restarted",lastCheckpoint),
  event("game_completed",{})
]);
export const registration=z.strictObject({
  version,runId:id,analyticsOptIn:z.literal(true),chapterRevision:z.literal("flat-1"),
  buildId:z.string().regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}$/)
});
export const batch=z.strictObject({version,sessionId:id,events:z.array(metric).min(1).max(20)});
const rating=z.int().min(1).max(5);
export const receipt=z.strictObject({
  version,submissionId:id,sessionId:id.optional(),enjoyment:rating,difficulty:rating,
  favoritePuzzle:station.optional(),wantsAnother:z.boolean(),performance:z.enum(["smooth","occasional","frequent"]),
  comments:z.string().trim().max(500).optional()
});
export const range=z.strictObject({from:z.iso.datetime().optional(),to:z.iso.datetime().optional()});
export type Metric=z.infer<typeof metric>;
export type Station=typeof stations[number];
export type Milestone=typeof milestones[number];
export type Submission=z.infer<typeof receipt>;
export type Registration=z.infer<typeof registration>;
export type Batch=z.infer<typeof batch>;
export type Ratings={
  count:number; enjoyment:number[]; difficulty:number[]; favorites:number[];
  yes:number; performance:number[];
};
export type Report={
  from:string; to:string; profiles:number; starts:number; untracked:number;
  completed:number; restarted:number; inactive:number; ongoing:number;
  abandoned:Record<string,number>; medianMs:number|null;
  meanMs:Record<"completed"|"restarted"|"inactive",number|null>;
  puzzles:Array<{station:Station; started:number; completed:number; attempts:number;
    solvedAttempts:number; failed:number; hinted:number; hints:[number,number]; stuck:number}>;
  linked:Ratings; standalone:Ratings;
};
