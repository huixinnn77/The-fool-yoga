import { practiceSettings as settings } from "./practiceSettings.js";
// Broad 2D shape checks, not alignment scoring or calibrated unknown detection.
export const RECOGNITION_RULES = {minScore: settings.recognitionScore, samples: settings.stableSamples, maxGapMs: 5000};
function angle(a,b,c) {
  const u=[a.x-b.x,a.y-b.y], v=[c.x-b.x,c.y-b.y];
  const length=Math.hypot(...u)*Math.hypot(...v);
  if(length < 1e-8) return null;
  return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/length)))*180/Math.PI;
}
export function visibleSide(points, ids) {
  return ids.every(i=>{const p=points?.[i];return p && Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&p.visibility>=settings.visibility;});
}
export function hasVisibleSide(points) {return visibleSide(points,[11,23,25,27]) || visibleSide(points,[12,24,26,28]);}
export function checkCandidate(ranking, points, width, height) {
  const top=ranking?.[0];
  if(!top || !Number.isFinite(top.score) || top.score<=RECOGNITION_RULES.minScore || top.score>1) return {eligible:false,reason:"分類分數不足，暫不確認"};
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0) return {eligible:false,reason:"影像尺寸無效"};
  if(top.label === "Adho Mukha Svanasana") {
    const sides=[[11,23,27],[12,24,28]].filter(ids=>visibleSide(points,ids));
    if(!sides.length) return {eligible:false,reason:"下犬式請讓同一側肩、髖與腳踝入鏡，建議側面拍攝"};
    const shape=sides.some(ids=>{
      const [a,b,c]=ids.map(i=>({x:points[i].x*width,y:points[i].y*height}));
      const torso=Math.hypot(a.x-b.x,a.y-b.y), bend=angle(a,b,c);
      return torso>1 && bend!==null && bend<135 && b.y+torso*.15<a.y && b.y+torso*.15<c.y;
    });
    return {eligible:shape,reason:shape ? "等待連續穩定判讀" : "下犬式輪廓尚未確認，請確認側面拍攝方向"};
  }
  const left=visibleSide(points,[11,23,25,27]),right=visibleSide(points,[12,24,26,28]);
  const bilateral=["Vrksasana","Virabhadrasana Two"].includes(top.label);
  if(!(left||right) || (bilateral && !(left&&right))) return {eligible:false,reason:bilateral ? "請稍微轉向鏡頭，讓兩腿清楚可見" : "請讓靠近鏡頭的一側肩、髖、膝與腳踝入鏡"};
  // Use only the observed side for side-view poses. Never infer hidden joints.
  if(!bilateral) {
    points=points.map(p=>({...p}));
    const from=left ? [11,23,25,27] : [12,24,26,28];
    const to=left ? [12,24,26,28] : [11,23,25,27];
    to.forEach((id,i)=>{points[id]={...points[from[i]]};});
  }
  const p=points.map(p=>({...p,x:p.x*width,y:p.y*height}));
  const hip=[angle(p[11],p[23],p[25]),angle(p[12],p[24],p[26])];
  const knee=[angle(p[23],p[25],p[27]),angle(p[24],p[26],p[28])];
  if([...hip,...knee].some(v=>v===null)) return {eligible:false,reason:"骨架角度不清楚，請調整拍攝方向"};
  const shoulderY=(p[11].y+p[12].y)/2, hipY=(p[23].y+p[24].y)/2;
  const ankleY=(p[27].y+p[28].y)/2;
  const torso=Math.hypot((p[11].x+p[12].x-p[23].x-p[24].x)/2,shoulderY-hipY);
  // Upright views must show shoulders above hips. Down dog needs raised hips.
  const upright=hipY-shoulderY>torso*.35;
  let shape=false;
  switch(top.label) {
    case "Adho Mukha Svanasana": shape=hipY+torso*.15<shoulderY && hipY+torso*.15<ankleY && Math.min(...hip)<135; break;
    case "Vrksasana": shape=upright && Math.min(...knee)<145 && Math.max(...knee)>155 && Math.abs(knee[0]-knee[1])>25; break;
    case "Phalakasana": shape=Math.min(...hip)>145 && Math.min(...knee)>145 && Math.abs(shoulderY-hipY)<torso*.85; break;
    case "Virabhadrasana Two": shape=upright && Math.min(...knee)<150 && Math.max(...knee)>150 && Math.abs(knee[0]-knee[1])>20; break;
    case "Utkatasana": shape=upright && Math.max(...knee)<160 && Math.max(...hip)<165; break;
    default: return {eligible:false,reason:"目前不支援此動作"};
  }
  return {eligible:shape,reason:shape ? "等待連續穩定判讀" : "骨架與候選姿勢不一致，暫不確認"};
}
export function advanceRecognition(previous, candidate, eligible, now) {
  if(!eligible) return {label:null,count:0,at:now,confirmed:false};
  const same=previous?.label===candidate.label && now>=previous.at && now-previous.at<=RECOGNITION_RULES.maxGapMs;
  const count=same ? previous.count+1 : 1;
  return {label:candidate.label,count,at:now,confirmed:count>=RECOGNITION_RULES.samples};
}
