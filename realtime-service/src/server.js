import http from "node:http";
import Redis from "ioredis";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { createSocketServer } from "./socket.js";
import pg from 'pg';
import { createAdapter } from '@socket.io/redis-adapter';
import { InterviewStore } from './interviews/store.js';
import { InterviewMedia } from './interviews/media.js';
import { InterviewService } from './interviews/service.js';
import { InvitationMailer } from './interviews/invitations.js';
import { interviewRouter, interviewSockets, reconcile } from './interviews/transport.js';

const config = loadConfig();

const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2 });
redis.on("error", (err) => console.error("Redis error:", err.message));

const pool = new pg.Pool({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  max: 10, connectionTimeoutMillis: 5000, statement_timeout: 15000 });
const interviews = new InterviewService(new InterviewStore(pool), new InterviewMedia(), config.coreOrigin);
const invitationMailer = new InvitationMailer(pool);
let mailing = false;
const mailTimer = setInterval(async () => {
  if (mailing) return;
  mailing = true;
  try { await invitationMailer.deliver(); }
  catch { console.error('Interview invitation queue unavailable'); }
  finally { mailing = false; }
}, 5000);
let notify = () => {};
const httpServer = http.createServer(createApp({ config, redis,
  interviews: interviewRouter(interviews, config, id => notify(id), redis) }));
const io = createSocketServer(httpServer, config);
const subscriber = redis.duplicate();
io.adapter(createAdapter(redis, subscriber));
notify = interviewSockets(io, interviews, config, redis);
let reconciling = false;
const reconciliation = setInterval(async () => {
  if (reconciling) return;
  reconciling = true;
  try { await reconcile(interviews, notify); }
  catch { console.error('Interview media reconciliation failed; check LiveKit and database availability'); }
  finally { reconciling = false; }
}, 5000);

httpServer.listen(config.port, () => {
  console.log(`realtime-service listening on port ${config.port}`);
});

function shutdown(signal) {
  clearInterval(mailTimer);
  clearInterval(reconciliation);
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 5000).unref();
  io.close(() => Promise.allSettled([redis.quit(), subscriber.quit(), pool.end()]).finally(() => process.exit(0)));
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
