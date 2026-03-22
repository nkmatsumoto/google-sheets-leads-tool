function write(level, message, enabled = true) {
  if (!enabled) {
    return;
  }

  process.stderr.write(`[${level}] ${message}\n`);
}

export function createLogger({ debug = false } = {}) {
  return {
    debug(message) {
      write("debug", message, debug);
    },
    info(message) {
      write("info", message, true);
    },
    warn(message) {
      write("warn", message, true);
    },
    error(message) {
      write("error", message, true);
    }
  };
}
