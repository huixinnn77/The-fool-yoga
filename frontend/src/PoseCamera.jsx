import {useEffect,useRef,useState} from 'react';
import {checkCandidate,advanceRecognition} from './recognitionGate';
import {practiceSettings} from './practiceSettings';
import {supported} from './stretchPlan';

export default function PoseCamera({target,en,close,timer,children}){
  const video=useRef(null);
  const screen=useRef(null);
  useEffect(()=>{
    const dialog=screen.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const [status,set]=useState('loading');
  const [attempt,retry]=useState(0);
  const msg=(zh,eng)=>en?eng:zh;
  useEffect(()=>{
    const v=video.current, canvas=document.createElement('canvas');
    let closed=false, model, stream, timer, history, request;
    function dispose(){
      closed=true;
      clearTimeout(timer);
      request?.abort();
      stream?.getTracks().forEach(track=>track.stop());
      model?.close();
      model=null;
      v.srcObject=null;
    }
    function fail(reason){
      if(!closed){set(reason);dispose()}
    }
    async function sample(){
      if(closed || document.hidden)return;
      const now=performance.now();
      try {
        if(v.readyState<2 || !v.videoWidth){set('waiting');return}
        canvas.width=640;
        canvas.height=Math.round(640*v.videoHeight/v.videoWidth);
        canvas.getContext('2d').drawImage(v,0,0,canvas.width,canvas.height);
        const points=model.detect(canvas).landmarks;
        if(points.length!==1){history=null;set('waiting');return}
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88));
        if(closed || document.hidden)return;
        if(!blob)throw Error();
        request=new AbortController();
        const timeout=setTimeout(()=>request.abort(),5000);
        let ranking;
        try{
          const r=await fetch('/api/classifier/predict',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob,signal:request.signal});
          if(!r.ok)throw Error();
          ranking=(await r.json()).ranking;
        }finally{clearTimeout(timeout)}
        if(closed)return;
        const gate=checkCandidate(ranking,points[0],canvas.width,canvas.height);
        history=advanceRecognition(history,ranking[0],gate.eligible && performance.now()-now<5000,performance.now());
        set(history.confirmed?ranking[0].label:'checking');
      }catch{fail('failed')}
      finally{if(!closed)timer=setTimeout(sample,practiceSettings.sampleIntervalMs)}
    }
    async function init(){
      set('loading');
      if(!navigator.mediaDevices?.getUserMedia)return fail('denied');
      try{
        const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision');
        if(closed)return;
        const files=await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        if(closed)return;
        const detector=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/models/pose_landmarker_lite.task'},runningMode:'IMAGE',numPoses:2});
        if(closed){detector.close();return}
        model=detector;
      }catch{return fail('failed')}
      try{
        const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640}},audio:false});
        if(closed){camera.getTracks().forEach(t=>t.stop());return}
        stream=camera;
        stream.getVideoTracks()[0].onended=()=>fail('denied');
        v.srcObject=stream;
        await v.play();
        if(!closed)sample();
      }catch{fail('denied')}
    }
    const hide=()=>{if(document.hidden)fail('stopped')};
    document.addEventListener('visibilitychange',hide);
    if(!document.hidden)init();else fail('stopped');
    return ()=>{document.removeEventListener('visibilitychange',hide);dispose()};
  },[attempt]);
  const pose=supported.find(p=>p.label===status);
  const messages={
    loading:msg('正在啟動辨識…','Starting camera…'),
    waiting:msg('請讓一個人的全身入鏡','Keep one person fully in frame'),
    checking:msg('尚未確認，請保持全身入鏡','No match yet. Keep your full body in view.'),
    denied:msg('請確認鏡頭權限，並使用 HTTPS 或 localhost','Check camera permission and use HTTPS or localhost.'),
    failed:msg('辨識服務暫時無法使用','Recognition unavailable'),
    stopped:msg('鏡頭已暫停','Camera paused')
  };
  return <dialog ref={screen} className="pose-camera" aria-label={msg('鏡頭辨識','Pose camera')}
    onCancel={event=>{event.preventDefault();close()}}>
    <video ref={video} muted playsInline autoPlay />
    <header>
      <h1>{en?target.en:target.zh} {timer && <time>{timer}</time>}</h1>
      <strong role="status">{pose?msg('偵測到 '+pose.zh,'Detected '+pose.en)+(target===pose?' · '+msg('與目標相符','Target matched'):''):messages[status]}</strong>
    </header>
    <footer>{children}{['denied','failed','stopped'].includes(status)&&<button className="button secondary" onClick={()=>retry(n=>n+1)}>{msg('重試','Retry')}</button>}
    <button className="button secondary" onClick={close}>{msg('關閉鏡頭','Turn off camera')}</button></footer>
  </dialog>
}
