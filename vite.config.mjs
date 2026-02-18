import { defineConfig } from "vite";
import { spawnSync } from "node:child_process";
import jahia from "@jahia/vite-plugin";
import jahiaFederationPlugin from "@jahia/vite-federation-plugin";

export default defineConfig(({ mode }) => {
  const isUiMode = mode === "ui";

  if (isUiMode) {
    return {
      build: {
        outDir: "javascript/apps",
      },
      plugins: [
        jahiaFederationPlugin({
          exposes: {
            "./init": "./src/init.tsx",
          },
          remotes: {
            "@jahia/jcontent": "window:appShell.remotes.jcontent",
          },
        }),
      ],
      ssr: {
        external: ["@jahia/ui-extender"],
        noExternal: [
          "react",
          "react-dom",
          "@mui/material",
          "@mui/icons-material",
          "@emotion/react",
          "@emotion/styled",
        ],
      },
    };
  }

  return {
    plugins: [
      jahia({
        inputDir: "src",
        outputDir: "dist",
        assetsDir: "assets",
        client: {
          inputGlob: "**/*.client.{jsx,tsx}",
          outputDir: "client",
        },
        server: {
          inputGlob: "**/*.server.{jsx,tsx}",
          outputFile: "server/index.js",
        },
        watchCallback() {
          spawnSync("yarn", ["watch:callback"], { stdio: "inherit" });
        },
      }),
    ],
    ssr: {
      external: ["@jahia/javascript-modules-library"],
      noExternal: ["react", "react-dom", "react-i18next", "i18next"],
    },
  };
});
