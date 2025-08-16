// middleware/validation.js
// Middleware de validación de datos

const { body, param, query, validationResult } = require('express-validator');

// Middleware para manejar errores de validación
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Errores de validación',
      errors: errors.array()
    });
  }
  next();
};

// Validaciones para autenticación
const validateLogin = [
  body('emailOrUsername')
    .notEmpty()
    .withMessage('Email, teléfono o usuario es requerido')
    .trim(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('La contraseña debe tener al menos 6 caracteres'),
  handleValidationErrors
];

const validateRegister = [
  body('name')
    .isLength({ min: 2, max: 255 })
    .withMessage('El nombre debe tener entre 2 y 255 caracteres')
    .trim(),
  body('email')
    .isEmail()
    .withMessage('Debe ser un email válido')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('La contraseña debe tener al menos 8 caracteres')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('La contraseña debe contener al menos una minúscula, una mayúscula y un número'),
  body('phone')
    .optional()
    .isMobilePhone('es-PE')
    .withMessage('Debe ser un número de teléfono válido'),
  body('userType')
    .optional()
    .isIn(['customer', 'worker', 'admin'])
    .withMessage('Tipo de usuario inválido'),
  handleValidationErrors
];

// Validaciones para citas
const validateAppointment = [
  body('serviceId')
    .isUUID()
    .withMessage('ID de servicio inválido'),
  body('subServiceId')
    .isUUID()
    .withMessage('ID de subservicio inválido'),
  body('appointmentDate')
    .isISO8601()
    .withMessage('Fecha de cita inválida')
    .custom((value) => {
      const appointmentDate = new Date(value);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (appointmentDate < today) {
        throw new Error('La fecha de la cita no puede ser en el pasado');
      }
      return true;
    }),
  body('timeSlot')
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Formato de hora inválido (HH:MM)'),
  body('address')
    .isLength({ min: 10, max: 500 })
    .withMessage('La dirección debe tener entre 10 y 500 caracteres')
    .trim(),
  body('contactPhone')
    .optional()
    .isMobilePhone('es-PE')
    .withMessage('Número de contacto inválido'),
  body('notes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Las notas no pueden exceder 1000 caracteres')
    .trim(),
  handleValidationErrors
];

// Validaciones para actualización de citas
const validateAppointmentUpdate = [
  body('status')
    .optional()
    .isIn(['scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rescheduled'])
    .withMessage('Estado de cita inválido'),
  body('appointmentDate')
    .optional()
    .isISO8601()
    .withMessage('Fecha de cita inválida'),
  body('timeSlot')
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage('Formato de hora inválido (HH:MM)'),
  body('workerId')
    .optional()
    .isUUID()
    .withMessage('ID de trabajador inválido'),
  body('notes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Las notas no pueden exceder 1000 caracteres')
    .trim(),
  body('internalNotes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Las notas internas no pueden exceder 1000 caracteres')
    .trim(),
  handleValidationErrors
];

// Validaciones para usuarios
const validateUserUpdate = [
  body('name')
    .optional()
    .isLength({ min: 2, max: 255 })
    .withMessage('El nombre debe tener entre 2 y 255 caracteres')
    .trim(),
  body('email')
    .optional()
    .isEmail()
    .withMessage('Debe ser un email válido')
    .normalizeEmail(),
  body('phone')
    .optional()
    .isMobilePhone('es-PE')
    .withMessage('Debe ser un número de teléfono válido'),
  body('address')
    .optional()
    .isLength({ max: 500 })
    .withMessage('La dirección no puede exceder 500 caracteres')
    .trim(),
  handleValidationErrors
];

// Validaciones para parámetros de URL
const validateUUID = (paramName) => [
  param(paramName)
    .isUUID()
    .withMessage(`${paramName} debe ser un UUID válido`),
  handleValidationErrors
];

const validateAppointmentCode = [
  param('code')
    .matches(/^MCP-\d{8}-\d{4}$/)
    .withMessage('Código de cita inválido'),
  handleValidationErrors
];

// Validaciones para consultas
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('La página debe ser un número entero mayor a 0'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('El límite debe ser un número entre 1 y 100'),
  handleValidationErrors
];

const validateDateRange = [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Fecha de inicio inválida'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('Fecha de fin inválida')
    .custom((value, { req }) => {
      if (req.query.startDate && value) {
        const startDate = new Date(req.query.startDate);
        const endDate = new Date(value);
        if (endDate <= startDate) {
          throw new Error('La fecha de fin debe ser posterior a la fecha de inicio');
        }
      }
      return true;
    }),
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateLogin,
  validateRegister,
  validateAppointment,
  validateAppointmentUpdate,
  validateUserUpdate,
  validateUUID,
  validateAppointmentCode,
  validatePagination,
  validateDateRange
};