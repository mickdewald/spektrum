import http from "node:http";
import { once } from "node:events";
import next from "next";

const hostname = "127.0.0.1";
const server = http.createServer();
server.listen(0, hostname);
await once(server, "listening");
const { port } = server.address();
const app = next({ dev: false, hostname, port });
await app.prepare();
server.on("request", app.getRequestHandler());
process.send(port);
process.on("disconnect", () => server.close(() => process.exit(0)));
