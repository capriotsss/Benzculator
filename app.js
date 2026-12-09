(() => {
  const STORAGE_KEY = 'benzina_its_state_v2';

  const defaultState = {
    mode: 'roundtrip', // 'oneway' | 'roundtrip'
    outboundDistance: '22',
    returnDistance: '22',
    returnSynced: true, // Syncs return to outbound until user manually edits return
    days: 15,
    consumption: '5,5',
    price: '1,789',
    partnerPct: 50
  };

  // Element references
  const segmentedControl = document.querySelector('.segmented-control');
  const btnOneWay = document.getElementById('btnOneWay');
  const btnRoundTrip = document.getElementById('btnRoundTrip');

  const outboundTitle = document.getElementById('outboundTitle');
  const outboundSubtitle = document.getElementById('outboundSubtitle');
  const outboundInput = document.getElementById('outboundInput');
  const returnRowWrapper = document.getElementById('returnRowWrapper');
  const returnInput = document.getElementById('returnInput');

  const daysInput = document.getElementById('daysInput');
  const daysMinus = document.getElementById('daysMinus');
  const daysPlus = document.getElementById('daysPlus');
  const consumptionInput = document.getElementById('consumptionInput');
  const priceInput = document.getElementById('priceInput');

  const splitSlider = document.getElementById('splitSlider');
  const resetSplitBtn = document.getElementById('resetSplitBtn');

  // Output elements
  const partnerShareEl = document.getElementById('partnerShare');
  const splitBadgeEl = document.getElementById('splitBadge');
  const dailyBreakdownEl = document.getElementById('dailyBreakdown');
  const totalKmEl = document.getElementById('totalKm');
  const totalLitersEl = document.getElementById('totalLiters');
  const totalCostEl = document.getElementById('totalCost');
  const partnerPctLabelEl = document.getElementById('partnerPctLabel');
  const ownerPctLabelEl = document.getElementById('ownerPctLabel');
  const ownerShareAmountEl = document.getElementById('ownerShareAmount');

  // Italian number formatters
  const fmtCurrency = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const fmtDecimal = new Intl.NumberFormat('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const fmtKm = new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: 1
  });

  function parseLocaleNumber(raw) {
    if (!raw) return 0;
    const cleaned = String(raw)
      .trim()
      .replace(/\s+/g, '')
      .replace(',', '.');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved ? { ...defaultState, ...saved } : { ...defaultState };
    } catch {
      return { ...defaultState };
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function updateModeUI(mode) {
    state.mode = mode;
    segmentedControl.dataset.active = mode;

    const isOneWay = mode === 'oneway';
    btnOneWay.classList.toggle('is-active', isOneWay);
    btnOneWay.setAttribute('aria-checked', String(isOneWay));

    btnRoundTrip.classList.toggle('is-active', !isOneWay);
    btnRoundTrip.setAttribute('aria-checked', String(!isOneWay));

    // Collapse or expand Return Distance row smoothly
    returnRowWrapper.classList.toggle('is-collapsed', isOneWay);
    returnRowWrapper.setAttribute('aria-hidden', String(isOneWay));
    returnInput.tabIndex = isOneWay ? -1 : 0;

    outboundTitle.textContent = isOneWay ? 'Distanza tratta' : 'Andata';
    outboundSubtitle.textContent = isOneWay
      ? 'Chilometri percorsi al giorno'
      : "Chilometri percorsi all'andata";
  }

  function updateSliderTrackFill() {
    const pct = state.partnerPct;
    splitSlider.style.background = `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, var(--bg-control) ${pct}%, var(--bg-control) 100%)`;
  }

  function calculateAndRender() {
    const outboundKm = parseLocaleNumber(state.outboundDistance);
    const returnKm = state.mode === 'roundtrip' ? parseLocaleNumber(state.returnDistance) : 0;
    const dailyKm = outboundKm + returnKm;

    const days = Math.max(0, Math.min(31, parseInt(state.days, 10) || 0));
    const consumptionPer100 = parseLocaleNumber(state.consumption);
    const fuelPrice = parseLocaleNumber(state.price);
    const partnerPct = state.partnerPct;
    const ownerPct = 100 - partnerPct;

    const totalKm = dailyKm * days;
    const totalLiters = (totalKm * consumptionPer100) / 100;
    const totalCost = totalLiters * fuelPrice;

    // Exact cent calculation
    const rawPartnerShare = totalCost * (partnerPct / 100);
    const partnerShareCents = Math.round((rawPartnerShare + Number.EPSILON) * 100) / 100;
    const ownerShareCents = Math.max(0, Math.round((totalCost - partnerShareCents + Number.EPSILON) * 100) / 100);

    // Render outputs
    partnerShareEl.textContent = fmtCurrency.format(partnerShareCents);
    splitBadgeEl.textContent = `${partnerPct}%`;

    const dayLabel = days === 1 ? '1 giorno' : `${days} giorni`;
    dailyBreakdownEl.textContent = `${fmtKm.format(dailyKm)} km/giorno · ${dayLabel}`;

    totalKmEl.textContent = `${fmtKm.format(totalKm)} km`;
    totalLitersEl.textContent = `${fmtDecimal.format(totalLiters)} L`;
    totalCostEl.textContent = fmtCurrency.format(totalCost);

    partnerPctLabelEl.textContent = `${partnerPct}%`;
    ownerPctLabelEl.textContent = `${ownerPct}%`;
    ownerShareAmountEl.textContent = fmtCurrency.format(ownerShareCents);

    updateSliderTrackFill();
    saveState();
  }

  function sanitizeDecimalString(raw, maxDecimals) {
    let val = raw.replace(/[^0-9.,]/g, '');
    const parts = val.split(/[.,]/);
    if (parts.length > 2) {
      val = parts[0] + ',' + parts.slice(1).join('');
    }
    if (parts.length === 2 && parts[1].length > maxDecimals) {
      val = parts[0] + ',' + parts[1].slice(0, maxDecimals);
    }
    return val;
  }

  // Outbound & Return linked inputs
  outboundInput.value = state.outboundDistance;
  returnInput.value = state.returnDistance;

  outboundInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(outboundInput.value, 2);
    outboundInput.value = val;
    state.outboundDistance = val;

    // Mirror outbound to return automatically until user customizes return
    if (state.returnSynced) {
      state.returnDistance = val;
      returnInput.value = val;
    }

    calculateAndRender();
  });

  returnInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(returnInput.value, 2);
    returnInput.value = val;
    state.returnDistance = val;
    state.returnSynced = val === state.outboundDistance;
    calculateAndRender();
  });

  outboundInput.addEventListener('focus', () => outboundInput.select());
  returnInput.addEventListener('focus', () => returnInput.select());

  // Consumption & Price inputs
  function attachDecimalInput(el, key, maxDecimals) {
    el.value = state[key];
    el.addEventListener('input', () => {
      const val = sanitizeDecimalString(el.value, maxDecimals);
      el.value = val;
      state[key] = val;
      calculateAndRender();
    });
    el.addEventListener('focus', () => el.select());
  }

  attachDecimalInput(consumptionInput, 'consumption', 2);
  attachDecimalInput(priceInput, 'price', 3);

  // Segmented Control
  btnOneWay.addEventListener('click', () => {
    updateModeUI('oneway');
    calculateAndRender();
  });

  btnRoundTrip.addEventListener('click', () => {
    updateModeUI('roundtrip');
    calculateAndRender();
  });

  // Days Stepper
  daysInput.value = state.days;

  function setDays(nextDays) {
    const clamped = Math.max(0, Math.min(31, nextDays));
    state.days = clamped;
    daysInput.value = clamped;
    calculateAndRender();
  }

  daysMinus.addEventListener('click', () => setDays((parseInt(state.days, 10) || 0) - 1));
  daysPlus.addEventListener('click', () => setDays((parseInt(state.days, 10) || 0) + 1));

  daysInput.addEventListener('input', () => {
    const digits = daysInput.value.replace(/\D/g, '');
    const num = digits === '' ? 0 : Math.min(31, parseInt(digits, 10));
    state.days = num;
    daysInput.value = digits === '' ? '' : num;
    calculateAndRender();
  });

  daysInput.addEventListener('blur', () => {
    daysInput.value = state.days;
  });

  daysInput.addEventListener('focus', () => daysInput.select());

  // Split Slider
  splitSlider.value = state.partnerPct;
  splitSlider.addEventListener('input', () => {
    state.partnerPct = parseInt(splitSlider.value, 10);
    calculateAndRender();
  });

  resetSplitBtn.addEventListener('click', () => {
    state.partnerPct = 50;
    splitSlider.value = 50;
    calculateAndRender();
  });

  // Initialize
  updateModeUI(state.mode);
  calculateAndRender();

  // Service Worker for GitHub Pages / HTTPS offline PWA support
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();