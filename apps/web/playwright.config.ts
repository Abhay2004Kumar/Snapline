import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3188);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir:"tests/e2e",
  timeout:60000,
  workers:1,
  expect:{timeout:20000},
  use:{baseURL,viewport:{width:1366,height:768},screenshot:"only-on-failure"},
  projects:[
    {name:"chrome",use:{browserName:"chromium",channel:"chrome"}},
    {name:"firefox",use:{browserName:"firefox"}},
  ],
  webServer:[{
    command:`npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url:baseURL,
    reuseExistingServer:false,
    timeout:90000,
  },{
    command:"npm run rooms --workspace apps/api",
    cwd:"../..",
    env:{WEB_ORIGIN:baseURL,PORT:"4000"},
    url:"http://127.0.0.1:4000/api/health",
    reuseExistingServer:false,
    timeout:30000,
  }]
});
