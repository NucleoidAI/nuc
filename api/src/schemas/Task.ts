import Joi from "joi";

const Task = {
  list: Joi.object({
    status: Joi.string().valid("IN_PROGRESS", "COMPLETED", "FAILED").optional(),
    effectiveStatus: Joi.string()
      .valid("IN_PROGRESS", "COMPLETED", "FAILED", "AWAITING")
      .optional(),
    from: Joi.string().isoDate().optional(),
    to: Joi.string().isoDate().optional(),
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).optional(),
  }),
  agentParams: Joi.object({
    agentId: Joi.string()
      .guid({ version: ["uuidv4"] })
      .required(),
  }),
};

export default Task;
