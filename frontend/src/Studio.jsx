import {tr,useLanguage} from './i18n';
import {useState,useEffect,useRef} from 'react';
import './studio.css';

const discs=[
  ['潮間帶','#507b83',[196,293.66,392,440,587.33,440,392,293.66]],
  ['松林午後','#637458',[164.81,246.94,329.63,392,493.88,392,329.63,246.94]],
  ['晚霞','#b06e50',[174.61,261.63,349.23,440,523.25,659.25,523.25,440]],
  ['月下庭院','#726884',[146.83,220,293.66,369.99,440,554.37,440,369.99]]
];

export function useStudio(mode,user){
  const [track,pick]=useState(0),[preview,play]=useState(false);
  const ui=useLanguage();
  const pref='guide-'+user.id;
  const [voice,choose]=useState(user.voice?localStorage.getItem(pref)||'auto':'off');
  const language=voice==='auto'?ui:voice;
  const [volume,setVolume]=useState(.32);
  const [slow,setSlow]=useState(()=>localStorage.getItem(pref+'-slow')==='yes');
  const [error,warn]=useState('');
  const ctx=useRef(null),bus=useRef(null),clip=useRef(null),cache=useRef(new Map()),serial=useRef(0);
  const playing=track>=0 && (mode==='running'||(mode==='ready'&&preview));
  function stop(){serial.current++;clip.current?.stop();clip.current=null}
  useEffect(()=>{
    function hide(){if(document.hidden){play(false);stop()}}
    document.addEventListener('visibilitychange',hide);
    return ()=>{document.removeEventListener('visibilitychange',hide);stop();ctx.current?.close();ctx.current=null};
  },[]);
  useEffect(()=>{stop()},[mode,language]);
  function unlock(){
    warn('');
    try{
      ctx.current??=new AudioContext();
      ctx.current.resume().catch(()=>warn(tr('音訊未啟動，請再點一次試聽。')));
    }catch{warn(tr('這個瀏覽器無法播放背景音樂。'))}
  }
  async function speak(id,force=true){
    if(voice==='off'||(!force&&clip.current))return;
    stop();unlock();
    const c=ctx.current, token=serial.current;
    if(!c)return;
    const path='/audio/'+(slow?'slow/':'')+language+'/'+id+'.wav';
    try{
      if(!cache.current.has(path))cache.current.set(path,fetch(path).then(r=>r.arrayBuffer()).then(bytes=>c.decodeAudioData(bytes)));
      const buffer=await cache.current.get(path);
      if(token!==serial.current)return;
      const node=c.createBufferSource();
      node.buffer=buffer;
      const gain=c.createGain();
      gain.gain.value=language==='en'?.62:.85;
      node.connect(gain).connect(c.destination);clip.current=node;
      node.onended=()=>{if(clip.current===node)clip.current=null};
      node.start();
    }catch{cache.current.delete(path);if(token===serial.current)warn(tr('無法播放引導，請重試。'))}
  }
  useEffect(()=>{
    const c=ctx.current;
    if(!playing||!c)return;
    const out=c.createGain();bus.current=out;out.gain.value=volume;out.connect(c.destination);
    const notes=discs[track][2];
    let step=0,when=c.currentTime+.04;
    function schedule(){
      while(when<c.currentTime+1){
        const f=notes[step%notes.length];
        for(const [freq,amp] of [[f,.23],[f*2,.035],[notes[0]/2,.1]]){
          const osc=c.createOscillator(),g=c.createGain();
          osc.frequency.value=freq;g.gain.setValueAtTime(0,when);
          g.gain.linearRampToValueAtTime(amp,when+.38);
          g.gain.exponentialRampToValueAtTime(.0001,when+5);
          osc.connect(g).connect(out);osc.start(when);osc.stop(when+5.1);
        }
        step++;when+= [2.4,1.9,2.1,2.8][track];
      }
    }
    schedule();const timer=setInterval(schedule,300);
    return ()=>{clearInterval(timer);out.disconnect();bus.current=null};
  },[playing,track]);
  useEffect(()=>{if(bus.current)bus.current.gain.setTargetAtTime(volume,ctx.current.currentTime,.04)},[volume]);
  function audition(i){unlock();pick(i);play(true)}
  const covers = ['4e7314f7da91a947.svg', 'a50cec50d75747d7.svg', 'fba591ec3ac992e9.svg', '1b6f63161f831865.svg'];
  const panel = <div className="studio">
    <div
      className={'deck ' + (playing ? 'on' : '')}
      aria-hidden="true"
    >
      {/* 原本 Figma 的唱片機 */}
      <img
        className="deck-image"
        src="/images/figma/0f326b9ee037464d.svg"
        alt=""
      />
      {/* 動態黑膠唱片 */}
      {track >= 0 && (

        <div
          className="vinyl-position"
          key={track}
        >

          <div className="vinyl-placement">

            <div className="vinyl-disc">

              {/* 唱片中心標籤 */}

              <div
                className="vinyl-label"
                style={{
                  backgroundColor: discs[track][1]
                }}
              >

                <span className="vinyl-hole" />

              </div>

            </div>

          </div>

        </div>

      )}
    <img
      className="tonearm-overlay"
      src="/images/figma/tonearm.svg"
      alt=""
    />
    </div>
    <p className="track-status" aria-live="polite">{track < 0 ? tr('無配樂') : (playing ? '♪ ' : '') + tr(discs[track][0])}</p>
    <div className="shelf">{discs.map(([name], i) => <button key={name} aria-pressed={track === i} onClick={() => audition(i)}>
      <span className="record-cover">
        <img src={'/images/figma/' + covers[i]} alt="" />
        <img className="record-hole" src="/images/figma/0e9e23a77f37fa59.svg" alt="" />
      </span>
      {tr(name)}
    </button>)}</div>
    <div className="controls">
      <button className="button secondary" disabled={track < 0} onClick={() => preview ? play(false) : audition(track)}>{tr(preview ? '停止試聽' : '試聽')}</button>
      <button className="button secondary" aria-pressed={track < 0} onClick={() => { play(false); pick(-1); }}>{tr('無配樂')}</button>
    </div>
  </div>;
  const voicePanel = <div className="voice-panel">
    <strong>{tr('AI 引導語言')}</strong>
    <div className="voice-options">{[['zh', '繁體中文'], ['en', 'English'], ['off', '關閉語音']].map(([value, label]) =>
      <button key={value} className={'button ' + (language === value ? 'primary' : 'secondary')} aria-pressed={language === value}
        onClick={() => { stop(); choose(value); }}>{tr(label)}</button>)}</div>
      <div className="voice-tools">

        {/* 試聽語音按鈕 */}

        <button
          type="button"
          className="button secondary voice-preview"
          disabled={voice === 'off'}
          onClick={() => clip.current ? stop() : speak(0)}
        >
          ▶ {tr('試聽引導')}
        </button>


        {/* 語速選擇 */}

        <label className="voice-speed">

          <span>
            {tr('語速')}
          </span>

          <select
            value={slow ? 'yes' : 'no'}
            disabled={voice === 'off'}
            onChange={event => {
              stop();

              setSlow(event.target.value === 'yes');

              localStorage.setItem(
                pref + '-slow',
                event.target.value
              );
            }}
          >

            <option value="no">
              1.0×
            </option>

            <option value="yes">
              0.85×
            </option>

          </select>

        </label>
        {/* 配樂音量 */}

        <label className="music-volume">

          <div className="music-volume-header">

            <span>
              {tr('配樂音量')}
            </span>

            <span>
              {Math.round(volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={event =>
              setVolume(Number(event.target.value))
            }
          />
        </label>
      </div>
  </div>;
  return {panel,voicePanel,error,speak,start(){play(false);stop();if(track>=0||voice!=='off')unlock()}};
}
