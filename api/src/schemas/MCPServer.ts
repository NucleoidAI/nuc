import Joi from "joi";

const uuid = Joi.string().guid({ version: ["uuidv4"] });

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
  }),

  update: Joi.object({
    description: Joi.string().allow("", null).optional(),
    icon: Joi.string().allow("", null).optional(),
  }).or("description", "icon"),
};

export default MCPServer;
