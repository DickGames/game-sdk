import { watch } from "node:fs";
import { join, sep } from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "vite";
import { buildGames, clearSDKCache } from "./build.mjs";
import { getGames, platform } from "./workspace.mjs";

export async function dev(ws, game, target, port) {
  ws = { ...ws, out: await mkdtemp(join(tmpdir(), "dg-dev-")) };
  let games = await getGames(ws);
  await buildGames(ws, games, [game], target);
  const root = join(ws.out, game.slug, target);
  const server = await createServer({
    configFile: false,
    root,
    appType: "mpa",
    server: { host: "127.0.0.1", port, strictPort: !!port, watch: null },
    clearScreen: false,
  });
  let timer,
    running = false,
    dirty = false;
  async function rebuild() {
    if (running) {
      dirty = true;
      return;
    }
    running = true;
    try {
      clearSDKCache();
      games = await getGames(ws);
      const current = games.find((g) => g.slug === game.slug);
      if (!current) throw new Error("Game removed from workspace");
      await buildGames(ws, games, [current], target);
      server.environments.client.moduleGraph.invalidateAll();
      server.ws.send({ type: "full-reload" });
    } catch (e) {
      console.error(e.message);
    } finally {
      running = false;
      if (dirty) {
        dirty = false;
        void rebuild();
      }
    }
  }
  const paths = new Set([game.folder, game.src, join(platform, "sdk")]);
  const watchers = [...paths].map((path) =>
    watch(path, { recursive: true }, (_, name) => {
      const parts = name?.split(sep) ?? [];
      if (
        parts.some(
          (p) =>
            p.startsWith(".") ||
            ["node_modules", "out", "generated"].includes(p),
        ) ||
        name?.startsWith("public/games/")
      )
        return;
      clearTimeout(timer);
      timer = setTimeout(rebuild, 180);
    }),
  );
  const close = async () => {
    for (const w of watchers) w.close();
    clearTimeout(timer);
    await server.close();
    await rm(ws.out, { recursive: true, force: true });
  };
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
  try {
    await server.listen();
    server.printUrls();
  } catch (error) {
    await close();
    throw error;
  }
}
