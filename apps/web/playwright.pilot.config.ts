import {defineConfig} from "@playwright/test";
import base from "./playwright.config";
const origin="http://127.0.0.1:3188";

export default defineConfig({
  ...base,testDir:"tests/pilot",timeout:90000,
  use:{...base.use,baseURL:origin},
  webServer:[
    {command:"npm run start -- --hostname 127.0.0.1 --port 3188",url:origin,reuseExistingServer:false},
    {command:"npm run local --workspace @after-you/api",url:"http://127.0.0.1:4000/api/health",
      env:{PORT:"4000",WEB_ORIGIN:origin,REPORT_TOKEN:"isolated-local-test-operator-token-only",PILOT_GROUP:"development"},
      reuseExistingServer:false,timeout:120000}
  ]
});
