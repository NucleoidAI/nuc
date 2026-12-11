import type nucConfig from "../config";
import { event } from "@canmingir/link-express/event/client";
import models from "./models";

type Config = Pick<typeof nucConfig, "metrics">;

async function start({ metrics }: Config) {
  await models.init();

  if (metrics.enabled) {
    event.startPushgateway({
      url: metrics.url,
      jobName: metrics.pushGatewayNodeEvents.jobName,
      instance: metrics.pushGatewayNodeEvents.instance,
      interval: metrics.interval,
    });
  }
}

export type { Config };
export default start;
