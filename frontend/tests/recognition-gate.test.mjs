import test from 'node:test';
import assert from 'node:assert/strict';
import {checkCandidate,advanceRecognition} from '../src/recognitionGate.js';
const rank=(label,score=.99)=>[{label,score}];
function points(coords){const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));for(const [i,x,y] of coords)p[i]={x,y,visibility:1};return p;}
const standing=points([[11,.4,.2],[12,.6,.2],[23,.4,.45],[24,.6,.45],[25,.4,.65],[26,.6,.65],[27,.4,.9],[28,.6,.9]]);
const lying=points([[11,.15,.6],[12,.15,.65],[23,.4,.6],[24,.4,.65],[25,.65,.6],[26,.65,.65],[27,.9,.6],[28,.9,.65]]);
const dog=points([[11,.25,.5],[12,.28,.5],[23,.5,.2],[24,.53,.2],[25,.65,.5],[26,.68,.5],[27,.8,.8],[28,.83,.8]]);
const tree=points([[11,.4,.2],[12,.6,.2],[23,.4,.45],[24,.6,.45],[25,.4,.65],[26,.85,.6],[27,.4,.9],[28,.5,.65]]);
test('99% tree prediction is rejected for straight standing legs',()=>assert.equal(checkCandidate(rank('Vrksasana'),standing,640,480).eligible,false));
test('99% down dog prediction is rejected for lying flat',()=>assert.equal(checkCandidate(rank('Adho Mukha Svanasana'),lying,640,480).eligible,false));
test('coarse down dog and tree shapes can pass',()=>{assert.equal(checkCandidate(rank('Adho Mukha Svanasana'),dog,640,480).eligible,true);assert.equal(checkCandidate(rank('Vrksasana'),tree,640,480).eligible,true);});
test('low score and occlusion reject even plausible shapes',()=>{assert.equal(checkCandidate(rank('Vrksasana',.9),tree,640,480).eligible,false);const p=structuredClone(tree);p[25].visibility=.1;assert.equal(checkCandidate(rank('Vrksasana'),p,640,480).eligible,false);});
test('invalid dimensions and missing points fail closed',()=>{assert.equal(checkCandidate(rank('Vrksasana'),tree,0,480).eligible,false);assert.equal(checkCandidate(rank('Vrksasana'),[],640,480).eligible,false);});
test('three eligible results needed; rejection immediately clears confirmation',()=>{let s=null;for(let i=0;i<3;i++){s=advanceRecognition(s,{label:'tree'},true,i*1500);assert.equal(s.confirmed,i===2);}s=advanceRecognition(s,{label:'tree'},false,4500);assert.equal(s.confirmed,false);assert.equal(s.count,0);});
test('label changes and long gaps restart confirmation',()=>{let s={label:'tree',count:3,at:0};assert.equal(advanceRecognition(s,{label:'plank'},true,100).count,1);assert.equal(advanceRecognition(s,{label:'tree'},true,6000).count,1);});
