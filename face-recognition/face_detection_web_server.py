import cv2
import time
import torch
import numpy as np
from facenet_pytorch import InceptionResnetV1, MTCNN
from sklearn.preprocessing import normalize
from sklearn.metrics.pairwise import cosine_similarity
import joblib
# from deepface import DeepFace   # disabled by default (heavy)
import os
import json

# ------------ CONFIG ----------------
RTSP_URL = "rtsp://admin:L2E9B7FC@172.20.10.2:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif"
USE_WEBCAM = False

# Performance tuning
TARGET_WIDTH = 640          # target frame width (small is faster)
TARGET_HEIGHT = 360         # target frame height
CAP_BUFFERSIZE = 1          # small buffer to reduce latency
DETECT_EVERY = 3            # run face detection every N frames (>=1)
DEEPFACE_ENABLED = False    # disable heavy DeepFace by default
EMO_EVERY_N = 10            # if DeepFace enabled, run every N frames per face

# Model / thresholds
DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'
MIN_FACE_CONF = 0.95
COSINE_THRESHOLD = 0.45
SVM_PROB_THRESHOLD = 0.50

# ------------ STATE -----------------
people = set()
tracks = {}   # track key -> FaceTrack

# Load students JSON (optional)
try:
    students_data = json.load(open("students.json"))
except Exception:
    students_data = []

# ------------ LOAD MODELS --------------
print("Loading models...")
resnet = InceptionResnetV1(pretrained='vggface2').eval().to(DEVICE)
# keep_all=True so mtcnn.detect returns multiple boxes if present
mtcnn = MTCNN(keep_all=True, device=DEVICE if DEVICE == 'cuda' else 'cpu')

base = os.path.dirname(os.path.realpath(__file__))
emb_path = os.path.join(base, "embeddings.npy")
labels_path = os.path.join(base, "embedding_labels.npy")
label_map_path = os.path.join(base, "label_map.npy")

if not (os.path.exists(emb_path) and os.path.exists(labels_path) and os.path.exists(label_map_path)):
    raise FileNotFoundError("embeddings.npy, embedding_labels.npy or label_map.npy missing")

embeddings_db = normalize(np.load(emb_path))
labels_db = np.load(labels_path)
label_map = np.load(label_map_path, allow_pickle=True).item()

unique_labels = np.unique(labels_db)
class_means_matrix = np.vstack([np.mean(embeddings_db[labels_db == u], axis=0) for u in unique_labels])

model = None
model_type = "none"
svm_path = os.path.join(base, "svm_model.joblib")
oneclass_path = os.path.join(base, "oneclass_model.joblib")
if os.path.exists(svm_path):
    model = joblib.load(svm_path)
    model_type = "svm"
    print("Loaded SVM model.")
elif os.path.exists(oneclass_path):
    model = joblib.load(oneclass_path)
    model_type = "oneclass"
    print("Loaded OneClass model.")
else:
    print("No classifier file found. Using cosine-only matching.")

print("Models loaded. Device:", DEVICE)

# ------------ CAMERA SETUP --------------
# Try to use FFMPEG backend for RTSP if available (improves latency/compat)
if USE_WEBCAM:
    cap = cv2.VideoCapture(0)
else:
    # Try FFMPEG backend first (some OpenCV builds)
    try:
        cap = cv2.VideoCapture(RTSP_URL, cv2.CAP_FFMPEG)
    except Exception:
        cap = cv2.VideoCapture(RTSP_URL)

if not cap.isOpened():
    raise Exception("Camera not opening!")

# Set small buffer and target resolution (helps latency & speed)
try:
    cap.set(cv2.CAP_PROP_BUFFERSIZE, CAP_BUFFERSIZE)
except Exception:
    pass

# set desired capture size (many IP cams ignore this for RTSP but some respond)
cap.set(cv2.CAP_PROP_FRAME_WIDTH, TARGET_WIDTH)
cap.set(cv2.CAP_PROP_FRAME_HEIGHT, TARGET_HEIGHT)

print("Camera opened successfully.")

# ------------ FACE TRACK CLASS -------------
class FaceTrack:
    def __init__(self, name):
        self.name = name
        self.last_emo_frame = -999
        self.emotion = "N/A"

# ------------ MAIN LOOP --------------
frame_id = 0
t_last = time.time()
fps_list = []

# Reserve variables for reused tensors to reduce allocations (micro-optimization)
while True:
    ret, frame = cap.read()
    if not ret or frame is None:
        print("Frame read failed — retrying...")
        time.sleep(0.05)
        continue

    frame_id += 1

    # Resize input frame right away to target small resolution for processing
    # Keep a copy for drawing at same size (we draw onto the small frame)
    frame_small = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
    h, w = frame_small.shape[:2]

    boxes = None
    probs = None

    # Run detection only every N frames
    if frame_id % max(1, DETECT_EVERY) == 0:
        # MTCNN expects RGB
        try:
            rgb_small = cv2.cvtColor(frame_small, cv2.COLOR_BGR2RGB)
            boxes, probs = mtcnn.detect(rgb_small)
        except Exception as e:
            print("Detection error:", e)
            boxes, probs = None, None

    # If boxes found - ensure shapes and iterate
    if boxes is not None and len(boxes) > 0:
        # boxes are in coordinates w.r.t frame_small
        for i, box in enumerate(boxes):
            prob = probs[i] if probs is not None else 1.0
            if prob < MIN_FACE_CONF:
                continue

            x1, y1, x2, y2 = map(int, box)
            # clip
            x1, y1 = max(0, x1), max(0, y1)
            x2, y2 = min(w - 1, x2), min(h - 1, y2)
            if x2 <= x1 or y2 <= y1:
                continue

            face = frame_small[y1:y2, x1:x2]
            if face.size == 0:
                continue

            # Resize to 160x160 for resnet
            face_resized = cv2.resize(face, (160, 160))
            rgb_face = cv2.cvtColor(face_resized, cv2.COLOR_BGR2RGB)

            # Prepare tensor
            t = torch.tensor(rgb_face, dtype=torch.float32).permute(2, 0, 1).unsqueeze(0).to(DEVICE)
            t = (t - 127.5) / 128.0

            # Embedding (no grad)
            with torch.no_grad():
                emb = resnet(t).detach().cpu().numpy()
            # normalize properly on axis=1 (batch dim)
            emb = emb / np.linalg.norm(emb, axis=1, keepdims=True)

            # ------------ IDENTIFICATION -------------
            name = "Unknown"
            is_known = False

            if model_type == "svm":
                try:
                    probs_out = model.predict_proba(emb)[0]
                    pred_idx = int(np.argmax(probs_out))
                    pred_label = model.classes_[pred_idx]
                    sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                    cos_dist = 1 - sims[np.argmax(sims)]
                    is_known = (probs_out[pred_idx] >= SVM_PROB_THRESHOLD) and (cos_dist <= COSINE_THRESHOLD)
                    if is_known:
                        name = label_map[int(pred_label)]
                        people.add(name)
                except Exception as e:
                    # fallback to cosine only
                    sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                    best = np.argmax(sims)
                    if (1 - sims[best]) <= COSINE_THRESHOLD:
                        name = label_map[int(unique_labels[best])]
                        people.add(name)
            elif model_type == "oneclass":
                try:
                    pred = model.predict(emb.reshape(1, -1))[0]
                    if pred == 1:
                        # when only one label known
                        u = np.unique(labels_db)
                        if len(u) == 1:
                            name = label_map[int(u[0])]
                        else:
                            name = "Known"
                        is_known = True
                        people.add(name)
                    else:
                        name = "Unknown"
                except Exception:
                    sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                    best = np.argmax(sims)
                    if (1 - sims[best]) <= COSINE_THRESHOLD:
                        name = label_map[int(unique_labels[best])]
                        people.add(name)
            else:
                # cosine-only matching
                sims = cosine_similarity(emb.reshape(1, -1), class_means_matrix)[0]
                best = np.argmax(sims)
                if (1 - sims[best]) <= COSINE_THRESHOLD:
                    name = label_map[int(unique_labels[best])]
                    people.add(name)

            # ------------ EMOTION (disabled by default) -------------
            track_key = f"{name}_{x1}_{y1}_{x2}_{y2}"
            if track_key not in tracks:
                tracks[track_key] = FaceTrack(name)
            tr = tracks[track_key]

            if DEEPFACE_ENABLED:
                if frame_id - tr.last_emo_frame >= EMO_EVERY_N:
                    try:
                        # If you enable DeepFace, uncomment import and this block.
                        emo = DeepFace.analyze(face, actions=['emotion'], enforce_detection=False)
                        tr.emotion = emo[0]['dominant_emotion'] if isinstance(emo, list) else emo['dominant_emotion']
                    except Exception:
                        tr.emotion = "N/A"
                    tr.last_emo_frame = frame_id
            else:
                tr.emotion = "N/A"

            # ------------ DRAW ON SMALL FRAME -------------
            color = (0, 255, 0) if name != "Unknown" else (0, 0, 255)
            cv2.rectangle(frame_small, (x1, y1), (x2, y2), color, 2)
            cv2.putText(frame_small, f"{name} | {tr.emotion}", (x1, max(15, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

    # ------------ FPS -------------
    t_now = time.time()
    dt = t_now - t_last if t_now != t_last else 1e-6
    t_last = t_now
    fps = 1.0 / dt
    fps_list.append(fps)
    if len(fps_list) > 30:
        fps_list.pop(0)
    avg_fps = sum(fps_list) / len(fps_list)
    cv2.putText(frame_small, f"FPS: {avg_fps:.2f}", (10, 25),
                cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)

    # ------------ SHOW FRAME -------------
    cv2.imshow("Camera Feed (small)", frame_small)

    key = cv2.waitKey(1) & 0xFF
    if key == ord('q'):
        break

# cleanup
cap.release()
cv2.destroyAllWindows()
