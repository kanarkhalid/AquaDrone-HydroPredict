"""
HydroPredict — Water Liberation Prediction Server
Flask backend with XGBoost model for predicting water release quantities.
"""

import os
import random
import numpy as np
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
app.secret_key = "hydropredict-secret-key-2024"

# ---------------------------------------------------------------------------
# Auth (demo credentials)
# ---------------------------------------------------------------------------
ADMIN_USER = "admin"
ADMIN_PASS = "admin123"


# Removed login_required wrapper as requested

# ---------------------------------------------------------------------------
# XGBoost Model (lazy-loaded)
# ---------------------------------------------------------------------------
_xgb_model = None
MODEL_PATH = os.path.join(PARENT_DIR, "water_Predector_V2.joblib")

# Feature definitions matching the trained model
FEATURES = [
    {"key": "Debit(J-I)(m3/s)",         "label": "Débit J-1",          "unit": "m³/s",   "desc": "Yesterday's flow rate",       "min": 0,    "max": 500,   "default": 45.0},
    {"key": "Volume (10´6.m3)_Actue",    "label": "Volume Actuel",      "unit": "Mm³",    "desc": "Current reservoir volume",    "min": 0,    "max": 3000,  "default": 850.0},
    {"key": "Volume (10´6.m3)_Norma",    "label": "Volume Normal",      "unit": "Mm³",    "desc": "Normal expected volume",      "min": 0,    "max": 3000,  "default": 1200.0},
    {"key": "Niveau (m;cm)_Actuel",      "label": "Niveau Actuel",      "unit": "m",      "desc": "Current water level",         "min": 0,    "max": 200,   "default": 120.5},
    {"key": "Niveau (m;cm)_Normal",      "label": "Niveau Normal",      "unit": "m",      "desc": "Normal water level",          "min": 0,    "max": 200,   "default": 145.0},
    {"key": "Apport (Mm3)",              "label": "Apport",             "unit": "Mm³",    "desc": "Inflow / water supply",       "min": 0,    "max": 500,   "default": 35.0},
    {"key": "Climat",                    "label": "Climat",             "unit": "index",  "desc": "Climate condition index",     "min": 0,    "max": 5,     "default": 2},
    {"key": "Pluie(mm)",                 "label": "Pluie",              "unit": "mm",     "desc": "Rainfall amount",             "min": 0,    "max": 300,   "default": 12.5},
    {"key": "Station_Code",              "label": "Code Station",       "unit": "code",   "desc": "Dam station identifier",      "min": 0,    "max": 50,    "default": 1},
]

# Station mapping
STATIONS = [
    {"code": 1, "name": "Al Wahda Dam",                   "region": "Ouezzane"},
    {"code": 2, "name": "Bin El Ouidane Dam",             "region": "Beni Mellal"},
    {"code": 3, "name": "Sidi Mohammed Ben Abdellah Dam", "region": "Rabat"},
    {"code": 4, "name": "Al Massira Dam",                 "region": "Settat"},
    {"code": 5, "name": "Hassan Addakhil Dam",            "region": "Errachidia"},
    {"code": 6, "name": "Idriss I Dam",                   "region": "Fez"},
]


def get_model():
    """Lazy-load the XGBoost model."""
    global _xgb_model
    if _xgb_model is None:
        try:
            import joblib
            _xgb_model = joblib.load(MODEL_PATH)
            print(f"[HydroPredict] XGBoost model loaded from {MODEL_PATH}")
        except Exception as e:
            print(f"[HydroPredict] Could not load model: {e}")
    return _xgb_model


# Prediction history (in-memory)
PREDICTION_HISTORY = []


# ---------------------------------------------------------------------------
# Routes — Pages
# ---------------------------------------------------------------------------

@app.route("/")
def dashboard():
    return render_template("dashboard.html", features=FEATURES, stations=STATIONS)


@app.route("/algae")
def algae():
    """Algae detection page — upload an image and detect algae blooms."""
    return render_template("algae.html")


# ---------------------------------------------------------------------------
# Routes — API
# ---------------------------------------------------------------------------

@app.route("/api/features")
def api_features():
    """Return feature definitions for the prediction form."""
    return jsonify(FEATURES)


@app.route("/api/stations")
def api_stations():
    return jsonify(STATIONS)


@app.route("/api/predict", methods=["POST"])
def api_predict():
    """Run prediction with the XGBoost model."""
    data = request.json or {}

    # Extract feature values in the correct order
    feature_values = []
    input_summary = {}
    for feat in FEATURES:
        val = data.get(feat["key"], feat["default"])
        try:
            val = float(val)
        except (ValueError, TypeError):
            val = feat["default"]
        feature_values.append(val)
        input_summary[feat["label"]] = {"value": val, "unit": feat["unit"]}

    model = get_model()
    if model is None:
        # Simulated prediction if model not available
        prediction = round(random.uniform(5.0, 150.0), 2)
        simulated = True
    else:
        try:
            X = np.array([feature_values])
            prediction = float(model.predict(X)[0])
            prediction = round(prediction, 2)
            simulated = False
        except Exception as e:
            return jsonify({"error": str(e)}), 500

    # Determine decision level
    if prediction < 20:
        decision = "Low Liberation"
        decision_level = "low"
        recommendation = "Maintain current water levels. Minor release recommended."
    elif prediction < 60:
        decision = "Moderate Liberation"
        decision_level = "moderate"
        recommendation = "Controlled water release advised to maintain optimal levels."
    elif prediction < 100:
        decision = "High Liberation"
        decision_level = "high"
        recommendation = "Significant water release required. Monitor downstream conditions."
    else:
        decision = "Critical Liberation"
        decision_level = "critical"
        recommendation = "Maximum water release. Alert downstream stations immediately."

    result = {
        "prediction": prediction,
        "unit": "Mm³",
        "decision": decision,
        "decision_level": decision_level,
        "recommendation": recommendation,
        "inputs": input_summary,
        "feature_values": feature_values,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "simulated": simulated,
        "model": "XGBRegressor v2",
    }

    PREDICTION_HISTORY.append(result)
    return jsonify(result)


@app.route("/api/history")
def api_history():
    return jsonify(PREDICTION_HISTORY[-50:])


@app.route("/api/stats")
def api_stats():
    total = len(PREDICTION_HISTORY)
    if total > 0:
        avg_pred = round(sum(p["prediction"] for p in PREDICTION_HISTORY) / total, 2)
        last_pred = PREDICTION_HISTORY[-1]["prediction"]
    else:
        avg_pred = 0
        last_pred = 0

    return jsonify({
        "total_predictions": total,
        "avg_prediction": avg_pred,
        "last_prediction": last_pred,
        "model_status": "loaded" if _xgb_model is not None else "not_loaded",
        "model_name": "XGBRegressor v2",
    })


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("\n💧 HydroPredict Server starting...")
    print("   Landing:   http://localhost:5001")
    print("   Login:     http://localhost:5001/login")
    print("   Dashboard: http://localhost:5001/dashboard\n")
    app.run(debug=True, host="0.0.0.0", port=5001, use_reloader=False)
