import { practiceSettings } from "./practiceSettings.js";
import { useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";

import { checkCandidate, advanceRecognition, hasVisibleSide } from "./recognitionGate";
import { usePoseVoice } from "./usePoseVoice";
import "./camera.css";

const JOINT_NAMES = {
  left_elbow: "左手肘",
  right_elbow: "右手肘",
  left_shoulder: "左肩",
  right_shoulder: "右肩",
  left_knee: "左膝",
  right_knee: "右膝",
};

export default function CameraLab() {
  const voice = usePoseVoice();
  const [focusMode, setFocusMode] = useState(false);
  const [panel, setPanel] = useState(null);
  useEffect(() => {
    if (!focusMode) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = e => { if (e.key === "Escape") { setPanel(null); setFocusMode(false); } };
    window.addEventListener("keydown", escape);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", escape); };
  }, [focusMode]);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionRef = useRef(null);

  const [classification, setClassification] = useState(null);
  const [classMessage, setClassMessage] = useState("等待全身入鏡");
  const [target, setTarget] = useState("");
  const [facing, setFacing] = useState("user");
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState("尚未開啟鏡頭");
  const [observation, setObservation] = useState(null);

  function releaseSession() {
    const session = sessionRef.current;
    sessionRef.current = null;
    voice.reset(true);

    if (!session) return;

    session.active = false;
    cancelAnimationFrame(session.frameId);
    session.controller?.abort();
    session.classController?.abort();
    session.stream?.getTracks().forEach(track => track.stop());
    session.model?.close();
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    return () => releaseSession();
  }, []);

  function stop() {
    releaseSession();
    setRunning(false);
    setStarting(false);
    setObservation(null);
    setClassification(null);
    setClassMessage("鏡頭已關閉");
    setMessage("鏡頭已關閉");
  }

  async function start() {
    if (sessionRef.current) return;
    setFocusMode(true);
    setPanel(null);

    if (!window.isSecureContext || !navigator.mediaDevices) {
      setMessage("鏡頭需要 localhost 或有效的 HTTPS 網址");
      return;
    }

    const session = {
      active: true,
      frameId: 0,
      stream: null,
      model: null,
      controller: null,
      lastVideoTime: -1,
      lastInference: -Infinity,
      lastRequest: -Infinity,
      pending: false,
      generation: 0,
      classPending: false,
      lastClassRequest: -Infinity,
      classController: null,
      classHistory: [],
      recognition: null,
      lastClassResult: -Infinity,
    };

    voice.reset(true);
    sessionRef.current = session;
    setStarting(true);
    setObservation(null);
    setMessage("正在載入模型與開啟鏡頭…");

    try {
      const vision = await FilesetResolver.forVisionTasks(
        "/mediapipe/wasm"
      );

      if (!session.active) return;

      const model = await PoseLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath: "/models/pose_landmarker_lite.task",
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        }
      );

      if (!session.active) {
        model.close();
        return;
      }
      session.model = model;

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      if (!session.active) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      session.stream = stream;

      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();

      if (!session.active) return;

      setStarting(false);
      setRunning(true);
      setMessage("請讓身體進入畫面");

      async function sendObservation(landmarks, now) {
        // 同時最多一個請求，且最多每 500ms 送一次。
        if (session.pending || now - session.lastRequest < 500) {
          return;
        }

        session.pending = true;
        session.lastRequest = now;

        const generation = session.generation;
        const controller = new AbortController();
        session.controller = controller;

        const timeout = setTimeout(() => controller.abort(), 5000);

        try {
          const response = await fetch(
            "/api/pose-observations/preview",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                image_width: video.videoWidth,
                image_height: video.videoHeight,
                landmarks: landmarks.map(point => ({
                  x: point.x,
                  y: point.y,
                  visibility: point.visibility ?? 0,
                })),
              }),
            }
          );

          if (!response.ok) {
            throw new Error(`API 回傳 ${response.status}`);
          }

          const result = await response.json();

          // 忽略停止後或人體消失前發出的舊請求結果。
          if (
            session.active &&
            generation === session.generation
          ) {
            setObservation(result);
            setMessage("已取得骨架與後端觀察結果");
          }
        } catch (error) {
          if (
            session.active &&
            generation === session.generation
          ) {
            setObservation(null);
            setMessage(
              error.name === "AbortError"
                ? "API 請求逾時，請檢查後端"
                : error.message
            );
          }
        } finally {
          clearTimeout(timeout);
          session.pending = false;
          if (session.controller === controller) {
            session.controller = null;
          }
        }
      }

      async function sendClassification(frame, landmarks, now) {
        const fullBody = landmarks?.length === 33;
        if (!fullBody || document.hidden) {
          voice.reset();
          voice.guide("尚未偵測到人體，請調整鏡頭位置或光線，不需要看向鏡頭");
          session.classHistory = [];
          session.recognition = null;
          session.classGeneration = (session.classGeneration ?? 0) + 1;
          session.classController?.abort();
          setClassification(null);
          setClassMessage("尚未偵測到人體，請調整鏡頭位置或光線");
          return;
        }
        if (session.classPending || now - session.lastClassRequest < practiceSettings.sampleIntervalMs) return;
        session.classPending = true;
        session.lastClassRequest = now;
        const generation = session.classGeneration ?? 0;
        const controller = new AbortController();
        session.classController = controller;
        const timeout = setTimeout(() => controller.abort(), 15000);
        // Freeze the original image; do not send drawn skeleton lines.
        const snapshot = document.createElement("canvas");
        snapshot.width = frame.width; snapshot.height = frame.height;
        snapshot.getContext("2d").drawImage(frame,0,0);
        try {
          const blob = await new Promise(resolve => snapshot.toBlob(resolve,"image/jpeg",0.9));
          if (!blob || !session.active || generation !== (session.classGeneration ?? 0)) return;
          const response = await fetch("/api/classifier/predict", {
            method: "POST", headers: {"Content-Type":"image/jpeg"},
            body: blob, signal: controller.signal,
          });
          if (!response.ok) throw new Error(`分類 API ${response.status}`);
          const result = await response.json();
          if (session.active && generation === (session.classGeneration ?? 0)) {
            session.lastClassResult = performance.now();
            const gate = checkCandidate(result.ranking, landmarks, frame.width, frame.height);
            const fresh = performance.now() - now <= 5000;
            const eligible = gate.eligible && fresh && !document.hidden;
            session.recognition = advanceRecognition(session.recognition, result.ranking[0], eligible, performance.now());
            const confirmed = session.recognition.confirmed;
            setClassification({...result, confirmed, stable: confirmed});
            if (eligible) voice.accept(result.ranking[0]); else { voice.reset(); voice.guide(gate.reason); }
            setClassMessage(confirmed ? "已通過初步辨識確認（不是姿勢標準度）" : !fresh ? "判讀延遲，等待新影像" : `${gate.reason}；候選：${result.ranking[0].display_name} ${(result.ranking[0].score*100).toFixed(1)}%（未確認）`);
          }
        } catch (error) {
          if (session.active && generation === (session.classGeneration ?? 0)) {
            setClassification(null);
            voice.reset();
            session.classHistory = [];
          session.recognition = null;
            setClassMessage(error.name === "AbortError" ? "分類逾時，請確認推論服務" : error.message);
          }
        } finally {
          clearTimeout(timeout); session.classPending = false;
          if (session.classController === controller) session.classController = null;
        }
      }
      const frameCanvas = document.createElement("canvas");
      function tick(now) {
        if (!session.active) return;

        try {
          if (now - session.lastClassResult > 5000 && session.recognition) {
            session.recognition = null;
            setClassification(null);
            voice.reset();
            setClassMessage("等待新的穩定判讀");
          }
          // 約每秒最多推論 10 次，不必每個顯示影格都跑模型。
          if (
            video.readyState >= 2 &&
            video.currentTime !== session.lastVideoTime &&
            now - session.lastInference >= 100
          ) {
            session.lastVideoTime = video.currentTime;
            session.lastInference = now;

            // Freeze one frame: inference and display use the exact same pixels.
            frameCanvas.width = video.videoWidth;
            frameCanvas.height = video.videoHeight;
            frameCanvas.getContext("2d").drawImage(video, 0, 0);
            const result = model.detectForVideo(frameCanvas, now);
            const landmarks = result.landmarks[0];
            void sendClassification(frameCanvas, landmarks, now);
            const canvas = canvasRef.current;
            if (canvas) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext("2d");
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(frameCanvas, 0, 0);
              if (landmarks) {
                const visible = p => p && (p.visibility ?? 0) >= 0.7 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
                ctx.strokeStyle = "#4ade80";
                ctx.fillStyle = "#fef08a";
                ctx.lineWidth = 3;
                for (const edge of PoseLandmarker.POSE_CONNECTIONS) {
                  const a = landmarks[edge.start], b = landmarks[edge.end];
                  if (!visible(a) || !visible(b)) continue;
                  ctx.beginPath();
                  ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
                  ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
                  ctx.stroke();
                }
                for (const point of landmarks) {
                  if (!visible(point)) continue;
                  ctx.beginPath();
                  ctx.arc(point.x * canvas.width, point.y * canvas.height, 4, 0, 2 * Math.PI);
                  ctx.fill();
                }
              }
            }

            if (landmarks?.length === 33) {
              void sendObservation(landmarks, now);
            } else {
              session.generation += 1;
              session.controller?.abort();
              setObservation(null);
              setMessage("未偵測到人體，請調整位置或光線");
            }
          }

          session.frameId = requestAnimationFrame(tick);
        } catch (error) {
          releaseSession();
          setRunning(false);
          setStarting(false);
          setObservation(null);
          setMessage(`影像推論失敗：${error.message}`);
        }
      }

      session.frameId = requestAnimationFrame(tick);
    } catch (error) {
      if (session.active) {
        releaseSession();
        setStarting(false);
        setRunning(false);
        setMessage(`無法啟動：${error.message}`);
      }
    }
  }

  const top = classification?.confirmed ? classification.ranking?.[0] : null;
  const togglePanel = name => setPanel(panel === name ? null : name);
  const titles = {voice:"語音陪伴", target:"練習目標", camera:"鏡頭設定", info:"辨識細節"};
  const icon = name => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{
    name === "voice" ? <><path d="M11 5 6 9H3v6h3l5 4zM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/></> :
    name === "target" ? <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></> :
    name === "camera" ? <><path d="M8 6l2-3h4l2 3h5v14H3V6z"/><circle cx="12" cy="13" r="4"/></> :
    name === "info" ? <><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.1"/></> :
    <path d="m6 6 12 12M18 6 6 18"/>
  }</svg>;
  return (
    <section className={`camera-lab ${focusMode ? "camera-focus" : ""}`} aria-label="瑜人鏡頭練習">
      <div className="camera-preview">
        <video ref={videoRef} muted playsInline className="camera-source" />
        <canvas ref={canvasRef} width={640} height={480} />
        {!running && <div className="camera-placeholder"><span>YUREN</span><h2>{starting ? "正在準備鏡頭" : "回到身體，開始練習"}</h2><p>{starting ? "請稍候，並允許相機權限" : "讓全身入鏡，按下方圓鈕開始"}</p><small>{message}</small></div>}
      </div>
      <div className="pose-badge" role="status">
        <span>{top ? "目前辨識" : "鏡頭練習"}</span>
        <strong>{top?.display_name ?? (running ? "尚未確認姿勢" : "準備開始")}</strong>
        {top && <small>{(top.score*100).toFixed(1)}% 分類分數 · {classification.stable ? "名稱穩定" : "觀察中"}</small>}
      </div>
      <button className="camera-exit" type="button" aria-label={focusMode ? "離開滿版並停止鏡頭" : "放大練習畫面"} title={focusMode ? "離開練習" : "放大畫面"} onClick={() => { if (focusMode) { stop(); setPanel(null); } setFocusMode(!focusMode); }}>{focusMode ? icon("close") : <span>⛶</span>}</button>
      {running && !panel && <p className="camera-hint">{top ? (target ? (top.label === target ? "辨識名稱與目標一致" : "辨識名稱與目標不同") : "保持呼吸，專注當下") : classMessage}</p>}
      {panel && <div className="camera-sheet" id="camera-menu" role="region" aria-label={titles[panel]}>
        <div className="sheet-heading"><h3>{titles[panel]}</h3><button type="button" aria-label="收起選單" onClick={() => setPanel(null)}>{icon("close")}</button></div>
        {panel === "voice" && <><p>同一動作連續 {practiceSettings.stableSamples} 次超過 {practiceSettings.recognitionScore*100}% 才確認並播報；不同動作至少間隔 {practiceSettings.poseCooldownMs/1000} 秒。同一動作不重複報。問題持續 {practiceSettings.guidanceDelayMs/1000} 秒後提醒，提醒至少間隔 {practiceSettings.guidanceCooldownMs/1000} 秒。</p><div className="sheet-actions"><button disabled={!voice.supported} aria-pressed={voice.enabled} onClick={() => voice.toggle(!voice.enabled)}>{voice.enabled ? "關閉語音" : "開啟語音"}</button><button disabled={!voice.supported} onClick={voice.preview}>試聽</button></div><label>音量 {Math.round(voice.volume*100)}%<input type="range" min="0.1" max="1" step="0.1" value={voice.volume} onChange={e => voice.changeVolume(Number(e.target.value))}/></label><p role="status">{voice.supported ? voice.status : "此瀏覽器不支援語音"}</p></>}
        {panel === "target" && <><label>本次練習<select value={target} onChange={e => setTarget(e.target.value)}><option value="">自由練習</option><option value="Adho Mukha Svanasana">下犬式</option><option value="Phalakasana">棒式</option><option value="Virabhadrasana Two">戰士二式</option><option value="Vrksasana">樹式</option><option value="Utkatasana">椅子式</option></select></label><p>選擇目標後，可查看辨識名稱是否一致。</p></>}
        {panel === "camera" && <><label>鏡頭方向<select value={facing} disabled={starting || running} onChange={e => setFacing(e.target.value)}><option value="user">前鏡頭</option><option value="environment">後鏡頭</option></select></label><p>先停止鏡頭，再切換方向並重新開始。</p><p>影像保留完整比例，方便確認手腳是否入鏡。</p></>}
        {panel === "info" && <><p>{message}</p><p>{classMessage}</p><p>候選排名僅供除錯，不代表已確認。分類分數不是姿勢標準度；五類以外的動作也可能被誤判。</p>{observation && <ul>{Object.entries(observation.joints).map(([name,result]) => <li key={name}>{JOINT_NAMES[name] ?? name}：{result.status === "measured" ? `${result.angle_degrees}°` : "暫時無法觀察"}</li>)}</ul>}{classification && <ol>{classification.ranking.map(item => <li key={item.class_id}>{item.display_name}：{(item.score*100).toFixed(1)}%</li>)}</ol>}</>}
      </div>}
      <nav className="camera-toolbar" aria-label="鏡頭功能">
        {["voice","target"].map(name => <button key={name} type="button" aria-label={titles[name]} title={titles[name]} aria-expanded={panel === name} aria-controls="camera-menu" className={panel === name ? "selected" : ""} onClick={() => togglePanel(name)}>{icon(name)}<span>{name === "voice" ? (voice.enabled ? "語音開啟" : "語音") : "目標"}</span></button>)}
        <button type="button" className={`camera-shutter ${running || starting ? "is-running" : ""}`} aria-label={running || starting ? "停止鏡頭" : "開始鏡頭練習"} title={running || starting ? "停止鏡頭" : "開始鏡頭練習"} onClick={running || starting ? stop : start}><span/></button>
        {["camera","info"].map(name => <button key={name} type="button" aria-label={titles[name]} title={titles[name]} aria-expanded={panel === name} aria-controls="camera-menu" className={panel === name ? "selected" : ""} onClick={() => togglePanel(name)}>{icon(name)}<span>{name === "camera" ? "鏡頭" : "資訊"}</span></button>)}
      </nav>
    </section>
  );
}
