import { defineConfig } from "vite";
import type { PluginOption } from "vite";
import react from "@vitejs/plugin-react";
import { keshikiEngine } from "keshiki-engine/vite";

// The library is typed against its own copy of Vite, too deep a type to compare with this one.
const library = keshikiEngine() as PluginOption;

export default defineConfig(({ mode }) => ({
  worker: { format: "es" },
  build: { license: { fileName: "licenses.txt" } },
  plugins: [react(), library, {
    name: "pages-without-local-chat",
    generateBundle(_options, bundle) {
      if (mode === "desktop") return;
      for (const output of Object.values(bundle)) {
        if (/LocalChat|local-chat/.test(output.fileName) || (output.type === "chunk" && output.code.includes("/api/chat")))
          this.error(`Pages 构建包含本地聊天模块：${output.fileName}`);
      }
    },
  }],
}));
