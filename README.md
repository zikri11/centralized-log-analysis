# 🛡️ Centralized Web-Based Log Analysis Framework

![Proxmox](https://img.shields.io/badge/Proxmox-VE-orange?style=flat-square&logo=proxmox)
![Python](https://img.shields.io/badge/Python-3.x-blue?style=flat-square&logo=python)
![Node.js](https://img.shields.io/badge/Node.js-Backend-green?style=flat-square&logo=node.js)
![MySQL](https://img.shields.io/badge/MySQL-Database-lightgrey?style=flat-square&logo=mysql)
![Status](https://img.shields.io/badge/Status-Completed-success?style=flat-square)

Framework pengumpulan dan analisis log keamanan terpusat berbasis web. Proyek ini dibangun di atas infrastruktur **Private IaaS menggunakan Proxmox LXC**, dirancang untuk memantau, mendeteksi, dan memvisualisasikan indikasi serangan siber seperti **SQL Injection** dan **Brute Force** secara *real-time*.

---

## 📑 Daftar Isi
1. [Arsitektur & Topologi](#️-arsitektur--topologi)
2. [Alur Kerja Sistem (Data Flow)](#️-alur-kerja-sistem-data-flow)
3. [Struktur Repositori](#-struktur-repositori)
4. [Panduan Instalasi & Setup](#-panduan-instalasi--setup)
5. [Skenario Pengujian (Testing)](#-skenario-pengujian-testing)
6. [Web Dashboard Monitoring](#-web-dashboard-monitoring)

---

## 🏗️ Arsitektur & Topologi

Sistem ini diisolasi dalam *environment* virtual menggunakan *Linux Containers* (LXC) dengan alokasi jaringan yang terstruktur.

| Peran / Komponen | Alamat IP | Sistem Operasi | Deskripsi Tugas |
| :--- | :--- | :--- | :--- |
| **Attacker (Host)** | `10.223.254.80` | Windows 10/11 | Mesin penyerang untuk simulasi eksploitasi web & SSH. |
| **Container 1** | `10.10.10.2` | Ubuntu 24.04 | Target Web Server (Nginx). Menjalankan script Python (`shipper_master.py`) untuk memantau `access.log`. |
| **Container 2** | `10.10.10.3` | Ubuntu 24.04 | Target App Server (SSH). Menjalankan script Python (`shipper_ssh.py`) untuk memantau `auth.log`. |
| **Container 3** | `10.10.10.5` | Ubuntu 24.04 | Log Collector Pusat. Menjalankan Node.js API, MySQL Server, dan Web Dashboard. |

---

## ⚙️ Alur Kerja Sistem (Data Flow)

Framework ini menggunakan pendekatan *Data-Driven Pipeline* untuk investigasi insiden keamanan:

1. **Eksploitasi:** Penyerang melakukan aktivitas anomali (manipulasi URL parameter SQLi / login SSH ilegal).
2. **Raw Log Generation:** Nginx/SSH OS mencatat riwayat aktivitas mentah ke dalam `/var/log/nginx/access.log` dan `/var/log/auth.log`.
3. **Log Parsing (Shipper):** Script *Multithreading* Python membaca baris log baru secara *real-time*. Sistem melakukan *pattern matching* pada *URL Encoding* (ex: `%27`, `%20`) dan *Error Strings* (ex: `Failed password`), lalu memformatnya menjadi *payload* JSON.
4. **API Transmission:** Payload dikirim via HTTP POST ke Central API Node.js.
5. **Data Storage:** API memilah tipe log (`Web` atau `SSH`) dan menyimpannya secara terstruktur ke dalam database relasional MySQL.
6. **Data Visualization:** Web Dashboard melakukan proses *fetching* via HTTP GET dan menampilkan status indikator ancaman secara langsung.

---

## 📂 Struktur Repositori

```text
proyek-log-analysis/
├── Container-1-Web/
│   └── shipper_master.py      # Script pemantau Nginx access.log (SQLi Detector)
├── Container-2-SSH/
│   └── shipper_ssh.py         # Script pemantau auth.log (Brute Force Detector)
├── Container-3-API/
│   ├── app.js                 # Backend Node.js API & Database Router
│   ├── package.json           # Dependensi Node.js
│   └── public/
│       └── index.html         # Frontend UI Web Dashboard Monitoring
└── README.md                  # Dokumentasi Proyek
```

---

## 🚀 Panduan Instalasi & Setup

Clone repositori ini ke dalam Container API (atau lokal mesin Anda):

```bash
git clone https://github.com/zikri11/nama-repo-kamu.git
cd nama-repo-kamu
```

### 1. Setup Database (Di Container 3 — `10.10.10.5`)

Masuk ke terminal MySQL (`mysql -u mzikri -p`) lalu eksekusi pembuatan tabel berikut:

```sql
CREATE DATABASE log_db;
USE log_db;

CREATE TABLE security_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    source_host VARCHAR(50),
    source_ip VARCHAR(20),
    attacker_ip VARCHAR(20),
    log_type VARCHAR(20),
    severity ENUM('Low', 'Medium', 'High', 'Critical'),
    message TEXT,
    attack_category VARCHAR(50)
);

-- Duplikasi struktur untuk log SSH
CREATE TABLE ssh_logs LIKE security_logs;
```

### 2. Menjalankan Backend API (Di Container 3 — `10.10.10.5`)

Pastikan Node.js terinstal, masuk ke folder `Container-3-API`, lalu instal dependensi dan jalankan daemon menggunakan PM2:

```bash
npm install express mysql2 body-parser cors
npm install -g pm2
pm2 start app.js --name "log-api"
pm2 save
```

### 3. Mengaktifkan Log Shipper (Di Container 1 & 2)

Pada masing-masing target server, instal library Python yang dibutuhkan:

```bash
apt update && apt install python3-requests -y
```

**Jalankan Shipper di Container 1 (`10.10.10.2`):**

```bash
python3 Container-1-Web/shipper_master.py &
```

**Jalankan Shipper di Container 2 (`10.10.10.3`):**

```bash
python3 Container-2-SSH/shipper_ssh.py &
```

---

## 🎯 Skenario Pengujian (Testing)

Untuk memvalidasi tingkat responsivitas framework, jalankan simulasi serangan dari mesin Attacker (`10.223.254.80`).

### Test Case A: SQL Injection (Web/Nginx)

Lakukan manipulasi parameter pada metode GET agar payload tercatat oleh Nginx. Buka browser dan akses:

```
http://10.10.10.2/?username=admin%27%20OR%201=1--
```

> **Expected Result:** API akan menerima log, melakukan ekstraksi URL encode `%27`, dan menyimpannya di tabel `security_logs` dengan kategori **SQL Injection** (Severity: `High`).

### Test Case B: SSH Brute Force (App Server)

Gunakan terminal penyerang dan lakukan percobaan login yang sengaja disalahkan secara masif:

```bash
ssh ngasal@10.10.10.3
```

> **Expected Result:** API akan menerima indikator `Failed password` dari syslog Linux dan menyimpannya di tabel `ssh_logs` dengan kategori **Brute Force Attempt** (Severity: `High`).

---

## 📊 Web Dashboard Monitoring

Semua insiden yang terdeteksi dapat dipantau secara visual melalui antarmuka Dashboard yang dilengkapi dengan fitur penarikan data berkala (auto-refresh).

Akses tautan ini melalui browser:

🔗 **[http://10.10.10.5:3000](http://10.10.10.5:3000)**

---

<div align="center">
  <sub>Developed by <strong>mzikri</strong> — 2026</sub>
</div>
