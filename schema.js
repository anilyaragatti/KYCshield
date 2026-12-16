const Joi = require('joi');

const contact = Joi.string().trim().max(254).required().custom((value, helpers) => {
  const email = Joi.string().email({ tlds: { allow: false } }).validate(value);
  const digits = value.replace(/[\s().-]/g, '').replace(/^\+/, '');
  const phone = /^\+?[\d\s().-]+$/.test(value) && /^\d{7,15}$/.test(digits);
  if (!email.error || phone) return value;
  return helpers.error('any.invalid');
}).messages({ 'any.invalid': 'Enter a valid email address or phone number.' });

const inviteSchema = Joi.object({ contact, customerName: Joi.string().trim().max(80).allow('').default('') });
const decisionSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required()
});
const roomIdParamsSchema = Joi.object({
  roomId: Joi.string().hex().length(12).required()
});
const feedbackSchema = Joi.object({
  verdict: Joi.string().valid('fraud', 'false_alarm').required(),
  note: Joi.string().trim().max(300).allow('').default('')
});

module.exports = { inviteSchema, decisionSchema, roomIdParamsSchema, feedbackSchema };
