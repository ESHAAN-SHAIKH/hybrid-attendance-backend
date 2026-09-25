import cv2
import time
import torch
import numpy as np
from facenet_pytorch import InceptionResnetV1, MTCNN
from sklearn.preprocessing import normalize
from sklearn.metrics.pairwise import cosine_similarity
import joblib
import os
import json
import requests
from datetime import datetime, timedelta
import threading
from queue import Queue
import sqlite3
import psutil
import warnings

warnings.filterwarnings('ignore')

# ============ RURAL SCHOOL OPTIMIZED CONFIG ============
RTSP_URL = "rtsp://admin:L2E9B7FC@10.164.85.210:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif"
USE_WEBCAM = False  # Can use USB webcam as fallback
USE_LOW_POWER_MODE = True  # For solar/battery powered systems

# Multi-network configuration (for unreliable connectivity)
BACKENDS = [
    {"url": "http://localhost:5000", "name": "WiFi", "priority": 1},
    {"url": "http://10.47.29.140:5000", "name": "Ethernet", "priority": 2},
    {"url": "http://192.168.1.100:5000", "name": "Mobile Hotspot", "priority": 3}
]
ATTENDANCE_PATH = "/api/attendance/face"

# Performance tuning for low-end hardware
TARGET_WIDTH = 320 if USE_LOW_POWER_MODE else 480
TARGET_HEIGHT = 180 if USE_LOW_POWER_MODE else 270
DETECT_EVERY = 10 if USE_LOW_POWER_MODE else 5
SKIP_FRAMES = 3 if USE_LOW_POWER_MODE else 2
MIN_FACE_CONF = 0.85
COSINE_THRESHOLD = 0.55
SVM_PROB_THRESHOLD = 0.40

# Offline storage & sync
OFFLINE_DB = "offline_attendance.db"
SYNC_INTERVAL = 60  # Sync every 60 seconds (to save bandwidth)
MAX_BATCH_SYNC = 50  # Sync max 50 records at once
RETRY_FAILED_AFTER = 300  # Retry failed syncs after 5 minutes

# Power management
CHECK_POWER_EVERY = 30  # Check battery/power every 30 seconds
LOW_BATTERY_THRESHOLD = 20  # Percentage
CRITICAL_BATTERY_THRESHOLD = 10

# Threading
attendance_queue = Queue()
sync_queue = Queue()
power_status = {"battery_percent": 100, "is_charging": True, "low_power": False}

# Model config
DEVICE = 'cpu'  # Force CPU for rural deployments (more compatible)
ATTENDANCE_COOLDOWN = 300
last_attendance = {}

# Connection status with retry logic
connection_status = {
    "is_online": False,
    "current_backend": None,
    "last_check": 0,
    "check_interval": 20,  # Check less frequently to save resources
    "failed_attempts": 0,
    "backends_health": {}
}


# ============ OFFLINE DATABASE (Enhanced) ============
def init_offline_db():
    """Initialize SQLite with enhanced features for rural use"""
    conn = sqlite3.connect(OFFLINE_DB)
    cursor = conn.cursor()

    # Main attendance table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS offline_attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL,
            student_name TEXT NOT NULL,
            confidence REAL NOT NULL,
            timestamp TEXT NOT NULL,
            method TEXT DEFAULT 'FACE',
            device_id TEXT DEFAULT 'CCTV-01',
            synced INTEGER DEFAULT 0,
            sync_attempts INTEGER DEFAULT 0,
            last_sync_attempt TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Sync statistics for monitoring
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sync_stats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sync_time TEXT NOT NULL,
            records_synced INTEGER DEFAULT 0,
            records_failed INTEGER DEFAULT 0,
            backend_used TEXT,
            duration_seconds REAL
        )
    """)

    # Daily summary for quick reports
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS daily_summary (
            date TEXT PRIMARY KEY,
            total_attendance INTEGER DEFAULT 0,
            synced_count INTEGER DEFAULT 0,
            pending_count INTEGER DEFAULT 0,
            unique_students INTEGER DEFAULT 0
        )
    """)

    cursor.execute("CREATE INDEX IF NOT EXISTS idx_synced ON offline_attendance(synced)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_timestamp ON offline_attendance(timestamp)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_student ON offline_attendance(student_id)")

    conn.commit()
    conn.close()
    print("✅ Offline database initialized")


def store_offline_attendance(student_id, name, confidence):
    """Store with duplicate detection (same student within cooldown)"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()

        # Check for duplicate within cooldown period
        cooldown_time = (datetime.now() - timedelta(seconds=ATTENDANCE_COOLDOWN)).isoformat()
        cursor.execute("""
            SELECT COUNT(*) FROM offline_attendance
            WHERE student_id = ? AND timestamp > ?
        """, (student_id, cooldown_time))

        if cursor.fetchone()[0] > 0:
            conn.close()
            return False

        # Insert new record
        cursor.execute("""
            INSERT INTO offline_attendance 
            (student_id, student_name, confidence, timestamp, method, device_id, synced)
            VALUES (?, ?, ?, ?, ?, ?, 0)
        """, (student_id, name, confidence * 100, datetime.now().isoformat(), "FACE", "CCTV-01"))

        # Update daily summary
        today = datetime.now().date().isoformat()
        cursor.execute("""
            INSERT INTO daily_summary (date, total_attendance, pending_count, unique_students)
            VALUES (?, 1, 1, 1)
            ON CONFLICT(date) DO UPDATE SET
                total_attendance = total_attendance + 1,
                pending_count = pending_count + 1
        """, (today,))

        conn.commit()
        conn.close()
        print(f"💾 Stored offline: {name} (ID: {student_id})")
        return True
    except Exception as e:
        print(f"❌ Offline storage error: {e}")
        return False


def get_unsynced_records(limit=MAX_BATCH_SYNC):
    """Get unsynced records with retry logic"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()

        # Get records that haven't been synced or failed less than 3 times
        retry_time = (datetime.now() - timedelta(seconds=RETRY_FAILED_AFTER)).isoformat()
        cursor.execute("""
            SELECT id, student_id, student_name, confidence, timestamp, method, device_id
            FROM offline_attendance
            WHERE synced = 0 
            AND sync_attempts < 3
            AND (last_sync_attempt IS NULL OR last_sync_attempt < ?)
            ORDER BY created_at ASC
            LIMIT ?
        """, (retry_time, limit))

        records = cursor.fetchall()
        conn.close()
        return records
    except Exception as e:
        print(f"❌ Error fetching unsynced: {e}")
        return []


def mark_as_synced(record_id):
    """Mark record as successfully synced"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE offline_attendance
            SET synced = 1
            WHERE id = ?
        """, (record_id,))

        # Update daily summary
        cursor.execute("""
            SELECT DATE(timestamp) as date FROM offline_attendance WHERE id = ?
        """, (record_id,))
        date = cursor.fetchone()[0]

        cursor.execute("""
            UPDATE daily_summary
            SET synced_count = synced_count + 1,
                pending_count = pending_count - 1
            WHERE date = ?
        """, (date,))

        conn.commit()
        conn.close()
        return True
    except Exception as e:
        print(f"❌ Mark synced error: {e}")
        return False


def increment_sync_attempt(record_id):
    """Increment sync attempt counter"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()
        cursor.execute("""
            UPDATE offline_attendance
            SET sync_attempts = sync_attempts + 1,
                last_sync_attempt = ?
            WHERE id = ?
        """, (datetime.now().isoformat(), record_id))
        conn.commit()
        conn.close()
    except:
        pass


def get_pending_count():
    """Get count of pending records"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM offline_attendance WHERE synced = 0")
        count = cursor.fetchone()[0]
        conn.close()
        return count
    except:
        return 0


# ============ POWER MANAGEMENT (For Solar/Battery) ============
def check_power_status():
    """Check battery/power status"""
    try:
        battery = psutil.sensors_battery()
        if battery:
            power_status["battery_percent"] = battery.percent
            power_status["is_charging"] = battery.power_plugged
            power_status["low_power"] = battery.percent < LOW_BATTERY_THRESHOLD

            if battery.percent < CRITICAL_BATTERY_THRESHOLD:
                print(f"🔋 CRITICAL: Battery at {battery.percent}%")
            elif battery.percent < LOW_BATTERY_THRESHOLD:
                print(f"⚠️ LOW BATTERY: {battery.percent}%")
        else:
            # Assume plugged in if no battery detected
            power_status["battery_percent"] = 100
            power_status["is_charging"] = True
            power_status["low_power"] = False
    except:
        power_status["battery_percent"] = 100
        power_status["is_charging"] = True
        power_status["low_power"] = False


def power_monitor_worker():
    """Background thread to monitor power"""
    while True:
        time.sleep(CHECK_POWER_EVERY)
        check_power_status()


# ============ CONNECTIVITY CHECKER (Enhanced) ============
def check_backend_connectivity(backend_config, timeout=3):
    """Check backend with health tracking"""
    try:
        url = backend_config["url"]
        response = requests.get(f"{url}/health", timeout=timeout)

        if response.status_code == 200:
            connection_status["backends_health"][url] = {
                "status": "healthy",
                "last_success": time.time()
            }
            return True
        return False
    except:
        connection_status["backends_health"][url] = {
            "status": "unreachable",
            "last_check": time.time()
        }
        return False


def get_active_backend():
    """Get best available backend based on priority"""
    current_time = time.time()

    # Check connectivity periodically
    if current_time - connection_status["last_check"] > connection_status["check_interval"]:
        connection_status["last_check"] = current_time

        # Try backends in priority order
        for backend in sorted(BACKENDS, key=lambda x: x["priority"]):
            if check_backend_connectivity(backend):
                connection_status["is_online"] = True
                connection_status["current_backend"] = backend
                connection_status["failed_attempts"] = 0
                return backend

        # All backends failed
        connection_status["is_online"] = False
        connection_status["current_backend"] = None
        connection_status["failed_attempts"] += 1

        # Increase check interval after failures (exponential backoff)
        if connection_status["failed_attempts"] > 3:
            connection_status["check_interval"] = min(60, 20 * connection_status["failed_attempts"])

        return None

    return connection_status["current_backend"]


# ============ SYNC WORKER (Bandwidth Optimized) ============
def sync_worker():
    """Smart sync with bandwidth optimization"""
    while True:
        try:
            time.sleep(SYNC_INTERVAL)

            # Skip sync if low battery and not charging
            if power_status["low_power"] and not power_status["is_charging"]:
                print("⚡ Low power - skipping sync")
                continue

            backend = get_active_backend()
            if not backend:
                continue

            unsynced = get_unsynced_records()
            if not unsynced:
                continue

            print(f"\n🔄 Syncing {len(unsynced)} records via {backend['name']}...")
            sync_start = time.time()
            synced_count = 0
            failed_count = 0

            for record in unsynced:
                record_id, student_id, name, confidence, timestamp, method, device_id = record

                payload = {
                    "student_id": student_id,
                    "confidence": float(confidence),
                    "timestamp": timestamp,
                    "method": method,
                    "device_id": device_id
                }

                try:
                    response = requests.post(
                        f"{backend['url']}{ATTENDANCE_PATH}",
                        json=payload,
                        timeout=5
                    )

                    if response.status_code == 201:
                        mark_as_synced(record_id)
                        synced_count += 1
                    else:
                        increment_sync_attempt(record_id)
                        failed_count += 1

                except Exception as e:
                    increment_sync_attempt(record_id)
                    failed_count += 1
                    print(f"❌ Sync failed: {name} - {e}")
                    break

            # Log sync statistics
            duration = time.time() - sync_start
            log_sync_stats(synced_count, failed_count, backend['name'], duration)

            if synced_count > 0:
                print(f"✅ Synced {synced_count}/{len(unsynced)} records in {duration:.1f}s")

        except Exception as e:
            print(f"❌ Sync worker error: {e}")


def log_sync_stats(synced, failed, backend, duration):
    """Log sync statistics for monitoring"""
    try:
        conn = sqlite3.connect(OFFLINE_DB)
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO sync_stats (sync_time, records_synced, records_failed, backend_used, duration_seconds)
            VALUES (?, ?, ?, ?, ?)
        """, (datetime.now().isoformat(), synced, failed, backend, duration))
        conn.commit()
        conn.close()
    except:
        pass


# ============ ATTENDANCE WORKER ============
def attendance_worker():
    """Process attendance queue"""
    while True:
        try:
            data = attendance_queue.get()
            if data is None:
                break

            student_id, name, confidence = data
            current_time = time.time()

            # Check cooldown
            if student_id in last_attendance:
                if current_time - last_attendance[student_id] < ATTENDANCE_COOLDOWN:
                    continue

            backend = get_active_backend()

            # Try online first (if not low power)
            if backend and not (power_status["low_power"] and not power_status["is_charging"]):
                payload = {
                    "student_id": student_id,
                    "confidence": float(confidence * 100),
                    "timestamp": datetime.now().isoformat(),
                    "method": "FACE",
                    "device_id": "CCTV-01"
                }

                try:
                    response = requests.post(
                        f"{backend['url']}{ATTENDANCE_PATH}",
                        json=payload,
                        timeout=3
                    )

                    if response.status_code == 201:
                        last_attendance[student_id] = current_time
                        print(f"✅ Attendance ({backend['name']}): {name} (ID: {student_id})")
                    else:
                        store_offline_attendance(student_id, name, confidence)
                        last_attendance[student_id] = current_time

                except Exception as e:
                    store_offline_attendance(student_id, name, confidence)
                    last_attendance[student_id] = current_time
            else:
                # Offline mode
                store_offline_attendance(student_id, name, confidence)
                last_attendance[student_id] = current_time

        except Exception as e:
            print(f"❌ Attendance error: {e}")
        finally:
            attendance_queue.task_done()


# ============ LOAD DATA ============
try:
    with open("students.json", "r") as f:
        students_data = json.load(f)
    students_map = {s['name'].lower(): s for s in students_data}
    print(f"✅ Loaded {len(students_map)} students")
except Exception as e:
    print(f"⚠️ Could not load students.json: {e}")
    students_map = {}

# ============ LOAD MODELS (CPU Optimized) ============
print("⏳ Loading models (CPU mode for compatibility)...")
resnet = InceptionResnetV1(pretrained='vggface2').eval().to(DEVICE)
mtcnn = MTCNN(keep_all=True, device='cpu',
              min_face_size=30, thresholds=[0.6, 0.7, 0.8])

base = os.path.dirname(os.path.realpath(__file__))
emb_path = os.path.join(base, "embeddings.npy")
labels_path = os.path.join(base, "embedding_labels.npy")
label_map_path = os.path.join(base, "label_map.npy")

if not all(os.path.exists(p) for p in [emb_path, labels_path, label_map_path]):
    raise FileNotFoundError("❌ Model files missing")

embeddings_db = normalize(np.load(emb_path))
labels_db = np.load(labels_path)
label_map = np.load(label_map_path, allow_pickle=True).item()

unique_labels = np.unique(labels_db)
class_means_matrix = np.vstack([np.mean(embeddings_db[labels_db == u], axis=0) for u in unique_labels])

# Load classifier
model = None
model_type = "none"
svm_path = os.path.join(base, "svm_model.joblib")

if os.path.exists(svm_path):
    model = joblib.load(svm_path)
    model_type = "svm"
    print("✅ Loaded  model")

print(f"✅ Models ready (CPU mode)")


def get_student_info(name):
    """Get student info"""
    return students_map.get(name.lower())


# ============ INITIALIZATION ============
init_offline_db()
check_power_status()

# Start background threads
attendance_thread = threading.Thread(target=attendance_worker, daemon=True)
attendance_thread.start()

sync_thread = threading.Thread(target=sync_worker, daemon=True)
sync_thread.start()

power_thread = threading.Thread(target=power_monitor_worker, daemon=True)
power_thread.start()

# Initial connectivity check
print("\n🔍 Checking connectivity...")
get_active_backend()
if connection_status["is_online"]:
    backend = connection_status["current_backend"]
    print(f"✅ Connected via: {backend['name']}")
else:
    print("⚠️ OFFLINE MODE - Will sync when connected")

pending = get_pending_count()
if pending > 0:
    print(f"📊 {pending} records pending sync")

# ============ CAMERA SETUP ============
print("📷 Initializing camera...")

# Try RTSP first, fallback to webcam
cap = None
if not USE_WEBCAM:
    cap = cv2.VideoCapture(RTSP_URL, cv2.CAP_FFMPEG)
    if not cap.isOpened():
        print("⚠️ RTSP failed, trying webcam...")
        cap = cv2.VideoCapture(0)
else:
    cap = cv2.VideoCapture(0)

if not cap.isOpened():
    raise Exception("❌ Cannot open camera")

cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
cap.set(cv2.CAP_PROP_FPS, 10 if USE_LOW_POWER_MODE else 15)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, TARGET_WIDTH)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, TARGET_HEIGHT)

print("✅ Camera ready\n")
print("=" * 50)
print("🏫 RURAL SCHOOL ATTENDANCE SYSTEM ACTIVE")
print("=" * 50)

# ============ MAIN LOOP ============
frame_id = 0
detection_boxes = None
detection_names = {}
last_status_print = 0

while True:
    # Flush buffer
    for _ in range(2):
        ret = cap.grab()

    ret, frame = cap.retrieve()

    if not ret or frame is None:
        time.sleep(0.01)
        continue

    frame_id += 1

    # Skip frames in low power mode
    if frame_id % SKIP_FRAMES != 0:
        continue

    frame_small = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
    h, w = frame_small.shape[:2]

    # Detection
    if frame_id % DETECT_EVERY == 0:
        # Skip detection if critical battery
        if power_status["battery_percent"] < CRITICAL_BATTERY_THRESHOLD and not power_status["is_charging"]:
            continue

        try:
            rgb_small = cv2.cvtColor(frame_small, cv2.COLOR_BGR2RGB)
            detection_boxes, probs = mtcnn.detect(rgb_small)
            detection_names = {}

            if detection_boxes is not None and len(detection_boxes) > 0:
                for i, box in enumerate(detection_boxes):
                    prob = probs[i] if probs is not None else 1.0
                    if prob < MIN_FACE_CONF:
                        continue

                    x1, y1, x2, y2 = [int(v) for v in box]
                    x1, y1 = max(0, x1), max(0, y1)
                    x2, y2 = min(w - 1, x2), min(h - 1, y2)

                    if x2 <= x1 or y2 <= y1:
                        continue

                    face = frame_small[y1:y2, x1:x2]
                    if face.size == 0:
                        continue

                    face_resized = cv2.resize(face, (160, 160))
                    rgb_face = cv2.cvtColor(face_resized, cv2.COLOR_BGR2RGB)
                    t = torch.tensor(rgb_face, dtype=torch.float32).permute(2, 0, 1).unsqueeze(0)
                    t = (t - 127.5) / 128.0

                    with torch.no_grad():
                        emb = resnet(t).detach().cpu().numpy()
                    emb = emb / np.linalg.norm(emb, axis=1, keepdims=True)

                    name = "Unknown"
                    confidence = 0.0

                    if model_type == "svm":
                        try:
                            probs_out = model.predict_proba(emb)[0]
                            pred_idx = int(np.argmax(probs_out))
                            pred_label = model.classes_[pred_idx]
                            sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                            cos_dist = 1 - sims[np.argmax(sims)]

                            if probs_out[pred_idx] >= SVM_PROB_THRESHOLD and cos_dist <= COSINE_THRESHOLD:
                                name = label_map[int(pred_label)]
                                confidence = probs_out[pred_idx]
                        except:
                            pass
                    else:
                        sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                        best = np.argmax(sims)
                        if (1 - sims[best]) <= COSINE_THRESHOLD:
                            name = label_map[int(unique_labels[best])]
                            confidence = sims[best]

                    detection_names[i] = {"name": name, "confidence": confidence, "box": (x1, y1, x2, y2)}

                    if name != "Unknown":
                        student_info = get_student_info(name)
                        if student_info:
                            attendance_queue.put((student_info['roll_number'], name, confidence))

        except Exception as e:
            print(f"❌ Detection error: {e}")

    # Draw detections
    if detection_boxes is not None and len(detection_names) > 0:
        for i, data in detection_names.items():
            name = data["name"]
            x1, y1, x2, y2 = data["box"]

            color = (0, 255, 0) if name != "Unknown" else (0, 0, 255)
            cv2.rectangle(frame_small, (x1, y1), (x2, y2), color, 2)

            display_text = name
            student_info = get_student_info(name)
            if student_info:
                display_text = f"{name} | {student_info['std']}{student_info['div']}"

            cv2.putText(frame_small, display_text, (x1, max(15, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)

    # Status overlay
    status_y = 15

    # Connection status
    if connection_status["is_online"]:
        backend = connection_status["current_backend"]
        status_text = f"ONLINE: {backend['name']}"
        status_color = (0, 255, 0)
    else:
        status_text = "OFFLINE MODE"
        status_color = (0, 0, 255)

    cv2.putText(frame_small, status_text, (5, status_y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.4, status_color, 1)

    # Pending records
    pending = get_pending_count()
    if pending > 0:
        cv2.putText(frame_small, f"Pending: {pending}", (5, status_y + 15),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 0), 1)

    # Battery status
    if power_status["battery_percent"] < 100:
        battery_color = (0, 255, 0) if power_status["is_charging"] else (0, 0, 255)
        if power_status["battery_percent"] < LOW_BATTERY_THRESHOLD:
            battery_color = (0, 165, 255)

        battery_text = f"🔋 {int(power_status['battery_percent'])}%"
        if power_status["is_charging"]:
            battery_text += " ⚡"

        cv2.putText(frame_small, battery_text, (5, status_y + 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, battery_color, 1)

    cv2.imshow("Rural School Attendance", frame_small)

    # Print periodic status
    if time.time() - last_status_print > 30:
        last_status_print = time.time()
        print(
            f"📊 Status: Pending={pending}, Battery={int(power_status['battery_percent'])}%, Online={connection_status['is_online']}")

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

# ============ CLEANUP ============
print("\n🛑 Shutting down...")
attendance_queue.put(None)
attendance_thread.join(timeout=2)
cap.release()
cv2.destroyAllWindows()

pending = get_pending_count()
print(f"📊 Final status: {pending} records pending sync")
print("👋 System stopped")