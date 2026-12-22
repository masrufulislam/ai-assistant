const http = require("node:http");
const fs = require("node:fs");
const chat = require("./api/chat.js");
const assets = {
  "index.html": "text/html",
  "style.css": "text/css",
  "mark.svg": "image/svg+xml",
  "engine.js": "text/javascript",
  "app.js": "text/javascript",
  "vendor/marked.umd.js": "text/javascript",
  "vendor/purify.min.js": "text/javascript",
};
http
  .createServer(async (req, res) => {
    try {
      if (req.url === "/api/chat") {
        if (req.method === "POST") {
          let body = "";
          req.setEncoding("utf8");
          for await (const part of req) {
            body += part;
            if (body.length > 100000) {
              res.writeHead(413);
              return res.end();
            }
          }
          req.body = JSON.parse(body);
        }
        return await chat(req, res);
      }
      const path = req.url === "/" ? "index.html" : req.url.slice(1);
      if (!Object.hasOwn(assets, path)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader("Content-Type", assets[path] + "; charset=utf-8");
      res.end(fs.readFileSync(__dirname + "/" + path));
    } catch {
      res.writeHead(400);
      res.end();
    }
  })
  .listen(8787, "127.0.0.1", () => console.log("Akhi · http://127.0.0.1:8787"));
