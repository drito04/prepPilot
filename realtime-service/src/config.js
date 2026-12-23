export function loadConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET ?? "";
  if (Buffer.byteLength(jwtSecret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }
  return {
    port: Number(env.PORT ?? 4000),
    coreOrigin: env.CORE_SERVICE_ORIGIN?.trim() || 'http://localhost:8080',
    jwtSecret,
    clerkCoreOrigin: env.CLERK_ISSUER?.trim()
      ? (env.CORE_SERVICE_ORIGIN?.trim() || "http://localhost:8080") : undefined,
    redisUrl: env.REDIS_URL ?? "redis://localhost:6379",
    frontendOrigin: env.FRONTEND_ORIGIN ?? "http://localhost:5173",
  };
}
