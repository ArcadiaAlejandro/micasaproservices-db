-- createDatabase.sql
-- Script para crear el esquema completo de la base de datos MiCasaProServices
-- Para Hostinger MySQL: u176683095_db_micasapro

-- Usar la base de datos
USE u176683095_db_micasapro;

-- ====================================
-- TABLA: users (Usuarios del sistema)
-- ====================================
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  username VARCHAR(50) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  user_type ENUM('customer', 'worker', 'admin') DEFAULT 'customer',
  subscription_status ENUM('active', 'inactive', 'expired') DEFAULT 'inactive',
  subscription_type ENUM('monthly', 'annual') NULL,
  subscription_start_date DATETIME NULL,
  subscription_end_date DATETIME NULL,
  address TEXT,
  date_of_birth DATE,
  profile_image VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  email_verified BOOLEAN DEFAULT FALSE,
  phone_verified BOOLEAN DEFAULT FALSE,
  last_login DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_email (email),
  INDEX idx_username (username),
  INDEX idx_user_type (user_type),
  INDEX idx_subscription_status (subscription_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: services (Servicios disponibles)
-- ====================================
CREATE TABLE IF NOT EXISTS services (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  icon VARCHAR(100),
  color VARCHAR(10),
  is_active BOOLEAN DEFAULT TRUE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_category (category),
  INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: sub_services (Subservicios)
-- ====================================
CREATE TABLE IF NOT EXISTS sub_services (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  service_id VARCHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  estimated_time VARCHAR(50),
  base_price DECIMAL(10,2) DEFAULT 0.00,
  is_active BOOLEAN DEFAULT TRUE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  INDEX idx_service_id (service_id),
  INDEX idx_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: appointments (Citas/Agendamientos)
-- ====================================
CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  appointment_code VARCHAR(20) UNIQUE NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  worker_id VARCHAR(36) NULL,
  service_id VARCHAR(36) NOT NULL,
  sub_service_id VARCHAR(36) NOT NULL,
  service_name VARCHAR(255) NOT NULL,
  sub_service_name VARCHAR(255) NOT NULL,
  appointment_date DATETIME NOT NULL,
  time_slot VARCHAR(20) NOT NULL,
  status ENUM('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rescheduled') DEFAULT 'scheduled',
  address TEXT NOT NULL,
  contact_phone VARCHAR(20),
  notes TEXT,
  internal_notes TEXT,
  estimated_duration VARCHAR(50),
  actual_duration VARCHAR(50),
  payment_status ENUM('pending', 'paid', 'failed', 'refunded') DEFAULT 'pending',
  payment_amount DECIMAL(10,2) DEFAULT 0.00,
  payment_method VARCHAR(50),
  payment_reference VARCHAR(100),
  is_emergency BOOLEAN DEFAULT FALSE,
  priority ENUM('low', 'normal', 'high', 'urgent') DEFAULT 'normal',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (service_id) REFERENCES services(id),
  FOREIGN KEY (sub_service_id) REFERENCES sub_services(id),
  
  INDEX idx_appointment_code (appointment_code),
  INDEX idx_user_id (user_id),
  INDEX idx_worker_id (worker_id),
  INDEX idx_appointment_date (appointment_date),
  INDEX idx_status (status),
  INDEX idx_payment_status (payment_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: appointment_history (Historial de cambios en citas)
-- ====================================
CREATE TABLE IF NOT EXISTS appointment_history (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  appointment_id VARCHAR(36) NOT NULL,
  action_type ENUM('created', 'updated', 'cancelled', 'completed', 'rescheduled') NOT NULL,
  old_status VARCHAR(50),
  new_status VARCHAR(50),
  old_date DATETIME,
  new_date DATETIME,
  changed_by VARCHAR(36),
  reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_appointment_id (appointment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: worker_assignments (Asignaciones de trabajadores)
-- ====================================
CREATE TABLE IF NOT EXISTS worker_assignments (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  worker_id VARCHAR(36) NOT NULL,
  service_id VARCHAR(36) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  experience_level ENUM('junior', 'senior', 'expert') DEFAULT 'junior',
  hourly_rate DECIMAL(8,2) DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (worker_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE,
  UNIQUE KEY unique_worker_service (worker_id, service_id),
  INDEX idx_worker_id (worker_id),
  INDEX idx_service_id (service_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: notifications (Notificaciones)
-- ====================================
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('info', 'success', 'warning', 'error', 'appointment') DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  data JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_is_read (is_read),
  INDEX idx_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- TABLA: app_settings (Configuraciones de la aplicación)
-- ====================================
CREATE TABLE IF NOT EXISTS app_settings (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  setting_type ENUM('string', 'number', 'boolean', 'json') DEFAULT 'string',
  description TEXT,
  is_public BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  INDEX idx_setting_key (setting_key),
  INDEX idx_is_public (is_public)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ====================================
-- INSERTAR DATOS INICIALES
-- ====================================

-- Insertar servicios básicos
INSERT IGNORE INTO services (id, name, description, category, icon, color) VALUES
('service-1', 'Aislamiento Térmico', 'Servicios profesionales de aislamiento para mejorar la eficiencia energética', 'Insulation', 'home', '#FF6B35'),
('service-2', 'Reparación de Electrodomésticos', 'Reparación y mantenimiento de electrodomésticos del hogar', 'Appliance', 'construct', '#4ECDC4'),
('service-3', 'Plomería', 'Servicios de plomería y fontanería para el hogar', 'Plumbing', 'water', '#45B7D1'),
('service-4', 'Electricidad', 'Instalaciones y reparaciones eléctricas', 'Electrical', 'flash', '#FFA726'),
('service-5', 'Mantenimiento General', 'Servicios generales de mantenimiento del hogar', 'Maintenance', 'build', '#66BB6A');

-- Insertar subservicios
INSERT IGNORE INTO sub_services (id, service_id, name, description, estimated_time, base_price) VALUES
-- Aislamiento Térmico
('sub-1-1', 'service-1', 'Aislamiento de Techos', 'Instalación de aislamiento térmico en techos y áticos', '4-6 horas', 150.00),
('sub-1-2', 'service-1', 'Aislamiento de Paredes', 'Aislamiento térmico para paredes exteriores', '6-8 horas', 200.00),
('sub-1-3', 'service-1', 'Sellado de Ventanas', 'Sellado profesional de ventanas y puertas', '2-3 horas', 80.00),

-- Reparación de Electrodomésticos
('sub-2-1', 'service-2', 'Reparación de Refrigeradora', 'Diagnóstico y reparación de refrigeradoras', '2-4 horas', 75.00),
('sub-2-2', 'service-2', 'Reparación de Lavadora', 'Servicio técnico para lavadoras', '2-3 horas', 65.00),
('sub-2-3', 'service-2', 'Reparación de Aire Acondicionado', 'Mantenimiento y reparación de aires acondicionados', '3-5 horas', 90.00),

-- Plomería
('sub-3-1', 'service-3', 'Reparación de Grifos', 'Reparación de grifos y llaves de agua', '1-2 horas', 45.00),
('sub-3-2', 'service-3', 'Destape de Tuberías', 'Destape y limpieza de tuberías obstruidas', '2-3 horas', 60.00),
('sub-3-3', 'service-3', 'Instalación de Sanitarios', 'Instalación completa de sanitarios', '3-4 horas', 85.00),

-- Electricidad
('sub-4-1', 'service-4', 'Instalación de Tomacorrientes', 'Instalación de nuevos tomacorrientes', '1-2 horas', 35.00),
('sub-4-2', 'service-4', 'Reparación de Circuitos', 'Reparación de circuitos eléctricos', '2-4 horas', 70.00),
('sub-4-3', 'service-4', 'Instalación de Ventiladores', 'Instalación de ventiladores de techo', '2-3 horas', 55.00),

-- Mantenimiento General
('sub-5-1', 'service-5', 'Pintura Interior', 'Servicio de pintura para interiores', '4-8 horas', 120.00),
('sub-5-2', 'service-5', 'Limpieza Profunda', 'Limpieza profunda de hogar', '3-5 horas', 80.00),
('sub-5-3', 'service-5', 'Jardinería Básica', 'Mantenimiento básico de jardines', '2-4 horas', 50.00);

-- Insertar usuario administrador por defecto
INSERT IGNORE INTO users (id, name, email, username, password_hash, user_type, is_active, email_verified) VALUES
('admin-001', 'Administrador', 'admin@micasaproservices.com', 'admin', '$2b$10$8K1p/a9y6d0FGEHaHxHOb.0whDExB6Zx7VQp.0v7e0xZOxE6.tDGi', 'admin', TRUE, TRUE);

-- Insertar configuraciones básicas de la aplicación
INSERT IGNORE INTO app_settings (setting_key, setting_value, setting_type, description, is_public) VALUES
('app_name', 'MiCasaProServices', 'string', 'Nombre de la aplicación', TRUE),
('app_version', '1.0.0', 'string', 'Versión actual de la aplicación', TRUE),
('business_hours_start', '08:00', 'string', 'Hora de inicio del negocio', TRUE),
('business_hours_end', '18:00', 'string', 'Hora de cierre del negocio', TRUE),
('emergency_phone', '+51 999 888 777', 'string', 'Teléfono de emergencia', TRUE),
('monthly_subscription_price', '15.00', 'number', 'Precio de suscripción mensual', TRUE),
('annual_subscription_price', '120.00', 'number', 'Precio de suscripción anual', TRUE),
('max_appointments_per_day', '50', 'number', 'Máximo de citas por día', FALSE);

-- Crear trigger para generar código de cita automáticamente
DELIMITER $$
CREATE TRIGGER IF NOT EXISTS generate_appointment_code
BEFORE INSERT ON appointments
FOR EACH ROW
BEGIN
    IF NEW.appointment_code IS NULL OR NEW.appointment_code = '' THEN
        SET NEW.appointment_code = CONCAT('MCP-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(FLOOR(RAND() * 10000), 4, '0'));
    END IF;
END$$
DELIMITER ;

-- Indices adicionales para optimización
CREATE INDEX IF NOT EXISTS idx_appointments_date_status ON appointments(appointment_date, status);
CREATE INDEX IF NOT EXISTS idx_users_active_type ON users(is_active, user_type);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

-- Mostrar mensaje de confirmación
SELECT 'Base de datos MiCasaProServices creada exitosamente' AS message;