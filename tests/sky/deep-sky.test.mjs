import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deepSkyScene,deepSkyCatalog,deepSkyView} from '../../src/domain/sky/deep-sky.ts';
import {initialPlan,fieldOfView} from '../../src/domain/core/plan.ts';
import {skyPointView} from '../../src/domain/sky/starfield.ts';
import {direction} from '../../src/domain/core/ephemeris.ts';
import {searchTargets} from '../../src/domain/sky/target-search.ts';
const fixture=JSON.parse(readFileSync(new URL('../fixtures/deep-sky-reference.json',import.meta.url),'utf8'));
const metadata=JSON.parse(readFileSync(new URL('../../src/data/deep-sky.json',import.meta.url),'utf8'));
const plan={...initialPlan,instant:'2026-11-08T16:00:00Z',refraction:'none',focalLength:200,layers:{...initialPlan.layers,deepSky:true}};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((sum,x,i)=>sum+x*b[i],0))))*180/Math.PI;

test('深空子集保留固定来源、缺失位置角与数据许可，范围包住天体本身',()=>{
  assert.equal(deepSkyCatalog.length,15);assert.equal(new Set(deepSkyCatalog.map(p=>p.id)).size,15);
  assert.equal(metadata.commit,'be3cd6c5498806a2fbb2f7e0452ef802dbb02be0');assert.equal(metadata.license,'CC-BY-SA-4.0');
  assert.ok(metadata.inputs.every(source=>/^[0-9a-f]{64}$/.test(source.sha256)));
  const andromeda=deepSkyCatalog.find(p=>p.catalogId==='NGC0224');assert.equal(andromeda.majorArcmin,177.83);assert.equal(andromeda.positionAngle,35);
  assert.equal(deepSkyCatalog.find(p=>p.catalogId==='NGC7000').positionAngle,null);
  for(const object of deepSkyCatalog){
    assert.ok(object.majorArcmin>=object.minorArcmin);
    const [x0,y0,x1,y1]=object.bounds;assert.ok(x0<0&&y0<0&&x1>0&&y1>0,object.id);
    // Faint outskirts reach beyond the catalogue's axes, so the extent is never smaller than the short one.
    const short=object.minorArcmin/60*Math.PI/180;
    for(const side of [x1-x0,y1-y0])assert.ok(side>=short&&side<0.5,`${object.id}: ${side/short}`);
  }
});

test('深空中心对照独立 ERFA：南北半球、日期变更线、2000/2099，方向差小于 0.02°',()=>{
  let maximum=0;
  for(const ref of fixture.records){const point=deepSkyScene({...plan,...ref}).objects.find(p=>p.id===ref.id);const error=angle(point.direction,direction(ref.azimuth,ref.elevation));maximum=Math.max(maximum,error);assert.ok(error<0.02,`${ref.id}: ${error}°`);}
  console.info(`ERFA ${fixture.records.length} deep-sky directions: max ${maximum.toFixed(6)}°`);
});

test('深空边缘有界且接受折射，相机响应/焦距/时区不重算',()=>{
  const scene=deepSkyScene(plan);
  for(const object of scene.objects){
    assert.ok(object.boundary.length>=16&&object.boundary.length<=4*128);
    assert.ok(object.boundary.every(ray=>Math.abs(Math.hypot(...ray)-1)<1e-9));
    const reach=Math.max(...object.boundary.map(ray=>angle(ray,object.direction))),[x0,y0,x1,y1]=object.entry.bounds;
    const corner=Math.max(...[x0,x1].flatMap(x=>[y0,y1].map(y=>Math.atan(Math.hypot(x,y)))))*180/Math.PI;
    assert.ok(Math.abs(reach-corner)<1e-3,`${object.id}: ${reach} vs ${corner}`);
  }
  for(const cameraResponse of ['stock','ha-modified'])assert.equal(deepSkyScene({...plan,cameraResponse,focalLength:1000,orientation:'portrait',timeZone:'UTC'}),scene);
  assert.notEqual(deepSkyScene({...plan,refraction:'standard'}),scene);
});

test('扩展星云中心在框外时仍能部分入画，长焦不把角尺寸钉死在屏幕像素',()=>{
  const point=deepSkyScene(plan).objects.find(p=>p.entry.catalogId==='NGC1976');
  const aimed={...plan,focalLength:1000,azimuth:point.azimuth+2,pitch:point.elevation};
  assert.equal(skyPointView(aimed,point).state,'视场外');assert.equal(deepSkyView(aimed,point).state,'画面内');assert.equal(deepSkyView(aimed,point).partialFrame,true);
  assert.ok(fieldOfView({...plan,focalLength:1000}).horizontal<fieldOfView(plan).horizontal);
  const hidden={...plan,azimuth:(point.azimuth+180)%360,pitch:-point.elevation};assert.equal(deepSkyView(hidden,point).state,'视场外');
});

test('深空搜索支持中文、目录和英文名，响应选择不改变目标位置',()=>{
  for(const [query,id] of [['M31','dso-ngc0224'],['M 42','dso-ngc1976'],['昴星团','dso-mel022'],['California Nebula','dso-ngc1499'],['IC1805','dso-ic1805'],['M20','dso-ngc6514'],['M33','dso-ngc0598'],['玫瑰','dso-ngc2237'],['B33','dso-ic0434'],['马头星云','dso-ic0434']]){
    const target=searchTargets(plan,query)[0];assert.equal(target.id,id);assert.equal(target.layer,'deepSky');assert.ok(target.deep);
    assert.deepEqual(target.direction,searchTargets({...plan,cameraResponse:'ha-modified'},query)[0].direction);
  }
  assert.equal(searchTargets(plan,'深空').length,15);
});

test('火树与马头、巴纳德环与蛇夫座复合体各自可搜索和朝向',()=>{
  for(const [queries,id] of [[['火树','火焰星云','NGC2024','NGC 2024','Flame Nebula'],'dso-ngc2024'],
    [['巴纳德环','巴纳德弧','Barnard Loop',"Barnard's Loop",'Sh2-276','Sh 2-276'],'dso-sh2-276'],
    [['蛇夫座星云复合体','蛇夫座星云','天蝎调色盘','Rho Oph','Rho Ophiuchi'],'dso-rhooph']])
    for(const query of queries)assert.equal(searchTargets(plan,query)[0].id,id,query);
  const find=id=>deepSkyScene(plan).objects.find(object=>object.id===id);
  assert.notDeepEqual(find('dso-ngc2024').direction,find('dso-ic0434').direction);
  const loop=find('dso-sh2-276');
  assert.equal(deepSkyView({...plan,azimuth:loop.azimuth,pitch:loop.elevation,focalLength:50},loop).state,'画面内');
});
