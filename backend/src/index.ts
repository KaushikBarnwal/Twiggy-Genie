import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";

const env = getEnv();
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Twiggy Genie API running at http://localhost:${env.PORT}`);
  console.log(`Twiggy MCP Server mounted at http://localhost:${env.PORT}/mcp`);
});
