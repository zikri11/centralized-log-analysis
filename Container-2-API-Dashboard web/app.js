const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = 3000;

// Database configuration
const dbConfig = {
    host: '127.0.0.1',
    user: 'mzikri',
    password: 'password123',
    database: 'log_db'
};

// Serve static files (like our index.html)
app.use(express.static(path.join(__dirname, 'public')));

// API Endpoint to get combined logs
app.get('/api/logs', async (req, res) => {
    try {
        const connection = await mysql.createConnection(dbConfig);
        
        // UNION query to combine both security_logs (Web) and ssh_logs (SSH)
        const query = `
            SELECT id, timestamp, source_host, source_ip, attacker_ip, log_type, severity, message, attack_category 
            FROM security_logs
            UNION ALL
            SELECT id, timestamp, source_host, source_ip, attacker_ip, log_type, severity, message, attack_category 
            FROM ssh_logs
            ORDER BY timestamp DESC
            LIMIT 500
        `;
        
        const [rows] = await connection.execute(query);
        await connection.end();
        
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('Database Error:', error);
        res.status(500).json({ success: false, message: 'Internal Server Error', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
