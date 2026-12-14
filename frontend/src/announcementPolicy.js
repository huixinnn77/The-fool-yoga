import { practiceSettings as settings } from "./practiceSettings.js";
// Pure policy: no browser, camera or backend needed to test.
export const VOICE_RULES = { threshold: settings.recognitionScore, samples: settings.stableSamples, cooldownMs: settings.poseCooldownMs, maxGapMs: 5000 };
export function createPolicy() { return { candidate: null, count: 0, lastSample: null, lastSpoken: null, lastSpokenAt: -Infinity }; }
export function breakSequence(state) { return {...state, candidate: null, count: 0, lastSample: null}; }
export function observe(state, prediction, now, rules = VOICE_RULES) {
  if (!prediction || !Number.isFinite(prediction.score) || prediction.score <= rules.threshold || prediction.score > 1) {
    return {state: breakSequence(state), ready: false};
  }
  const contiguous = state.lastSample !== null && now >= state.lastSample && now - state.lastSample <= rules.maxGapMs;
  const count = contiguous && state.candidate === prediction.label ? state.count + 1 : 1;
  const next = {...state, candidate: prediction.label, count, lastSample: now};
  return {state: next, ready: count >= rules.samples && prediction.label !== state.lastSpoken && now - state.lastSpokenAt >= rules.cooldownMs};
}
export function markSpoken(state, label, now) { return {...state, lastSpoken: label, lastSpokenAt: now}; }
