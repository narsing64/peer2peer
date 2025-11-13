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
    startMonth: Joi.alternatives().try(
      Joi.date(),
      Joi.string().isoDate(),
      Joi.string().pattern(/^\d{4}-\d{2}$/) // Accept YYYY-MM format from month input
    ).required(),
    paymentWindowEndDay: Joi.number().integer().min(1).max(31).required(),
    penaltyRules: Joi.number().integer().min(0).required(),
    turnOrderPolicy: Joi.string().valid('fixed', 'randomized', 'admin_approval').required(),
    turnOrder: Joi.array().items(Joi.string()).optional()
  }),

  joinGroup: Joi.object({
    fullName: Joi.string().required().min(2).max(100),
    contact: Joi.string().allow('').optional(),
    preferredPayoutAccount: Joi.string().required(),
    emergencyContact: Joi.string().allow('').optional()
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
      const errors = error.details.map(detail => {
        // Make error messages more user-friendly
        let message = detail.message;
        // Replace field names with more readable labels
        message = message.replace(/\"groupName\"/g, 'Group name');
        message = message.replace(/\"currency\"/g, 'Currency');
        message = message.replace(/\"members\"/g, 'Members');
        message = message.replace(/\"monthlyContribution\"/g, 'Monthly contribution');
        message = message.replace(/\"groupSize\"/g, 'Group size');
        message = message.replace(/\"startMonth\"/g, 'Start month');
        message = message.replace(/\"paymentWindowEndDay\"/g, 'Payment window end day');
        message = message.replace(/\"penaltyRules\"/g, 'Penalty rules');
        message = message.replace(/\"turnOrderPolicy\"/g, 'Turn order policy');
        return message;
      });
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors
      });
    }

    next();
  };
};