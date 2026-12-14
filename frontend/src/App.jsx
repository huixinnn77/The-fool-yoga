import PoseCamera from './PoseCamera';
import {poses,makePlan,supported} from './stretchPlan';
import { tr, useLanguage, switchLanguage, setLanguage } from './i18n';
import BreathAnimation from './BreathAnimation';
import {useStudio} from './Studio';
import { useState, useEffect, useRef } from 'react';
import { yogaPoses } from './yogaPoses';

const navigation = [
  { id: 'learn', label: '認識瑜珈' },
  { id: 'practice', label: '開始練習' },
  { id: 'journal', label: '我的紀錄' },
  { id: 'settings', label: '個人設定' },
];

const guestPreferences = { id: "guest", minutes: 15, voice: true, sound: true };

export default function App() {
  const lang=useLanguage();
  const [testing,test]=useState(null);
  const [page, change] = useState('home');

  const [user, setUser] = useState(null);
  const [guest, setGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locked, lock] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [previous, setPrevious] = useState('home');
  function setPage(next) {
    if (locked && next !== page && !confirm(tr('離開會中止練習或捨棄尚未儲存的內容，確定離開？'))) return;
    if (next !== page) {
      lock(false);
      setImmersive(false);
      setPrevious(page);
    }
    change(next);
  }
  useEffect(() => {
    api('/me').then(setUser).catch(e => { if(e.status !== 401) alert(tr(e.message)) }).finally(()=>setLoading(false));
  }, []);
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        {tr('跳到主要內容')}
      </a>
      <header className="site-header" hidden={immersive}>
        <button
        className="brand"
        onClick={() => setPage('home')}
        aria-label={tr('The Fool Yoga 首頁')}
      >
        <img
          className="brand-logo"
          src="/images/figma/f7c266013603841c.png"
          alt=""
          width="48"
          height="48"
        />

  <span className="brand-name">The Fool Yoga</span>
</button>

        <nav className="navigation" aria-label={tr('主要導覽')}>
          {navigation.map(item => (
            <button
              key={item.id}
              className={page === item.id ? 'nav-link active' : 'nav-link'}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => setPage(item.id)}
            >
              {tr(item.label)}
            </button>
          ))}
        <button className="button secondary language-toggle" onClick={switchLanguage}>{lang==='zh'?'EN':'繁中'}</button></nav>
      </header>

      <main id="main-content" className="page-content" tabIndex={-1}>
        {page === 'home' && (<><HomePage onNavigate={setPage} /><HomePoseSection onNavigate={setPage} /></>)}
        {page === 'learn' && <LearnPage onNavigate={setPage} />}
        {['practice', 'journal', 'settings'].includes(page) && (
          loading ? <p>{tr('確認登入狀態中…')}</p> :
          page === 'practice' && (user || guest) ?
            <PracticePage
              key={user?.id ?? 'guest'}
              user={user ?? { ...guestPreferences, nickname: tr('訪客') }}
              guest={!user}
              lock={lock}
              setImmersive={setImmersive}
              onSignIn={() => setGuest(false)}
              journal={() => { test(false); lock(false); change('journal'); }}
            /> :
          !user ? <Login
            key={page}
            back={() => setPage(previous)}
            onGuest={page === 'practice' ? () => setGuest(true) : undefined}
            done={next => { setGuest(false); test(null); setUser(next); }}
          /> :
          page === 'journal' ? <JournalPage key={user.id + '-' + testing} user={user} testing={testing} test={test} /> :
          <SettingsPage key={user.id} user={user} done={next => { test(null); setUser(next); }} />
        )}
      </main>

    </div>
  );
}

function HomePage({ onNavigate }) {
  const practiceSteps = [
    '調息',
    '放鬆',
    '伸展',
    '大調息',
  ];

  return (
    <section className="hero">

      {/* 首頁左側資訊 */}
      <div className="hero-content">

        <h1>
          {tr('在瑜珈墊上，')}
          <br />
          {tr('慢慢當個瑜人')}
        </h1>

        <p className="hero-description">
          {tr('挑一張喜歡的唱片，跟著語音練習 10～30 分鐘。')}
        </p>

        {/* 練習流程 */}
        <div className="hero-flow">
          {practiceSteps.map((step, index) => (
            <div className="hero-flow-item" key={step}>

              <span>{tr(step)}</span>

              {index < practiceSteps.length - 1 && (
                <span
                  className="hero-flow-line"
                  aria-hidden="true"
                />
              )}

            </div>
          ))}
        </div>

        {/* 首頁操作按鈕 */}
        <div className="hero-buttons">

          <button
            className="button primary hero-cta"
            onClick={() => onNavigate('practice')}
          >
            {tr('開始今天的練習')}
          </button>

          <div className="hero-secondary-buttons">

            <button
              className="button secondary"
              onClick={() => onNavigate('learn')}
            >
              {tr('認識瑜珈')}
            </button>

            <button
              className="button secondary"
              onClick={() => onNavigate('journal')}
            >
              {tr('我的紀錄')}
            </button>

          </div>

        </div>

      </div>

      {/* 首頁右側立體呼吸球 */}
      <div className="hero-breath">
        <BreathAnimation />
      </div>

    </section>
  );
}

import './features.css';
function HomePoseSection({ onNavigate }) {

  const lang = useLanguage();

  const featuredPoses = yogaPoses.filter(
    pose => pose.featured
  );

  if (featuredPoses.length === 0) {
    return null;
  }

  return (
    <section className="home-poses">

      {/* 標題區域 */}
      <div className="home-poses-header">

        <div>
          <h2>{tr('瑜珈基礎動作')}</h2>

          <p>
            {tr('從簡單的動作開始，慢慢熟悉自己的身體。')}
          </p>
        </div>

        <button
          className="text-button home-poses-more"
          onClick={() => onNavigate('learn')}
        >
          {tr('查看更多')} →
        </button>

      </div>

      {/* 動作圖片與文字 */}
      <div className="home-poses-grid">

        {featuredPoses.map(pose => {

          const content = pose[lang] || pose.zh;

          return (
            <article
              className="home-pose-card"
              key={pose.id}
            >

              <div className="home-pose-image">

                <img
                  src={pose.image}
                  alt={content.name}
                  loading="lazy"
                />

              </div>

              <div className="home-pose-content">

                <h3>{content.name}</h3>

                <p>{content.description}</p>

              </div>

            </article>
          );
        })}

      </div>

    </section>
  );
}

async function api(path,method='GET',data) {
  const res=await fetch('/api'+path,{method,cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),signal:AbortSignal.timeout(15000)}).catch(()=>{throw new Error(tr('網路連線失敗，請重試。'))});
  if(res.status===204)return;
  const body=await res.json().catch(()=>null);
  if(!res.ok || !body) throw Object.assign(new Error(typeof body?.detail==='string'?body.detail:
    res.status===422?tr('請確認欄位格式'):tr('無法連接服務，請確認後端已啟動')),{status:res.status});
  return body;
}

function Login({ done, back, onGuest }) {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = { username: form.get('username').trim(), password: form.get('password') };
    setBusy(true);
    setError('');
    try {
      if (signup) {
        await api('/register', 'POST', { ...credentials, email: form.get('email').trim() || null });
        setSignup(false);
      }
      done(await api('/login', 'POST', credentials));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="panel yoga auth" onSubmit={submit}>
    <h1>{tr(signup ? '建立帳號' : '歡迎回來')}</h1>
    <div className="auth-tabs">
      {[false, true].map(mode => <button type="button" key={String(mode)} aria-pressed={signup === mode}
        className={'button ' + (signup === mode ? 'primary' : 'secondary')} disabled={busy}
        onClick={() => { setSignup(mode); setError(''); }}>{tr(mode ? '註冊' : '登入')}</button>)}
    </div>
    <label>{tr(signup ? '帳號' : '帳號或 Email')}
      <input required name="username" minLength={3} maxLength={signup ? 40 : 254}
        pattern={signup ? '[A-Za-z0-9_]{3,40}' : undefined} autoComplete="username"
        autoCapitalize="none" spellCheck={false} placeholder={signup ? tr('3～40 個英數或底線') : undefined} />
    </label>
    {signup && <label>{tr('Email（選填）')}
      <input type="email" name="email" maxLength={254} autoComplete="email" />
    </label>}
    <label>{tr('密碼')}
      <input type="password" required name="password" minLength={8} maxLength={128}
        placeholder={tr('8～128 字')} autoComplete={signup ? 'new-password' : 'current-password'} />
    </label>
    {error && <p role="alert">{tr(error)}</p>}
    <button disabled={busy} className="button primary">{tr(busy ? '處理中…' : signup ? '註冊並登入' : '登入後返回原頁')}</button>
    {onGuest && <>
      <button type="button" disabled={busy} className="button secondary" onClick={onGuest}>{tr('以訪客身分練習')}</button>
      <p className="guest-hint">{tr('訪客練習不會打卡或儲存紀錄。')}</p>
    </>}
    <button type="button" disabled={busy} className="text-button" onClick={back}>← {tr('返回上一頁')}</button>
  </form>;
}

const guideLabels = { auto: '跟隨介面', zh: '繁體中文', en: 'English', off: '關閉語音' };

function SettingsPage({ user, done }) {
  const language = useLanguage();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const guideKey = 'guide-' + user.id;
  const guide = user.voice ? localStorage.getItem(guideKey) || 'auto' : 'off';
  const hasEmail = Object.hasOwn(user, 'email');
  function startEdit() {
    setForm({ nickname: user.nickname, email: user.email ?? '', language, guide, minutes: user.minutes, sound: user.sound });
    setError('');
    setSaved(false);
  }
  function change(key, value) {
    setForm(previous => ({ ...previous, [key]: value }));
  }
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = { nickname: form.nickname, minutes: form.minutes, voice: form.guide !== 'off', sound: form.sound };
      if (hasEmail) payload.email = form.email.trim() || null;
      const profile = await api('/me', 'PUT', payload);
      if (hasEmail && !Object.hasOwn(profile, 'email')) {
        throw new Error(tr('Email 儲存結果無法確認'));
      }
      if (payload.voice) localStorage.setItem(guideKey, form.guide);
      setLanguage(form.language);
      done(profile);
      setForm(null);
      setSaved(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (!confirm(tr('確定登出？'))) return;
    setBusy(true);
    setError('');
    try {
      await api('/logout', 'POST');
      done(null);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }
  const prefs = form ?? user;
  const soundLabel = tr(prefs.sound ? '開' : '關');
  const soundTitle = language === 'en' ? 'Breathing cues' : '呼吸節奏聲';
  return <section className="profile">
    <header>
      <small>The Fool Yoga</small>
      <h1>{tr(form ? '編輯個人資料' : '個人設定')}</h1>
    </header>
    <form className="panel yoga profile-panel" onSubmit={save}>
      <div className="profile-row"><span>{tr('帳號（唯讀）')}</span><span>{user.username}</span></div>
      <label className="profile-row">{tr('暱稱')}{form
        ? <input required maxLength={40} disabled={busy} value={form.nickname} onChange={event => change('nickname', event.target.value)} />
        : <span>{user.nickname}</span>}</label>
      <label className="profile-row">Email{form && hasEmail
        ? <input type="email" maxLength={254} disabled={busy} value={form.email} onChange={event => change('email', event.target.value)} />
        : <span>{hasEmail ? user.email || '—' : tr('後端尚未提供 Email')}</span>}</label>
      <label className="profile-row">{tr('介面語言')}{form
        ? <select disabled={busy} value={form.language} onChange={event => change('language', event.target.value)}><option value="zh">繁體中文</option><option value="en">English</option></select>
        : <span>{tr(guideLabels[language])}</span>}</label>
      <label className="profile-row">{tr('AI 引導語言')}{form
        ? <select disabled={busy} value={form.guide} onChange={event => change('guide', event.target.value)}>{Object.entries(guideLabels).map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}</select>
        : <span>{tr(guideLabels[guide])}</span>}</label>
      <details className="practice-prefs">
        <summary>
          <strong>{tr('練習偏好')}</strong>
          <span>{prefs.minutes} {tr('分鐘')} · {soundTitle} {soundLabel}</span>
        </summary>
        <div className="profile-row">
          <span id="prefs-duration">{tr('預設練習時間')}</span>
          {form ? <div className="prefs-options" role="group" aria-labelledby="prefs-duration">
            {[10, 15, 20, 30].map(minutes => <button key={minutes} type="button" disabled={busy}
              aria-pressed={prefs.minutes === minutes} onClick={() => change('minutes', minutes)}>
              {minutes} {tr('分鐘')}
            </button>)}
          </div> : <span>{prefs.minutes} {tr('分鐘')}</span>}
        </div>
        <div className="profile-row">
          <span id="prefs-sound">{soundTitle}</span>
          {form ? <button type="button" role="switch" aria-labelledby="prefs-sound"
            aria-checked={prefs.sound} className="prefs-switch" disabled={busy}
            onClick={() => change('sound', !prefs.sound)}>{soundLabel}</button>
            : <span>{soundLabel}</span>}
        </div>
      </details>
      {error && <p role="alert">{tr(error)}</p>}
      {saved && <p role="status">{tr('已儲存設定')}</p>}
      <div className="profile-actions">
        {form ? <>
          <button type="button" className="button secondary" disabled={busy} onClick={() => { setForm(null); setError(''); }}>{tr('取消')}</button>
          <button className="button primary" disabled={busy}>{tr('儲存變更')}</button>
        </> : <>
          <button type="button" className="button primary" disabled={busy} onClick={startEdit}>{tr('編輯資料')}</button>
          <button type="button" className="button secondary" disabled={busy} onClick={logout}>{tr('登出')}</button>
        </>}
      </div>
    </form>
  </section>;
}

const yogaStyles = [
  ['哈達瑜珈', '現代多數體位法瑜珈的總稱與基礎。課程節奏較為和緩，專注於單一動作的停留、正位（Alignment）以及基礎呼吸法（Pranayama）的配合，而非快速串聯。非常適合瑜珈初學者建立身體覺察、肌耐力與柔軟度，也能幫助現代人舒緩日常壓力。', '2b04cc4a01dca3e2.png'],
  ['流瑜珈', '強調「呼吸與動作同步」的動態流派，將不同體位法如行雲流水般串聯起來，每次課程的編排都富於變化。節奏流暢且具一定心肺強度，能有效提升肌耐力、核心穩定度與身體協調性，適合喜歡動感節奏、不喜歡一成不變的練習者。', '0b553c32141bed71.png'],
  ['陰瑜珈', '節奏極為靜態與被動的修復流派，幾乎所有動作皆為坐姿或躺姿，且每個動作會停留長達 3 至 5 分鐘。目標不在鍛鍊肌肉，而是深入伸展筋膜、韌帶與關節等深層結締組織，同時融合中醫經絡概念。適合長期緊繃、高壓族群或作為高強度運動後的深度放鬆。', '3d067357bb07abe5.png'],
  ['熱瑜珈', '在加熱至約 35°C–40°C 且維持一定濕度的教室中進行練習（傳統比克拉姆瑜珈包含固定的 26 個動作與 2 種呼吸法）。高溫能加速肌肉暖身、提升關節活動度並促進大量排汗排毒。適合喜歡爆汗快感、肌肉特別僵硬者，但練習時需格外留意補水與頭暈狀況。', '2fc9b9723b459c4b.png'],
];

function LearnPage({ onNavigate }) {

  // 取得目前網站的語言
  const lang = useLanguage();

  return (
    <section className="learn">

      {/* 頁面標題 */}

      <h1>{tr('認識瑜珈')}</h1>

      <p>
        {tr('姿勢、呼吸與專注，在舒適的幅度裡，感受自己。')}
      </p>


      {/* 第一區：瑜珈派系 */}

      <h2 className="learn-section-title">
        {tr('瑜珈派系')}
      </h2>

      <div className="learn-grid">

        {yogaStyles.map(([name, description, asset]) => (

          <article className="card" key={name}>

            <DesignImage file={asset} />

            <h3>{tr(name)}</h3>

            <p>{tr(description)}</p>

          </article>

        ))}

      </div>


      {/* 第二區：常見瑜珈動作 */}

      <h2 className="learn-section-title">
        {tr('常見瑜珈動作')}
      </h2>


      <div className="learn-pose-list">

        {/* 原本的肩膀提起／放下教學 */}

        <details className="panel pose-panel" open>

          <summary>
            {tr('肩膀提起／放下')}
          </summary>

          <div className="pose-content">

            <div className="pose-images">

              <DesignImage file="61668f81ac692e8e.png" />

              <DesignImage file="c92aa57599992db0.png" />

            </div>

            <div>

              <ol>

                {[
                  '坐穩，肩膀自然放鬆。',
                  '吸氣，輕輕提肩。',
                  '吐氣，慢慢放下。'
                ].map(step => (

                  <li key={step}>
                    {tr(step)}
                  </li>

                ))}

              </ol>

              <p className="care-note">
                {tr('自然呼吸，動作只做到舒適的幅度。感到疼痛或頭暈時請停下休息。')}
              </p>

            </div>

          </div>

        </details>


        {/* 從 yogaPoses.js 自動讀取所有動作 */}

        {yogaPoses.map(pose => {

          const content = pose[lang] || pose.zh;

          return (

            <details
              className="panel pose-panel"
              key={pose.id}
            >

              {/* 動作名稱 */}

              <summary>
                {content.name}
              </summary>

              <div className="pose-content">

                {/* 動作圖片 */}

                <div className="learn-pose-image">

                  <img
                    src={pose.image}
                    alt={content.name}
                    loading="lazy"
                  />

                </div>


                {/* 動作簡介 */}

                <div className="learn-pose-description">

                  <p>
                    {content.description}
                  </p>

                  <p className="care-note">
                    {tr('自然呼吸，動作只做到舒適的幅度。感到疼痛或頭暈時請停下休息。')}
                  </p>

                </div>

              </div>

            </details>

          );

        })}

      </div>


      {/* 頁面下方開始練習按鈕 */}

      <button
        className="button primary learn-start"
        onClick={() => onNavigate('practice')}
      >
        {tr('開始練習')}
      </button>

    </section>
  );
}

function DesignImage({ file, className }) {
  return <img src={'/images/figma/' + file} alt="" className={className} />;
}

const moves=[
  ['坐姿調息','找個舒服的坐姿，放鬆下巴，感受呼吸。'],
  ['肩膀放鬆','輕輕提肩，再慢慢放下。'],
  ['坐姿側伸展','右手舉高，身體微向左傾，回正後換邊。'],
  ['坐姿轉身','坐穩，輕輕轉向右側，回正後換邊。'],
  ['仰躺休息','慢慢躺下，手掌朝上，讓呼吸回到自然節奏。']
];
const pad=n=>String(n).padStart(2,'0');
const day=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const clock=s=>pad(Math.floor(s/60))+':'+pad(s%60);
const stages=['調息','放鬆','伸展','大調息'];
function phase(minutes,t,plan){
  const total=minutes*60;
  const ends=[.15,.35,.85,1].map(x=>Math.round(x*total));
  const i=ends.findIndex(end=>end>t);
  const offset=t-(ends[i-1]||0);
  const beat=[5,4,3,6][i];
  const slot=Math.floor(offset/30);
  const pose=i===2?plan[slot]:null;
  const move=pose?.voice ?? (i===3?4:i);
  return {i,beat,move,pose,slot,remaining:30-offset%30,left:ends[i]-t,inhale:Math.floor(offset/beat)%2===0,
    key:i+'-'+Math.floor(offset/beat),progress:(offset%beat)/beat};
}

// A short filtered noise swell follows each inhale and exhale.
function breathe(ctx,seconds,up){
  const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
  const samples=b.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  const now=ctx.currentTime;
  src.buffer=b;
  filter.frequency.value=up?400:1050;
  filter.frequency.linearRampToValueAtTime(up?1050:400,now+seconds);
  gain.gain.value=0;
  gain.gain.linearRampToValueAtTime(.14,now+seconds*.45);
  gain.gain.linearRampToValueAtTime(0,now+seconds);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  return src;
}
function PracticePage({ user, guest, lock, journal, setImmersive, onSignIn }){
  const [minutes,setMinutes]=useState(user.minutes);
  const [mode,setMode]=useState('ready');
  const [t,tick]=useState(0);
  const [entry,setEntry]=useState(null);
  const [breathEnabled, setBreathEnabled] = useState(user.sound ?? true);
  const studio=useStudio(mode,user);
  const audio=useRef(null), elapsed=useRef(0), lastMove=useRef(-1);
  const total=minutes*60;
  const [plan,arrange]=useState(()=>makePlan(user.minutes));
  const [camera,enable]=useState(false);
  const [demo,pick]=useState(null);
  const en=useLanguage()==='en';
  const msg=(zh,eng)=>en?eng:zh;
  const name=pose=>en?pose.en:pose.zh;
  const p=phase(minutes,Math.min(t,total-.01),plan);
  const target=mode==='demo'?demo:p.pose;
  const canDetect=supported.includes(target);
  const cameraOption=<div className="breath-setting">
    <div><strong id="camera-label">{msg('鏡頭辨識 · 測試版','Camera recognition · Beta')}</strong>
      <p id="camera-info">{supported.map(name).join(en?', ':'、')}</p>
      <p>{msg('只在以上動作啟用。每約 1.5 秒送一張鏡頭畫面到網站伺服器分類，不錄音。僅辨識動作名稱，不評分。','Only for these poses. Sends a frame to the site server about every 1.5 seconds. No audio or form scoring.')}</p>
    </div>
    <button type="button" role="switch" className="breath-switch" aria-labelledby="camera-label" aria-describedby="camera-info" aria-checked={camera} onClick={()=>enable(!camera)}><span className="breath-switch-thumb"/></button>
  </div>;
  const poseImage=target?.image?<img src={'/images/yoga/'+target.image+'.png'} alt={name(target)}/>:null;
  function tryPose(pose){
    studio.start();pick(pose);setMode('demo');
  }
  useEffect(()=>{if(mode==='demo')studio.speak(demo.voice,true)},[mode,demo]);

  function start(){
    studio.start();
    if (breathEnabled && window.AudioContext) {
      try{audio.current??=new AudioContext();audio.current.resume().catch(()=>alert(tr('背景音無法播放')))}catch{alert(tr('背景音無法播放'))}
    }
    lock(true);setImmersive(true);setMode('running');
  }
  useEffect(()=>()=>{audio.current?.close()},[]);
  useEffect(()=>{
    if(mode!=='running')return;
    const base=Date.now()-elapsed.current*1000;
    function pause(){if(document.hidden)setMode('paused')}
    document.addEventListener('visibilitychange',pause);
    const id=setInterval(()=>{
      elapsed.current=Math.min(total,(Date.now()-base)/1000);
      tick(elapsed.current);
      if(elapsed.current>=total){
        clearInterval(id);
        if (guest) {
          lock(false);
        } else {
          const key = crypto.getRandomValues(new Uint8Array(16));
          setEntry({
            entry_key: Array.from(key, byte => byte.toString(16).padStart(2, '0')).join(''),
            duration_minutes: minutes,
            practiced_on: day(new Date()),
          });
        }
        setImmersive(false);
        setMode('finished');
      }
    },100);
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',pause)};
  },[mode,total,guest,lock,minutes,setImmersive]);
  useEffect(() => {
    if (mode !== 'running') return;
    const seconds = Math.min(p.left, p.beat * (1 - p.progress));
    const source = breathEnabled && audio.current ? breathe(audio.current, seconds, p.inhale) : null;
    const changed = lastMove.current !== p.move;
    if (changed) studio.speak(p.move, true);
    else if (breathEnabled) studio.speak(p.inhale ? 5 : 6, false);
    lastMove.current = p.move;
    return () => source?.stop();
  }, [mode, p.key, breathEnabled]);
  function resetPractice() {
    elapsed.current = 0;
    arrange(makePlan(minutes));
    lastMove.current = -1;
    tick(0);
    setMode('ready');
    setImmersive(false);
    lock(false);
  }
  function end() {
    if (confirm(tr('結束這次練習？未完成不會打卡。'))) resetPractice();
  }
  if (mode === 'finished') return <section className="check-in">
    <h1>{tr('完成了，今天練習')} {minutes} {tr('分鐘')}</h1>
    <DesignImage file="9607be55c3caf82c.svg" className="completion-mark" />
    {guest ? <>
      <p className="guest-hint">{tr('訪客練習不會打卡或儲存紀錄。')}</p>
      <div className="guest-actions">
        <button className="button primary" onClick={resetPractice}>{tr('再練一次')}</button>
        <button className="button secondary" onClick={onSignIn}>{tr('登入或註冊')}</button>
      </div>
    </> : <NoteForm row={entry} done={journal} />}
  </section>;

  if(camera && canDetect && (mode==='running'||mode==='demo')) {
    return <PoseCamera target={target} en={en} close={()=>enable(false)}
      timer={mode==='running'?clock(Math.ceil(p.remaining)):null}>
      {mode==='demo' ? <>
        <select aria-label={msg('選擇動作','Choose a pose')} value={demo.voice}
          onChange={e=>pick(poses.find(x=>x.voice===Number(e.target.value)))}>
          {poses.map(x=><option key={x.voice} value={x.voice}>{name(x)}{supported.includes(x)?' · ML':''}</option>)}
        </select>
        <button className="button primary" onClick={()=>studio.speak(demo.voice,true)}>{msg('重播引導','Replay cue')}</button>
        <button className="button secondary" onClick={()=>setMode('ready')}>{msg('返回課表','Back to plan')}</button>
      </> : <>
        <button className="button primary" onClick={()=>setMode('paused')}>{tr('暫停')}</button>
        <button className="button secondary" onClick={end}>{tr('提前結束')}</button>
      </>}
    </PoseCamera>;
  }
  if(mode==='demo')return <section className="pose-test">
    <header><h1>{msg('試做動作','Pose preview')}</h1><button className="button secondary" onClick={()=>setMode('ready')}>{msg('返回課表','Back to plan')}</button></header>
    <p>{msg('不計時、不打卡。可直接切換動作。','Untimed. No check-in. Switch poses anytime.')}</p>
    <div className="session-layout">
      <div className="panel pose-picker">
        <label>{msg('選擇動作','Choose a pose')}
          <select value={demo.voice} onChange={e=>pick(poses.find(x=>x.voice===Number(e.target.value)))}>
            {poses.map(x=><option key={x.voice} value={x.voice}>{name(x)}{supported.includes(x)?' · ML':''}</option>)}
          </select>
        </label>
        <div className="session-cue"><div><h2>{name(demo)}</h2><p>{en?demo.instruction:demo.hint}</p></div>{poseImage}</div>
        <button className="button secondary" onClick={()=>studio.speak(demo.voice,true)}>{msg('重播引導','Replay cue')}</button>
        {studio.error && <p role="alert">{tr(studio.error)}</p>}
      </div>
      <div>{cameraOption}<p>{canDetect?msg('開啟鏡頭即可測試辨識。','Enable the camera to test.'):msg('此動作尚未訓練，鏡頭保持關閉。','Not trained. Camera inactive.')}</p></div>
    </div>
  </section>;
  if (mode === 'ready') return <section className="prepare">
    <div className="prepare-options">
      <h1>{user.nickname}{tr('，開始當個瑜人吧')}</h1>
      <p>{tr('慢慢來，從一口呼吸開始')}</p>
      <strong>{tr('練習時間')}</strong>
      <div className="duration-options">{[10, 15, 20, 30].map(n =>
        <button key={n} className={'duration ' + (minutes === n ? 'selected' : '')} aria-pressed={minutes === n} onClick={() => {if(n!==minutes){setMinutes(n);arrange(makePlan(n))}}}>{n} {tr('分鐘')}</button>)}
      </div>
      <p>{stages.map((name, i) => tr(name) + ' ' + clock(Math.round(total * [.15, .2, .5, .15][i]))).join(' · ')}</p>
      {studio.voicePanel}
      <div className="breath-setting">
        <div>
          <strong id="breath-setting-label">{tr('節奏呼吸聲')}</strong>
          <p id="breath-setting-description">{tr(breathEnabled ? '開啟呼吸音效與吸吐語音提示' : '關閉呼吸音效與吸吐提示，僅保留動作引導')}</p>
        </div>
        <button type="button" role="switch" aria-checked={breathEnabled} aria-labelledby="breath-setting-label"
          aria-describedby="breath-setting-description" className="breath-switch" onClick={() => setBreathEnabled(enabled => !enabled)}>
          <span className="breath-switch-thumb" aria-hidden="true" />
        </button>
      </div>
      {cameraOption}
      <div className="stretch-tools">
        <button className="button secondary" onClick={()=>arrange(makePlan(minutes))}>{msg('換一組','Shuffle')}</button>
        <button className="button secondary" onClick={()=>tryPose(plan[0])}>{msg('試做動作 · 不打卡','Try poses · No check-in')}</button>
      </div>
      <details className="stretch-plan">
        <summary>{msg('本次伸展課表','Stretch plan')} · {plan.length} × 30 {msg('秒','sec')}</summary>
        <p>{msg('點動作直接試做。ML 表示可辨識。可自行休息，不必勉強跟上。','Tap a pose to preview. ML indicates camera support. Rest as needed.')}</p>
        <ol>{plan.map((x,i)=><li key={i}><button onClick={()=>tryPose(x)}>{name(x)}{supported.includes(x)&&<small>ML</small>}</button></li>)}</ol>
      </details>
      {studio.error && <p role="alert">{tr(studio.error)}</p>}
      <button className="button primary prepare-start" onClick={start}>{tr('開始練習')}</button>
    </div>
    {studio.panel}
  </section>;

  const cue = p.pose ? [name(p.pose), en?p.pose.instruction:p.pose.hint] : moves[p.move];
  return <section className="practice-session">
    <header><strong>{tr(stages[p.i])}</strong><button className="button secondary" onClick={end}>{tr('提前結束')}</button></header>
    <div className="session-layout">
      <BreathAnimation phase={p} elapsed={t} paused={mode === 'paused'}
        label={tr(mode === 'paused' ? '已暫停' : p.inhale ? '吸氣' : '吐氣')} />
      <div className="session-copy">
        <div className="session-cue">
          <div><h1>{tr(cue[0])}</h1><p>{tr(cue[1])}</p></div>
          {poseImage}
        </div>
        {p.pose && <p className="pose-next">{p.slot+1} / {plan.length} · {clock(Math.ceil(p.remaining))} · {msg('接下來','Next')} {plan[p.slot+1]?name(plan[p.slot+1]):tr(stages[3])}</p>}
        <div className="session-times">
          <div>{tr('本段剩餘')} <strong>{clock(Math.ceil(p.left))}</strong></div>
          <div>{tr('全程剩餘')} <strong>{clock(Math.ceil(total - t))}</strong></div>
        </div>
      </div>
    </div>
    <progress max={total} value={t} aria-label={tr('練習進度')} />
    <ol className="session-stages">{stages.map((name, i) => <li key={name} aria-current={p.i === i ? 'step' : undefined}>{tr(name)}</li>)}</ol>
    <button className="button primary session-pause" onClick={mode === 'paused' ? start : () => setMode('paused')}>{tr(mode === 'paused' ? '繼續' : '暫停')}</button>
  </section>;
}

function NoteForm({ row, done }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mood, setMood] = useState(row.mood || '');
  const [note, setNote] = useState(row.note || '');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (row.id) await api('/practices/' + row.id, 'PATCH', { mood, note });
      else await api('/practices', 'POST', { ...row, mood, note });
      done();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="yoga note-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>{tr('現在的心情（可不選）')}</legend>
      <div className="moods">{['平靜', '開心', '有精神', '疲倦', '緊繃'].map(value =>
        <button type="button" key={value} aria-pressed={mood === value}
          className={'button ' + (mood === value ? 'primary' : 'secondary')}
          onClick={() => setMood(mood === value ? '' : value)}>{tr(value)}</button>)}</div>
    </fieldset>
    <label>{tr('小記（選填）')}<textarea rows={4} maxLength={300} value={note} disabled={busy}
      onChange={event => setNote(event.target.value)} name="note" /></label>
    <small className="note-count">{note.length} / 300</small>
    {error && <p role="alert">{tr(error)}</p>}
    <button disabled={busy} className="button primary">{tr(busy ? '處理中…' : row.id ? '更新小記' : '儲存並打卡')}</button>
  </form>;
}

function JournalPage({user,testing,test}){
  const [allRows,set]=useState(null),[date,select]=useState(null),[error,fail]=useState('');
  const en = useLanguage() === 'en';
  const [testCount,count]=useState(0);
  const sequence=useRef(0);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [mutationError, setMutationError] = useState('');
  async function load(){
    const id=++sequence.current;
    try{
      const [profile,normal,samples]=await Promise.all([
        api('/me'),api('/practices'),api('/practices?testing=true')
      ]);
      if(id!==sequence.current)return;
      if(profile.id!==user.id){location.reload();return}
      if (testing === null) {
        test(normal.length === 0 && samples.length > 0);
        return;
      }
      const records=testing?samples:normal;
      count(samples.length);
      set(records);
      select(previous=>previous||records[0]?.practiced_on||day(new Date()));
      fail('');
    }catch(e){
      if(id!==sequence.current)return;
      if(e.status===401){location.reload();return}
      fail(e.message);
    }
  }
  useEffect(()=>{
    load();
    window.addEventListener('focus',load);
    window.addEventListener('online',load);
    return ()=>{sequence.current++;window.removeEventListener('focus',load);window.removeEventListener('online',load)};
  },[]);
  if(!date && !error)return <p>{tr('讀取中…')}</p>;
  if(error)return <button className="button" onClick={load}>{tr(error)}{tr('，重新讀取')}</button>;
  const [y,m]=date.split('-').map(Number);
  function shift(delta){select(day(new Date(y,m-1+delta,1)))}
  const rows=allRows?.filter(r=>Boolean(r.is_test)===testing);
  if(!rows)return <p>{tr('讀取中…')}</p>;
  const days=new Set(rows.map(r=>r.practiced_on));
  const list=rows.filter(r=>r.practiced_on===date);
  async function remove(record) {
    if (!confirm(tr('刪除這筆練習？'))) return;
    setDeleting(record.id);
    setMutationError('');
    try {
      await api('/practices/' + record.id, 'DELETE');
      await load();
    } catch (failure) {
      setMutationError(failure.message);
    } finally {
      setDeleting(null);
    }
  }
  return <section className="journal">
    <header className="journal-heading">
      <div>
        <small>The Fool Yoga</small>
        <h1>{en ? 'Practice journal' : '練習手記'} <span>／ {user.nickname}</span></h1>
      </div>
      <div className="journal-tools">
        {(testing || testCount > 0) && <div className="journal-modes">
          <button aria-pressed={!testing} onClick={() => test(false)}>{en ? 'Personal' : '正式紀錄'}</button>
          <button aria-pressed={testing} onClick={() => test(true)}>{en ? 'Demo' : '測試月曆'} · {testCount}</button>
        </div>}
        <button className="text-button" onClick={load}>↻ {tr('重新同步')}</button>
      </div>
    </header>
    <div className="journal-summary">
      <dl>
        <div><dt>{en ? 'Days' : '練習天數'}</dt><dd>{days.size}</dd></div>
        <div><dt>{en ? 'Sessions' : '練習次數'}</dt><dd>{rows.length}</dd></div>
        <div><dt>{en ? 'Minutes' : '累積分鐘'}</dt><dd>{rows.reduce((sum, row) => sum + row.duration_minutes, 0)}</dd></div>
      </dl>
      <div>
        {testing && <div>{tr('測試月曆（不計入正式統計）')}</div>}
        {rows.length > 0 && <button className="text-button" onClick={() => select(rows[0].practiced_on)}>{tr('最近儲存的練習')} · {rows[0].practiced_on}</button>}
      </div>
    </div>
    {mutationError && <p role="alert">{tr(mutationError)}</p>}
    <div className="journal-layout">
      <div className="panel calendar-panel">
        <div className="months">
          <button className="text-button" aria-label={tr('上個月')} onClick={() => shift(-1)}>‹</button>
          <strong>{new Intl.DateTimeFormat(document.documentElement.lang, { year: 'numeric', month: 'long' }).format(new Date(y, m - 1, 1))}</strong>
          <button className="text-button" aria-label={tr('下個月')} onClick={() => shift(1)}>›</button>
        </div>
        <div className="calendar">
          {(document.documentElement.lang === 'en' ? ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] : [...'日一二三四五六']).map(value => <span key={value}>{value}</span>)}
          {Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
            const calendarDate = new Date(y, m - 1, i + 1);
            const key = day(calendarDate);
            return <button key={key} style={{ gridColumnStart: i === 0 ? calendarDate.getDay() + 1 : undefined }}
              aria-pressed={key === date} aria-label={key + (days.has(key) ? ' ' + tr('已打卡') : '')} onClick={() => { select(key); setEditing(null); }}>
              {i + 1}{days.has(key) && <span className="day-mark"><b aria-hidden="true">瑜</b></span>}
            </button>;
          })}
        </div>
      </div>
      <div className="panel journal-entries">
        <small>{en ? 'Daily notes' : '心情小記'}</small>
        <h2>{new Intl.DateTimeFormat(document.documentElement.lang, {month:'long',day:'numeric',weekday:'short'}).format(new Date(y,m-1,Number(date.slice(-2))))}{date === day(new Date()) && ' · ' + tr('今天')}</h2>
        {!list.length && <p>{tr('這一天沒有練習紀錄。')}</p>}
        {list.map(record => <article key={record.id}>
          <h3>{new Intl.DateTimeFormat(document.documentElement.lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(record.created_at))} · {record.duration_minutes} {tr('分鐘')}{record.mood && ' · ' + tr(record.mood)}</h3>
          {record.note && <p className="record-note">{record.note}</p>}
          <div className="record-actions">
            <button className="button secondary" disabled={deleting !== null} onClick={() => setEditing(editing === record.id ? null : record.id)}>{tr(editing === record.id ? '取消' : '編輯')}</button>
            <button className="button secondary" disabled={deleting !== null || editing === record.id} onClick={() => remove(record)}>{tr('刪除')}</button>
          </div>
          {editing === record.id && <NoteForm row={record} done={() => { setEditing(null); load(); }} />}
        </article>)}
      </div>
    </div>
  </section>;
}
