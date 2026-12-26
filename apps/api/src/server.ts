import {start} from "./listen";
import {databaseUri} from "./config";
try {await start(databaseUri());}
catch {console.error("API unavailable. Check apps/api/.env, indexes and port. Run npm run db:check.");process.exitCode=1;}
