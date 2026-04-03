const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();

// --- KONFIGURASI NETWORK & DATABASE ---
const PORT = 3000;
const HOST = '10.10.10.5'; // IP Container API

const dbConfig = {
    host: '127.0.0.1',
    user: 'mzikri',
    password: 'password123',
    database: 'log_db'
};

// --- MIDDLEWARE ---
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public')); // Untuk Web Dashboard nanti

// --- KONEKSI DATABASE ---
const db = mysql.createConnection(dbConfig);

db.connect((err) => {
    if (err) {
        console.error('❌ Gagal terhubung ke MySQL:', err.message);
        process.exit(1);
    }
    console.log('✅ Terhubung ke Database MySQL!');
});

// --- 1. ENDPOINT: TERIMA LOG (POST) ---
app.post('/api/logs', (req, res) => {
    const {
        source_host,
        source_ip,
        attacker_ip,
        log_type,
        severity,
        message,
        attack_category
    } = req.body;

    // LOGIKA PEMILIHAN TABEL
    let tableName = 'security_logs'; // Default untuk Web Log
    if (log_type === 'SSH') {
        tableName = 'ssh_logs';      // Khusus untuk SSH Log
    }

    const sql = `INSERT INTO ${tableName}
                (source_host, source_ip, attacker_ip, log_type, severity, message, attack_category)
                VALUES (?, ?, ?, ?, ?, ?, ?)`;

    const values = [source_host, source_ip, attacker_ip, log_type, severity, message, attack_category];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.error(`❌ Error saat INSERT ke ${tableName}:`, err);
            return res.status(500).send({ status: 'Error', error: err.message });
        }
        console.log(`📩 Log [${log_type}] diterima & disimpan di tabel '${tableName}' - Kategori: ${attack_category}`);
        res.status(200).send({ status: 'Success', id: result.insertId, table: tableName });
    });
});

// --- 2. ENDPOINT: LIHAT LOG WEB (GET) ---
app.get('/api/logs/web', (req, res) => {
    const sql = 'SELECT * FROM security_logs ORDER BY timestamp DESC LIMIT 100';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send({ status: 'Error', error: err.message });
        res.status(200).json(results);
    });
});

// --- 3. ENDPOINT: LIHAT LOG SSH (GET) ---
app.get('/api/logs/ssh', (req, res) => {
    const sql = 'SELECT * FROM ssh_logs ORDER BY timestamp DESC LIMIT 100';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).send({ status: 'Error', error: err.message });
        res.status(200).json(results);
    });
});

// --- RUN SERVER ---
app.listen(PORT, HOST, () => {
    console.log('==============================================');
    console.log(`🚀 API Centralized Log Analysis Ready!`);
    console.log(`📡 Endpoint POST: http://${HOST}:${PORT}/api/logs`);
    console.log(`📡 Endpoint GET Web: http://${HOST}:${PORT}/api/logs/web`);
    console.log(`📡 Endpoint GET SSH: http://${HOST}:${PORT}/api/logs/ssh`);
    console.log(`📅 Date: ${new Date().toLocaleString()}`);
    console.log('==============================================');
});