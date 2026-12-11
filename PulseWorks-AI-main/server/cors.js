export const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173,https://pulsework-ai-six.vercel.app/")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
