import time
import requests
import os
import sys
import threading

# --- KONFIGURASI UTAMA ---
API_URL = "http://10.10.10.5:3000/api/logs"
LOG_WEB = "/var/log/nginx/access.log"
LOG_SSH = "/var/log/auth.log"
HOSTNAME = "Web-Server-Vulnerable"
SOURCE_IP = "10.10.10.2"

# ==========================================
# 1. LOGIKA ANALISIS WEB (NGINX)
# ==========================================
def analyze_web(line):
    severity = "Low"
    category = "Normal Activity"
    sqli_patterns = [
        "SELECT", "UNION", "DROP", "OR%201%3D1", "OR 1=1",
        "OR%201", "%27", "'", "--", "%2D%2D", "SLEEP(", "BENCHMARK("
    ]
    
    upper_line = line.upper()
    for pattern in sqli_patterns:
        if pattern in upper_line:
            severity = "High"
            category = "SQL Injection"
            break
            
    return severity, category

# ==========================================
# 2. LOGIKA ANALISIS SSH (AUTH)
# ==========================================
def analyze_ssh(line):
    severity = "Low"
    category = "Normal Auth"
    
    if "Failed password" in line or "Invalid user" in line:
        severity = "High"
        category = "Brute Force Attempt"
    elif "Accepted password" in line:
        severity = "Low"
        category = "Successful Login"
        
    return severity, category

# ==========================================
# 3. FUNGSI PENGIRIMAN DATA KE API
# ==========================================
def send_to_api(message, log_type):
    # Tentukan analisis dan IP Penyerang berdasarkan jenis log
    attacker_ip = "0.0.0.0"
    
    if log_type == "Web":
        sev, cat = analyze_web(message)
        try:
            attacker_ip = message.split(' ')[0]
        except:
            pass
    elif log_type == "SSH":
        sev, cat = analyze_ssh(message)
        if "from" in message:
            try:
                attacker_ip = message.split("from")[1].strip().split()[0]
            except:
                pass

    payload = {
        "source_host": HOSTNAME,
        "source_ip": SOURCE_IP,
        "attacker_ip": attacker_ip,
        "log_type": log_type,
        "severity": sev,
        "message": message.strip(),
        "attack_category": cat
    }

    try:
        response = requests.post(API_URL, json=payload, timeout=3)
        if response.status_code == 200:
            status_icon = "🔴" if sev == "High" else "🟢"
            print(f"{status_icon} [{log_type}] Terkirim: {cat} dari {attacker_ip}")
        else:
            print(f"⚠️ API Error ({response.status_code})")
    except Exception as e:
        print(f"❌ Gagal mengirim ke API: {e}")

# ==========================================
# 4. FUNGSI PEMANTAUAN (WATCHERS)
# ==========================================
def watch_file(file_path, log_type):
    if not os.path.exists(file_path):
        print(f"❌ ERROR: File {file_path} tidak ditemukan!")
        return

    print(f"👀 Memantau [{log_type}]: {file_path}")
    with open(file_path, "r") as f:
        f.seek(0, os.SEEK_END)
        while True:
            line = f.readline()
            if not line:
                time.sleep(0.1)
                continue
            send_to_api(line, log_type)

# ==========================================
# 5. EKSEKUSI MULTITHREADING
# ==========================================
if __name__ == "__main__":
    print("==============================================")
    print("🚀 MASTER SHIPPER AKTIF (Web & SSH)")
    print(f"📡 Tujuan API: {API_URL}")
    print("==============================================")

    # Membuat dua "pekerja" yang berjalan bersamaan
    thread_web = threading.Thread(target=watch_file, args=(LOG_WEB, "Web"))
    thread_ssh = threading.Thread(target=watch_file, args=(LOG_SSH, "SSH"))

    # Memulai pekerjaan
    thread_web.start()
    thread_ssh.start()

    try:
        # Menjaga script utama tetap hidup
        thread_web.join()
        thread_ssh.join()
    except KeyboardInterrupt:
        print("\n👋 Master Shipper dihentikan.")
        sys.exit(0)