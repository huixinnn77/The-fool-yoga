import poses from './stretchData.json' with {type:'json'};
export {poses};
export const supported = poses.filter(p=>p.recognizable);
export function makePlan(minutes) {
  // Each minute of class supplies one 30-second stretch slot.
  const pool = poses.filter(p => p.group !== 'end');
  const shuffle = list => {
    const copy = [...list];
    for (let i=copy.length-1; i>0; i--) {
      const j=Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return copy;
  };
  const take = (group,n) => shuffle(pool.filter(p=>p.group===group)).slice(0,n);
  const chosen = [...supported, ...take('rest',1), ...take('sit',2)];
  const extra = shuffle(pool.filter(p=>!chosen.includes(p)));
  chosen.push(...extra.slice(0,minutes-1-chosen.length));
  if (minutes===30) chosen.push(...take('stand',2),...take('floor',2),...take('sit',1));
  const result=[];
  for (const group of ['stand','floor','sit','rest','end']) {
    const items=shuffle([...chosen,poses.find(p=>p.group==='end')].filter(p=>p.group===group));
    const unique=shuffle([...new Set(items)]);
    const repeats=unique.filter(p=>items.indexOf(p)!==items.lastIndexOf(p));
    if(repeats[0]===unique.at(-1)) unique.reverse();
    result.push(...unique,...repeats);
  }
  return result;
}
