// config/database.js
// Configuración de conexión a MySQL en Hostinger

const mysql = require('mysql2/promise');
require('dotenv').config();

// Configuración de la conexión
const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true,
  charset: 'utf8mb4',
  ssl: false // Hostinger shared hosting normalmente no requiere SSL interno
};

// Pool de conexiones
let pool;

const createPool = () => {
  try {
    pool = mysql.createPool(dbConfig);
    console.log('✅ Pool de conexiones MySQL creado exitosamente');
    return pool;
  } catch (error) {
    console.error('❌ Error creando pool de conexiones:', error);
    throw error;
  }
};

// Función para obtener conexión
const getConnection = async () => {
  try {
    if (!pool) {
      pool = createPool();
    }
    const connection = await pool.getConnection();
    console.log('📡 Conexión MySQL obtenida');
    return connection;
  } catch (error) {
    console.error('❌ Error obteniendo conexión MySQL:', error);
    throw error;
  }
};

// Función para ejecutar queries
const executeQuery = async (query, params = []) => {
  let connection;
  try {
    connection = await getConnection();
    const [rows, fields] = await connection.execute(query, params);
    console.log(`✅ Query ejecutado: ${query.substring(0, 50)}...`);
    return rows;
  } catch (error) {
    console.error('❌ Error ejecutando query:', error);
    console.error('Query:', query);
    console.error('Params:', params);
    throw error;
  } finally {
    if (connection) {
      connection.release();
      console.log('🔓 Conexión MySQL liberada');
    }
  }
};

// Función para ejecutar transacciones
const executeTransaction = async (queries) => {
  let connection;
  try {
    connection = await getConnection();
    await connection.beginTransaction();
    
    const results = [];
    for (const { query, params } of queries) {
      const [rows] = await connection.execute(query, params);
      results.push(rows);
    }
    
    await connection.commit();
    console.log('✅ Transacción completada exitosamente');
    return results;
  } catch (error) {
    if (connection) {
      await connection.rollback();
      console.log('🔄 Transacción revertida');
    }
    console.error('❌ Error en transacción:', error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// Función para verificar conexión
const testConnection = async () => {
  try {
    const connection = await getConnection();
    await connection.execute('SELECT 1 as test');
    connection.release();
    console.log('✅ Conexión a MySQL verificada exitosamente');
    return true;
  } catch (error) {
    console.error('❌ Error verificando conexión MySQL:', error);
    return false;
  }
};

// Función para cerrar pool
const closePool = async () => {
  try {
    if (pool) {
      await pool.end();
      console.log('✅ Pool de conexiones MySQL cerrado');
    }
  } catch (error) {
    console.error('❌ Error cerrando pool:', error);
  }
};

module.exports = {
  createPool,
  getConnection,
  executeQuery,
  executeTransaction,
  testConnection,
  closePool,
  pool: () => pool
};