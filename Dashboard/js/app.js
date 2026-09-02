/* ==========================================================================
   EnviroSense IoT Portal Controller
   Multi-View Portal: Home Dashboard View & Telemetry Detail Profiles
   ========================================================================== */

import { FirebaseManager } from './firebase-config.js';

class EnviroPortalController {
  constructor() {
    this.firebaseManager = new FirebaseManager();
    this.activeView = 'home';
    this.activeProfile = 'temp';
    this.historyStore = {
      temp: [],
      hum: [],
      pres: [],
      rain: [],
      gps: []
    };

    this.currentData = {
      temp: 25.4,
      humidity: 68.5,
      pressure: 1011.5,
      rain: false,
      precipitation: "DRY",
      lat: 13.0981074,
      lon: 80.2763197,
      timestamp: new Date().toLocaleTimeString()
    };

    this.chart = null;
    this.demoTimer = null;

    this.initElements();
    this.bindEvents();
    this.initDetailChart();
    this.connectFirebase();
  }

  initElements() {
    // Views
    this.elHomeView = document.getElementById('home-view');
    this.elDetailView = document.getElementById('detail-view');
    this.elBtnBack = document.getElementById('btn-back-home');
    this.elDetailTitle = document.getElementById('detail-view-title');

    // Hero Gateway Card Badges & Coords
    this.elBadgeConnected = document.getElementById('badge-connected');
    this.elBadgeDisconnected = document.getElementById('badge-disconnected');
    this.elHeroLat = document.getElementById('hero-lat');
    this.elHeroLon = document.getElementById('hero-lon');

    // 2x2 Grid Tile Values
    this.elValTemp = document.getElementById('tile-val-temp');
    this.elValHum = document.getElementById('tile-val-hum');
    this.elValPres = document.getElementById('tile-val-pres');
    this.elValRain = document.getElementById('tile-val-rain');

    // Detail Profile Elements
    this.elProfileMetricCard = document.getElementById('profile-metric-card');
    this.elProfileGpsCard = document.getElementById('profile-gps-card');
    this.elGaugeValue = document.getElementById('gauge-value');
    this.elGaugeUnit = document.getElementById('gauge-unit');
    this.elGaugeTag = document.getElementById('gauge-tag');
    this.elLogTableBody = document.getElementById('log-table-body');
  }

  bindEvents() {
    // Navigation: Back Arrow
    if (this.elBtnBack) this.elBtnBack.addEventListener('click', () => this.showHomeView());

    // Hero Card Click -> GPS Telemetry Profile
    const heroCard = document.getElementById('hero-gateway-card');
    if (heroCard) heroCard.addEventListener('click', () => this.openProfile('gps'));

    // 2x2 Grid Tiles Click -> Profiles
    const tileTemp = document.getElementById('tile-temp');
    const tileHum = document.getElementById('tile-hum');
    const tilePres = document.getElementById('tile-pres');
    const tileRain = document.getElementById('tile-rain');

    if (tileTemp) tileTemp.addEventListener('click', () => this.openProfile('temp'));
    if (tileHum) tileHum.addEventListener('click', () => this.openProfile('hum'));
    if (tilePres) tilePres.addEventListener('click', () => this.openProfile('pres'));
    if (tileRain) tileRain.addEventListener('click', () => this.openProfile('rain'));
  }

  async connectFirebase() {
    const success = await this.firebaseManager.initialize(
      (payload, dateObj) => this.handleIncomingPayload(payload, dateObj),
      (connected, statusMsg) => this.updateConnectionStatus(connected)
    );

    if (!success) {
      this.startDemoMode();
    }
  }

  updateConnectionStatus(connected) {
    if (connected) {
      this.stopDemoMode();
      if (this.elBadgeConnected) {
        this.elBadgeConnected.classList.replace('hidden', 'inline-flex');
      }
      if (this.elBadgeDisconnected) {
        this.elBadgeDisconnected.classList.replace('inline-flex', 'hidden');
      }
    } else {
      if (this.elBadgeConnected) {
        this.elBadgeConnected.classList.replace('inline-flex', 'hidden');
      }
      if (this.elBadgeDisconnected) {
        this.elBadgeDisconnected.classList.replace('hidden', 'inline-flex');
      }
    }
  }

  startDemoMode() {
    if (this.demoTimer) return;
    this.updateConnectionStatus(false);

    const now = Date.now();
    for (let i = 10; i >= 1; i--) {
      const pastTime = new Date(now - i * 3500);
      const sim = this.generatePayload(pastTime);
      this.processPayload(sim, pastTime);
    }

    this.demoTimer = setInterval(() => {
      const nowTime = new Date();
      const sim = this.generatePayload(nowTime);
      this.processPayload(sim, nowTime);
    }, 3000);
  }

  stopDemoMode() {
    if (this.demoTimer) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
  }

  generatePayload(dateObj) {
    const t = dateObj.getTime() / 10000;
    const temp = 25.4 + Math.sin(t) * 2.8;
    const hum = 68.5 + Math.cos(t * 0.8) * 8.0;
    const pres = 1011.5 + Math.sin(t * 0.4) * 3.5;
    const isRain = Math.sin(t * 0.25) > 0.6;

    return {
      bme: {
        temp,
        humidity: hum,
        pressure: pres
      },
      rain: isRain,
      lat: 13.0981074,
      lon: 80.2763197
    };
  }

  handleIncomingPayload(payload, dateObj = new Date()) {
    this.processPayload(payload, dateObj);
  }

  processPayload(raw, dateObj) {
    const timeStr = dateObj ? dateObj.toLocaleTimeString() : new Date().toLocaleTimeString();

    // Extract bme object values
    const bme = raw.bme || raw;
    const tempRaw = bme.temp ?? bme.temperature ?? raw.temp ?? raw.temperature;
    const humRaw = bme.humidity ?? bme.hum ?? raw.humidity ?? raw.hum;
    const presRaw = bme.pressure ?? bme.pres ?? raw.pressure ?? raw.pres;
    // Robust rain / precipitation state evaluation
    const isRainingFlag = 
      raw.is_raining === true || raw.is_raining === "true" ||
      raw.isRaining === true || raw.isRaining === "true" ||
      raw.rain === true || raw.rain === "true" ||
      (bme && (bme.is_raining === true || bme.is_raining === "true" || bme.isRaining === true || bme.isRaining === "true" || bme.rain === true || bme.rain === "true"));

    const statusUpper = String(
      raw.rain_status || raw.status || raw.precipitation ||
      (bme && (bme.rain_status || bme.status || bme.precipitation)) || ""
    ).trim().toUpperCase();
    const isRainingStatus = statusUpper === "WET" || statusUpper === "RAINING" || statusUpper === "RAIN" || statusUpper === "RAIN DETECTED" || statusUpper.includes("RAIN");

    const adcVal = raw.rain_raw ?? raw.rain_adc ?? (bme && (bme.rain_raw ?? bme.rain_adc));
    let isRainingAdc = false;
    if (adcVal !== undefined && adcVal !== null && adcVal !== "") {
      const rawADC = Number(adcVal);
      if (!isNaN(rawADC) && rawADC > 0 && rawADC < 2000) {
        isRainingAdc = true;
      }
    }

    const isRain = Boolean(isRainingFlag || isRainingStatus || isRainingAdc);
    const lat = raw.lat ?? raw.latitude ?? 13.0981074;
    const lon = raw.lon ?? raw.lng ?? raw.longitude ?? 80.2763197;

    this.currentData = {
      temp: tempRaw !== undefined ? parseFloat(tempRaw) : 25.4,
      humidity: humRaw !== undefined ? parseFloat(humRaw) : 68.5,
      pressure: presRaw !== undefined ? parseFloat(presRaw) : 1011.5,
      rain: isRain,
      precipitation: isRain ? "RAINING" : "DRY",
      lat: parseFloat(lat),
      lon: parseFloat(lon),
      timestamp: timeStr
    };

    // Format & Populate UI cards
    if (this.elValTemp) this.elValTemp.textContent = `${this.currentData.temp.toFixed(1)}°C`;
    if (this.elValHum) this.elValHum.textContent = `${this.currentData.humidity.toFixed(1)}%`;
    if (this.elValPres) this.elValPres.textContent = `${this.currentData.pressure.toFixed(1)} hPa`;
    if (this.elValRain) this.elValRain.textContent = this.currentData.precipitation;

    if (this.elHeroLat) this.elHeroLat.textContent = `Lat: ${this.currentData.lat.toFixed(7)}`;
    if (this.elHeroLon) this.elHeroLon.textContent = `Lon: ${this.currentData.lon.toFixed(7)}`;

    // Store in History
    this.pushHistory('temp', timeStr, `${this.currentData.temp.toFixed(1)} °C`);
    this.pushHistory('hum', timeStr, `${this.currentData.humidity.toFixed(1)} %`);
    this.pushHistory('pres', timeStr, `${this.currentData.pressure.toFixed(1)} hPa`);
    this.pushHistory('rain', timeStr, this.currentData.precipitation);

    if (this.activeView === 'detail') {
      this.updateProfileUI();
    }
  }

  pushHistory(metric, timestamp, value) {
    if (!this.historyStore[metric]) this.historyStore[metric] = [];
    this.historyStore[metric].unshift({ timestamp, value });
    if (this.historyStore[metric].length > 50) this.historyStore[metric].pop();
  }

  showHomeView() {
    this.activeView = 'home';
    if (this.elHomeView) this.elHomeView.classList.remove('hidden');
    if (this.elDetailView) this.elDetailView.classList.add('hidden');
  }

  openProfile(profileType) {
    this.activeView = 'detail';
    this.activeProfile = profileType;

    if (this.elHomeView) this.elHomeView.classList.add('hidden');
    if (this.elDetailView) this.elDetailView.classList.remove('hidden');

    const titleMap = {
      gps: "GPS Telemetry", temp: "Temperature Profile",
      hum: "Humidity Profile", pres: "Pressure Profile", rain: "Precipitation Profile"
    };

    if (this.elDetailTitle) this.elDetailTitle.textContent = titleMap[profileType] || "Profile";

    if (profileType === 'gps') {
      if (this.elProfileMetricCard) this.elProfileMetricCard.style.display = 'none';
      if (this.elProfileGpsCard) this.elProfileGpsCard.style.display = 'block';
    } else {
      if (this.elProfileMetricCard) this.elProfileMetricCard.style.display = 'flex';
      if (this.elProfileGpsCard) this.elProfileGpsCard.style.display = 'none';
    }

    this.updateProfileUI();
  }

  updateProfileUI() {
    if (this.activeProfile === 'gps') return;

    let val = '--', unit = '', tag = 'BME280 Sensor';

    if (this.activeProfile === 'temp') {
      val = this.currentData.temp.toFixed(1);
      unit = '°C';
    } else if (this.activeProfile === 'hum') {
      val = this.currentData.humidity.toFixed(1);
      unit = '%';
    } else if (this.activeProfile === 'pres') {
      val = this.currentData.pressure.toFixed(1);
      unit = 'hPa';
    } else if (this.activeProfile === 'rain') {
      val = this.currentData.precipitation;
      unit = 'STATUS';
      tag = 'Rain Moisture Sensor';
    }

    if (this.elGaugeValue) this.elGaugeValue.textContent = val;
    if (this.elGaugeUnit) this.elGaugeUnit.textContent = unit;
    if (this.elGaugeTag) this.elGaugeTag.textContent = tag;

    // Render Table Logs
    const logs = this.historyStore[this.activeProfile] || [];
    if (this.elLogTableBody) {
      this.elLogTableBody.innerHTML = logs.map(l => `
        <tr class="hover:bg-purple-950/20 transition-colors">
          <td class="py-2.5 px-2 text-[#C084FC] font-semibold text-xs">${l.timestamp}</td>
          <td class="py-2.5 px-2 font-bold text-white">${l.value}</td>
        </tr>
      `).join('');
    }

    this.updateChartData();
  }

  initDetailChart() {
    const canvas = document.getElementById('profile-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, 'rgba(139, 92, 246, 0.4)');
    gradient.addColorStop(1, 'rgba(139, 92, 246, 0.0)');

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [{
          label: 'Historical Trend',
          data: [],
          borderColor: '#8B5CF6',
          backgroundColor: gradient,
          borderWidth: 2.5,
          tension: 0.4,
          fill: true,
          pointRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: 'rgba(255, 255, 255, 0.04)' }, ticks: { color: '#9CA3AF', font: { size: 10 } } },
          y: { grid: { color: 'rgba(255, 255, 255, 0.04)' }, ticks: { color: '#8B5CF6', font: { size: 10 } } }
        }
      }
    });
  }

  updateChartData() {
    if (!this.chart || this.activeProfile === 'gps') return;

    const logs = [...(this.historyStore[this.activeProfile] || [])].reverse().slice(-15);
    this.chart.data.labels = logs.map(l => l.timestamp);
    this.chart.data.datasets[0].data = logs.map(l => {
      const parsed = parseFloat(l.value);
      if (!isNaN(parsed)) return parsed;
      const str = String(l.value || '').toUpperCase();
      return (str === 'RAIN' || str === 'RAINING' || str === 'RAIN DETECTED' || str === 'WET') ? 100 : 0;
    });
    this.chart.update();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.enviroPortal = new EnviroPortalController();
});
