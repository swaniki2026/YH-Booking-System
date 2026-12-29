export type LogLevel = "info" | "warn" | "error";

export type MonitorEvent = {
  id: string;
  level: LogLevel;
  message: string;
  source: "server" | "client";
  path?: string;
  stack?: string;
  timestamp: string;
};

export type MonitorInput = {
  level: LogLevel;
  message: string;
  source: "server" | "client";
  path?: string;
  stack?: string;
};

const MAX_EVENTS = 200;
const MAX_MESSAGE_LENGTH = 500;
const MAX_PATH_LENGTH = 200;
const MAX_STACK_LENGTH = 3000;

const store = globalThis as typeof globalThis & { __yashHondaMonitorBuffer?: MonitorEvent[] };
const buffer = (store.__yashHondaMonitorBuffer ??= []);

let sequence = 0;

const SENSITIVE_VALUE = /((?:api[-_]?key|secret|token|password|passwd|pwd|authorization|cookie|session|credential|service[-_]?role|anon[-_]?key)[a-z0-9_-]*)\s*[:=]\s*["']?([^\s"',;}\]]+)/gi;
const AUTH_HEADER = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const QUERY_VALUE = /([?&][A-Za-z0-9_-]+=)[^&\s"']+/g;
const SECRET_ENV_KEYS = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "MONITOR_TOKEN",
  "DATABASE_URL",
  "POSTGRES_PASSWORD",
] as const;

function redactEnvValues(text: string): string {
  if (typeof process === "undefined") return text;
  let result = text;
  for (const key of SECRET_ENV_KEYS) {
    const value = process.env[key];
    if (value && value.length >= 8) result = result.split(value).join("[REDACTED]");
  }
  return result;
}

function sanitize(value: string | undefined, maxLength: number): string | undefined {
  if (!value) return undefined;
  const cleaned = redactEnvValues(
    value
      .replace(SENSITIVE_VALUE, "$1=[REDACTED]")
      .replace(AUTH_HEADER, "$1 [REDACTED]")
      .replace(JWT, "[REDACTED]")
      .replace(QUERY_VALUE, "$1[REDACTED]")
  );
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength)}...` : cleaned;
}

export function formatTimestamp(date: Date = new Date()): string {
  return date.toISOString();
}

export function formatLocalTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString("en-IN");
}

function nextId(): string {
  sequence += 1;
  return `${Date.now().toString(36)}-${sequence.toString(36)}`;
}

export function logEvent(input: MonitorInput): MonitorEvent {
  const event: MonitorEvent = {
    id: nextId(),
    level: input.level,
    message: sanitize(input.message, MAX_MESSAGE_LENGTH) || "No message",
    source: input.source,
    path: sanitize(input.path, MAX_PATH_LENGTH),
    stack: sanitize(input.stack, MAX_STACK_LENGTH),
    timestamp: formatTimestamp(),
  };

  buffer.push(event);
  if (buffer.length > MAX_EVENTS) buffer.splice(0, buffer.length - MAX_EVENTS);

  const line = `[${event.level.toUpperCase()}] ${event.timestamp} ${event.path ?? "-"} ${event.message}`;
  if (event.level === "error") console.error(line);
  else if (event.level === "warn") console.warn(line);
  else console.info(line);

  return event;
}

export function logServerError(error: unknown, context?: string): MonitorEvent {
  const err = error instanceof Error ? error : new Error(String(error));
  return logEvent({
    level: "error",
    message: context ? `${context}: ${err.message}` : err.message,
    source: "server",
    stack: err.stack,
  });
}

export function logInfo(message: string, path?: string): MonitorEvent {
  return logEvent({ level: "info", message, path, source: "server" });
}

export function logWarn(message: string, path?: string): MonitorEvent {
  return logEvent({ level: "warn", message, path, source: "server" });
}

export function getRecentEvents(limit = 50): MonitorEvent[] {
  const safeLimit = Math.min(Math.max(Math.floor(limit) || 0, 0), MAX_EVENTS);
  if (safeLimit === 0) return [];
  return buffer.slice(-safeLimit).reverse().map((event) => ({ ...event }));
}
