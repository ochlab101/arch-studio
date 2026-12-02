import { defineConfig } from "vite";

const maxJavaScriptBytes = 2 * 1024 * 1024;

function javascriptSizeLimit() {
  return {
    name: "javascript-size-limit",
    generateBundle(_options, bundle) {
      for (const artifact of Object.values(bundle)) {
        if (artifact.type !== "chunk") continue;
        const bytes = Buffer.byteLength(artifact.code);
        if (bytes > maxJavaScriptBytes) {
          this.error(
            `${artifact.fileName} is ${bytes} bytes; JavaScript modules must stay below 2 MiB.`,
          );
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [javascriptSizeLimit()],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1900,
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id))
            return "react-vendor";
          if (id.includes("/node_modules/@xyflow/")) return "diagram-vendor";
        },
      },
    },
  },
});
