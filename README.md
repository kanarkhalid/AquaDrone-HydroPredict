<p align="center">
  <img src="assets/banner.png" alt="AquaDrone & HydroPredict Banner" width="100%"/>
</p>

<h1 align="center">🌊 AquaDrone & HydroPredict</h1>

<p align="center">
  <strong>AI-Powered Water Monitoring & Prediction System</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python"/>
  <img src="https://img.shields.io/badge/Flask-2.x-000000?style=for-the-badge&logo=flask&logoColor=white" alt="Flask"/>
  <img src="https://img.shields.io/badge/YOLOv8-Ultralytics-00FFFF?style=for-the-badge&logo=yolo&logoColor=black" alt="YOLOv8"/>
  <img src="https://img.shields.io/badge/XGBoost-ML-FF6600?style=for-the-badge&logo=xgboost&logoColor=white" alt="XGBoost"/>
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="License"/>
</p>

<p align="center">
  An intelligent dual-application system for <strong>algae bloom detection</strong> on dam reservoirs using YOLOv8 computer vision, and <strong>water liberation prediction</strong> using XGBoost machine learning — deployed across Morocco's major dam network.
</p>

---

> [!IMPORTANT]
> **📢 Disclaimer — Simulation & Demo Project**
>
> This repository contains a **simulation and demonstration** of the AquaDrone & HydroPredict systems, developed as part of an internship project. The drone fleet, telemetry data, and dam management interfaces shown here are **simulated environments** designed to showcase the AI models and web-based dashboards.
>
> The **real-world deployment and operational use** of these models and systems — including actual drone-based algae monitoring and water liberation prediction on Moroccan dam reservoirs — will be carried out by **[ABHOER](https://abhoer.ma)**.

---

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><strong>🚁 AquaDrone — Landing Page</strong></td>
    <td align="center"><strong>💧 HydroPredict — Dashboard</strong></td>
  </tr>
  <tr>
    <td><img src="screenshots/aquadrone_landing.png" width="100%"/></td>
    <td><img src="screenshots/hydropredict_dashboard.png" width="100%"/></td>
  </tr>
  <tr>
    <td align="center"><strong>🔬 AquaDrone — Algae Detection</strong></td>
    <td align="center"><strong>🔬 HydroPredict — Algae Analysis</strong></td>
  </tr>
  <tr>
    <td><img src="screenshots/aquadrone_algae.png" width="100%"/></td>
    <td><img src="screenshots/hydropredict_algae.png" width="100%"/></td>
  </tr>
</table>

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      AI WATER MONITORING SYSTEM                 │
├────────────────────────────┬────────────────────────────────────┤
│                            │                                    │
│   🚁 AquaDrone             │   💧 HydroPredict                  │
│   ─────────────            │   ───────────────                  │
│   Algae Detection          │   Water Liberation Prediction      │
│   + Drone Fleet Mgmt       │   + Dam Management Dashboard       │
│                            │                                    │
│   ┌──────────────────┐     │   ┌──────────────────┐             │
│   │  YOLOv8 Model    │     │   │  XGBoost Model   │             │
│   │  (algea_v2.0.pt) │     │   │  (water_V2.joblib)│            │
│   └────────┬─────────┘     │   └────────┬─────────┘             │
│            │               │            │                       │
│   ┌────────▼─────────┐     │   ┌────────▼─────────┐             │
│   │ Flask API Server │     │   │ Flask API Server │             │
│   │   Port 5000      │     │   │   Port 5001      │             │
│   └────────┬─────────┘     │   └────────┬─────────┘             │
│            │               │            │                       │
│   ┌────────▼─────────┐     │   ┌────────▼─────────┐             │
│   │ Interactive Web  │     │   │ Neural Network   │             │
│   │ Dashboard + Maps │     │   │ Visualizer + Dam │             │
│   └──────────────────┘     │   └──────────────────┘             │
│                            │                                    │
└────────────────────────────┴────────────────────────────────────┘
```

---

## 🚁 AquaDrone — Algae Detection & Drone Fleet Management

> **Real-time environmental surveillance** using AI-powered drone fleets for automated algae bloom detection on dam water surfaces.

### ✨ Features

| Feature | Description |
|---------|-------------|
| 🤖 **YOLOv8 Inference** | Real-time object detection and segmentation of algae colonies on water surface images |
| 🚁 **Drone Fleet Simulation** | Live telemetry for 5 autonomous drones with battery, altitude, speed, and position tracking |
| 🗺️ **Interactive Map** | Drone positions and dam locations across 6 Moroccan reservoirs |
| 📊 **Severity Classification** | Automated algae severity levels: Clean → Low → Medium → High → Critical |
| 🔐 **Admin Dashboard** | Secure login panel for mission control and drone management |
| 📷 **Image Upload & Analysis** | Drag-and-drop image upload for instant algae detection |

### 🏗️ Covered Dam Locations

| Dam | Region | Area (km²) |
|-----|--------|------------|
| Al Wahda | Ouezzane | 38.0 |
| Bin El Ouidane | Beni Mellal | 37.5 |
| Sidi Mohammed Ben Abdellah | Rabat | 20.0 |
| Al Massira | Settat | 14.0 |
| Hassan Addakhil | Errachidia | 7.0 |
| Idriss I | Fez | 23.0 |

---

## 💧 HydroPredict — Water Liberation Prediction

> **Intelligent decision-support system** for predicting optimal water release volumes from dam reservoirs using machine learning.

### ✨ Features

| Feature | Description |
|---------|-------------|
| 🧠 **XGBoost Regression** | Trained ML model predicting water release volumes (Mm³) from 9 operational features |
| 🎛️ **Interactive Neural Network Viz** | Beautiful animated visualization of data flowing through the prediction model |
| 🏗️ **Dam Simulation** | Real-time 2D dam cross-section showing water levels, valve operations, and flow dynamics |
| 📈 **Prediction History** | Track and compare past predictions with statistical analysis |
| 🔊 **Audio Feedback** | Water liberation sound effects for an immersive experience |
| ⚡ **Decision Engine** | Automated operational recommendations: Low / Moderate / High / Critical liberation levels |

### 📊 Input Features (9 Variables)

| Feature | Unit | Description |
|---------|------|-------------|
| Débit J-1 | m³/s | Yesterday's flow rate |
| Volume Actuel | Mm³ | Current reservoir volume |
| Volume Normal | Mm³ | Normal expected volume |
| Niveau Actuel | m | Current water level |
| Niveau Normal | m | Normal water level |
| Apport | Mm³ | Inflow / water supply |
| Climat | index | Climate condition index (0–5) |
| Pluie | mm | Rainfall amount |
| Code Station | code | Dam station identifier |

---

## 🚀 Quick Start

### Prerequisites

```bash
Python 3.10+
pip (Python package manager)
```

### 1. Clone the Repository

```bash
git clone https://github.com/kanarkhalid/AquaDrone-HydroPredict.git
cd AquaDrone-HydroPredict
```

### 2. Install Dependencies

```bash
pip install flask numpy pillow
pip install ultralytics    # For YOLOv8 (AquaDrone)
pip install xgboost joblib # For XGBoost (HydroPredict)
```

### 3. Download ML Models

The trained models are not included in this repository due to their size. Download them from Google Drive:

| Model | Size | Link |
|-------|------|------|
| 🧠 **algea_v2.0.pt** (YOLOv8) | ~207 MB | [⬇️ Download from Google Drive](https://drive.google.com/file/d/1rqtnKfocnxMcv_QnCdqCrvttESGjlWPZ/view?usp=drive_link) |

> Place the downloaded model file in the **root directory** of the project (same level as `aquadrone/` and `hydropredict/`).

### 4. Run the Servers

**AquaDrone** (port 5000):
```bash
python aquadrone/app.py
```

**HydroPredict** (port 5001):
```bash
python hydropredict/app.py
```

### 5. Open in Browser

| Application | URL |
|-------------|-----|
| 🚁 AquaDrone Landing | [http://localhost:5000](http://localhost:5000) |
| 💧 HydroPredict Dashboard | [http://localhost:5001](http://localhost:5001) |
| 🔬 AquaDrone Algae Detection | [http://localhost:5000/algae](http://localhost:5000/algae) |
| 🔬 HydroPredict Algae Analysis | [http://localhost:5001/algae](http://localhost:5001/algae) |

> **Demo Credentials** — Username: `admin` / Password: `admin123`

---

## 📁 Project Structure

```
AquaDrone-HydroPredict/
│
├── 🚁 aquadrone/                    # AquaDrone Application
│   ├── app.py                       # Flask server (port 5000)
│   ├── static/
│   │   ├── css/style.css            # Styling
│   │   └── js/dashboard.js          # Dashboard logic
│   └── templates/
│       ├── landing.html             # Landing page
│       ├── login.html               # Authentication
│       ├── dashboard.html           # Drone fleet control panel
│       └── algae.html               # Image analysis page
│
├── 💧 hydropredict/                 # HydroPredict Application
│   ├── app.py                       # Flask server (port 5001)
│   ├── static/
│   │   ├── css/style.css            # Styling
│   │   ├── js/dashboard.js          # Neural net viz + dam simulation
│   │   └── audio/                   # Sound effects
│   └── templates/
│       ├── dashboard.html           # Prediction dashboard
│       ├── landing.html             # Landing page
│       ├── login.html               # Authentication
│       └── algae.html               # Algae analysis page
│
├── 📸 screenshots/                  # Application screenshots
├── 🎨 assets/                       # README assets (banner)
├── .gitignore
└── README.md
```

---

## 🧪 Tech Stack

<table>
  <tr>
    <td align="center"><strong>Category</strong></td>
    <td align="center"><strong>Technology</strong></td>
  </tr>
  <tr>
    <td>🐍 Backend</td>
    <td>Python, Flask</td>
  </tr>
  <tr>
    <td>🎨 Frontend</td>
    <td>HTML5, CSS3, JavaScript (Vanilla)</td>
  </tr>
  <tr>
    <td>🤖 CV Model</td>
    <td>YOLOv8 (Ultralytics) — Object Detection & Segmentation</td>
  </tr>
  <tr>
    <td>📊 ML Model</td>
    <td>XGBoost Regressor — Water Release Prediction</td>
  </tr>
  <tr>
    <td>📦 Serialization</td>
    <td>Joblib (XGBoost), PyTorch (.pt for YOLO)</td>
  </tr>
  <tr>
    <td>🖼️ Image Processing</td>
    <td>Pillow (PIL), NumPy</td>
  </tr>
</table>

---

## 🔮 How It Works

### Algae Detection Pipeline

```mermaid
graph LR
    A[📷 Water Image] --> B[🔄 Preprocessing]
    B --> C[🧠 YOLOv8 Inference]
    C --> D[📦 Bounding Boxes]
    D --> E[📊 Severity Score]
    E --> F[🚨 Alert System]
```

### Water Liberation Prediction Pipeline

```mermaid
graph LR
    A[📋 9 Input Features] --> B[🔄 Feature Vector]
    B --> C[🧠 XGBoost Model]
    C --> D[📊 Prediction Mm³]
    D --> E[⚡ Decision Level]
    E --> F[💧 Recommendation]
```

---

## 👤 Author

**Khalid Kanar**

- 📧 Email: [kanarkhalid2006@gmail.com](mailto:kanarkhalid2006@gmail.com)
- 🐙 GitHub: [@kanarkhalid](https://github.com/kanarkhalid)

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <strong>Made with 💙 for environmental protection and smart water management 🌍</strong>
</p>
