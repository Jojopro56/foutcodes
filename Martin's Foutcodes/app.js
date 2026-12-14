/* ==========================================================================
   Martin's Foutcodes — Applicatielogica (100% Offline PWA)
   ========================================================================== */

(function () {
  'use strict';

  const CACHE_NAME = 'martins-foutcodes-v1';
  const LOCAL_BACKUP_KEY = 'martins_foutcodes_db_backup_v1';

  const state = {
    db: {
      meta: {},
      faultCodes: [],
      specs: []
    },
    activeTab: 'codes',
    brandFilter: 'ALL',
    searchQuery: '',
    specsEngineId: 'ALL',
    specsQuery: '',
    converter: {
      type: 'torque', // 'torque' | 'pressure' | 'temp' | 'length'
      reversed: false,
      value: 50
    }
  };

  // Configuratie voor de 4 omreken-modi
  const CONVERTER_CONFIG = {
    torque: {
      forwardTitle: 'Aanhaalmoment: Nm → ft-lbs',
      reverseTitle: 'Aanhaalmoment: ft-lbs → Nm',
      forwardUnit: 'Nm',
      reverseUnit: 'ft-lbs',
      defaultForward: 50,
      defaultReverse: 37,
      forwardSteps: [-50, -10, -1, 1, 10, 50],
      reverseSteps: [-50, -10, -1, 1, 10, 50],
      forwardPresets: [
        { val: 2, note: 'DD S60 injectorspoel (~20 lb-in)' },
        { val: 20, note: 'MTU 2000 kleppendeksel / DD wartel' },
        { val: 45, note: 'S60 stelmoer / MTU klauwbout' },
        { val: 62, note: 'Series 60 EUI klembout' },
        { val: 90, note: 'MTU 4000 stelmoer tuimelaar' },
        { val: 265, note: 'Series 60 cilinderkopbout' }
      ],
      reversePresets: [
        { val: 15, note: 'DD 71/92 jumper wartel (ft-lbs)' },
        { val: 32, note: 'Series 60 stelmoer (ft-lbs)' },
        { val: 46, note: 'Series 60 injector klem (ft-lbs)' },
        { val: 80, note: 'Series 60 tuimelaaras (ft-lbs)' },
        { val: 180, note: 'Series 71 cilinderkop (ft-lbs)' },
        { val: 235, note: 'Series 92 cilinderkop (ft-lbs)' }
      ],
      convertForward(nm) {
        const ftlbs = nm * 0.737562149;
        const inlbs = nm * 8.85074579;
        return {
          main: `${formatNum(ftlbs, 2)} ft-lbs`,
          secondary: `${formatNum(inlbs, 1)} lb-in (inch-pounds)`
        };
      },
      convertReverse(ftlbs) {
        const nm = ftlbs * 1.35581795;
        const kgm = nm * 0.10197162;
        return {
          main: `${formatNum(nm, 2)} Nm`,
          secondary: `${formatNum(kgm, 2)} kgf·m  |  ${formatNum(ftlbs * 12, 1)} lb-in`
        };
      }
    },

    pressure: {
      forwardTitle: 'Druk: Bar → PSI',
      reverseTitle: 'Druk: PSI → Bar',
      forwardUnit: 'Bar',
      reverseUnit: 'PSI',
      defaultForward: 4.5,
      defaultReverse: 65,
      forwardSteps: [-5, -1, -0.1, 0.1, 1, 5],
      reverseSteps: [-25, -5, -1, 1, 5, 25],
      forwardPresets: [
        { val: 0.8, note: 'Min. oliedruk stationair S60' },
        { val: 1.5, note: 'Koelsysteem afpersdruk' },
        { val: 2.5, note: 'Turbodruk / laaddruk vollast' },
        { val: 4.5, note: 'Normale smeeroliedruk bedrijf' },
        { val: 5.5, note: 'Lagedruk brandstof na filter' },
        { val: 1400, note: 'Common Rail hogedruk' }
      ],
      reversePresets: [
        { val: 12, note: 'Min. oliedruk stationair (PSI)' },
        { val: 30, note: 'Turbodruk / Boost (PSI)' },
        { val: 50, note: 'Smeeroliedruk bedrijf (PSI)' },
        { val: 75, note: 'Brandstofvoordruk EUI (PSI)' },
        { val: 100, note: 'Werkdruk perslucht (PSI)' },
        { val: 435, note: 'Startluchtdruk 30 Bar (PSI)' }
      ],
      convertForward(bar) {
        const psi = bar * 14.5037738;
        const kpa = bar * 100;
        return {
          main: `${formatNum(psi, 2)} PSI`,
          secondary: `${formatNum(kpa, 1)} kPa  (${formatNum(bar * 0.1, 3)} MPa)`
        };
      },
      convertReverse(psi) {
        const bar = psi / 14.5037738;
        const kpa = bar * 100;
        return {
          main: `${formatNum(bar, 3)} Bar`,
          secondary: `${formatNum(kpa, 1)} kPa`
        };
      }
    },

    temp: {
      forwardTitle: 'Temperatuur: °C → °F',
      reverseTitle: 'Temperatuur: °F → °C',
      forwardUnit: '°C',
      reverseUnit: '°F',
      defaultForward: 85,
      defaultReverse: 185,
      forwardSteps: [-25, -5, -1, 1, 5, 25],
      reverseSteps: [-25, -5, -1, 1, 5, 25],
      forwardPresets: [
        { val: 20, note: 'Koude motor / PT1000 controle' },
        { val: 45, note: 'Laadlucht na intercooler' },
        { val: 82, note: 'HT-koelwater bedrijfstemperatuur' },
        { val: 95, note: 'Waarschuwing koelwater (Limiet 1)' },
        { val: 102, note: 'Kritiek alarm / Stop (Limiet 2)' },
        { val: 480, note: 'Uitlaatgas na cilinder (Pyro)' }
      ],
      reversePresets: [
        { val: 100, note: 'Laadlucht inlaat (°F)' },
        { val: 180, note: 'Thermostaat open Series 60 (°F)' },
        { val: 205, note: 'Hoge koelwatertemp waarschuwing (°F)' },
        { val: 215, note: 'SEL Shutdown koelwater (°F)' },
        { val: 230, note: 'Max. smeerolietemperatuur (°F)' },
        { val: 900, note: 'Uitlaatgastemperatuur (°F)' }
      ],
      convertForward(c) {
        const f = (c * 9) / 5 + 32;
        const k = c + 273.15;
        return {
          main: `${formatNum(f, 1)} °F`,
          secondary: `${formatNum(k, 1)} K`
        };
      },
      convertReverse(f) {
        const c = ((f - 32) * 5) / 9;
        const k = c + 273.15;
        return {
          main: `${formatNum(c, 1)} °C`,
          secondary: `${formatNum(k, 1)} K`
        };
      }
    },

    length: {
      forwardTitle: 'Klepspeling & Maat: mm → inch / thou',
      reverseTitle: 'Klepspeling & Maat: inch → mm (en thou)',
      forwardUnit: 'mm',
      reverseUnit: 'inch',
      defaultForward: 0.40,
      defaultReverse: 0.016,
      forwardSteps: [-0.10, -0.05, -0.01, 0.01, 0.05, 0.10],
      reverseSteps: [-0.010, -0.005, -0.001, 0.001, 0.005, 0.010],
      forwardPresets: [
        { val: 0.20, note: 'Inlaat Series 60 & MTU 4000' },
        { val: 0.30, note: 'Inlaat nieuwere MTU 4000' },
        { val: 0.40, note: 'Inlaat MTU 2000 / Uitlaat DD 71-92' },
        { val: 0.50, note: 'Uitlaat MTU 4000 & S60 (U-klep)' },
        { val: 0.60, note: 'Uitlaat MTU 2000' },
        { val: 0.66, note: 'Uitlaat Series 60 (H-klep 0.026")' }
      ],
      reversePresets: [
        { val: 0.008, note: '8 thou — Inlaat Series 60' },
        { val: 0.013, note: '13 thou — DD 71 2-kleps kop' },
        { val: 0.016, note: '16 thou — DD 71/92 4-kleps kop' },
        { val: 0.018, note: '18 thou — DD 149 uitlaatklep' },
        { val: 0.020, note: '20 thou — S60 U-klep / MTU 4000' },
        { val: 0.026, note: '26 thou — S60 H-klep uitlaat' }
      ],
      convertForward(mm) {
        const inches = mm / 25.4;
        const thou = inches * 1000;
        return {
          main: `${formatNum(thou, 1)} thou  (${formatNum(inches, 4)}")`,
          secondary: `${formatNum(inches, 4)} inch  |  1 thou = 0.001 inch`
        };
      },
      convertReverse(inches) {
        const mm = inches * 25.4;
        const thou = inches * 1000;
        return {
          main: `${formatNum(mm, 3)} mm`,
          secondary: `${formatNum(thou, 1)} thou (duizendste inch)`
        };
      }
    }
  };

  // DOM-referenties
  const els = {
    offlineStatusBadge: document.getElementById('offlineStatusBadge'),
    offlineStatusText: document.getElementById('offlineStatusText'),
    refreshDbBtn: document.getElementById('refreshDbBtn'),
    toastBanner: document.getElementById('toastBanner'),
    dbVersionInfo: document.getElementById('dbVersionInfo'),

    tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
    panelCodes: document.getElementById('panelCodes'),
    panelSpecs: document.getElementById('panelSpecs'),
    panelConverter: document.getElementById('panelConverter'),

    brandFilterButtons: Array.from(document.querySelectorAll('[data-brand-filter]')),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    quickChipButtons: Array.from(document.querySelectorAll('[data-quick-query]')),
    resultsCountText: document.getElementById('resultsCountText'),
    faultResultsList: document.getElementById('faultResultsList'),

    specsEngineFilter: document.getElementById('specsEngineFilter'),
    specsSearchInput: document.getElementById('specsSearchInput'),
    clearSpecsSearchBtn: document.getElementById('clearSpecsSearchBtn'),
    specsContainer: document.getElementById('specsContainer'),

    convTypeButtons: Array.from(document.querySelectorAll('[data-conv-type]')),
    convTitleText: document.getElementById('convTitleText'),
    convSwapBtn: document.getElementById('convSwapBtn'),
    convInputLabel: document.getElementById('convInputLabel'),
    convValueInput: document.getElementById('convValueInput'),
    convInputUnitBadge: document.getElementById('convInputUnitBadge'),
    convMainResult: document.getElementById('convMainResult'),
    convSecondaryResult: document.getElementById('convSecondaryResult'),
    convStepButtons: document.getElementById('convStepButtons'),
    convPresetButtons: document.getElementById('convPresetButtons')
  };

  let toastTimer = null;

  /* ========================================================================
     Hulpfuncties
     ======================================================================== */

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    if (!str) return '';
    return String(str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatNum(value, decimals) {
    if (!Number.isFinite(value)) return '—';
    const factor = Math.pow(10, decimals);
    const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
    return rounded.toFixed(decimals).replace(/\.?0+$/, (match) => {
      // Behoud tenminste 1 of 2 decimalen waar nuttig, behalve bij hele getallen als 0 achter punt
      if (decimals >= 3) return rounded.toFixed(decimals);
      return match === '.00' ? '' : match;
    });
  }

  function showToast(message, type) {
    if (!els.toastBanner) return;
    els.toastBanner.textContent = message;
    els.toastBanner.className = 'toast-banner';
    if (type === 'ok') els.toastBanner.classList.add('toast-ok');
    if (type === 'err') els.toastBanner.classList.add('toast-err');
    els.toastBanner.hidden = false;

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toastBanner.hidden = true;
    }, 5000);
  }

  function setOfflineBadge(ready, labelText) {
    els.offlineStatusBadge.classList.remove('is-ready', 'is-warning', 'status-checking');
    if (ready) {
      els.offlineStatusBadge.classList.add('is-ready');
      els.offlineStatusText.textContent = labelText || 'Offline klaar';
    } else {
      els.offlineStatusBadge.classList.add('is-warning');
      els.offlineStatusText.textContent = labelText || 'Cache laden…';
    }
  }

  /* ========================================================================
     Database laden & Offline Backup
     ======================================================================== */

  async function loadDatabase(forceNetwork) {
    try {
      const fetchOptions = forceNetwork ? { cache: 'no-store' } : {};
      const response = await fetch('./database.json', fetchOptions);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      applyDatabase(data);

      try {
        localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(data));
      } catch (_) {
        // Negeer iOS Private Mode storage-limieten
      }
      return true;
    } catch (err) {
      // Fallback op eerder bewaarde localStorage kopie indien beschikbaar
      try {
        const backupRaw = localStorage.getItem(LOCAL_BACKUP_KEY);
        if (backupRaw) {
          const backupData = JSON.parse(backupRaw);
          applyDatabase(backupData);
          return false;
        }
      } catch (_) {
        // Geen backup beschikbaar
      }

      els.resultsCountText.textContent = 'Kon database.json niet laden.';
      els.faultResultsList.innerHTML = `
        <div class="empty-state">
          <h3>Database niet bereikbaar</h3>
          <p>Open deze PWA eenmalig via een webserver (of HTTPS / localhost) zodat de Service Worker alle bestanden voor 100% offline gebruik kan opslaan.</p>
        </div>
      `;
      return false;
    }
  }

  function applyDatabase(data) {
    state.db = {
      meta: data.meta || {},
      faultCodes: Array.isArray(data.faultCodes) ? data.faultCodes : [],
      specs: Array.isArray(data.specs) ? data.specs : []
    };

    if (state.db.meta.version) {
      els.dbVersionInfo.textContent = ` · Database v${state.db.meta.version} (${state.db.meta.updated || ''})`;
    }

    renderFaultCodes();
    renderSpecsFilterButtons();
    renderSpecs();
  }

  /* ========================================================================
     Tabblad 1: Foutcodes Zoeken & Filteren
     ======================================================================== */

  function scoreFaultEntry(item, rawQuery) {
    if (!rawQuery) return 1;

    const normQuery = normalizeText(rawQuery);
    if (!normQuery) return 1;

    const codeNorm = normalizeText(item.code);
    const altNorms = (item.altCodes || []).map(normalizeText);
    const titleNorm = normalizeText(item.title);
    const systemNorm = normalizeText(`${item.brand} ${item.system} ${item.series}`);
    const keywordsNorm = (item.keywords || []).map(normalizeText).join(' ');
    const bodyNorm = normalizeText(
      `${item.description} ${(item.causes || []).join(' ')} ${(item.checks || []).join(' ')}`
    );

    const fullHaystack = `${codeNorm} ${altNorms.join(' ')} ${titleNorm} ${systemNorm} ${keywordsNorm} ${bodyNorm}`;

    // 1. Directe match op volledige zoekterm (bijv. "PID 100" of "016" of "134")
    if (codeNorm === normQuery || altNorms.includes(normQuery)) {
      return 100;
    }
    if (codeNorm.includes(normQuery) || altNorms.some((a) => a.includes(normQuery))) {
      return 85;
    }

    // 2. Controleer of ALLE losse zoekwoorden voorkomen (bijv. "mtu oliedruk" of "injector cilinder")
    const tokens = normQuery.split(/\s+/).filter(Boolean);
    const allTokensMatch = tokens.every((tok) => fullHaystack.includes(tok));
    if (!allTokensMatch) {
      return 0;
    }

    let score = 20;
    for (const tok of tokens) {
      if (codeNorm === tok || altNorms.includes(tok)) score += 50;
      else if (codeNorm.includes(tok)) score += 30;
      if (titleNorm.includes(tok)) score += 20;
      if (keywordsNorm.includes(tok)) score += 15;
    }
    return score;
  }

  function renderFaultCodes() {
    const query = state.searchQuery.trim();
    const brandFilter = state.brandFilter;

    const scored = [];
    for (const item of state.db.faultCodes) {
      if (brandFilter !== 'ALL' && item.brand !== brandFilter) {
        continue;
      }
      const score = scoreFaultEntry(item, query);
      if (score > 0) {
        scored.push({ item, score });
      }
    }

    if (query) {
      scored.sort((a, b) => b.score - a.score);
    }

    // Update snelzoek-chip highlight
    const normQ = normalizeText(query);
    els.quickChipButtons.forEach((chip) => {
      const chipQ = normalizeText(chip.getAttribute('data-quick-query'));
      chip.classList.toggle('is-active', Boolean(normQ && normQ === chipQ));
    });

    const count = scored.length;
    const brandLabel =
      brandFilter === 'ALL' ? 'alle merken' : brandFilter;

    els.resultsCountText.textContent = query
      ? `${count} resultaat${count === 1 ? '' : 'en'} voor "${query}" (${brandLabel})`
      : `${count} foutcode${count === 1 ? '' : 's'} beschikbaar (${brandLabel})`;

    if (count === 0) {
      els.faultResultsList.innerHTML = `
        <div class="empty-state">
          <h3>Geen foutcode gevonden voor "${escapeHtml(query)}"</h3>
          <p>Controleer of het juiste motorfilter bovenaan aanstaat (Alles / MTU / Detroit Diesel) of zoek op een korter trefwoord zoals "olie", "koel", "100" of "injector".</p>
          <button type="button" class="btn btn-amber" id="emptyResetBtn">Toon alle foutcodes</button>
        </div>
      `;
      const resetBtn = document.getElementById('emptyResetBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.searchQuery = '';
          state.brandFilter = 'ALL';
          els.searchInput.value = '';
          syncBrandFilterButtons();
          renderFaultCodes();
        });
      }
      return;
    }

    const html = scored
      .map(({ item }) => {
        const sev = item.severity || 'warning';
        const altLine =
          item.altCodes && item.altCodes.length
            ? `<p class="fault-alt-codes">Ook bekend als: ${escapeHtml(item.altCodes.join(' · '))}</p>`
            : '';

        const causesHtml = (item.causes || [])
          .map((c) => `<li>${escapeHtml(c)}</li>`)
          .join('');

        const checksHtml = (item.checks || [])
          .map((ch) => `<li>${escapeHtml(ch)}</li>`)
          .join('');

        return `
          <article class="fault-card severity-${escapeHtml(sev)}">
            <div class="fault-card-top">
              <span class="fault-code-pill">CODE: ${escapeHtml(item.code)}</span>
              <div class="fault-badges">
                <span class="meta-badge">${escapeHtml(item.brand)} · ${escapeHtml(item.system)}</span>
                <span class="meta-badge">${escapeHtml(item.series)}</span>
                <span class="meta-badge severity-badge-${escapeHtml(sev)}">${escapeHtml(item.severityLabel || '')}</span>
              </div>
            </div>

            <h3 class="fault-title">${escapeHtml(item.title)}</h3>
            ${altLine}
            <p class="fault-desc">${escapeHtml(item.description)}</p>

            <div class="fault-columns">
              <div class="fault-box">
                <h4>Mogelijke oorzaken</h4>
                <ul>${causesHtml}</ul>
              </div>
              <div class="fault-box checks-box">
                <h4>Controle-advies aan boord</h4>
                <ul>${checksHtml}</ul>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    els.faultResultsList.innerHTML = html;
  }

  function syncBrandFilterButtons() {
    els.brandFilterButtons.forEach((btn) => {
      const val = btn.getAttribute('data-brand-filter');
      btn.classList.toggle('is-active', val === state.brandFilter);
    });
  }

  /* ========================================================================
     Tabblad 2: Motorgegevens & Aanhaalmomenten (Specs)
     ======================================================================== */

  function renderSpecsFilterButtons() {
    const buttons = [
      `<button type="button" class="filter-btn ${state.specsEngineId === 'ALL' ? 'is-active' : ''}" data-spec-engine="ALL">Alle motoren</button>`
    ];

    for (const spec of state.db.specs) {
      const activeClass = state.specsEngineId === spec.id ? 'is-active' : '';
      const shortTitle =
        spec.id === 'spec-mtu-2000'
          ? 'MTU Series 2000'
          : spec.id === 'spec-mtu-4000'
          ? 'MTU Series 4000'
          : spec.id === 'spec-dd-s60'
          ? 'Detroit Series 60'
          : spec.id === 'spec-dd-2stroke'
          ? 'Detroit 2-Takt (71/92/149)'
          : spec.engine;

      buttons.push(
        `<button type="button" class="filter-btn ${activeClass}" data-spec-engine="${escapeHtml(spec.id)}">${escapeHtml(shortTitle)}</button>`
      );
    }

    els.specsEngineFilter.innerHTML = buttons.join('');

    els.specsEngineFilter.querySelectorAll('[data-spec-engine]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.specsEngineId = btn.getAttribute('data-spec-engine');
        renderSpecsFilterButtons();
        renderSpecs();
      });
    });
  }

  function rowMatchesSpecsQuery(textParts, normQuery) {
    if (!normQuery) return true;
    const combined = normalizeText(textParts.join(' '));
    return normQuery
      .split(/\s+/)
      .filter(Boolean)
      .every((tok) => combined.includes(tok));
  }

  function renderSpecs() {
    const normQ = normalizeText(state.specsQuery);
    const engines = state.db.specs.filter(
      (sp) => state.specsEngineId === 'ALL' || sp.id === state.specsEngineId
    );

    const cardsHtml = [];

    for (const sp of engines) {
      const engineHeaderMatches = rowMatchesSpecsQuery([sp.brand, sp.engine, sp.system, sp.summary], normQ);

      const firingRows = (sp.firingOrders || []).filter((r) =>
        engineHeaderMatches && !normQ
          ? true
          : rowMatchesSpecsQuery(['cilindervolgorde firing order', r.variant, r.value, r.source], normQ)
      );

      const valveRows = (sp.valveLash || []).filter((r) =>
        engineHeaderMatches && !normQ
          ? true
          : rowMatchesSpecsQuery(['klepspeling valve lash injector', r.item, r.metric, r.imperial, r.notes, r.source], normQ)
      );

      const capRows = (sp.capacities || []).filter((r) =>
        engineHeaderMatches && !normQ
          ? true
          : rowMatchesSpecsQuery(['vloeistof olie koelwater capaciteit inhoud', r.item, r.value, r.source], normQ)
      );

      const torqueRows = (sp.torques || []).filter((r) =>
        engineHeaderMatches && !normQ
          ? true
          : rowMatchesSpecsQuery(['aanhaalmoment torque koppel nm ft-lbs', r.component, r.nm, r.ftlbs, r.notes, r.source], normQ)
      );

      const totalMatchingRows =
        firingRows.length + valveRows.length + capRows.length + torqueRows.length;

      if (normQ && totalMatchingRows === 0) {
        continue;
      }

      let sectionsHtml = '';

      if (firingRows.length > 0) {
        sectionsHtml += `
          <div class="spec-group">
            <h4 class="spec-group-title">Cilindervolgorde (Firing Order)</h4>
            <div class="spec-rows">
              ${firingRows
                .map(
                  (r) => `
                <div class="spec-row-item">
                  <div class="spec-row-main">
                    <span class="spec-item-name">${escapeHtml(r.variant)}</span>
                    <div class="spec-values-group">
                      <span class="spec-val-primary">${escapeHtml(r.value)}</span>
                    </div>
                  </div>
                  <span class="spec-source-tag"><strong>Bron / Pagina:</strong> ${escapeHtml(r.source)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      }

      if (valveRows.length > 0) {
        sectionsHtml += `
          <div class="spec-group">
            <h4 class="spec-group-title">Klepspeling (Valve Lash) &amp; Basisafstelling</h4>
            <div class="spec-rows">
              ${valveRows
                .map(
                  (r) => `
                <div class="spec-row-item">
                  <div class="spec-row-main">
                    <span class="spec-item-name">${escapeHtml(r.item)}</span>
                    <div class="spec-values-group">
                      <span class="spec-val-primary">${escapeHtml(r.metric)}</span>
                      <span class="spec-val-secondary">${escapeHtml(r.imperial)}</span>
                    </div>
                  </div>
                  ${r.notes ? `<p class="spec-notes">${escapeHtml(r.notes)}</p>` : ''}
                  <span class="spec-source-tag"><strong>Bron / Pagina:</strong> ${escapeHtml(r.source)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      }

      if (torqueRows.length > 0) {
        sectionsHtml += `
          <div class="spec-group">
            <h4 class="spec-group-title">Aanhaalmomenten (Nm &amp; ft-lbs)</h4>
            <div class="spec-rows">
              ${torqueRows
                .map(
                  (r) => `
                <div class="spec-row-item">
                  <div class="spec-row-main">
                    <span class="spec-item-name">${escapeHtml(r.component)}</span>
                    <div class="spec-values-group">
                      <span class="spec-val-primary">${escapeHtml(r.nm)}</span>
                      <span class="spec-val-secondary">${escapeHtml(r.ftlbs)}</span>
                    </div>
                  </div>
                  ${r.notes ? `<p class="spec-notes">${escapeHtml(r.notes)}</p>` : ''}
                  <span class="spec-source-tag"><strong>Bron / Pagina:</strong> ${escapeHtml(r.source)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      }

      if (capRows.length > 0) {
        sectionsHtml += `
          <div class="spec-group">
            <h4 class="spec-group-title">Vloeistofcapaciteiten &amp; Oliespecificaties</h4>
            <div class="spec-rows">
              ${capRows
                .map(
                  (r) => `
                <div class="spec-row-item">
                  <div class="spec-row-main">
                    <span class="spec-item-name">${escapeHtml(r.item)}</span>
                    <div class="spec-values-group">
                      <span class="spec-val-primary">${escapeHtml(r.value)}</span>
                    </div>
                  </div>
                  <span class="spec-source-tag"><strong>Bron / Pagina:</strong> ${escapeHtml(r.source)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      }

      cardsHtml.push(`
        <article class="spec-engine-card">
          <header class="spec-engine-header">
            <div class="spec-engine-topline">
              <span class="meta-badge">${escapeHtml(sp.brand)}</span>
              <span class="meta-badge">${escapeHtml(sp.system)}</span>
            </div>
            <h3>${escapeHtml(sp.engine)}</h3>
            <p class="spec-engine-summary">${escapeHtml(sp.summary)}</p>
          </header>
          <div class="spec-sections-wrap">
            ${sectionsHtml}
          </div>
        </article>
      `);
    }

    if (cardsHtml.length === 0) {
      els.specsContainer.innerHTML = `
        <div class="empty-state">
          <h3>Geen specificaties gevonden voor "${escapeHtml(state.specsQuery)}"</h3>
          <p>Wis het zoekveld of kies "Alle motoren" om alle klepspelingen en aanhaalmomenten te tonen.</p>
        </div>
      `;
      return;
    }

    els.specsContainer.innerHTML = cardsHtml.join('');
  }

  /* ========================================================================
     Tabblad 3: Eenheden-omrekenaar (Snel-tabblad)
     ======================================================================== */

  function renderConverterControls() {
    const cfg = CONVERTER_CONFIG[state.converter.type];
    const rev = state.converter.reversed;

    els.convTypeButtons.forEach((btn) => {
      btn.classList.toggle(
        'is-active',
        btn.getAttribute('data-conv-type') === state.converter.type
      );
    });

    const unit = rev ? cfg.reverseUnit : cfg.forwardUnit;
    els.convTitleText.textContent = rev ? cfg.reverseTitle : cfg.forwardTitle;
    els.convInputLabel.textContent = `Invoerwaarde in ${unit}`;
    els.convInputUnitBadge.textContent = unit;
    els.convValueInput.value = state.converter.value;

    // Grote +/- knoppen opbouwen
    const steps = rev ? cfg.reverseSteps : cfg.forwardSteps;
    els.convStepButtons.innerHTML = steps
      .map((delta) => {
        const sign = delta > 0 ? '+' : '';
        const plusClass = delta > 0 ? 'step-plus' : '';
        return `<button type="button" class="step-btn ${plusClass}" data-step-delta="${delta}">${sign}${delta}</button>`;
      })
      .join('');

    els.convStepButtons.querySelectorAll('[data-step-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseFloat(btn.getAttribute('data-step-delta'));
        const current = parseFloat(els.convValueInput.value) || 0;
        const decimals =
          state.converter.type === 'length' ? (rev ? 3 : 2) : state.converter.type === 'pressure' ? 2 : 1;
        const factor = Math.pow(10, decimals);
        let next = Math.round((current + delta) * factor) / factor;
        if (state.converter.type !== 'temp' && next < 0) {
          next = 0;
        }
        state.converter.value = next;
        els.convValueInput.value = next;
        updateConverterOutput();
      });
    });

    // Snelle presets opbouwen
    const presets = rev ? cfg.reversePresets : cfg.forwardPresets;
    els.convPresetButtons.innerHTML = presets
      .map(
        (p) => `
        <button type="button" class="preset-btn" data-preset-val="${p.val}">
          <span class="preset-val">${p.val} ${escapeHtml(unit)}</span>
          <span class="preset-note">${escapeHtml(p.note)}</span>
        </button>
      `
      )
      .join('');

    els.convPresetButtons.querySelectorAll('[data-preset-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = parseFloat(btn.getAttribute('data-preset-val'));
        state.converter.value = val;
        els.convValueInput.value = val;
        updateConverterOutput();
      });
    });

    updateConverterOutput();
  }

  function updateConverterOutput() {
    const cfg = CONVERTER_CONFIG[state.converter.type];
    const raw = String(els.convValueInput.value).replace(',', '.');
    const num = parseFloat(raw);

    if (Number.isNaN(num)) {
      els.convMainResult.textContent = 'Voer getal in…';
      els.convSecondaryResult.textContent = '';
      return;
    }

    state.converter.value = num;
    const res = state.converter.reversed
      ? cfg.convertReverse(num)
      : cfg.convertForward(num);

    els.convMainResult.textContent = res.main;
    els.convSecondaryResult.textContent = res.secondary;
  }

  /* ========================================================================
     Tab-navigatie
     ======================================================================== */

  function switchTab(tabName) {
    state.activeTab = tabName;

    els.tabButtons.forEach((btn) => {
      const isMatch = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    els.panelCodes.hidden = tabName !== 'codes';
    els.panelSpecs.hidden = tabName !== 'specs';
    els.panelConverter.hidden = tabName !== 'converter';
  }

  /* ========================================================================
     Service Worker & 100% Offline Cache-beheer
     ======================================================================== */

  async function verifyCacheReadyDirectly() {
    if (!('caches' in window)) return false;
    try {
      const cache = await caches.open(CACHE_NAME);
      const dbMatch = await cache.match('./database.json');
      const indexMatch = await cache.match('./index.html');
      const ready = Boolean(dbMatch && indexMatch);
      if (ready) {
        setOfflineBadge(true, 'Offline klaar');
      }
      return ready;
    } catch (_) {
      return false;
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      setOfflineBadge(false, 'Geen SW-ondersteuning');
      return;
    }

    navigator.serviceWorker.addEventListener('message', async (event) => {
      const msg = event.data;
      if (!msg) return;

      if (msg.type === 'CACHE_STATUS' && msg.ready) {
        setOfflineBadge(true, 'Offline klaar');
      }

      if (msg.type === 'REFRESH_COMPLETE') {
        els.refreshDbBtn.disabled = false;
        els.refreshDbBtn.textContent = '↻ Ververs database';

        if (msg.ok) {
          await loadDatabase(false);
          setOfflineBadge(true, 'Offline klaar');
          showToast('Database en offline cache zijn succesvol bijgewerkt!', 'ok');
        } else {
          await verifyCacheReadyDirectly();
          showToast(
            'Geen internetverbinding aan boord. De bestaande offline database blijft veilig actief.',
            'err'
          );
        }
      }
    });

    navigator.serviceWorker
      .register('./service-worker.js', { scope: './' })
      .then(async (registration) => {
        await navigator.serviceWorker.ready;
        const ok = await verifyCacheReadyDirectly();
        if (ok) {
          setOfflineBadge(true, 'Offline klaar');
        } else if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({ type: 'CHECK_CACHE_STATUS' });
        }

        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;
          installingWorker.addEventListener('statechange', () => {
            if (installingWorker.state === 'activated' || installingWorker.state === 'installed') {
              verifyCacheReadyDirectly();
            }
          });
        });
      })
      .catch(() => {
        setOfflineBadge(false, 'Offline cache niet actief');
      });
  }

  async function handleRefreshDatabase() {
    els.refreshDbBtn.disabled = true;
    els.refreshDbBtn.textContent = '↻ Bezig met verversen…';

    // Als Service Worker actief is, laat SW alle bronbestanden + database.json vers ophalen en cachen
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'REFRESH_DATABASE' });
      return;
    }

    // Fallback als de pagina nog niet door een controller bestuurd wordt
    const ok = await loadDatabase(true);
    els.refreshDbBtn.disabled = false;
    els.refreshDbBtn.textContent = '↻ Ververs database';

    if (ok) {
      if ('caches' in window) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.add('./database.json');
          await verifyCacheReadyDirectly();
        } catch (_) {
          // Negeer cache-schrijffout indien niet ondersteund
        }
      }
      showToast('Database is ververst!', 'ok');
    } else {
      showToast('Verversen mislukt (geen verbinding). Offline gegevens blijven behouden.', 'err');
    }
  }

  /* ========================================================================
     Event Listeners Koppelen
     ======================================================================== */

  function bindEvents() {
    // Hoofd-tabbladen
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    // Merk-filters (Tab 1)
    els.brandFilterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.brandFilter = btn.getAttribute('data-brand-filter');
        syncBrandFilterButtons();
        renderFaultCodes();
      });
    });

    // Zoekbalk foutcodes
    els.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderFaultCodes();
    });

    // Grote "Wis zoekopdracht" knop (Tab 1)
    els.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      els.searchInput.value = '';
      renderFaultCodes();
      els.searchInput.focus();
    });

    // Snelzoek-knoppen (chips)
    els.quickChipButtons.forEach((chip) => {
      chip.addEventListener('click', () => {
        const q = chip.getAttribute('data-quick-query');
        if (normalizeText(state.searchQuery) === normalizeText(q)) {
          state.searchQuery = '';
          els.searchInput.value = '';
        } else {
          state.searchQuery = q;
          els.searchInput.value = q;
        }
        renderFaultCodes();
      });
    });

    // Zoekbalk binnen specificaties (Tab 2)
    els.specsSearchInput.addEventListener('input', (e) => {
      state.specsQuery = e.target.value;
      renderSpecs();
    });

    els.clearSpecsSearchBtn.addEventListener('click', () => {
      state.specsQuery = '';
      els.specsSearchInput.value = '';
      renderSpecs();
      els.specsSearchInput.focus();
    });

    // Eenheden-omrekenaar (Tab 3)
    els.convTypeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const newType = btn.getAttribute('data-conv-type');
        state.converter.type = newType;
        state.converter.reversed = false;
        state.converter.value = CONVERTER_CONFIG[newType].defaultForward;
        renderConverterControls();
      });
    });

    els.convSwapBtn.addEventListener('click', () => {
      const cfg = CONVERTER_CONFIG[state.converter.type];
      state.converter.reversed = !state.converter.reversed;
      state.converter.value = state.converter.reversed
        ? cfg.defaultReverse
        : cfg.defaultForward;
      renderConverterControls();
    });

    els.convValueInput.addEventListener('input', () => {
      updateConverterOutput();
    });

    // Ververs database knop
    els.refreshDbBtn.addEventListener('click', handleRefreshDatabase);
  }

  /* ========================================================================
     Opstarten
     ======================================================================== */

  function init() {
    bindEvents();
    renderConverterControls();
    loadDatabase(false);
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
