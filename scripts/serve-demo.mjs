import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const ROOT = resolve(process.cwd());
const ALLOWED = ["demo", "dist"].map((d) => resolve(ROOT, d));
const PORT = Number(process.env.PORT ?? 4176);
const HOST = "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

createServer(async (req, res) => {
  const pathname = (req.url ?? "/").split("?")[0] ?? "/";
  if (pathname === "/") {
    res.writeHead(302, { Location: "/demo/" });
    res.end();
    return;
  }
  let rel = decodeURIComponent(pathname).replace(/^\/+/, "");
  if (pathname.endsWith("/")) rel = `${rel}index.html`;
  const target = resolve(ROOT, rel);
  if (!ALLOWED.some((p) => target === p || target.startsWith(p + sep))) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const data = await readFile(target);
    res.writeHead(200, { "Content-Type": MIME[extname(target).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not Found");
  }
}).listen(PORT, HOST, () => {
  console.log(`field-gps-quality demo running at http://${HOST}:${PORT}/demo/`);
});
