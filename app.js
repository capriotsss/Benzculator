(() => {
  const STORAGE_KEY = 'benzculator_state_v4';
  const LEGACY_KEYS = ['benzculator_state_v3', 'benzculator_state_v2', 'benzculator_state_v1'];
  const SNAP_CENTER = 50;
  const SNAP_RADIUS = 3; // Magnetic zone: 47%..53% snaps cleanly to 50%

  const defaultState = {
    mode: 'roundtrip', // 'oneway' | 'roundtrip'
    outboundDistance: '22',
    returnDistance: '22',
    returnSynced: true,
    days: 15,
    consumption: '5,5',
    price: '1,789',
    ownerPct: 50,
    accordions: {
      secRoute: true,
      secFuel: true,
      secSplit: true
    }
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

  // Formatters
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

  function formatFuelPriceThreeDecimals(raw) {
    const num = parseLocaleNumber(raw);
    return num.toFixed(3).replace('.', ',');
  }

  function loadState() {
    try {
      let rawSaved = localStorage.getItem(STORAGE_KEY);
      if (!rawSaved) {
        for (const legacyKey of LEGACY_KEYS) {
          const legacyVal = localStorage.getItem(legacyKey);
          if (legacyVal) {
            rawSaved = legacyVal;
            break;
          }
        }
      }
      if (!rawSaved) return { ...defaultState };

      const saved = JSON.parse(rawSaved);
      const merged = {
        ...defaultState,
        ...saved,
        accordions: { ...defaultState.accordions, ...(saved.accordions || {}) }
      };
      if (typeof saved.partnerPct === 'number' && typeof saved.ownerPct !== 'number') {
        merged.ownerPct = 100 - saved.partnerPct;
      }
      merged.price = formatFuelPriceThreeDecimals(merged.price);
      return merged;
    } catch {
      return { ...defaultState };
    }
  }

  let state = loadState();
  let wasSnapped = state.ownerPct === SNAP_CENTER;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Keep input width tight to its text so value + single space + unit stay optically centered
  function syncInputSize(inputEl) {
    const text = inputEl.value || inputEl.placeholder || '0';
    const commaCount = (text.match(/[.,]/g) || []).length;
    const effectiveChars = Math.max(1, text.length - commaCount * 0.45);
    inputEl.style.width = `${effectiveChars}ch`;
  }

  function triggerSnapFeedback() {
    if (navigator.vibrate) {
      navigator.vibrate(12);
    }
    splitBadgeEl.classList.remove('is-snapped');
    void splitBadgeEl.offsetWidth;
    splitBadgeEl.classList.add('is-snapped');
    setTimeout(() => splitBadgeEl.classList.remove('is-snapped'), 220);
  }

  function updateModeUI(mode) {
    state.mode = mode;
    segmentedControl.dataset.active = mode;

    const isOneWay = mode === 'oneway';
    btnOneWay.classList.toggle('is-active', isOneWay);
    btnOneWay.setAttribute('aria-checked', String(isOneWay));

    btnRoundTrip.classList.toggle('is-active', !isOneWay);
    btnRoundTrip.setAttribute('aria-checked', String(!isOneWay));

    returnRowWrapper.classList.toggle('is-collapsed', isOneWay);
    returnRowWrapper.setAttribute('aria-hidden', String(isOneWay));
    returnInput.tabIndex = isOneWay ? -1 : 0;

    outboundTitle.textContent = isOneWay ? 'Distanza' : 'Andata';
    outboundSubtitle.textContent = isOneWay
      ? 'Chilometri giornalieri'
      : 'Chilometri della tratta';
  }

  function updateSliderVisuals() {
    const ownerPct = state.ownerPct;
    splitSlider.style.background = `linear-gradient(to right, var(--accent) 0%, var(--accent) ${ownerPct}%, var(--accent-indigo) ${ownerPct}%, var(--accent-indigo) 100%)`;
  }

  function calculateAndRender() {
    const outboundKm = parseLocaleNumber(state.outboundDistance);
    const returnKm = state.mode === 'roundtrip' ? parseLocaleNumber(state.returnDistance) : 0;
    const dailyKm = outboundKm + returnKm;

    const days = Math.max(0, Math.min(31, parseInt(state.days, 10) || 0));
    const consumptionPer100 = parseLocaleNumber(state.consumption);
    const fuelPrice = parseLocaleNumber(state.price);

    const ownerPct = state.ownerPct;
    const partnerPct = 100 - ownerPct;

    const totalKm = dailyKm * days;
    const totalLiters = (totalKm * consumptionPer100) / 100;
    const totalCost = totalLiters * fuelPrice;

    const rawPartnerShare = totalCost * (partnerPct / 100);
    const partnerShareCents = Math.round((rawPartnerShare + Number.EPSILON) * 100) / 100;
    const ownerShareCents = Math.max(0, Math.round((totalCost - partnerShareCents + Number.EPSILON) * 100) / 100);

    partnerShareEl.textContent = fmtCurrency.format(partnerShareCents);
    splitBadgeEl.textContent = `${partnerPct}%`;

    const dayLabel = days === 1 ? '1 giorno' : `${days} giorni`;
    dailyBreakdownEl.textContent = `${fmtKm.format(dailyKm)} km/giorno · ${dayLabel}`;

    totalKmEl.textContent = `${fmtKm.format(totalKm)} km`;
    totalLitersEl.textContent = `${fmtDecimal.format(totalLiters)} L`;
    totalCostEl.textContent = fmtCurrency.format(totalCost);

    ownerPctLabelEl.textContent = `${ownerPct}%`;
    partnerPctLabelEl.textContent = `${partnerPct}%`;
    ownerShareAmountEl.textContent = fmtCurrency.format(ownerShareCents);

    updateSliderVisuals();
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

  // Accordion setup & persistence
  [
    { secId: 'secRoute', btnId: 'triggerRoute' },
    { secId: 'secFuel', btnId: 'triggerFuel' },
    { secId: 'secSplit', btnId: 'triggerSplit' }
  ].forEach(({ secId, btnId }) => {
    const section = document.getElementById(secId);
    const trigger = document.getElementById(btnId);
    if (!section || !trigger) return;

    const isOpen = Boolean(state.accordions[secId]);
    section.classList.toggle('is-open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));

    trigger.addEventListener('click', () => {
      const nextState = !section.classList.contains('is-open');
      section.classList.toggle('is-open', nextState);
      trigger.setAttribute('aria-expanded', String(nextState));
      state.accordions[secId] = nextState;
      saveState();
    });
  });

  // Outbound & Return linked inputs
  outboundInput.value = state.outboundDistance;
  returnInput.value = state.returnDistance;
  syncInputSize(outboundInput);
  syncInputSize(returnInput);

  outboundInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(outboundInput.value, 2);
    outboundInput.value = val;
    syncInputSize(outboundInput);
    state.outboundDistance = val;

    if (state.returnSynced) {
      state.returnDistance = val;
      returnInput.value = val;
      syncInputSize(returnInput);
    }

    calculateAndRender();
  });

  outboundInput.addEventListener('blur', () => {
    if (outboundInput.value === '') {
      outboundInput.value = '0';
      state.outboundDistance = '0';
      if (state.returnSynced) {
        returnInput.value = '0';
        state.returnDistance = '0';
        syncInputSize(returnInput);
      }
      syncInputSize(outboundInput);
      calculateAndRender();
    }
  });

  returnInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(returnInput.value, 2);
    returnInput.value = val;
    syncInputSize(returnInput);
    state.returnDistance = val;
    state.returnSynced = val === state.outboundDistance;
    calculateAndRender();
  });

  returnInput.addEventListener('blur', () => {
    if (returnInput.value === '') {
      returnInput.value = '0';
      state.returnDistance = '0';
      syncInputSize(returnInput);
      calculateAndRender();
    }
  });

  outboundInput.addEventListener('focus', () => outboundInput.select());
  returnInput.addEventListener('focus', () => returnInput.select());

  // Consumption input
  consumptionInput.value = state.consumption;
  syncInputSize(consumptionInput);

  consumptionInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(consumptionInput.value, 2);
    consumptionInput.value = val;
    syncInputSize(consumptionInput);
    state.consumption = val;
    calculateAndRender();
  });

  consumptionInput.addEventListener('blur', () => {
    if (consumptionInput.value === '') {
      consumptionInput.value = '0';
      state.consumption = '0';
      syncInputSize(consumptionInput);
      calculateAndRender();
    }
  });

  consumptionInput.addEventListener('focus', () => consumptionInput.select());

  // Fuel price input with auto-padding to 3 decimal digits
  priceInput.value = state.price;
  syncInputSize(priceInput);

  priceInput.addEventListener('input', () => {
    const val = sanitizeDecimalString(priceInput.value, 3);
    priceInput.value = val;
    syncInputSize(priceInput);
    state.price = val;
    calculateAndRender();
  });

  function commitFuelPriceFormat() {
    const formatted = formatFuelPriceThreeDecimals(priceInput.value);
    priceInput.value = formatted;
    syncInputSize(priceInput);
    state.price = formatted;
    calculateAndRender();
  }

  priceInput.addEventListener('blur', commitFuelPriceFormat);
  priceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      commitFuelPriceFormat();
      priceInput.blur();
    }
  });
  priceInput.addEventListener('focus', () => priceInput.select());

  // Allow clicking anywhere on the pill wrapper to focus the input
  document.querySelectorAll('.input-wrapper').forEach((wrapper) => {
    wrapper.addEventListener('click', (e) => {
      const input = wrapper.querySelector('input');
      if (input && e.target !== input) input.focus();
    });
  });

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
    saveState();
  });

  daysInput.addEventListener('focus', () => daysInput.select());

  // Split Slider with Magnetic 50% Detent (Left = Tu, Right = Passeggero)
  splitSlider.value = state.ownerPct;

  splitSlider.addEventListener('input', () => {
    let rawVal = parseInt(splitSlider.value, 10);

    if (Math.abs(rawVal - SNAP_CENTER) <= SNAP_RADIUS) {
      rawVal = SNAP_CENTER;
      splitSlider.value = SNAP_CENTER;
      if (!wasSnapped) {
        triggerSnapFeedback();
      }
      wasSnapped = true;
    } else {
      wasSnapped = false;
    }

    state.ownerPct = rawVal;
    calculateAndRender();
  });

  // Guarantee state flush when iOS Safari suspends or closes the PWA
  window.addEventListener('pagehide', saveState);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveState();
    }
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