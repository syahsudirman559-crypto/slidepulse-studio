(function (root, factory) {
  const rules = factory();
  if (typeof module === "object" && module.exports) module.exports = rules;
  else root.LiveConnectionRules = rules;
}(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const providers = ["youtube", "facebook"];

  function isValidRtmpUrl(value) {
    if (typeof value !== "string" || !value.trim()) return false;
    try {
      const url = new URL(value.trim());
      return ["rtmp:", "rtmps:"].includes(url.protocol)
        && Boolean(url.hostname)
        && !url.username
        && !url.password
        && !url.search
        && !url.hash;
    } catch {
      return false;
    }
  }

  function maskKeyLastFour(value) {
    if (typeof value !== "string" || value.length === 0) return "";
    return `•••• ${value.slice(-4)}`;
  }

  function canStartRealLive({ authenticated, relayAvailable, connections, selected, demoActive, realActive }) {
    if (!authenticated || !relayAvailable || demoActive || realActive || !Array.isArray(selected) || selected.length === 0) return false;
    return selected.every(provider => providers.includes(provider)
      && connections?.[provider]?.status === "Siap Live");
  }

  return Object.freeze({ providers, isValidRtmpUrl, maskKeyLastFour, canStartRealLive });
}));
