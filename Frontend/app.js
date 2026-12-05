(() => {
  "use strict";

  const API_BASE =
    window.location.protocol === "file:" || !window.location.host
      ? "http://127.0.0.1:8000"
      : "";

  const PLATFORMS = [
    "Instagram",
    "YouTube",
    "TikTok",
    "WhatsApp",
    "Facebook",
    "Twitter",
    "Snapchat",
    "LinkedIn",
    "LINE",
    "KakaoTalk",
    "VKontakte",
    "WeChat",
  ];

  const PRESETS = {
    balanced: {
      Age: 21,
      Gender: "Female",
      Country: "India",
      Academic_Level: "Undergraduate",
      Most_Used_Platform: "YouTube",
      Purpose_Of_Use: "Education",
      Avg_Daily_Usage_Hours: 2.4,
      Daily_Unlocks: 75,
      Study_Hours: 5.5,
      Physical_Activity_Hours: 2.0,
      Sleep_Hours_Per_Night: 8.2,
      Stress_Level: "Low",
    },
    scroller: {
      Age: 19,
      Gender: "Male",
      Country: "USA",
      Academic_Level: "Undergraduate",
      Most_Used_Platform: "TikTok",
      Purpose_Of_Use: "Entertainment",
      Avg_Daily_Usage_Hours: 7.4,
      Daily_Unlocks: 240,
      Study_Hours: 1.2,
      Physical_Activity_Hours: 0.8,
      Sleep_Hours_Per_Night: 5.1,
      Stress_Level: "Very High",
    },
    exam: {
      Age: 23,
      Gender: "Female",
      Country: "UK",
      Academic_Level: "Graduate",
      Most_Used_Platform: "WhatsApp",
      Purpose_Of_Use: "Networking",
      Avg_Daily_Usage_Hours: 3.8,
      Daily_Unlocks: 135,
      Study_Hours: 7.2,
      Physical_Activity_Hours: 0.6,
      Sleep_Hours_Per_Night: 5.8,
      Stress_Level: "High",
    },
  };

  const DEFAULT_STATE = {
    Age: 21,
    Gender: "Male",
    Country: "India",
    Academic_Level: "Undergraduate",
    Most_Used_Platform: "Instagram",
    Purpose_Of_Use: "Entertainment",
    Avg_Daily_Usage_Hours: 4.5,
    Daily_Unlocks: 140,
    Study_Hours: 3.5,
    Physical_Activity_Hours: 1.5,
    Sleep_Hours_Per_Night: 7.0,
    Stress_Level: "Medium",
  };

  const state = { ...DEFAULT_STATE };
  let historyItems = [];
  let debounceTimer = null;
  let currentDisplayScore = 0;
  let scoreAnimFrame = null;

  // Semi-circle arc length (r = 80 -> pi * 80 = 251.33)
  const ARC_LENGTH = Math.PI * 80;

  const form = document.getElementById("predictorForm");
  const apiStatus = document.getElementById("apiStatus");
  const resetBtn = document.getElementById("resetBtn");
  const predictBtn = document.getElementById("predictBtn");
  const autoPredictToggle = document.getElementById("autoPredictToggle");
  const platformGrid = document.getElementById("platformGrid");
  const countrySelect = document.getElementById("countrySelect");
  const customCountryInput = document.getElementById("customCountryInput");

  const gaugeFill = document.getElementById("gaugeFill");
  const scoreValue = document.getElementById("scoreValue");
  const scoreBandPill = document.getElementById("scoreBandPill");
  const mobileScoreValue = document.getElementById("mobileScoreValue");
  const mobileBandPill = document.getElementById("mobileBandPill");
  const scoreSummary = document.getElementById("scoreSummary");
  const errorBanner = document.getElementById("errorBanner");
  const insightsList = document.getElementById("insightsList");
  const historyList = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");

  const totalHoursLabel = document.getElementById("totalHoursLabel");
  const barSleep = document.getElementById("barSleep");
  const barStudy = document.getElementById("barStudy");
  const barSocial = document.getElementById("barSocial");
  const barActivity = document.getElementById("barActivity");

  const sliderConfigs = [
    { key: "Age", rangeId: "ageRange", numId: "ageNum", min: 10, max: 100, isInt: true },
    { key: "Avg_Daily_Usage_Hours", rangeId: "usageRange", numId: "usageNum", min: 0, max: 24, isInt: false },
    { key: "Daily_Unlocks", rangeId: "unlocksRange", numId: "unlocksNum", min: 0, max: 1000, isInt: true },
    { key: "Study_Hours", rangeId: "studyRange", numId: "studyNum", min: 0, max: 24, isInt: false },
    { key: "Physical_Activity_Hours", rangeId: "activityRange", numId: "activityNum", min: 0, max: 24, isInt: false },
    { key: "Sleep_Hours_Per_Night", rangeId: "sleepRange", numId: "sleepNum", min: 0, max: 24, isInt: false },
  ];

  function buildPlatformButtons() {
    platformGrid.innerHTML = "";
    PLATFORMS.forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "platform-btn" + (state.Most_Used_Platform === name ? " active" : "");
      btn.dataset.field = "Most_Used_Platform";
      btn.dataset.value = name;
      btn.textContent = name;
      platformGrid.appendChild(btn);
    });
  }

  function setRangeFill(rangeEl, value, min, max) {
    const pct = ((value - min) / (max - min)) * 100;
    rangeEl.style.setProperty("--pct", `${Math.max(0, Math.min(100, pct))}%`);
  }

  function updateRoutineBar() {
    const sleep = Number(state.Sleep_Hours_Per_Night) || 0;
    const study = Number(state.Study_Hours) || 0;
    const social = Number(state.Avg_Daily_Usage_Hours) || 0;
    const activity = Number(state.Physical_Activity_Hours) || 0;
    const total = sleep + study + social + activity;
    const base = Math.max(24, total);

    barSleep.style.width = `${(sleep / base) * 100}%`;
    barStudy.style.width = `${(study / base) * 100}%`;
    barSocial.style.width = `${(social / base) * 100}%`;
    barActivity.style.width = `${(activity / base) * 100}%`;

    totalHoursLabel.textContent = `${total.toFixed(1)} / 24 hrs logged`;
    totalHoursLabel.classList.toggle("over", total > 24);
  }

  function syncUIFromState() {
    sliderConfigs.forEach(({ key, rangeId, numId, min, max }) => {
      const rangeEl = document.getElementById(rangeId);
      const numEl = document.getElementById(numId);
      rangeEl.value = state[key];
      numEl.value = state[key];
      setRangeFill(rangeEl, state[key], min, max);
    });

    document.querySelectorAll("[data-field]").forEach((btn) => {
      const { field, value } = btn.dataset;
      btn.classList.toggle("active", state[field] === value);
    });

    const knownCountries = Array.from(countrySelect.options)
      .map((o) => o.value)
      .filter((v) => v !== "__custom__");

    if (knownCountries.includes(state.Country)) {
      countrySelect.value = state.Country;
      customCountryInput.classList.add("hidden");
    } else {
      countrySelect.value = "__custom__";
      customCountryInput.value = state.Country;
      customCountryInput.classList.remove("hidden");
    }

    updateRoutineBar();
    renderInsights();
  }

  function renderInsights() {
    const factors = [];

    if (state.Sleep_Hours_Per_Night < 6.5) {
      factors.push({
        warn: true,
        html: `<strong>Short sleep (${state.Sleep_Hours_Per_Night}h):</strong> Under 6.5 hours per night is associated with lower predicted scores.`,
      });
    } else {
      factors.push({
        warn: false,
        html: `<strong>Adequate sleep (${state.Sleep_Hours_Per_Night}h):</strong> Consistent rest supports higher baseline mental wellbeing.`,
      });
    }

    if (state.Avg_Daily_Usage_Hours >= 5.5 || state.Daily_Unlocks >= 190) {
      factors.push({
        warn: true,
        html: `<strong>High screen frequency:</strong> ${state.Avg_Daily_Usage_Hours}h daily use and ${state.Daily_Unlocks} unlocks indicate heavy digital load.`,
      });
    } else {
      factors.push({
        warn: false,
        html: `<strong>Moderate screen time:</strong> ${state.Avg_Daily_Usage_Hours}h daily social usage leaves room for offline recovery.`,
      });
    }

    if (state.Physical_Activity_Hours >= 1.5) {
      factors.push({
        warn: false,
        html: `<strong>Regular activity (${state.Physical_Activity_Hours}h):</strong> Daily physical movement helps buffer stress.`,
      });
    } else {
      factors.push({
        warn: true,
        html: `<strong>Low activity (${state.Physical_Activity_Hours}h):</strong> Adding light daily exercise often improves predicted balance.`,
      });
    }

    insightsList.innerHTML = factors
      .map((f) => `<li class="factor-item${f.warn ? " warn" : ""}">${f.html}</li>`)
      .join("");
  }

  function getScoreBand(score) {
    if (score >= 7.5) {
      return {
        label: "Thriving",
        cls: "band-thriving",
        color: "#059669",
        summary: "Habits reflect strong balance across sleep, activity, and controlled screen use.",
      };
    }
    if (score >= 6.0) {
      return {
        label: "Balanced",
        cls: "band-balanced",
        color: "#0f766e",
        summary: "Steady overall outlook. Small adjustments to sleep or screen time can raise this further.",
      };
    }
    if (score >= 4.8) {
      return {
        label: "Moderate Strain",
        cls: "band-moderate",
        color: "#d97706",
        summary: "Elevated strain from stress, reduced sleep, or high daily phone usage.",
      };
    }
    return {
      label: "High Strain",
      cls: "band-strain",
      color: "#dc2626",
      summary: "High stress, short sleep, or heavy social media usage is weighing down the score.",
    };
  }

  function animateScoreDisplay(targetScore) {
    const clamped = Math.max(0, Math.min(10, targetScore));
    const offset = ARC_LENGTH * (1 - clamped / 10);
    const band = getScoreBand(clamped);

    gaugeFill.style.strokeDashoffset = `${offset}`;
    gaugeFill.style.stroke = band.color;

    scoreBandPill.textContent = band.label;
    scoreBandPill.className = `band-tag ${band.cls}`;
    mobileBandPill.textContent = band.label;
    mobileBandPill.className = `band-tag ${band.cls}`;
    scoreSummary.textContent = band.summary;

    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    const startVal = currentDisplayScore;
    const duration = 500;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = (startVal + (clamped - startVal) * eased).toFixed(2);
      scoreValue.textContent = val;
      mobileScoreValue.textContent = val;
      if (progress < 1) {
        scoreAnimFrame = requestAnimationFrame(step);
      } else {
        currentDisplayScore = clamped;
      }
    }

    scoreAnimFrame = requestAnimationFrame(step);
  }

  function renderHistory() {
    if (!historyItems.length) {
      historyList.innerHTML = `<p class="muted-empty">No predictions recorded yet.</p>`;
      return;
    }

    historyList.innerHTML = "";
    historyItems.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.title = "Click to restore these inputs";
      btn.innerHTML = `
        <span class="history-meta">${item.snapshot.Most_Used_Platform} · ${item.snapshot.Sleep_Hours_Per_Night}h sleep · ${item.snapshot.Stress_Level}</span>
        <span class="history-val">${item.score.toFixed(2)}</span>
      `;
      btn.addEventListener("click", () => {
        Object.assign(state, item.snapshot);
        syncUIFromState();
        predictScore({ recordHistory: false });
      });
      historyList.appendChild(btn);
    });
  }

  async function checkApiHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) throw new Error("Unhealthy");
      apiStatus.className = "api-badge status-online";
      apiStatus.querySelector(".api-label").textContent = "API Online";
    } catch {
      apiStatus.className = "api-badge status-offline";
      apiStatus.querySelector(".api-label").textContent = "API Offline";
    }
  }

  async function predictScore({ recordHistory = true } = {}) {
    errorBanner.classList.add("hidden");
    predictBtn.classList.add("loading");
    predictBtn.disabled = true;

    const payload = {
      ...state,
      Country: (state.Country || "Other").trim() || "Other",
    };

    try {
      const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail ? JSON.stringify(errBody.detail) : `HTTP ${res.status}`);
      }

      const data = await res.json();
      const score = Number(data.prediction);
      animateScoreDisplay(score);

      apiStatus.className = "api-badge status-online";
      apiStatus.querySelector(".api-label").textContent = "API Online";

      if (recordHistory) {
        const snapshot = { ...payload };
        const prev = historyItems[0];
        const isDuplicate =
          prev && JSON.stringify(prev.snapshot) === JSON.stringify(snapshot);
        if (!isDuplicate) {
          historyItems = [{ score, snapshot }, ...historyItems].slice(0, 4);
          renderHistory();
        }
      }
    } catch (err) {
      apiStatus.className = "api-badge status-offline";
      apiStatus.querySelector(".api-label").textContent = "API Offline";
      errorBanner.textContent = `Could not reach prediction API (${err.message}). Start uvicorn main:app --reload.`;
      errorBanner.classList.remove("hidden");
    } finally {
      predictBtn.classList.remove("loading");
      predictBtn.disabled = false;
    }
  }

  function scheduleAutoPredict() {
    if (!autoPredictToggle.checked) return;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => predictScore({ recordHistory: false }), 220);
  }

  function initEvents() {
    sliderConfigs.forEach(({ key, rangeId, numId, min, max, isInt }) => {
      const rangeEl = document.getElementById(rangeId);
      const numEl = document.getElementById(numId);

      rangeEl.addEventListener("input", () => {
        const val = isInt ? parseInt(rangeEl.value, 10) : parseFloat(rangeEl.value);
        state[key] = val;
        numEl.value = val;
        setRangeFill(rangeEl, val, min, max);
        updateRoutineBar();
        renderInsights();
        scheduleAutoPredict();
      });

      numEl.addEventListener("change", () => {
        let val = isInt ? parseInt(numEl.value, 10) : parseFloat(numEl.value);
        if (Number.isNaN(val)) val = state[key];
        val = Math.max(min, Math.min(max, val));
        state[key] = val;
        numEl.value = val;
        rangeEl.value = val;
        setRangeFill(rangeEl, val, min, max);
        updateRoutineBar();
        renderInsights();
        scheduleAutoPredict();
      });
    });

    document.addEventListener("click", (e) => {
      const target = e.target.closest("[data-field]");
      if (!target) return;
      const { field, value } = target.dataset;
      state[field] = value;

      document.querySelectorAll(`[data-field="${field}"]`).forEach((el) => {
        el.classList.toggle("active", el.dataset.value === value);
      });

      document.querySelectorAll(".scenario-btn").forEach((c) => c.classList.remove("active"));
      renderInsights();
      scheduleAutoPredict();
    });

    countrySelect.addEventListener("change", () => {
      if (countrySelect.value === "__custom__") {
        customCountryInput.classList.remove("hidden");
        customCountryInput.focus();
        state.Country = customCountryInput.value.trim() || "Other";
      } else {
        customCountryInput.classList.add("hidden");
        state.Country = countrySelect.value;
        scheduleAutoPredict();
      }
    });

    customCountryInput.addEventListener("input", () => {
      state.Country = customCountryInput.value.trim() || "Other";
      scheduleAutoPredict();
    });

    document.querySelectorAll(".scenario-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = PRESETS[btn.dataset.preset];
        if (!preset) return;
        Object.assign(state, preset);
        document.querySelectorAll(".scenario-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        syncUIFromState();
        predictScore({ recordHistory: true });
      });
    });

    resetBtn.addEventListener("click", () => {
      Object.assign(state, DEFAULT_STATE);
      document.querySelectorAll(".scenario-btn").forEach((b) => b.classList.remove("active"));
      syncUIFromState();
      predictScore({ recordHistory: false });
    });

    clearHistoryBtn.addEventListener("click", () => {
      historyItems = [];
      renderHistory();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      predictScore({ recordHistory: true });
    });
  }

  buildPlatformButtons();
  syncUIFromState();
  initEvents();
  checkApiHealth();
  predictScore({ recordHistory: true });
})();
