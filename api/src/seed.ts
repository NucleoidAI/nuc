import * as link from "@canmingir/link-express/link";
import fs from "fs";
import path from "path";

const directory = path.join(__dirname, "seeds");
const internalModels = ["Organization", "Project", "Permission", "Settings"];

const seed: link.LayerDefinition = {
  name: "nuc-seed",
  setup(ctx) {
    const models = new Set([
      ...internalModels,
      ...fs
        .readdirSync(path.join(__dirname, "models"))
        .map((file) => path.parse(file).name),
    ]);

    const names = fs
      .readdirSync(directory)
      .filter((file) => file.endsWith(".json"))
      .map((file) => path.basename(file, ".json"))
      .filter((name) => models.has(name));

    for (const model of names) {
      const { sequence = 0, seed: rows } = JSON.parse(
        fs.readFileSync(path.join(directory, `${model}.json`), "utf8")
      );

      ctx.contribute(link.points.seeds, { model, sequence, seed: rows });
    }
  },
};

export default seed;
