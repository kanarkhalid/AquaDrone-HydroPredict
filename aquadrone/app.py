"""
AquaDrone — Algae Detection Drone Fleet Management Server
Flask backend with simulated drone telemetry and real YOLO inference.
"""

import os
import io
import base64
import random
import time
import threading
import uuid
from datetime import datetime, timezone
from functools import wraps

from flask import (
    Flask, jsonify, request, render_template,
    redirect, url_for, session, flash
)

# ---------------------------------------------------------------------------
# App Setup
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(BASE_DIR)

app = Flask(
    __name__,
    static_folder=os.path.join(BASE_DIR, "static"),
    template_folder=os.path.join(BASE_DIR, "templates"),
)
app.secret_key = "aquadrone-secret-key-2024"

# ---------------------------------------------------------------------------
# Auth (demo credentials)
# ---------------------------------------------------------------------------
ADMIN_USER = "admin"
ADMIN_PASS = "admin123"


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get("logged_in"):
            return redirect(url_for("login"))
        return f(*args, **kwargs)
    return decorated


# ---------------------------------------------------------------------------
# YOLO Model (lazy-loaded)
# ---------------------------------------------------------------------------
_yolo_model = None
MODEL_PATH = os.path.join(PARENT_DIR, "algea_v2.0.pt")


def get_model():
    """Lazy-load the YOLO model so the server starts fast."""
    global _yolo_model
    if _yolo_model is None:
        try:
            from ultralytics import YOLO
            _yolo_model = YOLO(MODEL_PATH)
            print(f"[AquaDrone] YOLO model loaded from {MODEL_PATH}")
        except Exception as e:
            print(f"[AquaDrone] Could not load YOLO model: {e}")
    return _yolo_model


# ---------------------------------------------------------------------------
# Predefined Locations (Moroccan Dams)
# ---------------------------------------------------------------------------
LOCATIONS = [
    {"id": "wahda",        "name": "Al Wahda Dam",                   "region": "Ouezzane",    "lat": 34.90, "lng": -5.47, "area_km2": 38.0},
    {"id": "binelouidane", "name": "Bin El Ouidane Dam",             "region": "Beni Mellal", "lat": 32.10, "lng": -6.47, "area_km2": 37.5},
    {"id": "smba",         "name": "Sidi Mohammed Ben Abdellah Dam", "region": "Rabat",       "lat": 33.93, "lng": -6.72, "area_km2": 20.0},
    {"id": "massira",      "name": "Al Massira Dam",                 "region": "Settat",      "lat": 32.50, "lng": -7.60, "area_km2": 14.0},
    {"id": "addakhil",     "name": "Hassan Addakhil Dam",            "region": "Errachidia",  "lat": 31.95, "lng": -4.35, "area_km2": 7.0},
    {"id": "idriss",       "name": "Idriss I Dam",                   "region": "Fez",         "lat": 34.10, "lng": -4.58, "area_km2": 23.0},
]

# ---------------------------------------------------------------------------
# Simulated Drone Fleet
# ---------------------------------------------------------------------------
DRONE_NAMES = ["Falcon-01", "Heron-02", "Eagle-03", "Osprey-04", "Hawk-05"]


def _make_drone(idx: int) -> dict:
    loc = LOCATIONS[idx % len(LOCATIONS)]
    status = "online" if idx < 3 else ("scanning" if idx == 3 else "offline")
    return {
        "id": f"drone-{idx + 1}",
        "name": DRONE_NAMES[idx],
        "status": status,
        "battery": random.randint(40, 100),
        "lat": loc["lat"] + random.uniform(-0.05, 0.05),
        "lng": loc["lng"] + random.uniform(-0.05, 0.05),
        "altitude": random.randint(20, 120),
        "speed": round(random.uniform(0, 15), 1),
        "target": loc,
        "model_version": "algea_v2.0",
        "detections": random.randint(0, 45),
        "area_scanned": round(random.uniform(0, loc["area_km2"] * 0.6), 2),
        "last_seen": datetime.now(timezone.utc).isoformat(),
        "mission_start": None,
    }


DRONES: dict[str, dict] = {}
for i in range(len(DRONE_NAMES)):
    d = _make_drone(i)
    DRONES[d["id"]] = d

# Detection history log
DETECTION_LOG = []


# ---------------------------------------------------------------------------
# Background telemetry updater
# ---------------------------------------------------------------------------
def _telemetry_loop():
    while True:
        time.sleep(4)
        for drone in DRONES.values():
            if drone["status"] == "offline":
                if random.random() < 0.05:
                    drone["status"] = "online"
                    drone["battery"] = random.randint(80, 100)
                continue

            drone["battery"] = max(0, round(drone["battery"] - random.uniform(0.1, 0.5), 1))
            if drone["battery"] <= 0:
                drone["status"] = "offline"
                continue

            drone["lat"] += random.uniform(-0.002, 0.002)
            drone["lng"] += random.uniform(-0.002, 0.002)
            drone["altitude"] = max(10, drone["altitude"] + random.randint(-3, 3))
            drone["speed"] = max(0, round(drone["speed"] + random.uniform(-1, 1), 1))
            drone["last_seen"] = datetime.now(timezone.utc).isoformat()

            if drone["status"] == "scanning":
                drone["detections"] += random.randint(0, 3)
                drone["area_scanned"] = round(drone["area_scanned"] + random.uniform(0.01, 0.1), 2)


threading.Thread(target=_telemetry_loop, daemon=True).start()

# ---------------------------------------------------------------------------
# Routes — Pages
# ---------------------------------------------------------------------------

@app.route("/")
def landing():
    return render_template("landing.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form.get("username", "")
        password = request.form.get("password", "")
        if username == ADMIN_USER and password == ADMIN_PASS:
            session["logged_in"] = True
            session["username"] = username
            return redirect(url_for("dashboard"))
        else:
            flash("Invalid credentials. Please try again.", "error")
    return render_template("login.html")


@app.route("/dashboard")
@login_required
def dashboard():
    return render_template("dashboard.html")


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("landing"))


@app.route("/algae")
def algae():
    """Algae detection page — upload an image and detect algae."""
    return render_template("algae.html")


@app.route("/api/algae-detect", methods=["POST"])
def api_algae_detect():
    """Run YOLO inference on an uploaded image and return annotated result."""
    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    img_data = request.files["image"].read()
    if not img_data:
        return jsonify({"error": "Empty image file"}), 400

    model = get_model()
    if model is None:
        # Simulated detection if model not available
        num_det = random.randint(0, 10)
        confs = [round(random.uniform(0.3, 0.95), 2) for _ in range(num_det)] if num_det else []
        return jsonify({
            "num_detections": num_det,
            "confidences": confs,
            "avg_confidence": round(sum(confs) / len(confs), 2) if confs else 0,
            "image": None,
            "simulated": True,
        })

    try:
        from PIL import Image as PILImage
        import numpy as np

        img = PILImage.open(io.BytesIO(img_data))
        results = model.predict(source=np.array(img), conf=0.05, save=False)
        result = results[0]

        num_detections = len(result.boxes) if result.boxes is not None else 0
        confidences = []
        if result.boxes is not None and result.boxes.conf is not None:
            confidences = [round(float(c), 2) for c in result.boxes.conf]

        annotated = result.plot()
        annotated_rgb = annotated[:, :, ::-1]
        pil_img = PILImage.fromarray(annotated_rgb)

        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=85)
        buf.seek(0)
        img_b64 = base64.b64encode(buf.read()).decode("utf-8")

        return jsonify({
            "num_detections": num_detections,
            "confidences": confidences,
            "avg_confidence": round(sum(confidences) / len(confidences), 2) if confidences else 0,
            "image": f"data:image/jpeg;base64,{img_b64}",
            "simulated": False,
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ---------------------------------------------------------------------------
# Routes — API
# ---------------------------------------------------------------------------

@app.route("/api/drones")
@login_required
def api_drones():
    return jsonify(list(DRONES.values()))


@app.route("/api/drones/<drone_id>")
@login_required
def api_drone_detail(drone_id):
    drone = DRONES.get(drone_id)
    if not drone:
        return jsonify({"error": "Drone not found"}), 404
    return jsonify(drone)


@app.route("/api/drones/<drone_id>/target", methods=["POST"])
@login_required
def api_set_target(drone_id):
    drone = DRONES.get(drone_id)
    if not drone:
        return jsonify({"error": "Drone not found"}), 404
    data = request.json or {}
    loc_id = data.get("location_id")
    loc = next((l for l in LOCATIONS if l["id"] == loc_id), None)
    if not loc:
        return jsonify({"error": "Location not found"}), 404
    drone["target"] = loc
    drone["lat"] = loc["lat"] + random.uniform(-0.03, 0.03)
    drone["lng"] = loc["lng"] + random.uniform(-0.03, 0.03)
    return jsonify(drone)


@app.route("/api/drones/<drone_id>/start", methods=["POST"])
@login_required
def api_start_mission(drone_id):
    drone = DRONES.get(drone_id)
    if not drone:
        return jsonify({"error": "Drone not found"}), 404
    if drone["status"] == "offline":
        drone["battery"] = random.randint(80, 100)
    drone["status"] = "scanning"
    drone["mission_start"] = datetime.now(timezone.utc).isoformat()
    drone["detections"] = 0
    drone["area_scanned"] = 0.0
    return jsonify(drone)


@app.route("/api/drones/<drone_id>/stop", methods=["POST"])
@login_required
def api_stop_mission(drone_id):
    drone = DRONES.get(drone_id)
    if not drone:
        return jsonify({"error": "Drone not found"}), 404
    drone["status"] = "online"
    drone["mission_start"] = None
    drone["speed"] = 0
    return jsonify(drone)


@app.route("/api/drones/<drone_id>/detect", methods=["POST"])
@login_required
def api_detect(drone_id):
    """Run YOLO inference on an uploaded or sample image."""
    drone = DRONES.get(drone_id)
    if not drone:
        return jsonify({"error": "Drone not found"}), 404

    model = get_model()
    if model is None:
        # Return simulated detection if model not available
        num_det = random.randint(1, 8)
        confs = [round(random.uniform(0.3, 0.95), 2) for _ in range(num_det)]
        detection = {
            "drone_id": drone_id,
            "image": None,
            "num_detections": num_det,
            "confidences": confs,
            "avg_confidence": round(sum(confs) / len(confs), 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "location": drone["target"]["name"],
            "simulated": True,
        }
        drone["detections"] += num_det
        DETECTION_LOG.append(detection)
        return jsonify(detection)

    # Check for uploaded file
    img_data = None
    if "image" in request.files:
        img_data = request.files["image"].read()
    else:
        # Use sample images if available
        sample_paths = [
            os.path.join(PARENT_DIR, "1.jpg"),
            os.path.join(PARENT_DIR, "2.jpg"),
        ]
        available = [p for p in sample_paths if os.path.exists(p)]
        if available:
            with open(random.choice(available), "rb") as f:
                img_data = f.read()

    if not img_data:
        return jsonify({"error": "No image available for inference"}), 400

    try:
        from PIL import Image as PILImage
        import numpy as np

        img = PILImage.open(io.BytesIO(img_data))
        results = model.predict(source=np.array(img), conf=0.1, save=False)
        result = results[0]

        num_detections = len(result.boxes) if result.boxes is not None else 0
        confidences = []
        if result.boxes is not None and result.boxes.conf is not None:
            confidences = [round(float(c), 2) for c in result.boxes.conf]

        annotated = result.plot()
        annotated_rgb = annotated[:, :, ::-1]
        pil_img = PILImage.fromarray(annotated_rgb)

        buf = io.BytesIO()
        pil_img.save(buf, format="JPEG", quality=85)
        buf.seek(0)
        img_b64 = base64.b64encode(buf.read()).decode("utf-8")

        drone["detections"] += num_detections

        detection = {
            "drone_id": drone_id,
            "image": f"data:image/jpeg;base64,{img_b64}",
            "num_detections": num_detections,
            "confidences": confidences,
            "avg_confidence": round(sum(confidences) / len(confidences), 2) if confidences else 0,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "location": drone["target"]["name"],
            "simulated": False,
        }
        DETECTION_LOG.append(detection)
        return jsonify(detection)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/locations")
@login_required
def api_locations():
    return jsonify(LOCATIONS)


@app.route("/api/stats")
@login_required
def api_stats():
    total_drones = len(DRONES)
    active = sum(1 for d in DRONES.values() if d["status"] in ("online", "scanning"))
    scanning = sum(1 for d in DRONES.values() if d["status"] == "scanning")
    total_detections = sum(d["detections"] for d in DRONES.values())
    total_area = round(sum(d["area_scanned"] for d in DRONES.values()), 2)
    return jsonify({
        "total_drones": total_drones,
        "active_drones": active,
        "scanning_drones": scanning,
        "total_detections": total_detections,
        "total_area_scanned": total_area,
        "detection_log": DETECTION_LOG[-20:],
    })


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("\n🚁 AquaDrone Server starting...")
    print("   Landing:   http://localhost:5000")
    print("   Login:     http://localhost:5000/login")
    print("   Dashboard: http://localhost:5000/dashboard\n")
    app.run(debug=True, host="0.0.0.0", port=5000, use_reloader=False)
