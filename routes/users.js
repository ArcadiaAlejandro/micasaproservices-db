// routes/users.js
// Rutas para gestión de usuarios

const express = require('express');
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const { executeQuery } = require('../config/database');
const { authenticateToken, requireAdmin, requireOwnershipOrAdmin } = require('../middleware/auth');
const { validateUserUpdate, validateUUID, validatePagination } = require('../middleware/validation');

const router = express.Router();

// GET /api/users - Obtener lista de usuarios (solo admin)
router.get('/', authenticateToken, requireAdmin, validatePagination, async (req, res) => {
  try {
    const { page = 1, limit = 10, userType, search, isActive } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    let queryParams = [];

    // Filtros
    if (userType) {
      whereClause += ' AND user_type = ?';
      queryParams.push(userType);
    }

    if (search) {
      whereClause += ' AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)';
      const searchTerm = `%${search}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    if (isActive !== undefined) {
      whereClause += ' AND is_active = ?';
      queryParams.push(isActive === 'true');
    }

    // Obtener usuarios
    const users = await executeQuery(
      `SELECT id, name, email, username, phone, user_type, subscription_status, 
              subscription_type, subscription_end_date, address, is_active, 
              email_verified, phone_verified, last_login, created_at, updated_at
       FROM users 
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), parseInt(offset)]
    );

    // Contar total
    const [{ total }] = await executeQuery(
      `SELECT COUNT(*) as total FROM users WHERE ${whereClause}`,
      queryParams
    );

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error obteniendo usuarios:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/users/stats - Estadísticas de usuarios (solo admin)
router.get('/stats', authenticateToken, requireAdmin, async (req, res) => {
  try {
    // Estadísticas generales
    const stats = await executeQuery(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN user_type = 'customer' THEN 1 END) as customers,
        COUNT(CASE WHEN user_type = 'worker' THEN 1 END) as workers,
        COUNT(CASE WHEN user_type = 'admin' THEN 1 END) as admins,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_users,
        COUNT(CASE WHEN subscription_status = 'active' THEN 1 END) as active_subscriptions,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_today,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_this_week
      FROM users
    `);

    // Registros por mes (últimos 6 meses)
    const monthlyRegistrations = await executeQuery(`
      SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(*) as registrations
      FROM users 
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month DESC
    `);

    res.json({
      success: true,
      data: {
        general: stats[0],
        monthlyRegistrations
      }
    });

  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/users/:id - Obtener usuario específico
router.get('/:id', authenticateToken, validateUUID('id'), requireOwnershipOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const users = await executeQuery(
      `SELECT id, name, email, username, phone, user_type, subscription_status, 
              subscription_type, subscription_start_date, subscription_end_date, 
              address, date_of_birth, profile_image, is_active, email_verified, 
              phone_verified, last_login, created_at, updated_at
       FROM users 
       WHERE id = ?`,
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    res.json({
      success: true,
      data: users[0]
    });

  } catch (error) {
    console.error('Error obteniendo usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// PUT /api/users/:id - Actualizar usuario
router.put('/:id', authenticateToken, validateUUID('id'), validateUserUpdate, requireOwnershipOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Verificar que el usuario existe
    const existingUsers = await executeQuery(
      'SELECT id, email, username FROM users WHERE id = ?',
      [id]
    );

    if (existingUsers.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Verificar email único si se está actualizando
    if (updateData.email) {
      const emailExists = await executeQuery(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [updateData.email, id]
      );

      if (emailExists.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'El email ya está en uso por otro usuario'
        });
      }
    }

    // Verificar username único si se está actualizando
    if (updateData.username) {
      const usernameExists = await executeQuery(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [updateData.username, id]
      );

      if (usernameExists.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'El nombre de usuario ya está en uso'
        });
      }
    }

    // Solo admin puede cambiar user_type y is_active
    if (req.user.user_type !== 'admin') {
      delete updateData.user_type;
      delete updateData.is_active;
      delete updateData.subscription_status;
      delete updateData.subscription_type;
      delete updateData.subscription_end_date;
    }

    // Construir query de actualización
    const updateFields = [];
    const updateValues = [];

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined && value !== null && key !== 'id') {
        updateFields.push(`${key} = ?`);
        updateValues.push(value);
      }
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No se proporcionaron campos para actualizar'
      });
    }

    updateFields.push('updated_at = NOW()');
    updateValues.push(id);

    // Ejecutar actualización
    await executeQuery(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Obtener usuario actualizado
    const [updatedUser] = await executeQuery(
      `SELECT id, name, email, username, phone, user_type, subscription_status, 
              subscription_type, subscription_end_date, address, is_active, 
              created_at, updated_at
       FROM users 
       WHERE id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: 'Usuario actualizado exitosamente',
      data: updatedUser
    });

  } catch (error) {
    console.error('Error actualizando usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// PUT /api/users/:id/subscription - Actualizar suscripción (solo admin)
router.put('/:id/subscription', authenticateToken, validateUUID('id'), requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { subscriptionStatus, subscriptionType, subscriptionEndDate } = req.body;

    // Validaciones
    const validStatuses = ['active', 'inactive', 'expired'];
    const validTypes = ['monthly', 'annual'];

    if (subscriptionStatus && !validStatuses.includes(subscriptionStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Estado de suscripción inválido'
      });
    }

    if (subscriptionType && !validTypes.includes(subscriptionType)) {
      return res.status(400).json({
        success: false,
        message: 'Tipo de suscripción inválido'
      });
    }

    // Verificar que el usuario existe
    const users = await executeQuery('SELECT id FROM users WHERE id = ?', [id]);
    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    // Actualizar suscripción
    const updateFields = [];
    const updateValues = [];

    if (subscriptionStatus) {
      updateFields.push('subscription_status = ?');
      updateValues.push(subscriptionStatus);
    }

    if (subscriptionType) {
      updateFields.push('subscription_type = ?');
      updateValues.push(subscriptionType);
    }

    if (subscriptionEndDate) {
      updateFields.push('subscription_end_date = ?');
      updateValues.push(subscriptionEndDate);
    }

    if (subscriptionStatus === 'active' && !subscriptionEndDate) {
      // Si se activa sin fecha, establecer fecha por defecto
      const endDate = new Date();
      if (subscriptionType === 'annual') {
        endDate.setFullYear(endDate.getFullYear() + 1);
      } else {
        endDate.setMonth(endDate.getMonth() + 1);
      }
      updateFields.push('subscription_end_date = ?');
      updateValues.push(endDate.toISOString());
    }

    updateFields.push('updated_at = NOW()');
    updateValues.push(id);

    await executeQuery(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Obtener usuario actualizado
    const [updatedUser] = await executeQuery(
      `SELECT id, name, email, subscription_status, subscription_type, 
              subscription_end_date, updated_at
       FROM users WHERE id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: 'Suscripción actualizada exitosamente',
      data: updatedUser
    });

  } catch (error) {
    console.error('Error actualizando suscripción:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// DELETE /api/users/:id - Desactivar usuario (solo admin)
router.delete('/:id', authenticateToken, validateUUID('id'), requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Verificar que el usuario existe y no es el mismo admin
    const users = await executeQuery(
      'SELECT id, user_type FROM users WHERE id = ?',
      [id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado'
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'No puedes desactivar tu propia cuenta'
      });
    }

    // Desactivar en lugar de eliminar
    await executeQuery(
      'UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = ?',
      [id]
    );

    res.json({
      success: true,
      message: 'Usuario desactivado exitosamente'
    });

  } catch (error) {
    console.error('Error desactivando usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/users/workers/available - Obtener trabajadores disponibles
router.get('/workers/available', authenticateToken, async (req, res) => {
  try {
    const { serviceId, date } = req.query;

    let whereClause = `u.user_type = 'worker' AND u.is_active = TRUE`;
    let queryParams = [];

    // Filtrar por servicio si se proporciona
    if (serviceId) {
      whereClause += ` AND EXISTS (
        SELECT 1 FROM worker_assignments wa 
        WHERE wa.worker_id = u.id AND wa.service_id = ? AND wa.is_active = TRUE
      )`;
      queryParams.push(serviceId);
    }

    const workers = await executeQuery(
      `SELECT u.id, u.name, u.phone, u.email,
              GROUP_CONCAT(s.name) as services,
              AVG(wa.hourly_rate) as avg_hourly_rate
       FROM users u
       LEFT JOIN worker_assignments wa ON u.id = wa.worker_id AND wa.is_active = TRUE
       LEFT JOIN services s ON wa.service_id = s.id
       WHERE ${whereClause}
       GROUP BY u.id, u.name, u.phone, u.email
       ORDER BY u.name`,
      queryParams
    );

    res.json({
      success: true,
      data: workers
    });

  } catch (error) {
    console.error('Error obteniendo trabajadores:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;