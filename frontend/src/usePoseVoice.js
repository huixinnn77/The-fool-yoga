import { practiceSettings as settingsConfig } from "./practiceSettings.js";
import { useEffect, useRef, useState } from "react";
import { createPolicy, breakSequence, observe, markSpoken } from "./announcementPolicy";

export function usePoseVoice() {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [enabled, setEnabled] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const [status, setStatus] = useState("語音已關閉");
  const settings = useRef({enabled:false, volume:0.6});
  const policy = useRef(createPolicy());
  const utterance = useRef(null);
  const guidance = useRef({text:null,since:0,last:-Infinity});
  const automaticSpeech = useRef(false);
  function cancel() {
    if (utterance.current) { utterance.current.onend = null; utterance.current.onerror = null; }
    utterance.current = null;
    if (supported) window.speechSynthesis.cancel();
  }
  function speak(text, automatic=false, label=null) {
    if (!supported || document.hidden) return false;
    const synth = window.speechSynthesis;
    if (automatic && (synth.speaking || synth.pending)) return false;
    cancel();
    const item = new SpeechSynthesisUtterance(text);
    item.lang = "zh-TW"; item.rate = 0.9; item.volume = settings.current.volume;
    const voices = synth.getVoices();
    item.voice = voices.find(v => v.lang.replace('_','-') === 'zh-TW') ?? voices.find(v => v.lang.startsWith('zh')) ?? null;
    item.onend = () => { utterance.current = null; setStatus(automatic ? `已播報：${text}` : "試聽完成"); };
    item.onerror = () => { utterance.current = null; setStatus("語音未能播放，請按試聽並檢查裝置音量"); };
    utterance.current = item;
    automaticSpeech.current = automatic;
    try {
      synth.speak(item);
      if (automatic) policy.current = markSpoken(policy.current, label, performance.now());
      setStatus(automatic ? `播報：${text}` : "正在試聽");
      return true;
    } catch { setStatus("此瀏覽器無法播放語音"); return false; }
  }
  function toggle(value) {
    settings.current.enabled=value; setEnabled(value); cancel();
    policy.current = createPolicy();
    setStatus(value ? "已開啟，等待穩定辨識" : "語音已關閉");
    if (value) speak("瑜人語音已開啟");
  }
  function guide(text) {
    if(!settings.current.enabled || document.hidden) return;
    const now=performance.now(), g=guidance.current;
    if(g.text!==text) {g.text=text;g.since=now;return;}
    if(now-g.since<settingsConfig.guidanceDelayMs || now-g.last<settingsConfig.guidanceCooldownMs || window.speechSynthesis.speaking) return;
    if(speak(text)) g.last=now;
  }
  function changeVolume(value) { settings.current.volume=value; setVolume(value); }
  function reset(full=false) {
    policy.current = full ? createPolicy() : breakSequence(policy.current);
    if (full || automaticSpeech.current) cancel();
  }
  function accept(prediction) {
    if (!settings.current.enabled || document.hidden) return;
    guidance.current.text=null;
    const result = observe(policy.current, prediction, performance.now());
    policy.current = result.state;
    if (result.ready) speak(`目前辨識為${prediction.display_name}`, true, prediction.label);
  }
  useEffect(() => {
    const onHide = () => { if (document.hidden) { reset(); cancel(); } };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); cancel(); };
  }, []);
  return { supported, enabled, volume, status, toggle, changeVolume, accept, reset, guide,
    preview: () => speak("目前辨識為下犬式。這是語音試聽。") };
}
