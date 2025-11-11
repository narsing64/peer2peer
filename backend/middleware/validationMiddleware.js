// backend/middleware/validationMiddleware.js
const Joi = require('joi');

// Validation schemas
const schemas = {
  signup: Joi.object({
    fullName: Joi.string().required().min(2).max(100),
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^\d{10}$/).required(),
    password: Joi.string().min(6).required()
  }),

  signin: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),

  createGroup: Joi.object({
    groupName: Joi.string().required().min(2).max(100),
    currency: Joi.string().valid('Rs.', '$', '€').required(),
    members: Joi.array().items(Joi.string().email()).min(1).required(),
    monthlyContribution: Joi.number().integer().min(1).required(),
    groupSize: Joi.number().integer().min(2).required(),
    startMonth: Joi.date().required(),
    paymentWindowEndDay: Joi.number().integer().min(1).max(31).required(),
    penaltyRules: Joi.number().integer().min(0).required(),
    turnOrderPolicy: Joi.string().valid('fixed', 'randomized', 'admin_approval').required()
  }),

  joinGroup: Joi.object({
    fullName: Joi.string().required().min(2).max(100),
    contact: Joi.string().pattern(/^\d{10}$/).required(),
    preferredPayoutAccount: Joi.string().required(),
    emergencyContact: Joi.string().pattern(/^\d{10}$/).required()
  }),

  submitPayment: Joi.object({
    groupId: Joi.string().required(),
    cycleMonth: Joi.number().integer().min(0).required(),
    amount: Joi.number().min(1).required()
  }),

  fileDispute: Joi.object({
    groupId: Joi.string().required(),
    cycleMonth: Joi.number().integer().min(0).required(),
    disputeType: Joi.string().valid('turn_transfer', 'payment_discrepancy', 'payout_issue', 'other').required(),
    description: Joi.string().required().min(10)
  })
};

// Middleware to validate request body
exports.validate = (schemaName) => {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    
    if (!schema) {
      return res.status(500).json({
        success: false,
        message: 'Validation schema not found'
      });
    }

    const { error } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => detail.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors
      });
    }

    next();
  };
};