// validation/availabilityValidation.js
const Joi = require('joi');

const avaibilityvalidation = Joi.object({
  day: Joi.string()
    .valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
    .required(),

  location: Joi.string().min(2).max(100).required(),

  sessions: Joi.alternatives().try(
    Joi.array().items(
      Joi.object({
        tag: Joi.string()
          .valid('Morning', 'Afternoon', 'Evening', 'Midnight')
          .required(),
        times: Joi.array()
          .items(Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/))
          .min(1)
          .required()
      })
    ),
    Joi.string() // in case the `textarea` gives raw string input (to parse later)
  ).required()
});

module.exports = { avaibilityvalidation };
