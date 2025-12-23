import winston from "winston";

// Error sources for tracking
export const ErrorSource = {
  TELEGRAM: "TELEGRAM",
  DEXSCREENER: "DEXSCREENER",
  PAYMENT: "PAYMENT",
  VALIDATION: "VALIDATION",
  NOTIFICATION: "NOTIFICATION",
  UNKNOWN: "UNKNOWN",
};

// Custom error class
export class AppError extends Error {
  constructor(message, source = ErrorSource.UNKNOWN, originalError = null) {
    super(message);
    this.name = "AppError";
    this.source = source;
    this.originalError = originalError;
    this.timestamp = new Date().toISOString();

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }
}

// Logger
const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: "logs/error.log",
      level: "error",
    }),
    new winston.transports.File({
      filename: "logs/combined.log",
    }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }),
  ],
});

// Error handler
export const errorHandler = {
  logError: (error, context = {}) => {
    const errorData = {
      error: error.message,
      source: error.source || ErrorSource.UNKNOWN,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      context,
    };

    logger.error(errorData);

    // Send to admin if it's a critical error
    if (
      error.source === ErrorSource.PAYMENT ||
      error.source === ErrorSource.NOTIFICATION
    ) {
      sendErrorToAdmin(errorData);
    }

    return errorData;
  },

  handleTelegramError: (error, bot, chatId) => {
    const errorData = logError(error, { chatId });

    // Send user-friendly message
    bot
      .sendMessage(
        chatId,
        `❌ **System Error**\n\n` +
          `Our team has been notified. Please try again later.\n` +
          `Error Reference: \`${errorData.timestamp}\``,
        { parse_mode: "Markdown" }
      )
      .catch((err) => {
        logger.error("Failed to send error message:", err);
      });
  },
};

// Send error to admin
async function sendErrorToAdmin(errorData) {
  console.error("[CRITICAL ERROR TO ADMIN]", errorData);
  // This will be integrated with admin notification service
}

export default logger;
