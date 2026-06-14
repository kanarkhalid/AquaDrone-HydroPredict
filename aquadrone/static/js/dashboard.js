/**
 * AquaDrone Dashboard — Interactive Controller
 * Handles drone fleet data, YOLO detections, and real-time telemetry.
 */

const API = {
    drones: '/api/drones',
    stats: '/api/stats',
    locations: '/api/locations',
    startMission: (id) => `/api/drones/${id}/start`,
    stopMission: (id) => `/api/drones/${id}/stop`,
    detect: (id) => `/api/drones/${id}/detect`,
};

// ---- State ----
let droneData = [];
let refreshInterval = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
    loadDashboard();
    refreshInterval = setInterval(loadDashboard, 4000);
});

async function loadDashboard() {
    try {
        const [dronesRes, statsRes, locsRes] = await Promise.all([
            fetch(API.drones),
            fetch(API.stats),
            fetch(API.locations),
        ]);

        if (dronesRes.status === 401 || dronesRes.redirected) {
            window.location.href = '/login';
            return;
        }

        droneData = await dronesRes.json();
        const stats = await statsRes.json();
        const locations = await locsRes.json();

        renderStats(stats);
        renderDrones(droneData);
        renderLocations(locations);
        renderLog(stats.detection_log || []);
    } catch (err) {
        console.error('Dashboard load error:', err);
    }
}

// ---- Render Stats ----
function renderStats(stats) {
    animateValue('statTotalDrones', stats.total_drones);
    animateValue('statActive', `${stats.active_drones} / ${stats.scanning_drones}`);
    animateValue('statDetections', stats.total_detections);
    animateValue('statArea', stats.total_area_scanned);
}

function animateValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

// ---- Render Drones ----
function renderDrones(drones) {
    const container = document.getElementById('droneList');
    const fleetCount = document.getElementById('fleetCount');
    fleetCount.textContent = `${drones.length} drones`;

    container.innerHTML = drones.map(d => {
        const statusClass = d.status === 'online' ? 'status-online-badge' :
                           d.status === 'scanning' ? 'status-scanning-badge' :
                           'status-offline-badge';

        const batteryClass = d.battery > 60 ? 'battery-high' :
                            d.battery > 25 ? 'battery-mid' : 'battery-low';

        return `
        <div class="drone-item" data-drone-id="${d.id}">
            <div class="drone-item-header">
                <span class="drone-name">${d.name}</span>
                <span class="drone-status ${statusClass}">
                    <span class="status-dot ${d.status === 'online' ? 'status-online' : ''}"></span>
                    ${d.status}
                </span>
            </div>
            <div class="drone-meta">
                <div class="drone-meta-item">🔋 Battery: <span>${d.battery}%</span></div>
                <div class="drone-meta-item">📡 Alt: <span>${d.altitude}m</span></div>
                <div class="drone-meta-item">⚡ Speed: <span>${d.speed} km/h</span></div>
            </div>
            <div class="drone-meta">
                <div class="drone-meta-item">🔍 Detections: <span>${d.detections}</span></div>
                <div class="drone-meta-item">📐 Scanned: <span>${d.area_scanned} km²</span></div>
                <div class="drone-meta-item">🤖 Model: <span>${d.model_version}</span></div>
            </div>
            <div class="drone-location">📍 Target: <span>${d.target?.name || 'None'}</span> — ${d.target?.region || ''}</div>
            <div class="battery-bar"><div class="battery-fill ${batteryClass}" style="width:${d.battery}%"></div></div>
            <div class="drone-actions" style="margin-top:10px;">
                ${d.status === 'scanning'
                    ? `<button class="btn btn-sm btn-danger" onclick="stopMission('${d.id}')">⏹ Stop</button>`
                    : `<button class="btn btn-sm btn-success" onclick="startMission('${d.id}')">▶ Start Scan</button>`
                }
                <button class="btn btn-sm btn-accent" onclick="runDetection('${d.id}')">🔍 Detect</button>
            </div>
        </div>
        `;
    }).join('');
}

// ---- Render Locations ----
function renderLocations(locations) {
    const container = document.getElementById('locationsList');
    container.innerHTML = locations.map(l => `
        <div class="loc-item">
            <div class="loc-info">
                <h4>${l.name}</h4>
                <span>${l.region} — (${l.lat.toFixed(2)}, ${l.lng.toFixed(2)})</span>
            </div>
            <span class="loc-area">${l.area_km2} km²</span>
        </div>
    `).join('');
}

// ---- Render Log ----
function renderLog(log) {
    const container = document.getElementById('logList');
    if (!log.length) {
        container.innerHTML = '<div class="log-empty">No detections yet. Run a scan to begin.</div>';
        return;
    }

    container.innerHTML = log.reverse().map(entry => {
        const time = new Date(entry.timestamp).toLocaleTimeString();
        return `
        <div class="log-item">
            <span class="log-drone">${entry.drone_id}</span>
            <span class="log-count">${entry.num_detections} found</span>
            <span class="log-conf">${(entry.avg_confidence * 100).toFixed(0)}%</span>
            <span class="log-time">${time}</span>
        </div>
        `;
    }).join('');
}

// ---- Actions ----
async function startMission(droneId) {
    try {
        await fetch(API.startMission(droneId), { method: 'POST' });
        loadDashboard();
    } catch (err) {
        console.error('Start mission error:', err);
    }
}

async function stopMission(droneId) {
    try {
        await fetch(API.stopMission(droneId), { method: 'POST' });
        loadDashboard();
    } catch (err) {
        console.error('Stop mission error:', err);
    }
}

async function runDetection(droneId) {
    const btn = event.target;
    const origText = btn.textContent;
    btn.textContent = '⏳ Analyzing...';
    btn.disabled = true;

    try {
        const res = await fetch(API.detect(droneId), { method: 'POST' });
        const data = await res.json();

        if (data.error) {
            alert('Detection error: ' + data.error);
            return;
        }

        // Show results
        const area = document.getElementById('detectionArea');
        const results = document.getElementById('detectionResults');

        area.style.display = 'none';
        results.style.display = 'block';

        if (data.image) {
            document.getElementById('detectionImage').src = data.image;
            document.querySelector('.detection-image-wrap').style.display = 'block';
        } else {
            document.querySelector('.detection-image-wrap').style.display = 'none';
        }

        document.getElementById('detCount').textContent = data.num_detections;
        document.getElementById('detConf').textContent = (data.avg_confidence * 100).toFixed(1) + '%';
        document.getElementById('detLocation').textContent = data.location || '—';
        document.getElementById('detTime').textContent = new Date(data.timestamp).toLocaleTimeString();

        // Refresh stats
        loadDashboard();

    } catch (err) {
        console.error('Detection error:', err);
        alert('Detection failed. Check console.');
    } finally {
        btn.textContent = origText;
        btn.disabled = false;
    }
}
