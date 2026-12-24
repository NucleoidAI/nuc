import { isReservedProcessKey, scopedKeyOf } from "../lib/environments";
import { z } from "zod";

const variable = z.object({
  key: z
    .string()
    .min(1)
    .max(128)
    .regex(
      /^[A-Za-z_][A-Za-z0-9_]*$/,
      "key must start with a letter or underscore and contain only letters, digits and underscores"
    )
    .refine(
      (key) => !isReservedProcessKey(key),
      "key is reserved for the system and can't be used"
    ),
  value: z.string().max(10_000).nullish(),
  secret: z.boolean().optional(),
  serverId: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .nullish(),
});

const variables = z
  .array(variable)
  .max(200)
  .refine(
    (items) => new Set(items.map(scopedKeyOf)).size === items.length,
    "variable keys must be unique within an MCP server"
  );

const name = z.string().trim().min(1).max(64);

const Environment = {
  create: z.object({
    name,
    variables: variables.optional(),
  }),
  update: z.object({
    name: name.optional(),
    variables: variables.optional(),
  }),
};

export default Environment;
