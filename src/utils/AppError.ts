class AppError extends Error {
  readonly statusCode: number;
  readonly status: number;

  constructor(statusCode: number, message?: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.status = statusCode;
  }
}

export default AppError;
