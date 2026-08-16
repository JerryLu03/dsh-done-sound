window.__ModuleLoader__.load({ id: 'dsh-done-sound', factory: (require) => { var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  asReason: () => asReason,
  inject: () => inject,
  planFor: () => planFor,
  playPlan: () => playPlan,
  projectionAdvance: () => projectionAdvance
});
module.exports = __toCommonJS(index_exports);

// src/client/locales.ts
var NS = "dsh-done-sound";
var zh = {
  nav: "\u5B8C\u6210\u63D0\u793A\u97F3",
  sectionDescription: "Agent \u56DE\u7B54\u7ED3\u675F\u6216\u6267\u884C\u7ED3\u675F\u65F6\u64AD\u653E\u63D0\u793A\u97F3",
  enabled: "\u542F\u7528\u63D0\u793A\u97F3",
  volume: "\u97F3\u91CF",
  tone: "\u97F3\u8272",
  toneAuto: "\u81EA\u52A8\uFF08\u6210\u529F/\u5931\u8D25\u533A\u5206\u97F3\u8272\uFF09",
  toneDing: "\u7EDF\u4E00\u300C\u53EE\u300D\u58F0",
  toneCustom: "\u81EA\u5B9A\u4E49\u97F3\u9891 URL",
  customUrl: "\u97F3\u9891 URL\uFF08mp3/wav/ogg\uFF09",
  onlyErrors: "\u4EC5\u5931\u8D25/\u4E2D\u65AD\u65F6\u54CD\uFF08\u6210\u529F\u56DE\u5408\u4E0D\u54CD\uFF09",
  playWhenHidden: "\u9875\u9762\u5207\u8D70\u65F6\u4E5F\u5C1D\u8BD5\u64AD\u653E",
  sendTest: "\u8BD5\u542C",
  testTitle: "\u8BD5\u542C\u63D0\u793A\u97F3"
};
var en = {
  nav: "Completion Sound",
  sectionDescription: "Play a sound when the agent finishes a turn",
  enabled: "Enable completion sound",
  volume: "Volume",
  tone: "Tone",
  toneAuto: "Auto (distinct success/error tones)",
  toneDing: "Single ding",
  toneCustom: "Custom audio URL",
  customUrl: "Audio URL (mp3/wav/ogg)",
  onlyErrors: "Only on error/aborted (silent on success)",
  playWhenHidden: "Also play when the page is hidden",
  sendTest: "Preview",
  testTitle: "Preview sound"
};

// src/client/store.ts
var import_client = require("@deepseek-ai/dsh-client-runtime/client");
function defaultSoundSettings() {
  return {
    enabled: true,
    volume: 0.7,
    tone: "auto",
    customUrl: "",
    onlyErrors: false,
    playWhenHidden: true
  };
}
function createSoundSettingsStore() {
  return (0, import_client.createSnapshotStore)(defaultSoundSettings());
}
var SETTINGS_URL = "/dsh-done-sound-settings";
async function loadRemoteSettings() {
  try {
    const response = await fetch(SETTINGS_URL, { headers: { accept: "application/json" } });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.exists === true && typeof data.content === "object" && data.content !== null) {
      return data.content;
    }
    return null;
  } catch {
    return null;
  }
}
var saveChain = Promise.resolve();
function saveRemoteSettings(settings) {
  const snapshot = settings;
  saveChain = saveChain.then(async () => {
    await fetch(SETTINGS_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(snapshot)
    });
  }).catch(() => {
  });
}

// src/client/sound.ts
var audioContext = null;
function ensureAudioContext() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (AC === void 0) return null;
  if (audioContext === null) audioContext = new AC();
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {
    });
  }
  return audioContext;
}
function primeAudio() {
  ensureAudioContext();
}
function tone(ac, freq, endFreq, start, duration, volume) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== void 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);
  }
  gain.gain.setValueAtTime(1e-4, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(1e-3, volume), start + 0.02);
  gain.gain.exponentialRampToValueAtTime(1e-4, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}
function playBuiltin(kind, volume) {
  const ac = ensureAudioContext();
  if (ac === null) return;
  const v = Math.min(1, Math.max(0, volume));
  const t0 = ac.currentTime + 0.01;
  if (kind === "ding") {
    tone(ac, 880, void 0, t0, 0.45, v);
  } else if (kind === "success") {
    tone(ac, 660, void 0, t0, 0.18, v);
    tone(ac, 990, void 0, t0 + 0.16, 0.35, v);
  } else {
    tone(ac, 330, void 0, t0, 0.22, v);
    tone(ac, 220, void 0, t0 + 0.2, 0.4, v);
  }
}
function playCustomUrl(url, volume) {
  if (typeof Audio === "undefined") return;
  try {
    const audio = new Audio(url);
    audio.volume = Math.min(1, Math.max(0, volume));
    audio.play().catch(() => {
    });
  } catch {
  }
}

// src/client/SettingsSection.tsx
var import_react = require("react");
var import_jsx_runtime = require("react/jsx-runtime");
var TONE_OPTIONS = [
  { value: "auto", labelKey: "toneAuto" },
  { value: "ding", labelKey: "toneDing" },
  { value: "custom", labelKey: "toneCustom" }
];
function VolumeSlider({
  value,
  onCommit,
  t
}) {
  const [local, setLocal] = (0, import_react.useState)(null);
  const display = local ?? Math.round(value * 100);
  const commit = () => {
    if (local === null) return;
    onCommit(local / 100);
    setLocal(null);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { minWidth: 64 }, children: t("volume") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "input",
      {
        type: "range",
        min: 0,
        max: 100,
        value: display,
        onChange: (e) => setLocal(Number(e.target.value)),
        onMouseUp: commit,
        onTouchEnd: commit,
        onKeyUp: commit,
        onBlur: commit,
        style: { flex: 1 }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { style: { minWidth: 32, fontVariantNumeric: "tabular-nums" }, children: [
      display,
      "%"
    ] })
  ] });
}
function CustomUrlInput({
  value,
  onCommit,
  t
}) {
  const [local, setLocal] = (0, import_react.useState)(null);
  const display = local ?? value;
  const commit = () => {
    if (local === null) return;
    onCommit(local);
    setLocal(null);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { minWidth: 64 }, children: t("customUrl") }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      "input",
      {
        type: "url",
        value: display,
        placeholder: "https://example.com/ding.mp3",
        onChange: (e) => setLocal(e.target.value),
        onBlur: commit,
        onKeyDown: (e) => {
          if (e.key === "Enter") e.target.blur();
        },
        style: { flex: 1 }
      }
    )
  ] });
}
function SettingsSection(props) {
  const { settings, set, sendTest, t } = props;
  const s = (0, import_react.useSyncExternalStore)(
    (fn) => settings.subscribe(fn),
    () => settings.getSnapshot()
  );
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "input",
        {
          type: "checkbox",
          checked: s.enabled,
          onChange: (e) => set({ enabled: e.target.checked })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("enabled") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeSlider, { value: s.volume, onCommit: (v) => set({ volume: v }), t }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { style: { minWidth: 64 }, children: t("tone") }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "select",
        {
          value: s.tone,
          onChange: (e) => set({ tone: e.target.value }),
          children: TONE_OPTIONS.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: opt.value, children: t(opt.labelKey) }, opt.value))
        }
      )
    ] }),
    s.tone === "custom" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomUrlInput, { value: s.customUrl, onCommit: (v) => set({ customUrl: v }), t }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "input",
        {
          type: "checkbox",
          checked: s.onlyErrors,
          onChange: (e) => set({ onlyErrors: e.target.checked })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("onlyErrors") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
        "input",
        {
          type: "checkbox",
          checked: s.playWhenHidden,
          onChange: (e) => set({ playWhenHidden: e.target.checked })
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t("playWhenHidden") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: sendTest, disabled: !s.enabled, children: t("sendTest") }) })
  ] });
}

// src/client/index.tsx
var inject = ["sessions", "slots", "locale"];
function asReason(raw) {
  switch (raw) {
    case "completed":
    case "error":
    case "aborted":
    case "blocked":
    case "max-tokens":
      return raw;
    default:
      return void 0;
  }
}
function projectionAdvance(prevTurn, projection) {
  const turn = projection?.turn ?? 0;
  return { nextTurn: turn, fresh: prevTurn !== void 0 && turn > prevTurn };
}
function planFor(reason, settings) {
  if (reason === void 0) return null;
  if (settings.onlyErrors && reason === "completed") return null;
  if (settings.tone === "custom") return settings.customUrl.length > 0 ? { kind: "custom" } : null;
  if (settings.tone === "ding") return { kind: "ding" };
  return { kind: reason === "completed" ? "success" : "fail" };
}
function playPlan(plan, settings) {
  if (plan === null) return;
  if (plan.kind === "custom") {
    playCustomUrl(settings.customUrl, settings.volume);
  } else {
    playBuiltin(plan.kind, settings.volume);
  }
}
function apply(ctx) {
  console.info("[dsh-done-sound] bundle loaded");
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-done-sound: dictionaries");
  const t = ctx.locale.bind(NS);
  const sessions = ctx.get("sessions");
  const settings = createSoundSettingsStore();
  const set = (patch) => {
    settings.update((draft) => {
      Object.assign(draft, patch);
    });
    saveRemoteSettings(settings.getSnapshot());
  };
  loadRemoteSettings().then((saved) => {
    if (saved === null) return;
    settings.update((draft) => {
      Object.assign(draft, saved);
    });
    console.info("[dsh-done-sound] settings restored from host:", JSON.stringify(saved));
  });
  const sendTest = () => {
    const s = settings.getSnapshot();
    console.info("[dsh-done-sound] preview");
    playPlan({ kind: s.tone === "custom" ? "custom" : s.tone === "ding" ? "ding" : "success" }, s);
  };
  const prime = () => {
    primeAudio();
  };
  window.addEventListener("pointerdown", prime, { once: true });
  window.addEventListener("keydown", prime, { once: true });
  ctx.effect(() => {
    const observedTurn = /* @__PURE__ */ new Map();
    const reseed = () => {
      observedTurn.clear();
    };
    const stopReset = ctx.on("connection/reset", reseed);
    const off = sessions.list.subscribe(() => {
      const state = sessions.list.getSnapshot();
      const current = settings.getSnapshot();
      if (!current.enabled) return;
      for (const id of state.ids) {
        const summary = state.byId[id];
        if (summary.origin === "subagent") continue;
        const projection = summary.projectionValues?.["done-sound"];
        const { nextTurn, fresh } = projectionAdvance(observedTurn.get(id), projection);
        observedTurn.set(id, nextTurn);
        if (!fresh) continue;
        const reason = asReason(projection?.reason);
        const plan = planFor(reason, current);
        if (plan === null) continue;
        if (!current.playWhenHidden && document.hidden) continue;
        console.info(`[dsh-done-sound] turn ${nextTurn} ${id}: reason=${String(reason)} tone=${plan.kind === "custom" ? "custom" : plan.kind}`);
        playPlan(plan, current);
      }
      const live = new Set(state.ids);
      for (const id of [...observedTurn.keys()]) {
        if (!live.has(id)) observedTurn.delete(id);
      }
    });
    return () => {
      off();
      stopReset();
    };
  }, "dsh-done-sound: completion runner");
  ctx.slots.inject("settings.section", () => ctx.slots.register({
    name: "settings.section",
    id: "done-sound",
    order: 58,
    label: () => t("nav"),
    locale: NS,
    inject: () => ({
      settings,
      set,
      sendTest
    })
  }, SettingsSection));
}
return module.exports; } });
//# sourceMappingURL=client.js.map
