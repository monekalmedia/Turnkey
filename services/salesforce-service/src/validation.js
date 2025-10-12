const Joi = require('joi');

const connectionConfigSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  consumerKey: Joi.string().min(1).required(),
  consumerSecret: Joi.string().min(1).required(),
  instanceUrl: Joi.string().uri().optional(),
  sandbox: Joi.boolean().default(false)
});

const authCallbackSchema = Joi.object({
  code: Joi.string().required(),
  state: Joi.string().required(),
  connectionId: Joi.string().uuid().required()
});

const connectionUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional()
});

module.exports = {
  connectionConfigSchema,
  authCallbackSchema,
  connectionUpdateSchema
};
