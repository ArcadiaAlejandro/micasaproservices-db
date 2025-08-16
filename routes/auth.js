// routes/auth.js
// Rutas de autenticación

const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { executeQuery } = require('../config/database');
const { validateLogin, validateRegister } = require('../middleware/validation');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/register - Registro de usuario
router.post('/register', validateRegister, async (req, res) => {
  try {
    const { name, email, password, phone, username, userType = 'customer' } = req.body;

    // Verificar si el email ya existe
    const existingUsers = await executeQuery(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, username || email]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'El email o usuario ya está registrado'
      });
    }

    // Hash de la contraseña
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Generar ID único
    const userId = uuidv4();

    // Insertar nuevo usuario
    await executeQuery(
      `INSERT INTO users (id, name, email, username, password_hash, phone, user_type) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, name, email, username || email, passwordHash, phone, userType]
    );

    // Generar token JWT
    const token = jwt.sign(
      { userId, email, userType },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    // Obtener datos del usuario creado (sin password)
    const [newUser] = await executeQuery(
      'SELECT id, name, email, username, phone, user_type, subscription_status, created_at FROM users WHERE id = ?',
      [userId]
    );

    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente',
      data: {
        token,
        user: newUser
      }
    });

  } catch (error) {
    console.error('Error en registro:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/login - Inicio de sesión
router.post('/login', validateLogin, async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;

    // Buscar usuario por email, username o phone
    const users = await executeQuery(
      `SELECT id, name, email, username, phone, password_hash, user_type, 
              subscription_status, subscription_type, subscription_end_date, 
              is_active
       FROM users 
       WHERE (email = ? OR username = ? OR phone = ?) AND is_active = TRUE`,
      [emailOrUsername, emailOrUsername, emailOrUsername]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    const user = users[0];

    // Verificar contraseña
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas'
      });
    }

    // Actualizar último login
    await executeQuery(
      'UPDATE users SET last_login = NOW() WHERE id = ?',
      [user.id]
    );

    // Generar token JWT
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        userType: user.user_type 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    // Remover password_hash de la respuesta
    delete user.password_hash;

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      data: {
        token,
        user
      }
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/verify-token - Verificar token
router.post('/verify-token', authenticateToken, async (req, res) => {
  try {
    // Si llegamos aquí, el token es válido (middleware authenticateToken)
    const userId = req.user.id;

    // Obtener datos actualizados del usuario
    const users = await executeQuery(
      `SELECT id, name, email, username, phone, user_type, 
              subscription_status, subscription_type, subscription_end_date,
              address, last_login, created_at
       FROM users 
       WHERE id = ? AND is_active = TRUE`,
      [userId]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Token válido',
      data: {
        user: users[0]
      }
    });

  } catch (error) {
    console.error('Error verificando token:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/refresh-token - Renovar token
router.post('/refresh-token', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // Generar nuevo token
    const newToken = jwt.sign(
      { 
        userId, 
        email: req.user.email, 
        userType: req.user.user_type 
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Token renovado exitosamente',
      data: {
        token: newToken
      }
    });

  } catch (error) {
    console.error('Error renovando token:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/logout - Cerrar sesión
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // En una implementación real, aquí podrías invalidar el token
    // guardándolo en una blacklist o usando Redis
    
    res.json({
      success: true,
      message: 'Sesión cerrada exitosamente'
    });

  } catch (error) {
    console.error('Error en logout:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/auth/change-password - Cambiar contraseña
router.post('/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Validaciones básicas
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Contraseña actual y nueva son requeridas'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'La nueva contraseña debe tener al menos 8 caracteres'
      });
    }

    // Obtener contraseña actual
    const users = await executeQuery(
      'SELECT password_hash FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Verificar contraseña actual
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, users[0].password_hash);

    if (!isCurrentPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Contraseña actual incorrecta'
      });
    }

    // Hash de la nueva contraseña
    const saltRounds = 12;
    const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);

    // Actualizar contraseña
    await executeQuery(
      'UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?',
      [newPasswordHash, userId]
    );

    res.json({
      success: true,
      message: 'Contraseña actualizada exitosamente'
    });

  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;