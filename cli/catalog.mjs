// Produce the API release catalog in the same order as the portal's game manifests.
import { catalog, getGames, getWorkspace, json } from "./workspace.mjs";

const games = await getGames(await getWorkspace());
process.stdout.write(json(catalog(games)));
