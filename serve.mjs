import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8080);
const bindHost = process.env.HOST || "0.0.0.0";
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml; charset=utf-8",
  ".webp": "image/webp",
};

/** Resolves URL to a project-relative path safe for join() (no absolute segments, no ..). */
function requestToRelative(reqUrl) {
  try {
    let pathname = new URL(reqUrl || "/", "http://127.0.0.1").pathname.replace(/\\/g, "/");
    if (pathname === "/" || pathname === "") return "index.html";
    pathname = pathname.replace(/^\/+/u, "");
    if (!pathname || pathname.includes("..")) return null;
    return pathname;
  } catch {
    return null;
  }
}

async function readPublicFile(relPath) {
  const candidates = [join(scriptDir, relPath), join(scriptDir, "public", relPath)];
  for (const filePath of candidates) {
    try {
      const body = await readFile(filePath);
      return { body, filePath };
    } catch {
      /* try next */
    }
  }
  return null;
}

const server = createServer(async (req, res) => {
  const relPath = requestToRelative(req.url);
  if (!relPath) {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }
  const found = await readPublicFile(relPath);
  if (!found) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }
  const { body, filePath } = found;
  const ext = extname(filePath);
  const shouldBypassCache = ext === ".html" || ext === ".js" || ext === ".css";
  res.writeHead(200, {
    "content-type": mimeTypes[ext] ?? "application/octet-stream",
    "cache-control": shouldBypassCache ? "no-cache, no-store, must-revalidate" : "public, max-age=300",
  });
  res.end(body);
});

server.listen(port, bindHost, () => {
  console.log("");
  console.log("Neon Runner — static server running.");
  console.log(`  Serving from: ${scriptDir}`);
  console.log("  Use http (not https) in your browser:");
  console.log(`    http://127.0.0.1:${port}/`);
  console.log(`    http://localhost:${port}/`);
  console.log("");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${port} is already in use. Run with another port:\n` +
        `  PowerShell:  $env:PORT=8081; node serve.mjs\n` +
        `  cmd:         set PORT=8081 && node serve.mjs`
    );
  } else {
    console.error("Server failed to start:", error.message);
  }
});