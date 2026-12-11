
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      onwarn(warning, defaultHandler) {
        const isRemovedZodAnnotation =
          warning.code === "INVALID_ANNOTATION" &&
          /[\\/]node_modules[\\/]zod[\\/]/.test(warning.id ?? "") &&
          warning.message.includes(
            "contains an annotation that Rollup cannot interpret"
          );

        if (isRemovedZodAnnotation) return;
        defaultHandler(warning);
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/socket.io": {
        target: "http://localhost:3000",
        ws: true,
      },
    },
  },
});

