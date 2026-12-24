import Joi from "joi";
import { isReservedProcessKey } from "../lib/environments";

const uuid = Joi.string().guid({ version: ["uuidv4"] });

const environmentVariables = Joi.array()
  .items(
    Joi.object({
      name: Joi.string()
        .max(128)
        .pattern(/^[A-Za-z_][A-Za-z0-9_]*$/)
        .custom((value: string, helpers) =>
          isReservedProcessKey(value) ? helpers.error("any.invalid") : value
        )
        .required(),
      description: Joi.string().allow("").optional(),
      isRequired: Joi.boolean().optional(),
      isSecret: Joi.boolean().optional(),
      default: Joi.string().allow("").max(10_000).optional(),
    }).options({ stripUnknown: true })
  )
  .max(200)
  .unique("name");

const MCPServer = {
  create: Joi.object({
    id: Joi.string()
      .min(1)
      .max(255)
      .pattern(/^[a-zA-Z0-9_-]+$/)
      .required(),
    mcpProviderId: uuid.required(),
    description: Joi.string().allow("", null).optional(),
    icon: Joi.string().allow("", null).optional(),
    environmentVariables: environmentVariables.optional(),
  }),

  update: Joi.object({
    description: Joi.string().allow("", null).optional(),
    icon: Joi.string().allow("", null).optional(),
    environmentVariables: environmentVariables.optional(),
  }).or("description", "icon", "environmentVariables"),
};

export default MCPServer;
