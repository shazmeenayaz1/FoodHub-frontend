const path = require("node:path");
const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const windows = process.platform === "win32";
const missingWindowsDll = windows && process.env.SystemRoot &&
  !existsSync(path.join(process.env.SystemRoot, "System32", "version.dll"));
const web = args.includes("--web");
const defaultStart = args.length === 0 || (web && args.length === 1);
const defaultUrl = "http://localhost:8081";

async function projectIsRunning() {
  try {
    const response = await fetch("http://127.0.0.1:8081/status", {
      signal: AbortSignal.timeout(1500),
    });
    const header = response.headers.get("x-react-native-project-root");
    if (!response.ok || !header) return false;
    const serverRoot = path.normalize(decodeURIComponent(header)).toLowerCase();
    return serverRoot === root.toLowerCase() && (await response.text()).trim() === "packager-status:running";
  } catch {
    return false;
  }
}

async function start() {
  if (windows && defaultStart && await projectIsRunning()) {
    console.log(`FoodHub is already running at ${defaultUrl}`);
    return;
  }

  const env = { ...process.env };
  if (missingWindowsDll) {
    // Avoid the standalone debugger installer on Windows when its system DLL is missing.
    env.EXPO_UNSTABLE_HEADLESS = "1";
    env.BROWSER = "none";
    if (web) console.log("Open the local web URL printed by Expo in your browser.");
  }

  const expoPackage = require.resolve("expo/package.json", { paths: [root] });
  const cli = path.join(path.dirname(expoPackage), "bin", "cli");
  const child = spawn(process.execPath, [cli, "start", ...args], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  child.once("error", (error) => {
    console.error(`Could not start Expo: ${error.message}`);
    process.exitCode = 1;
  });
  child.once("exit", (code) => {
    process.exitCode = code ?? 0;
  });
}

void start();
