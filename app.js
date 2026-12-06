"use strict";

const STORAGE_KEY = "pass-morpher.v1";
const LEGACY_STORAGE_KEY = "passforge.v1";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/";
const SEPARATORS = ["-", "_", ".", "@", " "];
const MUST_CLASSES = ["upper", "lower", "digit", "symbol"];
const POLICY_TYPES = ["minLength", "maxLength", "mustContain", "bannedChars"];

const RULE_LABELS = {
  minLength: "Minimum length",
  maxLength: "Maximum length",
  mustContain: "Must contain",
  bannedChars: "Banned characters"
};

const CASE_LABELS = {
  capitalize: "Capitalized",
  lower: "lowercase",
  upper: "UPPERCASE",
  camel: "camelCase"
};

const BUILTIN_PRESETS = [
  {
    id: "preset-visual",
    name: "Visual groups",
    groups: [
      ["a", "@"],
      ["i", "!"],
      ["1", "I", "l"],
      ["s", "S", "5", "$"],
      ["o", "O", "0"],
      ["z", "Z", "2"],
      ["e", "b", "6"],
      ["q", "9"]
    ]
  },
  {
    id: "preset-leet",
    name: "Classic Leet",
    groups: [
      ["a", "A", "4"],
      ["e", "E", "3"],
      ["i", "I", "1"],
      ["o", "O", "0"],
      ["s", "S", "5"],
      ["t", "T", "7"],
      ["b", "B", "8"],
      ["g", "G", "9"]
    ]
  },
  {
    id: "preset-minimal",
    name: "Policy-minimal",
    groups: [
      ["a", "@"],
      ["i", "!"]
    ]
  }
];

const BUILTIN_POLICIES = [
  {
    id: "policy-generic",
    name: "Generic strong",
    rules: [
      { type: "minLength", value: 12 },
      { type: "mustContain", value: "upper" },
      { type: "mustContain", value: "lower" },
      { type: "mustContain", value: "digit" },
      { type: "mustContain", value: "symbol" }
    ]
  }
];

const LADDER = [
  { caseMode: "capitalize", sep: "-", coverage: "all" },
  { caseMode: "lower", sep: ".", coverage: "all" },
  { caseMode: "upper", sep: "_", coverage: "half" },
  { caseMode: "camel", sep: "", coverage: "all" },
  { caseMode: "lower", sep: " ", coverage: "half" },
  { caseMode: "capitalize", sep: "_", coverage: "all" },
  { caseMode: "lower", sep: "-", coverage: "half" },
  { caseMode: "upper", sep: ".", coverage: "all" },
  { caseMode: "camel", sep: ".", coverage: "half" },
  { caseMode: "capitalize", sep: "", coverage: "half" },
  { caseMode: "lower", sep: "_", coverage: "all" },
  { caseMode: "upper", sep: "-", coverage: "half" }
];

let state = loadState();
let saveTimer = null;
let savePending = false;
let installPrompt = null;
let hintLocked = false;
const els = {};

init();

function init() {
  els.base = document.getElementById("base");
  els.presetSelect = document.getElementById("preset");
  els.policySelect = document.getElementById("policy");
  els.warning = document.getElementById("warning");
  els.results = document.getElementById("results");
  els.resultsCount = document.getElementById("results-count");
  els.empty = document.getElementById("empty");
  els.tabPresets = document.getElementById("tab-presets");
  els.tabPolicies = document.getElementById("tab-policies");
  els.panePresets = document.getElementById("pane-presets");
  els.panePolicies = document.getElementById("pane-policies");
  els.presetName = document.getElementById("preset-name");
  els.presetNew = document.getElementById("preset-new");
  els.presetDup = document.getElementById("preset-dup");
  els.presetDel = document.getElementById("preset-del");
  els.presetRules = document.getElementById("preset-rules");
  els.presetAddRule = document.getElementById("preset-add-rule");
  els.policyName = document.getElementById("policy-name");
  els.policyNew = document.getElementById("policy-new");
  els.policyDup = document.getElementById("policy-dup");
  els.policyDel = document.getElementById("policy-del");
  els.policyRules = document.getElementById("policy-rules");
  els.policyAddRule = document.getElementById("policy-add-rule");
  els.export = document.getElementById("export");
  els.import = document.getElementById("import");
  els.restoreDefaults = document.getElementById("restore-defaults");
  els.importFile = document.getElementById("import-file");
  els.dataNote = document.getElementById("data-note");
  els.offlineHint = document.getElementById("offline-hint");
  els.install = document.getElementById("install");
  els.installHelp = document.getElementById("install-help");
  els.removeHint = document.getElementById("remove-hint");

  bindEvents();
  renderSelects();
  renderEditors();
  update();
  setupInstall();
  registerServiceWorker();
  bindSaveFlush();
}

function bindSaveFlush() {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
  window.addEventListener("pagehide", flushSave);
  window.addEventListener("beforeunload", flushSave);
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushSave();
    });
  }
}

function setupInstall() {
  if (typeof window === "undefined") return;
  if (typeof navigator === "undefined") return;
  if (typeof location === "undefined") return;

  renderAppHelp();

  if (location.protocol !== "http:" && location.protocol !== "https:") {
    hintLocked = true;
    els.offlineHint.textContent =
      "This is the offline copy - keep the file and it works anywhere, no install needed.";
    els.install.hidden = true;
    return;
  }

  const standalone =
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    navigator.standalone === true;

  if (standalone) {
    hintLocked = true;
    els.offlineHint.textContent = "Available offline.";
    els.install.hidden = true;
    return;
  }

  if (isIos()) {
    hintLocked = true;
    els.offlineHint.textContent =
      "Works offline after the first visit. On iPhone/iPad: Share -> Add to Home Screen.";
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    hintLocked = true;
    els.offlineHint.textContent =
      "Adds it to your device like an app - works offline, no account or background sync. You can remove it anytime.";
    els.install.hidden = false;
  });

  els.install.addEventListener("click", () => {
    if (!installPrompt) return;
    els.install.hidden = true;
    installPrompt.prompt();
    installPrompt = null;
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    hintLocked = true;
    els.install.hidden = true;
    els.offlineHint.textContent = "Installed - it now works offline.";
  });
}

function isIos() {
  const ua = navigator.userAgent || "";
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function renderAppHelp() {
  const ua = navigator.userAgent || "";
  let install;
  let remove;
  if (/Android/.test(ua)) {
    install = "To install: open this page in Chrome, then use the menu -> Add to Home screen (or Install app).";
    remove = "To remove: long-press the pass-morpher icon, open App info, then Uninstall.";
  } else if (isIos()) {
    install = "To install: open this page in Safari, tap Share, then Add to Home Screen.";
    remove = "To remove: long-press the pass-morpher icon on your home screen, then Remove App (or Remove Bookmark).";
  } else {
    install = "To install: use the install icon in the address bar, or your browser menu -> Install pass-morpher.";
    remove =
      "To remove: open the app menu (the three-dot or window menu) and choose Uninstall pass-morpher. On desktop you can also uninstall it from your browser's apps page.";
  }
  els.installHelp.textContent = install;
  els.removeHint.textContent = remove;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (typeof location === "undefined") return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        if (!hintLocked) els.offlineHint.textContent = "Available offline.";
      })
      .catch(() => {});
  });
}

function bindEvents() {
  els.base.addEventListener("input", update);

  els.presetSelect.addEventListener("change", () => {
    state.presetId = els.presetSelect.value;
    saveState();
    renderEditors();
    update();
  });

  els.policySelect.addEventListener("change", () => {
    state.policyId = els.policySelect.value;
    saveState();
    renderEditors();
    update();
  });

  els.tabPresets.addEventListener("click", () => showTab("presets"));
  els.tabPolicies.addEventListener("click", () => showTab("policies"));

  els.presetName.addEventListener("input", () => {
    activePreset().name = els.presetName.value;
    renderSelects();
    saveState();
  });

  els.presetNew.addEventListener("click", () => {
    const preset = { id: newId("preset"), name: "My preset", groups: [["a", "@"]] };
    state.presets.push(preset);
    state.presetId = preset.id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.presetDup.addEventListener("click", () => {
    const source = activePreset();
    const preset = {
      id: newId("preset"),
      name: source.name + " copy",
      groups: source.groups.map(group => group.slice())
    };
    state.presets.push(preset);
    state.presetId = preset.id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.presetDel.addEventListener("click", () => {
    if (state.presets.length <= 1) return;
    const index = state.presets.findIndex(preset => preset.id === state.presetId);
    state.presets.splice(index, 1);
    state.presetId = state.presets[Math.max(0, index - 1)].id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.presetAddRule.addEventListener("click", () => {
    activePreset().groups.push(["a", "@"]);
    saveState();
    renderPresetEditor();
    update();
  });

  els.policyName.addEventListener("input", () => {
    activePolicy().name = els.policyName.value;
    renderSelects();
    saveState();
  });

  els.policyNew.addEventListener("click", () => {
    const policy = { id: newId("policy"), name: "My policy", rules: [{ type: "minLength", value: 12 }] };
    state.policies.push(policy);
    state.policyId = policy.id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.policyDup.addEventListener("click", () => {
    const source = activePolicy();
    const policy = {
      id: newId("policy"),
      name: source.name + " copy",
      rules: source.rules.map(rule => ({ type: rule.type, value: rule.value }))
    };
    state.policies.push(policy);
    state.policyId = policy.id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.policyDel.addEventListener("click", () => {
    if (state.policies.length <= 1) return;
    const index = state.policies.findIndex(policy => policy.id === state.policyId);
    state.policies.splice(index, 1);
    state.policyId = state.policies[Math.max(0, index - 1)].id;
    saveState();
    renderSelects();
    renderEditors();
    update();
  });

  els.policyAddRule.addEventListener("click", () => {
    activePolicy().rules.push({ type: "mustContain", value: "symbol" });
    saveState();
    renderPolicyEditor();
    update();
  });

  els.export.addEventListener("click", exportSettings);
  els.import.addEventListener("click", () => els.importFile.click());
  els.restoreDefaults.addEventListener("click", restoreDefaults);
  els.importFile.addEventListener("change", importSettings);
}

function restoreDefaults() {
  for (const builtin of BUILTIN_PRESETS) {
    const copy = clone(builtin);
    const index = state.presets.findIndex(preset => preset.id === copy.id);
    if (index === -1) state.presets.push(copy);
    else state.presets[index] = copy;
  }
  for (const builtin of BUILTIN_POLICIES) {
    const copy = clone(builtin);
    const index = state.policies.findIndex(policy => policy.id === copy.id);
    if (index === -1) state.policies.push(copy);
    else state.policies[index] = copy;
  }
  state.presetId = BUILTIN_PRESETS[0].id;
  state.policyId = BUILTIN_POLICIES[0].id;
  saveState();
  renderSelects();
  renderEditors();
  update();
  flashNote("Defaults restored");
}

function showTab(name) {
  const presets = name === "presets";
  els.tabPresets.classList.toggle("active", presets);
  els.tabPolicies.classList.toggle("active", !presets);
  els.tabPresets.setAttribute("aria-selected", String(presets));
  els.tabPolicies.setAttribute("aria-selected", String(!presets));
  els.panePresets.hidden = !presets;
  els.panePolicies.hidden = presets;
}

function activePreset() {
  return state.presets.find(preset => preset.id === state.presetId) || state.presets[0];
}

function activePolicy() {
  return state.policies.find(policy => policy.id === state.policyId) || state.policies[0];
}

function renderSelects() {
  fillSelect(els.presetSelect, state.presets, state.presetId);
  fillSelect(els.policySelect, state.policies, state.policyId);
}

function fillSelect(select, items, value) {
  select.innerHTML = "";
  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.name || "Untitled";
    select.appendChild(option);
  }
  select.value = value;
}

function renderEditors() {
  renderPresetEditor();
  renderPolicyEditor();
}

function renderPresetEditor() {
  const preset = activePreset();
  els.presetName.value = preset.name;
  els.presetDel.disabled = state.presets.length <= 1;
  els.presetRules.innerHTML = "";

  preset.groups.forEach((group, index) => {
    const row = document.createElement("div");
    row.className = "rule-row group-row";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "rule-to";
    input.value = group.join(", ");
    input.placeholder = "s, S, 5, $";
    input.setAttribute("aria-label", "Lookalike characters");
    input.addEventListener("input", () => {
      group.length = 0;
      group.push(...parseGroup(input.value));
      saveState();
      update();
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-btn";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove group");
    remove.addEventListener("click", () => {
      preset.groups.splice(index, 1);
      saveState();
      renderPresetEditor();
      update();
    });

    row.append(input, remove);
    els.presetRules.appendChild(row);
  });
}

function parseGroup(value) {
  const members = [];
  for (const token of String(value).split(/[\s,]+/)) {
    for (const ch of Array.from(token)) {
      if (!members.includes(ch)) members.push(ch);
      if (members.length >= 12) return members;
    }
  }
  return members;
}

function renderPolicyEditor() {
  const policy = activePolicy();
  els.policyName.value = policy.name;
  els.policyDel.disabled = state.policies.length <= 1;
  els.policyRules.innerHTML = "";

  policy.rules.forEach((rule, index) => {
    const row = document.createElement("div");
    row.className = "rule-row policy-row";

    const type = document.createElement("select");
    type.setAttribute("aria-label", "Rule type");
    for (const name of POLICY_TYPES) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = RULE_LABELS[name];
      type.appendChild(option);
    }
    type.value = rule.type;
    type.addEventListener("change", () => {
      rule.type = type.value;
      rule.value = defaultRuleValue(rule.type);
      saveState();
      renderPolicyEditor();
      update();
    });

    let value;
    if (rule.type === "mustContain") {
      value = document.createElement("select");
      value.setAttribute("aria-label", "Character class");
      for (const name of MUST_CLASSES) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        value.appendChild(option);
      }
      value.value = rule.value;
      value.addEventListener("change", () => {
        rule.value = value.value;
        saveState();
        update();
      });
    } else if (rule.type === "bannedChars") {
      value = document.createElement("input");
      value.type = "text";
      value.value = rule.value;
      value.placeholder = "e.g. lO0";
      value.setAttribute("aria-label", "Banned characters");
      value.addEventListener("input", () => {
        rule.value = value.value;
        saveState();
        update();
      });
    } else {
      value = document.createElement("input");
      value.type = "number";
      value.min = "1";
      value.max = "128";
      value.value = rule.value;
      value.setAttribute("aria-label", RULE_LABELS[rule.type]);
      value.addEventListener("input", () => {
        const parsed = parseInt(value.value, 10);
        if (Number.isFinite(parsed)) rule.value = Math.min(128, Math.max(1, parsed));
        saveState();
        update();
      });
    }

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-btn";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Remove rule");
    remove.addEventListener("click", () => {
      policy.rules.splice(index, 1);
      saveState();
      renderPolicyEditor();
      update();
    });

    row.append(type, value, remove);
    els.policyRules.appendChild(row);
  });
}

function defaultRuleValue(type) {
  if (type === "minLength") return 12;
  if (type === "maxLength") return 32;
  if (type === "mustContain") return "upper";
  return "";
}

function update() {
  const data = generate(els.base.value, activePreset(), activePolicy());
  renderResults(data);
}

function generate(base, preset, policy) {
  const trimmed = base.trim();
  if (!trimmed) return { results: [], warning: "" };

  const req = requirements(policy);
  if (req.minLength !== null && req.maxLength !== null && req.minLength > req.maxLength) {
    return { results: [], warning: "This policy is contradictory: the minimum length is greater than the maximum length." };
  }

  const words = trimmed.split(/\s+/);
  const rejects = { floor: 0, short: 0, long: 0, banned: 0, impossible: 0, classes: 0 };
  const candidates = [];
  const seen = new Set();

  for (const combo of LADDER) {
    const built = buildCandidate(words, combo, preset, req);
    if (built.subs.length === 0) {
      rejects.floor++;
      continue;
    }

    const notes = [];
    const repaired = repair(built.text, req, preset, notes, words.length);
    if (!repaired.ok) {
      rejects.impossible++;
      continue;
    }

    const text = repaired.text;
    if (req.banned.size && hasBanned(text, req.banned)) {
      rejects.banned++;
      continue;
    }
    if (req.minLength !== null && text.length < req.minLength) {
      rejects.short++;
      continue;
    }
    if (req.maxLength !== null && text.length > req.maxLength) {
      rejects.long++;
      continue;
    }
    if (!meetsClasses(text, req)) {
      rejects.classes++;
      continue;
    }
    if (seen.has(text)) continue;
    seen.add(text);

    candidates.push({
      password: text,
      strength: strength(text),
      hint: hintFor(combo, built.subs, notes),
      order: candidates.length
    });
  }

  candidates.sort((a, b) => b.strength.bits - a.strength.bits || a.order - b.order);
  const results = candidates.slice(0, 5);

  return { results, warning: results.length ? "" : noResultsMessage(req, rejects) };
}

function requirements(policy) {
  const req = { minLength: null, maxLength: null, upper: false, lower: false, digit: false, symbol: false, banned: new Set() };

  for (const rule of policy.rules) {
    if (rule.type === "minLength") {
      const value = toInt(rule.value);
      if (value > 0) req.minLength = req.minLength === null ? value : Math.max(req.minLength, value);
    } else if (rule.type === "maxLength") {
      const value = toInt(rule.value);
      if (value > 0) req.maxLength = req.maxLength === null ? value : Math.min(req.maxLength, value);
    } else if (rule.type === "mustContain") {
      if (MUST_CLASSES.includes(rule.value)) req[rule.value] = true;
    } else if (rule.type === "bannedChars") {
      for (const ch of Array.from(String(rule.value))) req.banned.add(ch);
    }
  }

  return req;
}

function buildCandidate(words, combo, preset, req) {
  const parts = [];
  const subs = [];

  words.forEach((word, index) => {
    const result = substitute(word, preset.groups, combo.coverage, req.banned);
    parts.push(applyCase(result.text, combo.caseMode, index));
    subs.push(...result.applied);
  });

  return { text: parts.join(combo.sep), subs };
}

function applyCase(word, mode, index) {
  if (mode === "upper") return word.toUpperCase();
  if (mode === "capitalize" || (mode === "camel" && index > 0)) {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }
  return word.toLowerCase();
}

function substitute(word, groups, coverage, banned) {
  let out = "";
  const applied = [];
  let matchIndex = 0;

  for (const ch of Array.from(word)) {
    const group = findGroup(groups, ch);
    let replaced = false;

    if (group) {
      if (coverage === "all" || matchIndex % 2 === 0) {
        const alt = groupAlternatives(group, ch, banned)[0];
        if (alt !== undefined) {
          out += alt;
          applied.push({ from: ch, to: alt });
          replaced = true;
        }
      }
      matchIndex++;
    }

    if (!replaced) out += ch;
  }

  return { text: out, applied };
}

function findGroup(groups, ch) {
  return groups.find(group => group.includes(ch)) || null;
}

function groupAlternatives(group, source, banned) {
  const sourceRank = charRank(source);
  return group
    .map((member, index) => ({ member, index, rank: charRank(member) }))
    .filter(item => item.member !== source && item.rank > sourceRank && !banned.has(item.member))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map(item => item.member);
}

function charRank(ch) {
  if (/[a-z]/.test(ch)) return 0;
  if (/[A-Z]/.test(ch)) return 1;
  if (/[0-9]/.test(ch)) return 2;
  return 3;
}

function repair(text, req, preset, notes, wordCount) {
  let value = text;

  for (let pass = 0; pass < 3; pass++) {
    let changed = false;

    if (req.banned.size) {
      for (const banned of req.banned) {
        let index = value.indexOf(banned);
        while (index !== -1) {
          const replacement = bannedReplacement(banned, preset.groups, req.banned);
          if (replacement === null) {
            value = value.slice(0, index) + value.slice(index + 1);
            notes.push(`removed ${banned}`);
          } else {
            value = value.slice(0, index) + replacement + value.slice(index + 1);
            notes.push(`${banned}→${replacement}`);
          }
          changed = true;
          index = value.indexOf(banned);
        }
      }
    }

    if (req.upper && !/[A-Z]/.test(value)) {
      value = forceCase(value, "upper");
      notes.push("added uppercase");
      changed = true;
    }

    if (req.lower && !/[a-z]/.test(value)) {
      value = forceCase(value, "lower");
      notes.push("added lowercase");
      changed = true;
    }

    if (req.digit && !/[0-9]/.test(value)) {
      const result = forceClass(value, "digit", preset.groups, req, wordCount);
      if (!result) return { text: value, ok: false };
      value = result.text;
      notes.push(result.note);
      changed = true;
    }

    if (req.symbol && !/[^A-Za-z0-9]/.test(value)) {
      const result = forceClass(value, "symbol", preset.groups, req, wordCount);
      if (!result) return { text: value, ok: false };
      value = result.text;
      notes.push(result.note);
      changed = true;
    }

    if (!changed) break;
  }

  return { text: value, ok: true };
}

function bannedReplacement(ch, groups, banned) {
  if (SEPARATORS.includes(ch)) {
    for (const separator of SEPARATORS) {
      if (separator !== ch && !banned.has(separator)) return separator;
    }
  }

  const group = findGroup(groups, ch);
  if (group) {
    const options = group
      .filter(member => member !== ch && !banned.has(member))
      .sort((a, b) => charRank(b) - charRank(a));
    if (options.length) return options[0];
  }

  if (/[A-Za-z]/.test(ch)) {
    const flipped = ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase();
    if (!banned.has(flipped)) return flipped;
  }

  return null;
}

function forceCase(value, mode) {
  const re = mode === "upper" ? /[a-z]/ : /[A-Z]/;
  const match = value.match(re);
  if (match) {
    const index = match.index;
    const ch = value[index];
    const replacement = mode === "upper" ? ch.toUpperCase() : ch.toLowerCase();
    return value.slice(0, index) + replacement + value.slice(index + 1);
  }
  return value + (mode === "upper" ? "A" : "a");
}

function forceClass(value, cls, groups, req, wordCount) {
  const matches = cls === "digit" ? /[0-9]/ : /[^A-Za-z0-9]/;
  const candidates = [];

  for (let index = 0; index < value.length; index++) {
    const ch = value[index];
    const group = findGroup(groups, ch);
    if (!group) continue;
    for (const member of group) {
      if (member === ch || req.banned.has(member) || !matches.test(member)) continue;
      candidates.push({
        index,
        member,
        source: ch,
        upward: charRank(member) > charRank(ch) ? 1 : 0,
        rank: charRank(member)
      });
    }
  }

  candidates.sort((a, b) => b.upward - a.upward || b.rank - a.rank || a.index - b.index);

  const remaining = { ...req, [cls]: false };
  for (const candidate of candidates) {
    const next = value.slice(0, candidate.index) + candidate.member + value.slice(candidate.index + 1);
    if (!meetsClasses(next, remaining)) continue;
    return {
      text: next,
      note: `${candidate.source}→${candidate.member}`
    };
  }

  const preferred = cls === "digit" && wordCount > 0 && wordCount < 10 ? String(wordCount) : null;
  if (preferred && !req.banned.has(preferred)) {
    return { text: value + preferred, note: `added "${preferred}"` };
  }

  const pool = cls === "digit" ? "0123456789" : SYMBOLS;
  for (const filler of pool) {
    if (!req.banned.has(filler)) return { text: value + filler, note: `added "${filler}"` };
  }

  return null;
}

function hasBanned(value, banned) {
  for (const ch of Array.from(value)) {
    if (banned.has(ch)) return true;
  }
  return false;
}

function meetsClasses(value, req) {
  if (req.upper && !/[A-Z]/.test(value)) return false;
  if (req.lower && !/[a-z]/.test(value)) return false;
  if (req.digit && !/[0-9]/.test(value)) return false;
  if (req.symbol && !/[^A-Za-z0-9]/.test(value)) return false;
  return true;
}

function checkPolicy(value, req) {
  const failures = [];
  if (req.minLength !== null && value.length < req.minLength) failures.push(`shorter than ${req.minLength}`);
  if (req.maxLength !== null && value.length > req.maxLength) failures.push(`longer than ${req.maxLength}`);
  if (req.upper && !/[A-Z]/.test(value)) failures.push("no uppercase");
  if (req.lower && !/[a-z]/.test(value)) failures.push("no lowercase");
  if (req.digit && !/[0-9]/.test(value)) failures.push("no digit");
  if (req.symbol && !/[^A-Za-z0-9]/.test(value)) failures.push("no symbol");
  for (const ch of req.banned) {
    if (value.includes(ch)) failures.push(`contains "${ch}"`);
  }
  return failures;
}

function strength(value) {
  const lower = /[a-z]/.test(value);
  const upper = /[A-Z]/.test(value);
  const digit = /[0-9]/.test(value);
  const symbol = /[^A-Za-z0-9]/.test(value);

  let pool = 0;
  if (lower) pool += 26;
  if (upper) pool += 26;
  if (digit) pool += 10;
  if (symbol) pool += 32;

  const bits = Math.round(value.length * Math.log2(Math.max(pool, 2)));
  let label = "Weak";
  if (bits >= 80) label = "Strong";
  else if (bits >= 60) label = "Good";
  else if (bits >= 40) label = "Fair";

  return { bits, label, score: Math.min(100, bits) };
}

function hintFor(combo, subs, notes) {
  const parts = [CASE_LABELS[combo.caseMode]];
  parts.push(combo.sep ? `joined with "${combo.sep}"` : "no separator");
  parts.push(combo.coverage === "all" ? "full substitution" : "partial substitution");

  const mapped = [];
  const seen = new Set();
  for (const sub of subs) {
    const key = `${sub.from.toLowerCase()}→${sub.to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    mapped.push(key);
  }

  for (const item of [...mapped, ...notes]) {
    if (!parts.includes(item)) parts.push(item);
  }

  return parts.join(" · ");
}

function noResultsMessage(req, rejects) {
  const reasons = [];
  if (rejects.floor) reasons.push("the preset doesn't change any characters in this phrase");
  if (rejects.short) reasons.push(`results would be shorter than the ${req.minLength}-character minimum`);
  if (rejects.long) reasons.push(`results would be longer than the ${req.maxLength}-character maximum`);
  if (rejects.banned) reasons.push("banned characters can't be avoided");
  if (rejects.impossible) reasons.push("a required character class is fully banned");
  if (rejects.classes) reasons.push("the required character classes can't all be satisfied");
  if (!reasons.length) reasons.push("nothing could be generated");

  return `No suggestions: ${reasons.join("; ")}. Adjust the phrase, preset, or policy.`;
}

function renderResults(data) {
  els.results.innerHTML = "";
  els.warning.hidden = !data.warning;
  els.warning.textContent = data.warning || "";
  els.resultsCount.textContent = data.results.length
    ? `${data.results.length} suggestion${data.results.length === 1 ? "" : "s"}`
    : "";

  for (const item of data.results) {
    const li = document.createElement("li");
    li.className = "result";

    const top = document.createElement("div");
    top.className = "result-top";

    let current = item.password;
    let input = null;

    const password = document.createElement("code");
    password.className = "pw";
    password.textContent = current;
    let display = password;

    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "btn small copy";
    copy.textContent = "Copy";
    copy.addEventListener("click", () => copyText(current, copy));

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn small edit";
    edit.textContent = "Edit";

    top.append(password, copy, edit);

    const meta = document.createElement("div");
    meta.className = "result-meta";

    const strengthEl = document.createElement("span");
    strengthEl.className = `strength ${item.strength.label.toLowerCase()}`;

    const bar = document.createElement("span");
    bar.className = "bar";
    const fill = document.createElement("i");
    fill.style.width = `${item.strength.score}%`;
    bar.appendChild(fill);

    const label = document.createElement("span");
    label.textContent = `${item.strength.label} · ~${item.strength.bits} bits`;

    strengthEl.append(bar, label);

    const hint = document.createElement("span");
    hint.className = "hint";
    hint.textContent = item.hint;

    const status = document.createElement("span");
    status.className = "policy-status";
    status.hidden = true;

    meta.append(strengthEl, hint, status);

    function refresh() {
      const evaluated = strength(current);
      strengthEl.className = `strength ${evaluated.label.toLowerCase()}`;
      fill.style.width = `${evaluated.score}%`;
      label.textContent = `${evaluated.label} · ~${evaluated.bits} bits`;

      const failures = checkPolicy(current, requirements(activePolicy()));
      status.hidden = false;
      if (failures.length) {
        status.className = "policy-status fail";
        status.textContent = `Fails policy: ${failures.join(", ")}`;
      } else {
        status.className = "policy-status ok";
        status.textContent = "Meets policy";
      }
    }

    edit.addEventListener("click", () => {
      if (input) {
        const code = document.createElement("code");
        code.className = "pw";
        code.textContent = current;
        input.replaceWith(code);
        display = code;
        input = null;
        edit.textContent = "Edit";
        return;
      }

      input = document.createElement("input");
      input.type = "text";
      input.className = "pw pw-input";
      input.value = current;
      input.spellcheck = false;
      input.autocomplete = "off";
      input.setAttribute("aria-label", "Edit password");
      input.addEventListener("input", () => {
        current = input.value;
        refresh();
      });

      display.replaceWith(input);
      edit.textContent = "Done";
      hint.hidden = true;
      refresh();
      input.focus();
      input.select();
    });

    li.append(top, meta);
    els.results.appendChild(li);
  }

  if (!els.base.value.trim()) {
    els.empty.hidden = false;
    els.empty.textContent = "Type a phrase to see suggestions.";
  } else if (!data.results.length) {
    els.empty.hidden = false;
    els.empty.textContent = "No suggestions. Adjust the phrase, preset, or policy.";
  } else {
    els.empty.hidden = true;
  }
}

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }

  button.textContent = "Copied";
  setTimeout(() => {
    button.textContent = "Copy";
  }, 1200);
}

function exportSettings() {
  const payload = JSON.stringify(
    { version: 1, presets: state.presets, policies: state.policies },
    null,
    2
  );
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pass-morpher-settings.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  flashNote("Exported");
}

async function importSettings() {
  const file = els.importFile.files[0];
  if (!file) return;

  try {
    const data = JSON.parse(await file.text());
    const presets = (Array.isArray(data.presets) ? data.presets : []).map(sanitizePreset).filter(Boolean);
    const policies = (Array.isArray(data.policies) ? data.policies : []).map(sanitizePolicy).filter(Boolean);
    if (!presets.length || !policies.length) throw new Error("no usable presets or policies found");

    state = { presets, policies, presetId: presets[0].id, policyId: policies[0].id };
    saveState();
    renderSelects();
    renderEditors();
    update();
    flashNote("Imported");
  } catch (err) {
    alert(`Import failed: ${err.message}`);
  } finally {
    els.importFile.value = "";
  }
}

function flashNote(message) {
  els.dataNote.textContent = message;
  setTimeout(() => {
    els.dataNote.textContent = "";
  }, 1500);
}

function saveState() {
  savePending = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 250);
}

function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!savePending) return;
  savePending = false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {}
}

function loadState() {
  const fallback = {
    presets: clone(BUILTIN_PRESETS),
    policies: clone(BUILTIN_POLICIES),
    presetId: BUILTIN_PRESETS[0].id,
    policyId: BUILTIN_POLICIES[0].id
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.presets) || !Array.isArray(data.policies)) return fallback;

    const presets = data.presets.map(sanitizePreset).filter(Boolean);
    const policies = data.policies.map(sanitizePolicy).filter(Boolean);
    if (!presets.length || !policies.length) return fallback;

    return {
      presets,
      policies,
      presetId: presets.some(preset => preset.id === data.presetId) ? data.presetId : presets[0].id,
      policyId: policies.some(policy => policy.id === data.policyId) ? data.policyId : policies[0].id
    };
  } catch (err) {
    return fallback;
  }
}

function sanitizePreset(preset) {
  if (!preset || typeof preset !== "object") return null;
  const name = typeof preset.name === "string" ? preset.name.trim().slice(0, 60) : "";

  const groups = [];
  if (Array.isArray(preset.groups)) {
    for (const group of preset.groups) {
      const members = sanitizeGroup(group);
      if (members.length >= 2) groups.push(members);
    }
  } else if (Array.isArray(preset.rules)) {
    for (const rule of preset.rules) {
      if (!rule || typeof rule.from !== "string" || !rule.from) continue;
      if (typeof rule.to !== "string" || !rule.to) continue;
      const members = sanitizeGroup([rule.from.slice(0, 1), ...Array.from(rule.to)]);
      if (members.length >= 2) groups.push(members);
    }
  } else {
    return null;
  }

  return { id: typeof preset.id === "string" && preset.id ? preset.id : newId("preset"), name: name || "Untitled", groups };
}

function sanitizeGroup(group) {
  const members = [];
  for (const item of Array.isArray(group) ? group : [group]) {
    if (item === null || item === undefined || typeof item === "object") continue;
    for (const ch of Array.from(String(item))) {
      if (!members.includes(ch)) members.push(ch);
      if (members.length >= 12) return members;
    }
  }
  return members;
}

function sanitizePolicy(policy) {
  if (!policy || typeof policy !== "object") return null;
  const name = typeof policy.name === "string" ? policy.name.trim().slice(0, 60) : "";
  if (!Array.isArray(policy.rules)) return null;

  const rules = [];
  for (const rule of policy.rules) {
    if (!rule || !POLICY_TYPES.includes(rule.type)) continue;
    if (rule.type === "minLength" || rule.type === "maxLength") {
      const value = toInt(rule.value);
      if (value > 0) rules.push({ type: rule.type, value: Math.min(128, value) });
    } else if (rule.type === "mustContain") {
      if (MUST_CLASSES.includes(rule.value)) rules.push({ type: rule.type, value: rule.value });
    } else if (rule.type === "bannedChars") {
      rules.push({ type: rule.type, value: String(rule.value).slice(0, 64) });
    }
  }

  return { id: typeof policy.id === "string" && policy.id ? policy.id : newId("policy"), name: name || "Untitled", rules };
}

function toInt(value) {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function newId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
