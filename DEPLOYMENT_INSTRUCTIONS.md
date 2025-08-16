# Instrucciones de Despliegue - Backend MiCasaProServices

## Información del Hosting

**Proveedor:** Hostinger  
**Dominio:** micasaproservices.com  
**Subdominio API:** appointment.micasaproservices.com  
**Base de Datos:** u176683095_db_micasapro  
**Usuario DB:** u176683095_micasa_user  
**Contraseña DB:** /P94zyXn0$  

## Pre-requisitos

1. **Node.js** versión 16 o superior
2. **npm** o **yarn**
3. **Acceso SSH** al servidor (si está disponible)
4. **Panel de control** de Hostinger

## Paso 1: Preparar el Código

### 1.1. Instalar dependencias
```bash
cd backend
npm install
```

### 1.2. Verificar variables de entorno
Asegúrate de que el archivo `.env` tenga la configuración correcta:

```env
# Base de datos MySQL Hostinger
DB_HOST=localhost
DB_USER=u176683095_micasa_user
DB_PASSWORD=/P94zyXn0$
DB_NAME=u176683095_db_micasapro
DB_PORT=3306

# JWT Secret (cambiar en producción)
JWT_SECRET=MiCasaProServices_JWT_Secret_2025_SuperSecure_Key
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=3000
NODE_ENV=production

# CORS Configuration
FRONTEND_URL=https://micasaproservices.com
ALLOWED_ORIGINS=https://micasaproservices.com,https://appointment.micasaproservices.com

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 1.3. Probar localmente
```bash
npm run dev
```

Verificar que el servidor inicia correctamente y se conecta a la base de datos.

## Paso 2: Configurar la Base de Datos

### 2.1. Acceder a phpMyAdmin en Hostinger

1. Ir al **Panel de Control de Hostinger**
2. Buscar **phpMyAdmin** en la sección de bases de datos
3. Seleccionar la base de datos `u176683095_db_micasapro`

### 2.2. Ejecutar el script de creación

1. En phpMyAdmin, ir a la pestaña **SQL**
2. Copiar y pegar el contenido del archivo `scripts/createDatabase.sql`
3. Ejecutar el script
4. Verificar que todas las tablas se crearon correctamente:
   - users
   - services
   - sub_services
   - appointments
   - appointment_history
   - worker_assignments
   - notifications
   - app_settings

### 2.3. Verificar datos iniciales

Ejecutar estas consultas para verificar la instalación:

```sql
-- Verificar servicios
SELECT COUNT(*) as total_services FROM services;

-- Verificar subservicios
SELECT COUNT(*) as total_subservices FROM sub_services;

-- Verificar usuario admin
SELECT name, email, user_type FROM users WHERE user_type = 'admin';

-- Verificar configuraciones
SELECT setting_key, setting_value FROM app_settings;
```

## Paso 3: Desplegar en Hostinger

### Opción A: Subida Manual de Archivos

1. **Comprimir archivos del backend**
   ```bash
   # Excluir node_modules y archivos innecesarios
   zip -r backend.zip . -x "node_modules/*" ".git/*" "*.log" ".env.example"
   ```

2. **Subir via File Manager**
   - Acceder al **File Manager** en Hostinger
   - Navegar a la carpeta del subdominio `appointment.micasaproservices.com`
   - Subir y extraer `backend.zip`

3. **Instalar dependencias en el servidor**
   - Si tienes acceso SSH:
     ```bash
     ssh usuario@servidor
     cd /path/to/appointment.micasaproservices.com
     npm install --production
     ```
   - Si no tienes SSH, usar el terminal web de Hostinger (si está disponible)

### Opción B: Git Deployment (Recomendado)

1. **Crear repositorio**
   ```bash
   git init
   git add .
   git commit -m "Initial backend deployment"
   git remote add origin https://github.com/tu-usuario/micasapro-backend.git
   git push -u origin main
   ```

2. **Configurar auto-deployment en Hostinger**
   - Ir a **Git** en el panel de Hostinger
   - Conectar el repositorio
   - Configurar auto-deployment para el subdominio

### Opción C: FTP/SFTP

1. **Configurar cliente FTP**
   - Host: tu-dominio.com
   - Usuario: tu_usuario_ftp
   - Contraseña: tu_contraseña_ftp
   - Puerto: 21 (FTP) o 22 (SFTP)

2. **Subir archivos**
   ```bash
   # Usando rsync (si tienes acceso SSH)
   rsync -avz --exclude 'node_modules' ./backend/ usuario@servidor:/path/to/appointment/
   ```

## Paso 4: Configurar el Servidor Web

### 4.1. Configurar Node.js en Hostinger

1. **Acceder al Panel de Control**
2. **Buscar "Node.js"** en las aplicaciones
3. **Crear nueva aplicación Node.js**:
   - **Versión:** 16.x o superior
   - **Dominio:** appointment.micasaproservices.com
   - **Directorio:** / (raíz del subdominio)
   - **Archivo de inicio:** server.js

### 4.2. Configurar variables de entorno

En el panel de Node.js de Hostinger:

```
DB_HOST=localhost
DB_USER=u176683095_micasa_user
DB_PASSWORD=/P94zyXn0$
DB_NAME=u176683095_db_micasapro
JWT_SECRET=MiCasaProServices_JWT_Secret_2025_SuperSecure_Key
NODE_ENV=production
PORT=3000
```

### 4.3. Instalar dependencias

En el terminal de Hostinger o SSH:
```bash
cd /home/usuario/domains/appointment.micasaproservices.com
npm install --production
```

## Paso 5: Configurar SSL y Dominio

### 5.1. SSL Certificate

1. **Ir a SSL/TLS** en Hostinger
2. **Generar certificado gratuito** para `appointment.micasaproservices.com`
3. **Activar "Force HTTPS"**

### 5.2. Configurar DNS

Verificar que el subdominio esté correctamente configurado:
- **Tipo:** A Record
- **Nombre:** appointment
- **Valor:** IP del servidor

## Paso 6: Probar el Despliegue

### 6.1. Health Check

```bash
curl https://appointment.micasaproservices.com/health
```

Respuesta esperada:
```json
{
  "success": true,
  "message": "Servidor funcionando correctamente",
  "database": "conectada",
  "version": "1.0.0"
}
```

### 6.2. Test de Endpoints

```bash
# Test de registro
curl -X POST https://appointment.micasaproservices.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"Test123456"}'

# Test de login
curl -X POST https://appointment.micasaproservices.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"emailOrUsername":"admin","password":"AdminPass123!"}'
```

## Paso 7: Monitoreo y Logs

### 7.1. Configurar Logs

Crear archivo `ecosystem.config.js` para PM2 (si está disponible):

```javascript
module.exports = {
  apps: [{
    name: 'micasapro-api',
    script: './server.js',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    log_file: './logs/combined.log',
    out_file: './logs/out.log',
    error_file: './logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
```

### 7.2. Verificar Logs

```bash
# Ver logs del servidor
tail -f /path/to/logs/combined.log

# Ver logs de errores
tail -f /path/to/logs/error.log
```

## Paso 8: Configurar el Frontend

### 8.1. Actualizar constants.ts

En el archivo `src/utils/constants.ts` del frontend:

```typescript
const API_CONFIG = {
  BASE_URL: __DEV__ 
    ? 'http://localhost:3000'
    : 'https://appointment.micasaproservices.com',
  // ... resto de configuración
};
```

### 8.2. Probar conexión Frontend-Backend

1. Iniciar la app React Native
2. Intentar hacer login
3. Verificar en Network que las peticiones van a la URL correcta

## Troubleshooting

### Problema: Error de conexión a la base de datos

**Solución:**
1. Verificar credenciales en `.env`
2. Verificar que la IP del servidor esté en la whitelist de MySQL
3. Comprobar que el usuario de DB tiene permisos

### Problema: CORS Error

**Solución:**
1. Verificar `ALLOWED_ORIGINS` en `.env`
2. Asegurar que el frontend use HTTPS en producción

### Problema: 500 Internal Server Error

**Solución:**
1. Revisar logs del servidor
2. Verificar que todas las dependencias estén instaladas
3. Comprobar que el puerto no esté en uso

### Problema: Token JWT inválido

**Solución:**
1. Verificar que `JWT_SECRET` sea el mismo en desarrollo y producción
2. Limpiar AsyncStorage en la app
3. Verificar fecha y hora del servidor

## Mantenimiento

### Actualizaciones

```bash
# Backup de la base de datos
mysqldump -u u176683095_micasa_user -p u176683095_db_micasapro > backup_$(date +%Y%m%d).sql

# Actualizar código
git pull origin main
npm install --production

# Reiniciar servidor
pm2 restart micasapro-api  # Si usas PM2
# O reiniciar desde el panel de Hostinger
```

### Monitoreo Regular

1. **Health checks** diarios
2. **Revisar logs** semanalmente
3. **Backup de DB** semanal
4. **Actualizar dependencias** mensualmente

---

## 🚀 ¡Despliegue Completo!

Una vez completados todos los pasos, tendrás:

- ✅ Backend funcionando en `appointment.micasaproservices.com`
- ✅ Base de datos MySQL configurada
- ✅ SSL habilitado
- ✅ API endpoints funcionando
- ✅ Frontend conectado al backend

**Credenciales de Admin por defecto:**
- Usuario: `admin`
- Contraseña: `AdminPass123!`

¡Cambia estas credenciales inmediatamente después del primer login!