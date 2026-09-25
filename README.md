<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=32&pause=1000&color=6366F1&center=true&vCenter=true&width=700&lines=AttendSmart+%E2%80%94+Attendance+Reimagined;RFID+%2B+Face+Recognition+%2B+AI;Built+for+Real+Schools%2C+Real+Impact" alt="Typing SVG" />

<br/>

[![GitHub stars](https://img.shields.io/github/stars/ESHAAN-SHAIKH/attendSmart?style=for-the-badge&color=6366f1)](https://github.com/ESHAAN-SHAIKH/attendSmart/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/ESHAAN-SHAIKH/attendSmart?style=for-the-badge&color=8b5cf6)](https://github.com/ESHAAN-SHAIKH/attendSmart/forks)
[![License](https://img.shields.io/badge/license-ISC-blue?style=for-the-badge&color=06b6d4)](LICENSE)
[![Node](https://img.shields.io/badge/Node.js-v24-green?style=for-the-badge&logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react)](https://react.dev)
[![Python](https://img.shields.io/badge/Python-3.x-3776ab?style=for-the-badge&logo=python)](https://python.org)

<br/>

> **Manual attendance is broken.** It eats 15 minutes per class, introduces errors, and students game it.  
> **AttendSmart fixes this** — with RFID cards, live face recognition, and a dashboard that tells you everything in seconds.

</div>

---

## 📊 By the Numbers

<div align="center">

|  | Metric | Value |
|--|--------|-------|
| 🧠 | Lines of code written | **18,334** |
| ⚛️ | React components built | **36** |
| 🔌 | REST API endpoints | **9 route groups** |
| 🗄️ | MongoDB data models | **7** |
| 🐍 | Python ML scripts | **7** |
| 📸 | Face samples trained on | **600+ images** |
| 👤 | Student identities enrolled | **4** |
| 🌐 | Languages supported | **4** (EN · HI · UR · PA) |
| ⏱️ | Attendance marked in | **< 2 seconds** |
| 🧩 | User roles supported | **3** (Teacher · Admin · Government) |

</div>

---

## 🚨 The Problem We're Solving

> In India alone, **300 million+ students** attend school daily.  
> Teachers spend an average of **10–15 minutes per session** on manual roll calls.  
> That's **250+ hours per teacher per year** — wasted.

**AttendSmart cuts that to zero.**

---

## ⚡ What It Does

```
Student walks in
       │
       ├─── RFID Card Tap  ──────────────────────────────┐
       │                                                  │
       └─── Face Recognition (< 2s, 95%+ accuracy) ──────┤
                                                          ▼
                                               ✅ Attendance Marked
                                                          │
                                               📊 Dashboard Updated Live
                                                          │
                                               📱 Parent SMS Alert Sent
                                                          │
                                               📋 Report Ready to Export
```

---

## 🏗️ Architecture

```
attendSmart/
│
├── backend/                  ← Node.js · Express · MongoDB
│   ├── routes/               9 API route groups
│   │   ├── attendanceRoutes  Mark, query, export attendance
│   │   ├── authRoutes        JWT login/logout
│   │   ├── studentRoutes     CRUD student records
│   │   ├── teacherRoutes     Teacher management
│   │   ├── reportRoutes      PDF/CSV report generation
│   │   ├── alertRoutes       Absenteeism & safety alerts
│   │   ├── noticeRoutes      School notice board
│   │   ├── assignmentRoutes  Assignment tracking
│   │   └── deviceRoutes      ESP32 / RFID device management
│   ├── models/               7 MongoDB schemas
│   ├── controllers/          10 business logic controllers
│   └── services/smsService   Twilio SMS integration
│
├── frontend/                 ← React 19 · Vite · TailwindCSS
│   └── src/
│       ├── components/       36 React components
│       │   ├── admin/        Admin dashboard
│       │   ├── teacher/      Teacher & student dashboards
│       │   ├── government/   Government analytics view
│       │   ├── landing/      Landing + Registration pages
│       │   ├── chatbot/      AI assistant (OpenAI-powered)
│       │   └── ui/           Charts, search, animations
│       ├── contexts/         Auth context & state management
│       └── locales/          EN · HI · UR · PA translations
│
└── face-recognition/         ← Python · OpenCV · scikit-learn
    ├── capture_face_data.py  Capture 150 samples/student
    ├── generate_embedding.py Face → 128D vector embedding
    ├── train_model.py        SVM + One-Class classifier
    ├── integrated_face_detection.py  Live detection pipeline
    ├── face_detection_web_server.py  Flask WebSocket server
    └── face_dataset/         600+ labelled training images
```

---

## 🔥 Feature Highlights

### 🎭 Dual Verification Engine
- **RFID** via ESP32 microcontroller — instant card tap
- **Face Recognition** — SVM classifier trained on 600+ images, <2s inference
- **Hybrid mode** — requires *both* for tamper-proof attendance

### 📊 3-Role Dashboard
| Role | What They See |
|------|--------------|
| 👩‍🏫 **Teacher** | Live class attendance, manual override, weekly charts, export CSV/PDF |
| 🏫 **Admin** | School-wide analytics, device management, notice board |
| 🏛️ **Government** | District-level attendance trends, compliance reports |

### 🌏 Multilingual — Built for Bharat
Supports **English, Hindi, Urdu, Punjabi** — every UI string is translated.

### 🤖 AI Chatbot Assistant
Embedded OpenAI-powered chatbot for teachers — ask attendance questions in natural language.

### 📱 Smart Alerts
- Auto SMS to parents when a student is marked absent (via Twilio)
- Safety alerts for unusual absence patterns
- Daily digest + weekly report emails

---

## 🛠️ Tech Stack

<div align="center">

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19, Vite 7, TailwindCSS 3, Framer Motion, Recharts |
| **Backend** | Node.js 24, Express 4, MongoDB + Mongoose, JWT Auth |
| **ML / Vision** | Python, OpenCV, scikit-learn (SVM), NumPy, face embeddings |
| **Hardware** | ESP32 microcontroller, RFID RC522 reader |
| **Messaging** | Twilio SMS, i18next (4 languages) |
| **Security** | Helmet.js, bcrypt, rate limiting, express-validator |
| **AI** | OpenAI API (chatbot assistant) |

</div>

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ & npm
- Python 3.9+ with pip
- MongoDB (local or Atlas)

### 1. Backend
```bash
cd backend
npm install
# Edit .env — set your MONGODB_URI and JWT_SECRET
npm run dev          # runs on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev          # runs on http://localhost:3000
```

### 3. Face Recognition Server
```bash
cd face-recognition
pip install -r requirements.txt
python face_detection_web_server.py   # WebSocket server for live detection
```

---

## 🌱 Environment Variables

### `backend/.env`
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/attendance_system
JWT_SECRET=your_secret_here
JWT_EXPIRE=7d
ESP32_API_KEY=your_esp32_key
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
# TWILIO_PHONE_NUMBER=
```

### `frontend/.env`
```env
PORT=3000
OPENAI_API_KEY=your_openai_key
```

---

## 🗺️ Roadmap

- [x] RFID + Face Recognition dual-verification
- [x] 3-role dashboard (Teacher / Admin / Government)
- [x] 4-language i18n support
- [x] SMS alerts via Twilio
- [x] AI chatbot assistant
- [ ] Mobile app (React Native)
- [ ] Offline-first mode with SQLite sync
- [ ] Fingerprint biometric support
- [ ] WhatsApp alert integration

---

## 👥 Contributors

<div align="center">

Built with ❤️ by **Eshaan Shaikh** and the AttendSmart team.

*Turning wasted classroom minutes into learning time — one scan at a time.*

</div>

---

<div align="center">

**⭐ Star this repo if AttendSmart inspired you.**

[🐛 Report Bug](https://github.com/ESHAAN-SHAIKH/attendSmart/issues) · [💡 Request Feature](https://github.com/ESHAAN-SHAIKH/attendSmart/issues) · [📧 Contact](mailto:eshaanshaikh@example.com)

</div>
