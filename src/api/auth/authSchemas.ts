import Joi from "joi";

export const registerSchema = Joi.object({
  // Any domain is accepted, including reserved test domains such as .test.
  email: Joi.string().trim().email({ tlds: { allow: false } }).max(254).required(),
  displayName: Joi.string().trim().min(1).max(100).required(),
  // bcrypt only uses the first 72 bytes of a password.
  password: Joi.string().min(8).max(72).required(),
});

export const loginSchema = Joi.object({
  email: Joi.string().trim().required(),
  password: Joi.string().required(),
});
