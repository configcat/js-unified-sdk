import * as fs from "fs";
import * as http from "http";
import * as path from "path";
import * as url from "url";

const rootDir = path.resolve(process.argv[2] || ".");
const port = process.argv[3] || 3000;

const map = {
  ".ico": "image/x-icon",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".doc": "application/msword"
};

http.createServer(function (req, res) {
  console.log(`${req.method} ${req.url}`);

  const parsedUrl = url.parse(req.url);
  let filePath = path.resolve(path.join(rootDir, parsedUrl.pathname));

  let exists = fs.existsSync(filePath);
  if (exists && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
    exists = fs.existsSync(filePath);
  }

  if (
    !exists
    || !filePath.startsWith(rootDir)
    || filePath.length !== rootDir.length && !filePath.startsWith(path.sep, rootDir.length)
  ) {
    res.statusCode = 404;
    res.end(`File "${parsedUrl.pathname}" not found!`);
    return;
  }

  const ext = path.parse(filePath).ext;

  fs.readFile(filePath, function(err, data) {
    if (err) {
      res.statusCode = 500;
      res.end(`Error getting the file: ${err}.`);
    } else {
      res.setHeader("Content-type", map[ext] || "text/plain" );
      res.end(data);
    }
  });
}).listen(parseInt(port));

console.log(`Server listening at http://localhost:${port}...`);
