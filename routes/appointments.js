// routes/appointments.js
// Rutas para gestión de citas

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { executeQuery, executeTransaction } = require('../config/database');
const { authenticateToken, requireAdmin, requireWorkerOrAdmin } = require('../middleware/auth');
const { 
  validateAppointment, 
  validateAppointmentUpdate, 
  validateUUID, 
  validateAppointmentCode,
  validatePagination,
  validateDateRange 
} = require('../middleware/validation');

const router = express.Router();

// GET /api/appointments - Obtener citas del usuario
router.get('/', authenticateToken, validatePagination, async (req, res) => {
  try {
    const userId = req.user.id;
    const userType = req.user.user_type;
    const { page = 1, limit = 10, status, startDate, endDate } = req.query;
    
    const offset = (page - 1) * limit;
    let whereClause = '';
    let queryParams = [];

    // Filtros según tipo de usuario
    if (userType === 'admin') {
      whereClause = '1=1';
    } else if (userType === 'worker') {
      whereClause = 'a.worker_id = ?';
      queryParams.push(userId);
    } else {
      whereClause = 'a.user_id = ?';
      queryParams.push(userId);
    }

    // Filtros adicionales
    if (status) {
      whereClause += ' AND a.status = ?';
      queryParams.push(status);
    }

    if (startDate) {
      whereClause += ' AND DATE(a.appointment_date) >= ?';
      queryParams.push(startDate);
    }

    if (endDate) {
      whereClause += ' AND DATE(a.appointment_date) <= ?';
      queryParams.push(endDate);
    }

    // Consulta principal
    const appointments = await executeQuery(
      `SELECT a.*, 
              u.name as customer_name, u.phone as customer_phone,
              w.name as worker_name,
              s.name as service_name, s.icon as service_icon,
              ss.name as sub_service_name
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users w ON a.worker_id = w.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN sub_services ss ON a.sub_service_id = ss.id
       WHERE ${whereClause}
       ORDER BY a.appointment_date DESC
       LIMIT ? OFFSET ?`,
      [...queryParams, parseInt(limit), parseInt(offset)]
    );

    // Contar total de registros
    const [{ total }] = await executeQuery(
      `SELECT COUNT(*) as total FROM appointments a WHERE ${whereClause}`,
      queryParams
    );

    res.json({
      success: true,
      data: {
        appointments,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Error obteniendo citas:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/appointments/:id - Obtener cita específica
router.get('/:id', authenticateToken, validateUUID('id'), async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userType = req.user.user_type;

    let whereClause = 'a.id = ?';
    let queryParams = [id];

    // Verificar permisos
    if (userType !== 'admin') {
      if (userType === 'worker') {
        whereClause += ' AND a.worker_id = ?';
      } else {
        whereClause += ' AND a.user_id = ?';
      }
      queryParams.push(userId);
    }

    const appointments = await executeQuery(
      `SELECT a.*, 
              u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
              w.name as worker_name, w.phone as worker_phone,
              s.name as service_name, s.description as service_description, s.icon as service_icon,
              ss.name as sub_service_name, ss.description as sub_service_description,
              ss.estimated_time, ss.base_price
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users w ON a.worker_id = w.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN sub_services ss ON a.sub_service_id = ss.id
       WHERE ${whereClause}`,
      queryParams
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cita no encontrada'
      });
    }

    res.json({
      success: true,
      data: appointments[0]
    });

  } catch (error) {
    console.error('Error obteniendo cita:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/appointments/code/:code - Buscar cita por código
router.get('/code/:code', authenticateToken, validateAppointmentCode, async (req, res) => {
  try {
    const { code } = req.params;

    const appointments = await executeQuery(
      `SELECT a.*, 
              u.name as customer_name, u.phone as customer_phone,
              w.name as worker_name,
              s.name as service_name, s.icon as service_icon,
              ss.name as sub_service_name
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users w ON a.worker_id = w.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN sub_services ss ON a.sub_service_id = ss.id
       WHERE a.appointment_code = ?`,
      [code]
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cita no encontrada con el código proporcionado'
      });
    }

    res.json({
      success: true,
      data: appointments[0]
    });

  } catch (error) {
    console.error('Error buscando cita por código:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// POST /api/appointments - Crear nueva cita
router.post('/', authenticateToken, validateAppointment, async (req, res) => {
  try {
    const {
      serviceId,
      subServiceId,
      appointmentDate,
      timeSlot,
      address,
      contactPhone,
      notes,
      isEmergency = false
    } = req.body;

    const userId = req.user.id;
    const appointmentId = uuidv4();

    // Verificar que el servicio y subservicio existen
    const services = await executeQuery(
      `SELECT s.name as service_name, ss.name as sub_service_name, ss.base_price
       FROM services s
       JOIN sub_services ss ON s.id = ss.service_id
       WHERE s.id = ? AND ss.id = ? AND s.is_active = TRUE AND ss.is_active = TRUE`,
      [serviceId, subServiceId]
    );

    if (services.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Servicio o subservicio no encontrado o inactivo'
      });
    }

    const { service_name, sub_service_name, base_price } = services[0];

    // Verificar disponibilidad de horario (básico)
    const existingAppointments = await executeQuery(
      `SELECT id FROM appointments 
       WHERE DATE(appointment_date) = DATE(?) 
       AND time_slot = ? 
       AND status NOT IN ('cancelled', 'completed')`,
      [appointmentDate, timeSlot]
    );

    if (existingAppointments.length >= 3) { // Máximo 3 citas por horario
      return res.status(409).json({
        success: false,
        message: 'El horario seleccionado no está disponible'
      });
    }

    // Crear la cita
    await executeQuery(
      `INSERT INTO appointments (
        id, user_id, service_id, sub_service_id, service_name, sub_service_name,
        appointment_date, time_slot, address, contact_phone, notes, 
        payment_amount, is_emergency, priority
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        appointmentId, userId, serviceId, subServiceId, service_name, sub_service_name,
        appointmentDate, timeSlot, address, contactPhone || req.user.phone, notes,
        base_price, isEmergency, isEmergency ? 'urgent' : 'normal'
      ]
    );

    // Obtener la cita creada
    const [newAppointment] = await executeQuery(
      `SELECT a.*, 
              u.name as customer_name,
              s.name as service_name, s.icon as service_icon,
              ss.name as sub_service_name
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN sub_services ss ON a.sub_service_id = ss.id
       WHERE a.id = ?`,
      [appointmentId]
    );

    res.status(201).json({
      success: true,
      message: 'Cita creada exitosamente',
      data: newAppointment
    });

  } catch (error) {
    console.error('Error creando cita:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// PUT /api/appointments/:id - Actualizar cita
router.put('/:id', authenticateToken, validateUUID('id'), validateAppointmentUpdate, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userType = req.user.user_type;
    const updateData = req.body;

    // Verificar que la cita existe y el usuario tiene permisos
    let whereClause = 'id = ?';
    let queryParams = [id];

    if (userType !== 'admin') {
      if (userType === 'worker') {
        whereClause += ' AND worker_id = ?';
      } else {
        whereClause += ' AND user_id = ? AND status IN ("scheduled", "confirmed")';
      }
      queryParams.push(userId);
    }

    const existingAppointments = await executeQuery(
      `SELECT * FROM appointments WHERE ${whereClause}`,
      queryParams
    );

    if (existingAppointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cita no encontrada o sin permisos para modificar'
      });
    }

    const currentAppointment = existingAppointments[0];

    // Construir query de actualización dinámicamente
    const updateFields = [];
    const updateValues = [];

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined && value !== null) {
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

    // Agregar timestamp de actualización
    updateFields.push('updated_at = NOW()');
    updateValues.push(id);

    // Ejecutar actualización
    await executeQuery(
      `UPDATE appointments SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Registrar en historial si hay cambio de estado
    if (updateData.status && updateData.status !== currentAppointment.status) {
      await executeQuery(
        `INSERT INTO appointment_history (id, appointment_id, action_type, old_status, new_status, changed_by, reason)
         VALUES (?, ?, 'updated', ?, ?, ?, ?)`,
        [uuidv4(), id, currentAppointment.status, updateData.status, userId, updateData.reason || 'Actualización manual']
      );
    }

    // Obtener cita actualizada
    const [updatedAppointment] = await executeQuery(
      `SELECT a.*, 
              u.name as customer_name,
              w.name as worker_name,
              s.name as service_name, s.icon as service_icon,
              ss.name as sub_service_name
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN users w ON a.worker_id = w.id
       LEFT JOIN services s ON a.service_id = s.id
       LEFT JOIN sub_services ss ON a.sub_service_id = ss.id
       WHERE a.id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: 'Cita actualizada exitosamente',
      data: updatedAppointment
    });

  } catch (error) {
    console.error('Error actualizando cita:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// DELETE /api/appointments/:id - Cancelar/Eliminar cita
router.delete('/:id', authenticateToken, validateUUID('id'), async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userType = req.user.user_type;
    const { reason } = req.body;

    // Verificar permisos
    let whereClause = 'id = ?';
    let queryParams = [id];

    if (userType !== 'admin') {
      whereClause += ' AND user_id = ? AND status IN ("scheduled", "confirmed")';
      queryParams.push(userId);
    }

    const appointments = await executeQuery(
      `SELECT * FROM appointments WHERE ${whereClause}`,
      queryParams
    );

    if (appointments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cita no encontrada o no se puede cancelar'
      });
    }

    const appointment = appointments[0];

    // Actualizar estado a cancelado en lugar de eliminar
    await executeQuery(
      `UPDATE appointments SET status = 'cancelled', updated_at = NOW() WHERE id = ?`,
      [id]
    );

    // Registrar en historial
    await executeQuery(
      `INSERT INTO appointment_history (id, appointment_id, action_type, old_status, new_status, changed_by, reason)
       VALUES (?, ?, 'cancelled', ?, 'cancelled', ?, ?)`,
      [uuidv4(), id, appointment.status, userId, reason || 'Cancelación por usuario']
    );

    res.json({
      success: true,
      message: 'Cita cancelada exitosamente'
    });

  } catch (error) {
    console.error('Error cancelando cita:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

// GET /api/appointments/calendar/:year/:month - Vista de calendario
router.get('/calendar/:year/:month', authenticateToken, async (req, res) => {
  try {
    const { year, month } = req.params;
    const userId = req.user.id;
    const userType = req.user.user_type;

    // Validar año y mes
    const yearNum = parseInt(year);
    const monthNum = parseInt(month);
    
    if (yearNum < 2020 || yearNum > 2030 || monthNum < 1 || monthNum > 12) {
      return res.status(400).json({
        success: false,
        message: 'Año o mes inválido'
      });
    }

    let whereClause = 'YEAR(a.appointment_date) = ? AND MONTH(a.appointment_date) = ?';
    let queryParams = [yearNum, monthNum];

    // Filtrar según tipo de usuario
    if (userType === 'worker') {
      whereClause += ' AND a.worker_id = ?';
      queryParams.push(userId);
    } else if (userType === 'customer') {
      whereClause += ' AND a.user_id = ?';
      queryParams.push(userId);
    }

    const appointments = await executeQuery(
      `SELECT a.id, a.appointment_code, a.appointment_date, a.time_slot, a.status,
              a.service_name, a.sub_service_name,
              u.name as customer_name,
              s.icon as service_icon, s.color as service_color
       FROM appointments a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN services s ON a.service_id = s.id
       WHERE ${whereClause}
       ORDER BY a.appointment_date, a.time_slot`,
      queryParams
    );

    // Agrupar por día
    const calendarData = {};
    appointments.forEach(appointment => {
      const date = appointment.appointment_date.toISOString().split('T')[0];
      if (!calendarData[date]) {
        calendarData[date] = [];
      }
      calendarData[date].push(appointment);
    });

    res.json({
      success: true,
      data: {
        year: yearNum,
        month: monthNum,
        appointments: calendarData,
        totalAppointments: appointments.length
      }
    });

  } catch (error) {
    console.error('Error obteniendo calendario:', error);
    res.status(500).json({
      success: false,
      message: 'Error interno del servidor'
    });
  }
});

module.exports = router;