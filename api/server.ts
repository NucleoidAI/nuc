import "./src/instrumentation";

import * as link from "@canmingir/link-express/link";
import config from "./config";
import demo from "./src/demo";
import dotenv from "dotenv";
import nuc from "./src/layer";
import platform from "@canmingir/link-express";

dotenv.config();

process.on("uncaughtException", (err) => {
  platform.logger.error({
    message: "Uncaught Exception",
    error_message: err.message,
    error_stack: err.stack,
  });
});

process.on("unhandledRejection", (reason, promise) => {
  platform.logger.error("==========================================");
  platform.logger.error(reason);
  platform.logger.error(promise);
  if (reason instanceof Error) {
    platform.logger.error(reason.stack);
  }
  platform.logger.error("==========================================");
});

link
  .init(config)
  .then((app) => app.use(nuc(config)))
  .then((app) => app.use(demo))
  .then(link.run)
  .catch((error) => {
    platform.logger.error(error);
    process.exit(1);
  });
