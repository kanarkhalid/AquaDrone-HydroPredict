/**
 * HydroPredict Dashboard — Clean Light Theme & Automated Simulation Loop
 * Interactive dual-canvas simulator for Dam Hydraulics and XGBoost prediction flow.
 */

// ---- API Endpoints ----
const API = {
    predict: '/api/predict',
    history: '/api/history',
    stats: '/api/stats',
    features: '/api/features',
};

// ---- Feature Definitions ----
const FEATURE_LABELS = [
    { key: 'Debit(J-I)(m3/s)', short: 'Débit J-1', unit: 'm³/s', color: '#0284c7' },
    { key: 'Volume (10´6.m3)_Actue', short: 'Vol. Actuel', unit: 'Mm³', color: '#0369a1' },
    { key: 'Volume (10´6.m3)_Norma', short: 'Vol. Normal', unit: 'Mm³', color: '#075985' },
    { key: 'Niveau (m;cm)_Actuel', short: 'Niv. Actuel', unit: 'm', color: '#7c3aed' },
    { key: 'Niveau (m;cm)_Normal', short: 'Niv. Normal', unit: 'm', color: '#6d28d9' },
    { key: 'Apport (Mm3)', short: 'Apport', unit: 'Mm³', color: '#10b981' },
    { key: 'Climat', short: 'Climat', unit: 'index', color: '#f59e0b' },
    { key: 'Pluie(mm)', short: 'Pluie', unit: 'mm', color: '#06b6d4' },
    { key: 'Station_Code', short: 'Station', unit: 'code', color: '#4f46e5' },
];

// ---- Simulation & Clock State ----
let simIsRunning = true;
let simState = 'gathering'; // 'gathering' | 'predicting' | 'liberating'
let simDay = 1;
let simHour = 0; // 0 to 23
let simTime = 0; // frame tick

// Dam Canvas variables
let damCanvas, damCtx;
let reservoirLevel = 220;
let targetReservoirLevel = 220;
let gateOpening = 0;
let targetGateOpening = 0;
let dischargeIntensity = 0;
let releaseDurationLeft = 0;

// Particles
let inflowParticles = [];
let spillwayParticles = [];
let splashParticles = [];
let riverParticles = [];

// Predictor Canvas variables
let predCanvas, predCtx;
let activePredictingParticles = [];
let predictionValue = null;
let predictionDetails = null;
let featureValues = [];
let predictionProgress = 0;
let showPredictionBadge = false;

// Audio for water liberation
let liberationAudio = null;
let audioDurationFrames = 300; // fallback ~5 seconds at 60fps

// ---- Initialization ----
document.addEventListener('DOMContentLoaded', () => {
    // Canvases
    initDamCanvas();
    initPredictorCanvas();

    // Resize handlers
    window.addEventListener('resize', () => {
        resizeDamCanvas();
        resizePredictorCanvas();
    });

    // Populate initial inputs
    updateFeatureValuesFromForm();

    // Start Simulation Loop
    requestAnimationFrame(simulationLoop);

    // Auto-trigger first prediction after a short delay
    setTimeout(() => {
        randomizeInputs();
        runPrediction();
    }, 1500);
});

// ---- Canvas Configuration ----
function initDamCanvas() {
    damCanvas = document.getElementById('damCanvas');
    damCtx = damCanvas.getContext('2d');
    resizeDamCanvas();
}

function resizeDamCanvas() {
    const rect = damCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    damCanvas.width = rect.width * dpr;
    damCanvas.height = 380 * dpr;
    damCanvas.style.width = rect.width + 'px';
    damCanvas.style.height = '380px';
    damCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function initPredictorCanvas() {
    predCanvas = document.getElementById('predictionCanvas');
    predCtx = predCanvas.getContext('2d');
    resizePredictorCanvas();
}

function resizePredictorCanvas() {
    const rect = predCanvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    predCanvas.width = rect.width * dpr;
    predCanvas.height = 380 * dpr;
    predCanvas.style.width = rect.width + 'px';
    predCanvas.style.height = '380px';
    predCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---- Sync Form Data ----
function updateFeatureValuesFromForm() {
    const form = document.getElementById('predictionForm');
    if (!form) return;
    const formData = new FormData(form);
    featureValues = FEATURE_LABELS.map(f => {
        const val = parseFloat(formData.get(f.key)) || 0;
        return val;
    });

    const currentVolume = featureValues[1] || 850;
    const ratio = Math.min(1, Math.max(0, currentVolume / 2200));
    targetReservoirLevel = 290 - ratio * 160; // scale between y=130 and y=290
}

// ---- Randomize Inputs (Simulation Loop Generator) ----
function randomizeInputs() {
    const form = document.getElementById('predictionForm');
    if (!form) return;

    // Define random ranges matching app.py parameters
    const randomRanges = {
        'Debit(J-I)(m3/s)': { min: 20, max: 350, step: 0.1 },
        'Volume (10´6.m3)_Actue': { min: 500, max: 2000, step: 1 },
        'Volume (10´6.m3)_Norma': { min: 1100, max: 1300, step: 1 },
        'Niveau (m;cm)_Actuel': { min: 70, max: 160, step: 0.1 },
        'Niveau (m;cm)_Normal': { min: 140, max: 150, step: 0.1 },
        'Apport (Mm3)': { min: 15, max: 200, step: 0.1 },
        'Climat': { min: 0, max: 5, step: 1, isSelect: true },
        'Pluie(mm)': { min: 0, max: 120, step: 0.1 },
        'Station_Code': { min: 1, max: 6, step: 1, isSelect: true }
    };

    FEATURE_LABELS.forEach((feat, index) => {
        const range = randomRanges[feat.key];
        if (!range) return;

        // Find input element
        const inputId = `input_${index}`;
        const inputEl = document.getElementById(inputId);
        if (!inputEl) return;

        let randomVal;
        if (range.step === 1) {
            randomVal = Math.floor(Math.random() * (range.max - range.min + 1)) + range.min;
        } else {
            const raw = Math.random() * (range.max - range.min) + range.min;
            randomVal = Math.round(raw / range.step) * range.step;
            randomVal = parseFloat(randomVal.toFixed(1));
        }

        inputEl.value = randomVal;
    });

    updateFeatureValuesFromForm();
}

// ---- Simulation Controls ----
function toggleSimulation() {
    simIsRunning = !simIsRunning;
    const btn = document.getElementById('simToggleBtn');
    if (simIsRunning) {
        btn.textContent = '⏸ Pause Simulation';
        btn.classList.replace('btn-accent', 'btn-ghost');
    } else {
        btn.textContent = '▶ Resume Simulation';
        btn.classList.replace('btn-ghost', 'btn-accent');
    }
}

function triggerNextSimCycle() {
    simHour = 7; // force clock to 7:00 so next hour tick will trigger randomized predictive release
    simTime = 0;
    if (!simIsRunning) {
        toggleSimulation();
    }
}

// ---- Main Loop ----
function simulationLoop(timestamp) {
    simTime++;

    // Progress Clock if running
    if (simIsRunning) {
        // Every 30 frames (0.5 seconds), increment hour
        if (simTime % 30 === 0) {
            simHour++;
            if (simHour >= 24) {
                simHour = 0;
                simDay++;
            }

            // Trigger prediction cycle at 8:00 AM daily
            if (simHour === 8) {
                randomizeInputs();
                runPrediction();
            }
        }
    }

    // Update Physics
    updateDamPhysics();
    updatePredictorPhysics();

    // Update info panels
    updateInfoPanels();

    // Draw Scenes
    drawDamScene();
    drawPredictorScene();

    requestAnimationFrame(simulationLoop);
}

// ---- Update Info Panels ----
function updateInfoPanels() {
    // Dam info
    const currentVol = featureValues[1] || 850;
    const normalVol = featureValues[2] || 1200;
    const pct = Math.min(100, Math.round((currentVol / normalVol) * 100));
    const el = (id) => document.getElementById(id);

    if (el('damReservoirLevel')) el('damReservoirLevel').textContent = pct + '%';

    if (el('damLiberationRate')) {
        if (simState === 'liberating' && predictionValue !== null) {
            el('damLiberationRate').textContent = predictionValue + ' Mm³ (libération en cours)';
        } else if (predictionValue !== null) {
            el('damLiberationRate').textContent = 'En attente de commande (' + predictionValue + ' Mm³ recommandé)';
        } else {
            el('damLiberationRate').textContent = 'En attente de commande';
        }
    }

    if (el('damGatesStatus')) {
        const openGates = simState === 'liberating' ? Math.ceil(gateOpening * 4) : 0;
        el('damGatesStatus').textContent = openGates + '/4 ouvertes';
    }

    if (el('damSystemStatus')) {
        if (simState === 'liberating') {
            el('damSystemStatus').textContent = 'Libération d\'eau en cours...';
        } else if (simState === 'predicting') {
            el('damSystemStatus').textContent = 'Modèle en cours de calcul...';
        } else {
            el('damSystemStatus').textContent = 'Réservoir en remplissage...';
        }
    }
}

// ---- Dam Simulator Physics ----
function updateDamPhysics() {
    // Reservoir level matching current volume
    reservoirLevel += (targetReservoirLevel - reservoirLevel) * 0.02;

    // Gate opening interpolation (very slow — takes ~6 seconds to fully open)
    gateOpening += (targetGateOpening - gateOpening) * 0.008;

    // Inflow rate particles (always active in gathering/idle modes)
    const apport = featureValues[5] || 35;
    const inflowProbability = Math.min(0.8, 0.05 + (apport / 300));
    if (Math.random() < inflowProbability) {
        inflowParticles.push({
            x: 0,
            y: 40 + Math.random() * 20,
            vx: 3.5 + Math.random() * 2.5,
            vy: -1 - Math.random() * 2,
            size: 2.5 + Math.random() * 3,
            alpha: 0.9
        });
    }

    // Inflow logic
    for (let i = inflowParticles.length - 1; i >= 0; i--) {
        const p = inflowParticles[i];
        p.vy += 0.22; // gravity
        p.x += p.vx;
        p.y += p.vy;

        const surfaceY = getWaveY(p.x, 1); // Front wave collision
        if (p.x >= 400 || p.y >= surfaceY) {
            inflowParticles.splice(i, 1);
        }
    }

    // Liberation Discharge
    if (simState === 'liberating' && releaseDurationLeft > 0) {
        releaseDurationLeft--;
        targetGateOpening = Math.min(1.0, 0.7 + (dischargeIntensity / 200) * 0.3);

        // Water release drains the reservoir
        targetReservoirLevel = Math.min(300, targetReservoirLevel + 0.05);

        // Spawn spillway water
        const spawnCount = Math.ceil(dischargeIntensity / 12);
        for (let s = 0; s < spawnCount; s++) {
            spillwayParticles.push({
                t: 0,
                speed: 0.016 + Math.random() * 0.012,
                size: 4 + Math.random() * 6,
                color: Math.random() > 0.35 ? '#e0f2fe' : '#ffffff'
            });
        }
    } else {
        targetGateOpening = 0;
        if (simState === 'liberating') {
            simState = 'gathering';
            updateFeatureValuesFromForm();
        }
    }

    // Spillway water tracking
    for (let i = spillwayParticles.length - 1; i >= 0; i--) {
        const p = spillwayParticles[i];
        p.t += p.speed;

        if (p.t >= 1) {
            spillwayParticles.splice(i, 1);

            // Expanding foam splash particles
            const sprayAmount = Math.ceil(dischargeIntensity / 18);
            for (let j = 0; j < sprayAmount; j++) {
                splashParticles.push({
                    x: 580 + Math.random() * 15,
                    y: 315,
                    vx: 1.5 + Math.random() * 4.5,
                    vy: -4 - Math.random() * 5,
                    sizeStart: 2 + Math.random() * 2,
                    alpha: 1.0,
                    decay: 0.02 + Math.random() * 0.03
                });
            }

            // Downstream river flow
            if (Math.random() < 0.55) {
                riverParticles.push({
                    x: 600,
                    y: 320 + Math.random() * 15,
                    vx: 2.2 + Math.random() * 2.8,
                    vy: 0,
                    size: 2.5 + Math.random() * 3.5,
                    alpha: 0.8
                });
            }
        }
    }

    // Splash expanding particles
    for (let i = splashParticles.length - 1; i >= 0; i--) {
        const p = splashParticles[i];
        p.vy += 0.22; // gravity
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > 340) {
            splashParticles.splice(i, 1);
        }
    }

    // River flow
    for (let i = riverParticles.length - 1; i >= 0; i--) {
        const p = riverParticles[i];
        p.x += p.vx;
        p.y += Math.sin(p.x * 0.04 + simTime * 0.06) * 0.4;
        p.alpha -= 0.006;

        if (p.x > 1200 || p.alpha <= 0) {
            riverParticles.splice(i, 1);
        }
    }
}

// Parametric dam structure coordinate curves
function getSpillwayCoords(t) {
    const x = Math.pow(1 - t, 2) * 445 + 2 * (1 - t) * t * 520 + Math.pow(t, 2) * 580;
    const y = Math.pow(1 - t, 2) * 100 + 2 * (1 - t) * t * 180 + Math.pow(t, 2) * 320;
    return { x, y };
}

// Wave height using two layers
function getWaveY(x, layer) {
    if (layer === 1) {
        // Front Wave
        return reservoirLevel + Math.sin(x * 0.02 + simTime * 0.035) * 5;
    } else {
        // Back Wave
        return reservoirLevel + 3 + Math.sin(x * 0.015 - simTime * 0.025) * 3.5;
    }
}

function drawDamScene() {
    const w = damCanvas.width / window.devicePixelRatio;
    const h = 380;
    damCtx.clearRect(0, 0, w, h);

    // Sky background — uniform #e0f2fe
    damCtx.fillStyle = '#e0f2fe';
    damCtx.fillRect(0, 0, w, h);

    // Draw Upstream hills in background
    damCtx.fillStyle = '#bae6fd';
    damCtx.beginPath();
    damCtx.moveTo(0, 340);
    damCtx.quadraticCurveTo(120, 200, 240, 250);
    damCtx.quadraticCurveTo(340, 290, 445, 340);
    damCtx.closePath();
    damCtx.fill();

    // DRAW BACK RESERVOIR WAVE (Double layer ripple physics)
    damCtx.fillStyle = 'rgba(2, 132, 199, 0.4)'; // semi-transparent sky-600
    damCtx.beginPath();
    damCtx.moveTo(0, 340);
    damCtx.lineTo(0, getWaveY(0, 2));
    for (let x = 1; x <= 445; x += 6) {
        damCtx.lineTo(x, getWaveY(x, 2));
    }
    damCtx.lineTo(445, 340);
    damCtx.closePath();
    damCtx.fill();

    // DRAW FRONT WATER LAYER (Primary reservoir body)
    const waterGrad = damCtx.createLinearGradient(0, reservoirLevel, 0, 340);
    waterGrad.addColorStop(0, 'rgba(14, 165, 233, 0.82)'); // sky-500
    waterGrad.addColorStop(0.7, 'rgba(2, 132, 199, 0.9)'); // sky-600
    waterGrad.addColorStop(1, 'rgba(3, 105, 161, 0.95)'); // sky-700

    damCtx.beginPath();
    damCtx.moveTo(0, 340);
    damCtx.lineTo(0, getWaveY(0, 1));
    for (let x = 1; x <= 445; x += 5) {
        damCtx.lineTo(x, getWaveY(x, 1));
    }
    damCtx.lineTo(445, 340);
    damCtx.closePath();
    damCtx.fillStyle = waterGrad;
    damCtx.fill();

    // Inflow stream particles (Falling water)
    inflowParticles.forEach(p => {
        damCtx.beginPath();
        damCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        damCtx.fillStyle = `rgba(14, 165, 233, ${p.alpha})`;
        damCtx.fill();
    });

    // DRAW CONCRETE GRAVITY DAM (Light Slate Architectural finish)
    damCtx.beginPath();
    damCtx.moveTo(445, 340);
    damCtx.lineTo(445, 100);
    damCtx.lineTo(470, 100);
    for (let t = 0; t <= 1; t += 0.05) {
        const pt = getSpillwayCoords(t);
        damCtx.lineTo(pt.x + 25, pt.y);
    }
    damCtx.lineTo(605, 340);
    damCtx.closePath();

    const damGrad = damCtx.createLinearGradient(445, 100, 600, 340);
    damGrad.addColorStop(0, '#cbd5e1'); // slate-300
    damGrad.addColorStop(0.5, '#94a3b8'); // slate-400
    damGrad.addColorStop(1, '#64748b'); // slate-500
    damCtx.fillStyle = damGrad;
    damCtx.fill();

    damCtx.strokeStyle = '#cbd5e1';
    damCtx.lineWidth = 1;
    damCtx.stroke();

    // Railing line
    damCtx.strokeStyle = '#94a3b8';
    damCtx.lineWidth = 1.2;
    damCtx.beginPath();
    damCtx.moveTo(445, 94);
    damCtx.lineTo(470, 94);
    damCtx.stroke();

    // ---- 4 BASE GATES (black panels that LIFT UP to release water) ----
    const gateCount = 4;
    const gateWidth = 20;
    const gateFullHeight = 55;
    const gateBaseY = 340;
    const gateStartX = 458;
    const gateSpacing = 30;

    for (let g = 0; g < gateCount; g++) {
        const gx = gateStartX + g * gateSpacing;
        const gateTopY = gateBaseY - gateFullHeight;

        // How much the gate has lifted (0 = closed, gateFullHeight = fully open)
        const liftAmount = gateOpening * gateFullHeight;

        // 1) Draw the gate OPENING (water color visible when gate lifts)
        damCtx.fillStyle = 'rgba(14, 165, 233, 0.85)';
        damCtx.fillRect(gx - 1, gateTopY - 1, gateWidth + 2, gateFullHeight + 2);

        // 2) Water pouring through the gap at the bottom
        if (liftAmount > 1) {
            const gapHeight = liftAmount;
            const gapTopY = gateBaseY - gapHeight;

            // Pressurized water jet shooting out horizontally from the gap
            const jetLength = 30 + gateOpening * 60;
            const jetGrad = damCtx.createLinearGradient(gx, gapTopY, gx + jetLength, gateBaseY);
            jetGrad.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
            jetGrad.addColorStop(0.6, 'rgba(14, 165, 233, 0.8)');
            jetGrad.addColorStop(1, 'rgba(2, 132, 199, 0.4)');
            damCtx.fillStyle = jetGrad;

            // Jet shape: starts narrow at gate, widens and curves down
            damCtx.beginPath();
            damCtx.moveTo(gx + gateWidth, gapTopY);
            damCtx.lineTo(gx + gateWidth, gateBaseY);
            damCtx.quadraticCurveTo(
                gx + gateWidth + jetLength * 0.7, gateBaseY + 2,
                gx + gateWidth + jetLength, gateBaseY + 8
            );
            damCtx.quadraticCurveTo(
                gx + gateWidth + jetLength * 0.5, gapTopY + gapHeight * 0.3,
                gx + gateWidth, gapTopY
            );
            damCtx.closePath();
            damCtx.fill();

            // Spray mist at the jet tip
            for (let s = 0; s < 4; s++) {
                const sx = gx + gateWidth + jetLength * (0.6 + Math.random() * 0.4);
                const sy = gateBaseY + Math.random() * 12 - 2;
                const sr = 1.5 + Math.random() * 3.5;
                damCtx.beginPath();
                damCtx.arc(sx, sy, sr, 0, Math.PI * 2);
                damCtx.fillStyle = `rgba(255, 255, 255, ${0.2 + Math.random() * 0.4})`;
                damCtx.fill();
            }
        }

        // 3) Draw the BLACK gate panel (lifted position)
        // The gate body moves UP by liftAmount
        const panelBottomY = gateBaseY - liftAmount;
        const panelTopY = panelBottomY - gateFullHeight;

        // Gate panel body
        damCtx.fillStyle = '#0f172a';
        damCtx.fillRect(gx, panelTopY, gateWidth, gateFullHeight);

        // Gate border
        damCtx.strokeStyle = '#334155';
        damCtx.lineWidth = 1.5;
        damCtx.strokeRect(gx, panelTopY, gateWidth, gateFullHeight);

        // Horizontal ribs on the gate (industrial look)
        damCtx.strokeStyle = '#475569';
        damCtx.lineWidth = 0.8;
        for (let r = 1; r <= 3; r++) {
            const ribY = panelTopY + (gateFullHeight / 4) * r;
            damCtx.beginPath();
            damCtx.moveTo(gx + 2, ribY);
            damCtx.lineTo(gx + gateWidth - 2, ribY);
            damCtx.stroke();
        }

        // Center bolt
        damCtx.fillStyle = '#64748b';
        damCtx.beginPath();
        damCtx.arc(gx + gateWidth / 2, panelTopY + gateFullHeight / 2, 3, 0, Math.PI * 2);
        damCtx.fill();
    }


    // DRAW FOAM SPLASH SPRAY (expanding mist simulation)
    splashParticles.forEach(p => {
        // radius grows larger as alpha decays (mist expand effect)
        const size = p.sizeStart + (1.0 - p.alpha) * 12;
        damCtx.beginPath();
        damCtx.arc(p.x, p.y, size, 0, Math.PI * 2);
        damCtx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.6})`;
        damCtx.fill();
    });

    // DRAW DOWNSTREAM RIVER
    const downWaterGrad = damCtx.createLinearGradient(600, 320, 600, 340);
    downWaterGrad.addColorStop(0, 'rgba(14, 165, 233, 0.75)'); // sky-500
    downWaterGrad.addColorStop(1, 'rgba(2, 132, 199, 0.9)'); // sky-600
    damCtx.fillStyle = downWaterGrad;

    damCtx.beginPath();
    damCtx.moveTo(600, 340);
    damCtx.lineTo(600, 322);
    for (let x = 600; x <= w; x += 10) {
        const waveY = 324 + Math.sin(x * 0.05 - simTime * 0.08) * (2 + gateOpening * 2);
        damCtx.lineTo(x, waveY);
    }
    damCtx.lineTo(w, 340);
    damCtx.closePath();
    damCtx.fill();

    // River flow
    riverParticles.forEach(p => {
        damCtx.beginPath();
        damCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        damCtx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.8})`;
        damCtx.fill();
    });

    // RIVER BED GROUND
    damCtx.fillStyle = '#e0f2fe';
    damCtx.fillRect(0, 340, w, h - 340);
    damCtx.strokeStyle = '#bae6fd';
    damCtx.lineWidth = 1.5;
    damCtx.beginPath();
    damCtx.moveTo(0, 340);
    damCtx.lineTo(w, 340);
    damCtx.stroke();

    // Canvas Texts (clean dark text)
    damCtx.fillStyle = '#475569'; // slate-600
    damCtx.font = 'bold 10px Inter, sans-serif';
    damCtx.textAlign = 'left';
    damCtx.fillText('Upstream Reservoir', 20, 25);

    damCtx.textAlign = 'right';
    damCtx.fillText('Downstream Channel', w - 20, 362);
}

// ---- Predictor Physics & Core Scene ----
function updatePredictorPhysics() {
    if (simState === 'predicting') {
        // Very slow progress — takes ~8 seconds to complete
        predictionProgress = Math.min(1.0, predictionProgress + 0.002);

        // Spawn particles heading to the core (more frequent, slower speed)
        if (predictionProgress < 0.75 && Math.random() < 0.4) {
            const index = Math.floor(Math.random() * FEATURE_LABELS.length);
            activePredictingParticles.push({
                t: 0,
                speed: 0.005 + Math.random() * 0.004,
                inputIndex: index,
                color: FEATURE_LABELS[index].color,
                size: 3.5 + Math.random() * 2
            });
        }

        // Particle dynamics (slow travel to core)
        for (let i = activePredictingParticles.length - 1; i >= 0; i--) {
            const p = activePredictingParticles[i];
            p.t += p.speed;
            if (p.t >= 1) activePredictingParticles.splice(i, 1);
        }

        // Animation complete — now trigger liberation
        if (predictionProgress >= 1.0 && predictionValue !== null) {
            showPredictionBadge = true;
            simState = 'liberating';
            targetGateOpening = Math.min(1.0, 0.7 + (dischargeIntensity / 200) * 0.3);
            gateOpening = 0;
            releaseDurationLeft = 360;
        }
    }
}

// Bezier coordinate paths from inputs to XGBoost core
function getPredictorPathCoords(inputIndex, t) {
    const startX = 230;
    const startY = 32 + inputIndex * 36;
    const endX = 750;
    const endY = 180;

    const cp1X = startX + (endX - startX) * 0.45;
    const cp1Y = startY;
    const cp2X = startX + (endX - startX) * 0.55;
    const cp2Y = endY;

    const x = Math.pow(1 - t, 3) * startX + 3 * Math.pow(1 - t, 2) * t * cp1X + 3 * (1 - t) * Math.pow(t, 2) * cp2X + Math.pow(t, 3) * endX;
    const y = Math.pow(1 - t, 3) * startY + 3 * Math.pow(1 - t, 2) * t * cp1Y + 3 * (1 - t) * Math.pow(t, 2) * cp2Y + Math.pow(t, 3) * endY;
    return { x, y };
}

function drawPredictorScene() {
    const w = predCanvas.width / window.devicePixelRatio;
    const h = 380;
    predCtx.clearRect(0, 0, w, h);

    // Sky blue background — same as dam and page
    predCtx.fillStyle = '#e0f2fe';
    predCtx.fillRect(0, 0, w, h);

    // Grid details
    predCtx.strokeStyle = 'rgba(2, 132, 199, 0.015)';
    predCtx.lineWidth = 1;
    for (let x = 0; x < w; x += 45) {
        predCtx.beginPath(); predCtx.moveTo(x, 0); predCtx.lineTo(x, h); predCtx.stroke();
    }
    for (let y = 0; y < h; y += 45) {
        predCtx.beginPath(); predCtx.moveTo(0, y); predCtx.lineTo(w, y); predCtx.stroke();
    }

    // DRAW SENSOR CARDS + ENERGY BEAMS
    const activePulse = Math.sin(simTime * 0.06);
    const isPredicting = simState === 'predicting';

    for (let i = 0; i < FEATURE_LABELS.length; i++) {
        const feat = FEATURE_LABELS[i];
        const val = featureValues[i] !== undefined ? featureValues[i] : 0;
        const y = 32 + i * 36;

        // ---- PATH LINES (always visible) ----
        predCtx.strokeStyle = `rgba(${hexToRgb(feat.color)}, 0.35)`;
        predCtx.lineWidth = 1.8;
        predCtx.beginPath();
        const sp = getPredictorPathCoords(i, 0);
        predCtx.moveTo(sp.x, sp.y);
        for (let t = 0; t <= 1; t += 0.03) {
            const pt = getPredictorPathCoords(i, t);
            predCtx.lineTo(pt.x, pt.y);
        }
        predCtx.stroke();

        // ---- Small circles traveling on the line (during prediction only) ----
        if (isPredicting) {
            const dotCount = 2;
            for (let d = 0; d < dotCount; d++) {
                const dotT = ((simTime * 0.003 + d * 0.5 + i * 0.08) % 1.0);
                const pt = getPredictorPathCoords(i, dotT);

                // Simple colored circle
                predCtx.fillStyle = feat.color;
                predCtx.beginPath();
                predCtx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
                predCtx.fill();
            }
        }

        // ---- FEATURE CARD (same look always, no glow) ----
        predCtx.fillStyle = '#ffffff';
        predCtx.strokeStyle = '#e2e8f0';
        predCtx.lineWidth = 1.2;
        drawRoundedRect(predCtx, 15, y - 14, 205, 28, 6);
        predCtx.fill();
        predCtx.stroke();

        // Sensor Indicator Dot
        predCtx.fillStyle = feat.color;
        predCtx.beginPath();
        predCtx.arc(28, y, 4, 0, Math.PI * 2);
        predCtx.fill();

        // Label
        predCtx.fillStyle = '#0f172a';
        predCtx.font = 'bold 10px Inter, sans-serif';
        predCtx.textAlign = 'left';
        predCtx.fillText(feat.short, 40, y + 3.5);

        // Telemetry waveform (subtle, same always)
        predCtx.strokeStyle = 'rgba(71, 85, 105, 0.15)';
        predCtx.lineWidth = 1.0;
        predCtx.beginPath();
        for (let wx = 0; wx < 35; wx += 2) {
            const waveY = y + Math.sin(wx * 0.35 + simTime * 0.08 + i) * 2;
            if (wx === 0) predCtx.moveTo(110 + wx, waveY);
            else predCtx.lineTo(110 + wx, waveY);
        }
        predCtx.stroke();

        // Value text
        predCtx.fillStyle = feat.color;
        predCtx.font = 'bold 9.5px JetBrains Mono, monospace';
        predCtx.textAlign = 'right';
        predCtx.fillText(`${val} ${feat.unit}`, 210, y + 4.2);
    }

    // DRAW FLOATING DATA CIRCLES (simple colored dots, no glow)
    activePredictingParticles.forEach(p => {
        const pt = getPredictorPathCoords(p.inputIndex, p.t);
        predCtx.fillStyle = p.color;
        predCtx.beginPath();
        predCtx.arc(pt.x, pt.y, p.size, 0, Math.PI * 2);
        predCtx.fill();
    });

    // DRAW XGBOOST ENGINE CORE
    const cx = 770;
    const cy = 180;

    // Calm heartbeat (~2.5s per cycle)
    const heartbeat = (Math.sin(simTime * 0.025) + 1) / 2;

    // Rotating tech ring (outer)
    predCtx.strokeStyle = '#cbd5e1';
    predCtx.lineWidth = 1.5;
    predCtx.setLineDash([12, 20]);
    predCtx.beginPath();
    predCtx.arc(cx, cy, 45, simTime * 0.01, simTime * 0.01 + Math.PI * 2);
    predCtx.stroke();
    predCtx.setLineDash([]);

    // Inner ring
    predCtx.strokeStyle = '#e2e8f0';
    predCtx.lineWidth = 1.0;
    predCtx.setLineDash([4, 6]);
    predCtx.beginPath();
    predCtx.arc(cx, cy, 38, -simTime * 0.015, -simTime * 0.015 + Math.PI * 2);
    predCtx.stroke();
    predCtx.setLineDash([]);

    // Central Node — calm heartbeat on size only
    const coreRadius = isPredicting ? 28 + heartbeat * 4 : 30;
    predCtx.fillStyle = '#ffffff';
    predCtx.strokeStyle = isPredicting ? '#0284c7' : '#e2e8f0';
    predCtx.lineWidth = 2.0;
    predCtx.beginPath();
    predCtx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
    predCtx.fill();
    predCtx.stroke();

    // XGBoost Engine Core label
    predCtx.fillStyle = '#0f172a';
    predCtx.font = 'bold 8.5px Inter, sans-serif';
    predCtx.textAlign = 'center';
    predCtx.fillText('XGBOOST', cx, cy - 3);
    predCtx.fillStyle = '#0284c7';
    predCtx.font = 'bold 8.5px JetBrains Mono, monospace';
    predCtx.fillText('ENGINE', cx, cy + 7);

    // DRAW OUTPUT LINE (always visible)
    const outNodeX = 990;
    const outNodeY = 180;
    predCtx.strokeStyle = '#cbd5e1';
    predCtx.lineWidth = 1.8;
    predCtx.beginPath();
    predCtx.moveTo(cx + 30, cy);
    predCtx.lineTo(outNodeX - 45, outNodeY);
    predCtx.stroke();

    // Pink data circle traveling slowly from core to output box
    if (simState === 'predicting' && predictionProgress > 0.7) {
        const factor = (predictionProgress - 0.7) / 0.3;
        const px = (cx + 32) + (outNodeX - 45 - cx - 32) * factor;

        // Pink glow behind the circle
        const pinkGlow = predCtx.createRadialGradient(px, cy, 0, px, cy, 18);
        pinkGlow.addColorStop(0, 'rgba(236, 72, 153, 0.35)');
        pinkGlow.addColorStop(1, 'transparent');
        predCtx.fillStyle = pinkGlow;
        predCtx.beginPath();
        predCtx.arc(px, cy, 18, 0, Math.PI * 2);
        predCtx.fill();

        // Pink circle (bigger)
        predCtx.fillStyle = '#ec4899';
        predCtx.beginPath();
        predCtx.arc(px, cy, 8, 0, Math.PI * 2);
        predCtx.fill();

        // White inner dot
        predCtx.fillStyle = '#ffffff';
        predCtx.beginPath();
        predCtx.arc(px, cy, 3, 0, Math.PI * 2);
        predCtx.fill();
    }

    // DRAW PREDICTION OUTPUT BOX
    const boxW = 120;
    const boxH = 55;
    const boxX = outNodeX - boxW / 2;
    const boxY = outNodeY - boxH / 2;

    if (showPredictionBadge && predictionValue !== null) {
        // Filled box with result
        predCtx.fillStyle = '#ffffff';
        predCtx.strokeStyle = '#0284c7';
        predCtx.lineWidth = 2;
        drawRoundedRect(predCtx, boxX, boxY, boxW, boxH, 10);
        predCtx.fill();
        predCtx.stroke();

        // Title
        predCtx.fillStyle = '#64748b';
        predCtx.font = 'bold 7.5px Inter, sans-serif';
        predCtx.textAlign = 'center';
        predCtx.fillText('PRÉDICTION', outNodeX, boxY + 14);

        // Prediction value
        predCtx.fillStyle = '#0284c7';
        predCtx.font = 'bold 16px JetBrains Mono, monospace';
        predCtx.fillText(`${predictionValue}`, outNodeX, boxY + 33);

        // Unit
        predCtx.fillStyle = '#334155';
        predCtx.font = 'bold 8px Inter, sans-serif';
        predCtx.fillText('Mm³', outNodeX, boxY + 46);
    } else {
        // Empty waiting box
        predCtx.fillStyle = '#f8fafc';
        predCtx.strokeStyle = '#cbd5e1';
        predCtx.lineWidth = 1.5;
        drawRoundedRect(predCtx, boxX, boxY, boxW, boxH, 10);
        predCtx.fill();
        predCtx.stroke();

        predCtx.fillStyle = '#94a3b8';
        predCtx.font = 'bold 9px Inter, sans-serif';
        predCtx.textAlign = 'center';
        predCtx.fillText('En attente...', outNodeX, outNodeY + 4);
    }
}

// Helper block drawer
function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height - radius);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

// Convert hex color to "r, g, b" string for rgba()
function hexToRgb(hex) {
    hex = hex.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `${r}, ${g}, ${b}`;
}

// ---- Execute Prediction Logic ----
async function runPrediction() {
    if (simState === 'predicting' && !simIsRunning) return;

    updateFeatureValuesFromForm();

    simState = 'predicting';
    predictionProgress = 0;
    showPredictionBadge = false;
    activePredictingParticles = [];

    // Form parameter definitions
    const form = document.getElementById('predictionForm');
    const formData = new FormData(form);
    const data = {};
    for (const [key, value] of formData.entries()) {
        data[key] = parseFloat(value) || 0;
    }

    try {
        const res = await fetch(API.predict, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });

        if (!res.ok) {
            throw new Error('Server returned ' + res.status);
        }

        const result = await res.json();

        if (result.error) {
            console.error('Prediction error: ' + result.error);
            simState = 'gathering';
            return;
        }

        predictionValue = result.prediction;
        predictionDetails = result;

        // DON'T set progress to 1.0 — let the animation play out slowly!
        // predictionProgress continues incrementing in updatePredictorPhysics()
        // The info panel updates now, but liberation waits for animation to finish

        // Update the info panel
        const el = (id) => document.getElementById(id);
        if (el('predValueDisplay')) el('predValueDisplay').textContent = result.prediction;
        if (el('predRecoText')) {
            el('predRecoText').textContent = result.recommendation || result.decision || 'Libération recommandée';
        }

        // Store discharge info for later (when animation finishes)
        dischargeIntensity = Math.min(predictionValue, 200) || 50;

    } catch (err) {
        console.error('Prediction network failure:', err);
        simState = 'gathering';
    }
}

// (Stats and history removed — clean simulation page)
