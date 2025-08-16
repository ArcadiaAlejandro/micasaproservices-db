// middleware/auth.js
// Middleware de autenticación y autorización

const jwt = require('jsonwebtoken');
const { executeQuery } = require('../config/database');

// Middleware para verificar token JWT
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Token de acceso requerido'
      });
    }

    // Verificar el token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Buscar el usuario en la base de datos
    const users = await executeQuery(
      'SELECT id, name, email, username, user_type, is_active FROM users WHERE id = ? AND is_active = TRUE',
      [decoded.userId]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Usuario no encontrado o inactivo'
      });
    }

    // Agregar usuario a la request
    req.user = users[0];
    next();
  } catch (error) {
    console.error('Error en autenticación:', error);
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expirado'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token inválido'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Error en la autenticación'
    });
  }
};

// Middleware para verificar roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado'
      });
    }

    if (!roles.includes(req.user.user_type)) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para acceder a este recurso'
      });
    }

    next();
  };
};

// Middleware específico para administradores
const requireAdmin = authorize('admin');

// Middleware específico para trabajadores y administradores
const requireWorkerOrAdmin = authorize('worker', 'admin');

// Middleware para verificar que el usuario puede acceder a sus propios datos
const requireOwnershipOrAdmin = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const currentUser = req.user;

    // Los admins pueden acceder a cualquier dato
    if (currentUser.user_type === 'admin') {
      return next();
    }

    // Los usuarios solo pueden acceder a sus propios datos
    if (currentUser.id === userId) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: 'No tienes permisos para acceder a estos datos'
    });
  } catch (error) {
    console.error('Error en verificación de propiedad:', error);
    return res.status(500).json({
      success: false,
      message: 'Error en la verificación de permisos'
    });
  }
};

module.exports = {
  authenticateToken,
  authorize,
  requireAdmin,
  requireWorkerOrAdmin,
  requireOwnershipOrAdmin
};