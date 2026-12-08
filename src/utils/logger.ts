const fmt = (level: string, args: unknown[]) => [`[${new Date().toISOString()}] [${level}]`, ...args];

const logger = {
  info: (...args: unknown[]) => console.log(...fmt("info", args)),
  warn: (...args: unknown[]) => console.warn(...fmt("warn", args)),
  error: (...args: unknown[]) => console.error(...fmt("error", args)),
  debug: (...args: unknown[]) => {
    if (process.env.NODE_ENV !== "production") console.debug(...fmt("debug", args));
  },
};

export default logger;
