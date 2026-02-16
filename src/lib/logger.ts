type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

function getMinLevel(): LogLevel {
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

function isServer(): boolean {
  return typeof window === "undefined";
}

function shouldLog(level: LogLevel): boolean {
  if (!isServer()) return level === "error";
  return LEVEL_ORDER[level] >= LEVEL_ORDER[getMinLevel()];
}

function emit(
  level: LogLevel,
  context: string,
  message: string,
  data?: Record<string, unknown>
) {
  if (!shouldLog(level)) return;

  const entry = {
    timestamp: new Date().toISOString(),
    level,
    context,
    message,
    ...data,
  };

  const method = level === "error" ? "error" : level === "warn" ? "warn" : "log";
  console[method](JSON.stringify(entry));
}

export interface Logger {
  debug: (message: string, data?: Record<string, unknown>) => void;
  info: (message: string, data?: Record<string, unknown>) => void;
  warn: (message: string, data?: Record<string, unknown>) => void;
  error: (message: string, data?: Record<string, unknown>) => void;
  time: <T>(label: string, fn: () => Promise<T>) => Promise<T>;
}

export function createLogger(context: string): Logger {
  return {
    debug: (message, data) => emit("debug", context, message, data),
    info: (message, data) => emit("info", context, message, data),
    warn: (message, data) => emit("warn", context, message, data),
    error: (message, data) => emit("error", context, message, data),
    async time<T>(label: string, fn: () => Promise<T>): Promise<T> {
      const start = performance.now();
      try {
        const result = await fn();
        const durationMs = Math.round(performance.now() - start);
        emit("info", context, `${label} completed`, { durationMs });
        return result;
      } catch (err) {
        const durationMs = Math.round(performance.now() - start);
        emit("error", context, `${label} failed`, {
          durationMs,
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }
    },
  };
}
