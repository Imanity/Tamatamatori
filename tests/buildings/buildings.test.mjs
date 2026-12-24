import test from "node:test";
import assert from "node:assert/strict";
import { PbfWriter } from "pbf";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { initialPlan } from "../../src/domain/core/plan.ts";
import { buildingTiles, buildingHeights, buildingGeometry, buildingCoordinates, buildingBounds, buildingCost, simplifyBuilding, selectBuildings, BUILDING_RADIUS, BUILDING_MAX_TILES, BUILDING_MAX_POINTS, BUILDING_MAX_TRIANGLES, emptyBuildings } from "../../src/domain/buildings/buildings.ts";
import { decodeBuildings, loadBuildings, clearBuildingCache, extractBuildingTile } from "../../src/io/buildings.ts";
import { photoTileFrame, photoTileRay, photoFragmentDepth } from "../../src/domain/core/terrain-perspective-math.ts";
import { ellipsoidalRay } from "../../src/domain/core/geodesy.ts";
import { skyLabelKey, occlusionText } from "../../src/domain/core/visibility.ts";
import { skytree, shanghaiTower, tokyoTower, landmarks, landmarkPart, landmarksInRange, skytreePart, skytreeInRange, skytreeDistance, LANDMARK_RADIUS, decodeLandmark, landmarkFrame } from "../../src/domain/buildings/landmarks.ts";
import { loadLandmark, loadSkytree, clearLandmarkCache } from "../../src/io/landmarks.ts";
import { gunzipSync } from "node:zlib";
import { geodeticEcef } from "../../src/domain/core/geodesy.ts";

const point=(x,y)=>({x,y});
const rectangle=(x,y,w,h)=>[point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h),point(x,y)];
const polygon={height:40,base:0,rings:[rectangle(100,100,200,200),rectangle(150,150,100,100).reverse()]};
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);

// A synthetic MVT with explicit properties; no network dependency in tests.
function fixture(features=[polygon]) {
  const tile=new PbfWriter();
  tile.writeMessage(3,(_,layer)=>{
    layer.writeStringField(1,"building");layer.writeVarintField(15,2);layer.writeVarintField(5,8192);
    ["render_height","render_min_height","hide_3d"].forEach(k=>layer.writeStringField(3,k));
    let offset=0;
    for(const feature of features){
      const values=[feature.height,feature.base,feature.hide??false];
      layer.writeMessage(2,(_,p)=>{
        if(feature.id!==undefined)p.writeVarintField(1,feature.id);
        p.writeVarintField(3,3);p.writePackedVarint(2,[0,offset,1,offset+1,2,offset+2]);
        let x=0,y=0;const geometry=[];const zig=n=>n<0?-n*2-1:n*2;
        for(const closed of feature.rings){const ring=closed.slice(0,-1);
          geometry.push(9,zig(ring[0].x-x),zig(ring[0].y-y));x=ring[0].x;y=ring[0].y;
          geometry.push(((ring.length-1)<<3)|2);
          for(const q of ring.slice(1)){geometry.push(zig(q.x-x),zig(q.y-y));x=q.x;y=q.y;}
          geometry.push(15);
        }p.writePackedVarint(4,geometry);
      });
      for(const value of values)layer.writeMessage(4,(_,v)=>typeof value==="boolean"?v.writeBooleanField(7,value):v.writeDoubleField(3,value));
      offset+=3;
    }
  });return tile.finish();
}

function withRoads(building,padding) {
  const writer=new PbfWriter();
  writer.writeMessage(3,(_,layer)=>{layer.writeStringField(1,"transportation");layer.writeVarintField(15,2);layer.writeStringField(3,"x".repeat(padding));});
  const roads=writer.finish(),combined=new Uint8Array(building.length+roads.length);combined.set(building);combined.set(roads,building.length);return combined;
}

test("建筑缓存无损提取原始 building 载荷，不保留其他图层",()=>{
  const building=fixture([polygon,{...polygon,base:12},{...polygon,hide:true}]);
  const combined=withRoads(building,1024*1024),extracted=extractBuildingTile(combined);
  assert.deepEqual(extracted,building);assert.deepEqual(decodeBuildings(extracted),decodeBuildings(building));
  assert.equal(extractBuildingTile(withRoads(new Uint8Array(),100)).length,0);
  assert.throws(()=>extractBuildingTile(new Uint8Array([255,255,255])));
});

test("整窗超过16 MiB时只缓存建筑层避免重开抖动，原始响应仍受40 MiB区域上限约束",async()=>{
  const original=globalThis.fetch,observer=buildingCoordinates({z:14,x:8192,y:8192},4096,4096);
  const building=fixture(),padded=withRoads(building,900*1024);let calls=0;
  const metadata={maxzoom:14,tiles:["https://example.test/planet/compact/{z}/{x}/{y}.pbf"],vector_layers:[{id:"building"}]};
  globalThis.fetch=async url=>{calls++;return new Response(String(url).endsWith("meta")?JSON.stringify(metadata):padded);};
  try {
    clearBuildingCache();const signal=new AbortController().signal,elevation=async()=>({height:0});
    const first=await loadBuildings(observer,"https://example.test/meta","flat",signal,elevation),count=calls;
    assert.ok(buildingTiles(observer).tiles.length*padded.length>16*1024*1024);
    const second=await loadBuildings(observer,"https://example.test/meta","flat",signal,elevation);
    assert.equal(calls,count);assert.equal(first.status.polygons,second.status.polygons);assert.equal(first.status.triangles,second.status.triangles);
    clearBuildingCache();const large=withRoads(building,2500*1024);
    globalThis.fetch=async url=>new Response(String(url).endsWith("meta")?JSON.stringify(metadata):large);
    await assert.rejects(loadBuildings(observer,"https://example.test/meta","flat",signal,elevation),/区域源数据超出读取预算/);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test("加载进度按读取、精模、生成单调推进至完成，覆盖半径随瓦片上限截断",async()=>{
  assert.equal(buildingTiles({longitude:0,latitude:0}).coverage,BUILDING_RADIUS);
  const polar=buildingTiles({longitude:0,latitude:80});assert.ok(polar.limited);assert.ok(polar.coverage>0&&polar.coverage<BUILDING_RADIUS);
  const original=globalThis.fetch,bytes=fixture(),observer={longitude:skytree.longitude-0.05,latitude:skytree.latitude};
  const metadata={maxzoom:14,tiles:["https://example.test/planet/progress/{z}/{x}/{y}.pbf"],vector_layers:[{id:"building"}]};
  globalThis.fetch=async url=>new Response(String(url).endsWith("meta")?JSON.stringify(metadata):bytes);
  try {
    clearBuildingCache();const events=[];
    const result=await loadBuildings(observer,"https://example.test/meta","dem",new AbortController().signal,async()=>({height:0}),async item=>registeredModels.get(item.id).model,value=>events.push(value));
    const tiles=buildingTiles(observer).tiles.length,nearby=landmarksInRange(observer).length;
    assert.ok(nearby>0);assert.equal(result.status.coverage,BUILDING_RADIUS);
    assert.deepEqual(events[0],{stage:"tiles",done:0,total:tiles*2+nearby});assert.deepEqual(events.at(-1),{stage:"geometry",done:tiles*2+nearby,total:tiles*2+nearby});
    assert.ok(events.every((e,i)=>!i||e.done===events[i-1].done+1));
    const order=events.slice(1).map(e=>e.stage);
    assert.deepEqual([...new Set(order)],["tiles","landmarks","geometry"]);
    assert.equal(order.filter(stage=>stage==="tiles").length,tiles);assert.equal(order.filter(stage=>stage==="landmarks").length,nearby);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test("建筑窗口有界、穿越日期线仍使用合法瓦片，高纬明确截断",()=>{
  for(const point of [initialPlan,{longitude:179.999,latitude:0},{longitude:-179.999,latitude:0},{longitude:0,latitude:80}]){
    const selected=buildingTiles(point);assert.ok(selected.tiles.length>0&&selected.tiles.length<=BUILDING_MAX_TILES);
    assert.equal(new Set(selected.tiles.map(t=>`${t.x}/${t.y}`)).size,selected.tiles.length);
    assert.ok(selected.tiles.every(t=>t.z===14&&t.x>=0&&t.x<16384&&t.y>=0&&t.y<16384));
  }
  assert.ok(buildingTiles({longitude:0,latitude:80}).limited);
});

test("建筑高度拒绝未知、非有限、倒置与隐藏外轮廓，不补虚构楼高",()=>{
  for(const p of [{},{render_height:20},{render_height:"20",render_min_height:0},{render_height:NaN,render_min_height:0},
    {render_height:20,render_min_height:21},{render_height:20,render_min_height:-1},{render_height:3000,render_min_height:0},
    {render_height:20,render_min_height:0,hide_3d:true}])assert.equal(buildingHeights(p),null);
  assert.deepEqual(buildingHeights({render_height:40,render_min_height:12}),{height:40,base:12});
});

test("建筑屋顶三角化保留内院面积，坡地下裙和架空底高分别处理",()=>{
  const geometry=buildingGeometry(polygon,100,92);let area=0;
  for(let i=0;i<geometry.length;i+=18){
    if(geometry[i+5]===1){
      close(geometry[i+2],140);close(geometry[i+8],140);close(geometry[i+14],140);
      area+=Math.abs((geometry[i+6]-geometry[i])*(geometry[i+13]-geometry[i+1])-(geometry[i+12]-geometry[i])*(geometry[i+7]-geometry[i+1]))/2;
    }
  }
  close(area,30000);assert.ok(geometry.some((v,i)=>i%6===2&&v===90));
  const raised=buildingGeometry({...polygon,base:12},100,80);
  assert.ok(raised.filter((_,i)=>i%6===2).every(z=>z===112||z===140));
  let underside=0;
  for(let i=0;i<raised.length;i+=18)if(raised[i+5]===-1){
    close(raised[i+2],112);
    underside+=Math.abs((raised[i+6]-raised[i])*(raised[i+13]-raised[i+1])-(raised[i+12]-raised[i])*(raised[i+7]-raised[i+1]))/2;
  }
  close(underside,30000);
});

test("MVT 解析保留孔洞和多个建筑，不绘制 hide_3d，点预算截断明确",()=>{
  const bytes=fixture([polygon,{...polygon,hide:true},{height:12,base:0,rings:[rectangle(600,600,90,90)]}]);
  const decoded=decodeBuildings(bytes);assert.equal(decoded.polygons.length,2);assert.equal(decoded.polygons[0].rings.length,2);
  assert.equal(decoded.skipped,1);assert.equal(decoded.limited,false);
  assert.ok(decodeBuildings(bytes,5).limited);assert.equal(decodeBuildings(bytes,5).polygons.length,0);
  assert.throws(()=>decodeBuildings(new Uint8Array([255,255,255])));
});

test("固定楼顶按独立 ECEF/ENU 复算，有限建筑与 DEM 对数深度一致",()=>{
  const tile={z:14,x:14554,y:6450},eye={longitude:139.80,latitude:35.71,ellipsoidalHeight:30};
  const frame=photoTileFrame(eye,tile);
  for(const h of [10,140,634])for(const p of [[100,100],[4096,4096],[8192,8192]]){
    const ll=buildingCoordinates(tile,...p),a=photoTileRay(frame,p,h),b=ellipsoidalRay(eye,{...ll,ellipsoidalHeight:h});
    a.forEach((v,i)=>close(v,b[i],0.00001));
  }
  assert.ok(photoFragmentDepth(1000)<photoFragmentDepth(1200));assert.ok(photoFragmentDepth(1200)<1);
  assert.deepEqual(buildingBounds(polygon),{minX:100,minY:100,maxX:300,maxY:300,x:200,y:200});
});

test("跨瓦片预算与输入顺序无关，保留远处高层并为不同方向分配覆盖",()=>{
  const candidates=Array.from({length:1000},(_,i)=>({id:`low/${i}`,height:8,points:5,triangles:10,east:40+(i%4)*500,north:40,footprint:10}));
  candidates.push({id:"far/tower",height:634,points:9,triangles:28,east:-1560,north:20,footprint:3});
  candidates.push({id:"south/house",height:10,points:5,triangles:10,east:50,north:-1200,footprint:10});
  const a=selectBuildings(candidates,100,200),b=selectBuildings([...candidates].reverse(),100,200);
  assert.deepEqual(a.selected.map(c=>c.id),b.selected.map(c=>c.id));
  assert.ok(a.selected.some(c=>c.id==="far/tower"));assert.ok(a.selected.some(c=>c.id==="south/house"));
  assert.equal(new Set(a.selected.map(c=>Math.floor(c.east/500))).size,5);
  assert.ok(a.points<=100&&a.triangles<=200&&a.limited);
  assert.equal(selectBuildings([{...candidates[0],points:101}],100,200).selected.length,0);
});

test("点与三角面上界覆盖孔洞、架空底面及边界裁切",()=>{
  for(const p of [polygon,{...polygon,base:12},{height:30,base:0,rings:[rectangle(0,0,8192,8192)]}]){
    const cost=buildingCost(p);assert.ok(cost.triangles>=buildingGeometry(p,0,-4).length/18);
    assert.equal(cost.points,p.rings.flat().length);
  }
});

test("五公里窗口包含旧范围外目标，原始轮廓清理保留面积、孔洞与分部高度",()=>{
  assert.equal(BUILDING_RADIUS,5000);
  const observer={longitude:139.765,latitude:35.70698835542723};
  assert.ok(buildingTiles(observer).tiles.some(t=>t.x===14554&&t.y===6450));
  const detailed={height:100,base:60,rings:[
    [point(0,0),point(50,0),point(50,0),point(100,0),point(100,50),point(100,100),point(50,100),point(0,100),point(0,50),point(0,0)],
    [point(20,20),point(20,40),point(20,60),point(60,60),point(60,20),point(20,20)]
  ]};
  const clean=simplifyBuilding(detailed),area=r=>r.reduce((sum,p,i)=>{const q=r[(i+1)%r.length];return sum+p.x*q.y-q.x*p.y;},0)/2;
  assert.equal(clean.height,100);assert.equal(clean.base,60);assert.equal(clean.rings.length,2);
  detailed.rings.forEach((r,i)=>assert.equal(area(clean.rings[i]),area(r)));
  assert.ok(buildingCost(clean).triangles<buildingCost(detailed).triangles);
  assert.deepEqual(simplifyBuilding(clean),clean);
  // A narrow, non-collinear step is retained, even though it is sub-metre.
  const step={height:20,base:0,rings:[[point(0,0),point(50,0),point(50,0.01),point(100,0.01),point(100,100),point(0,100),point(0,0)]]};
  assert.deepEqual(simplifyBuilding(step),step);
  const geometry=buildingGeometry(clean,0,0);
  assert.ok(geometry.some((v,i)=>i%6===2&&v===60));assert.ok(geometry.some((v,i)=>i%6===2&&v===100));
});

test("远景保留绘制份额，近处密集房屋不会挤掉四公里高楼",()=>{
  const near=Array.from({length:1000},(_,i)=>({id:`near/${i}`,height:10,points:5,triangles:10,east:30+i%10,north:30,footprint:10}));
  const far=Array.from({length:100},(_,i)=>({id:`far/${i}`,height:i?30:634,points:5,triangles:10,east:4000,north:i,footprint:10}));
  const result=selectBuildings([...near,...far],100,200);
  assert.ok(result.selected.some(c=>c.id==="far/0"));
  assert.ok(result.selected.filter(c=>c.id.startsWith("far/")).length>=5);
  assert.ok(result.selected.some(c=>c.id.startsWith("near/")));
  assert.ok(result.points<=100&&result.triangles<=200);
});

test("加载器远景保留楼高与底高，过滤小屋和隐藏总轮廓",async()=>{
  const original=globalThis.fetch,observer=buildingCoordinates({z:14,x:8192,y:8192},4096,4096);
  const features=[19,20,80].map(height=>({height,base:height===80?30:0,rings:[rectangle(4000,4000,50,50)]}));
  const bytes=fixture([...features,{...features[2],height:634,hide:true}]);
  globalThis.fetch=async url=>new Response(String(url).endsWith("meta")?JSON.stringify({maxzoom:14,tiles:["https://example.test/planet/far/{z}/{x}/{y}.pbf"],vector_layers:[{id:"building"}]}):bytes);
  try {
    clearBuildingCache();const result=await loadBuildings(observer,"https://example.test/meta","flat",new AbortController().signal,async()=>({height:0}));
    assert.ok(result.status.distant>0);assert.equal(result.status.distant,result.status.distantCandidates);
    let farMeshes=0;
    for(const mesh of result.meshes){
      const p=buildingCoordinates(mesh.tile,4025,4025),distance=Math.hypot(p.longitude-observer.longitude,p.latitude-observer.latitude)*111320;
      const heights=mesh.vertices.filter((_,i)=>i%6===2);
      if(distance>2100){farMeshes++;assert.ok(!heights.includes(19));assert.ok(heights.includes(20));assert.ok(heights.includes(80)&&heights.includes(30));}
      assert.ok(!heights.includes(634));
    }
    assert.ok(farMeshes>0);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test("密集首瓦片不阻止后续瓦片读取，16万轮廓点之后的高层仍可入选",async()=>{
  const original=globalThis.fetch,point=buildingCoordinates({z:14,x:8192,y:8192},4096,4096),tiles=buildingTiles(point).tiles;
  const low={height:8,base:0,rings:[rectangle(4000,4000,20,20)]};
  const dense=fixture([...Array.from({length:33000},()=>low),{height:634,base:0,rings:[rectangle(4100,4100,10,10)]}]);
  const requested=[];
  globalThis.fetch=async url=>{
    if(String(url).endsWith("meta"))return new Response(JSON.stringify({maxzoom:14,tiles:["https://example.test/planet/v2/{z}/{x}/{y}.pbf"],vector_layers:[{id:"building"}]}));
    requested.push(String(url));const [,x,y]=String(url).match(/\/(\d+)\/(\d+)\.pbf$/);
    const clamp=v=>Math.max(100,Math.min(8000,v));
    const sparse=fixture([{...low,rings:[rectangle(clamp(4096+(8192-Number(x))*8192),clamp(4096+(8192-Number(y))*8192),20,20)]}]);
    return new Response(String(url).includes(`/${tiles[0].x}/${tiles[0].y}.pbf`)?dense:sparse);
  };
  try {
    clearBuildingCache();const result=await loadBuildings(point,"https://example.test/meta","flat",new AbortController().signal,async()=>({height:0}));
    assert.equal(requested.length,tiles.length);assert.equal(result.status.tiles,tiles.length);
    assert.ok(result.status.candidates>=33001&&result.status.limited);assert.ok(result.status.triangles<=BUILDING_MAX_TRIANGLES);
    assert.ok(result.status.polygons*5<=BUILDING_MAX_POINTS);assert.ok(result.meshes.length>1);
    assert.ok(result.meshes.some(mesh=>mesh.vertices.some((v,i)=>i%6===2&&v===634)));
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test("建筑开关改变遮挡身份，纯转向保留身份，读数不宣称 DEM 代表建筑",()=>{
  const plan={...initialPlan,layers:{...initialPlan.layers,buildings:true}};
  assert.notEqual(skyLabelKey(plan),skyLabelKey(initialPlan));assert.equal(skyLabelKey(plan),skyLabelKey({...plan,azimuth:90,focalLength:1000}));
  assert.equal(occlusionText("clear",plan),"已载场景未遮挡");assert.equal(occlusionText("blocked",plan),"场景遮挡");
  assert.equal(occlusionText("clear",initialPlan),"未被地形遮挡");
});

test("有界请求复用版本瓦片、缺高程不以零替代，失败和取消可恢复",async()=>{
  const original=globalThis.fetch;let calls=0;const bytes=fixture();
  const metadata={maxzoom:14,tiles:["https://example.test/planet/v1/{z}/{x}/{y}.pbf"],vector_layers:[{id:"building"}]};
  globalThis.fetch=async url=>{calls++;return new Response(String(url).endsWith("meta")?JSON.stringify(metadata):bytes);};
  try {
    clearBuildingCache();const plan={longitude:0,latitude:0};const controller=new AbortController();
    const elevation=async()=>({height:100});
    const first=await loadBuildings(plan,"https://example.test/meta","dem",controller.signal,elevation);
    assert.equal(first.status.phase,"ready");assert.ok(first.status.tiles<=BUILDING_MAX_TILES);assert.ok(first.status.triangles>0);
    const previous=calls;await loadBuildings(plan,"https://example.test/meta","dem",controller.signal,elevation);assert.equal(calls,previous);
    await assert.rejects(loadBuildings(plan,"https://example.test/meta","dem",controller.signal,async()=>{throw new Error("DEM unavailable");}),/DEM unavailable/);
    controller.abort();await assert.rejects(loadBuildings(plan,"https://example.test/meta","dem",controller.signal,elevation),{name:"AbortError"});
    clearBuildingCache();globalThis.fetch=async()=>new Response("failed",{status:503});
    await assert.rejects(loadBuildings(plan,"https://example.test/meta","dem",new AbortController().signal,elevation),/503/);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

// Replace only Vite raw-file imports; execute the actual layer's logic.
const layerUrl=new URL("../../src/render/scene/building-layer.ts",import.meta.url);
let source=readFileSync(layerUrl,"utf8");
for(const [name,file] of [["projection","terrain-projection.glsl"],["depth","terrain-depth.glsl"]])
  source=source.replace(new RegExp(`import ${name} from "[^"\\n]+";`),`const ${name}=${JSON.stringify(readFileSync(new URL("../../src/render/scene/"+file,import.meta.url),"utf8"))};`);
source=stripTypeScriptTypes(source,{mode:"transform"}).replace(/from "(\.[^"]+)"/g,(_,path)=>`from "${new URL(path,layerUrl).href}"`);
const {BuildingLayer}=await import("data:text/javascript,"+encodeURIComponent(source+"\n//# sourceURL=tamatamatori-building-layer-test.mjs"));
const environment={building:"#a09080",sky:{"fog-color":"#b0c0d0"}};

test("建筑图层纯转向不重取，换机位/关闭/重试/卸载取消旧请求且忽略迟到响应",async()=>{
  const reports=[],requests=[];const loader=(plan,_url,_dem,signal)=>new Promise((resolve,reject)=>requests.push({plan,signal,resolve,reject}));
  const layer=new BuildingLayer(status=>reports.push(status),"tiles","dem",loader);
  layer.onAdd({triggerRepaint(){}},{deleteProgram(){}});
  const plan={...initialPlan,layers:{...initialPlan.layers,buildings:true}};
  layer.setScene(plan,environment,[0,0,1]);layer.setScene({...plan,azimuth:90},environment,[0,0,1]);assert.equal(requests.length,1);
  const moved={...plan,longitude:140};layer.setScene(moved,environment,[0,0,1]);assert.ok(requests[0].signal.aborted);
  requests[0].resolve({meshes:[],status:{...emptyBuildings,key:"old",phase:"ready"}});await Promise.resolve();assert.notEqual(reports.at(-1).key,"old");
  requests[1].reject(new Error("test failure"));await Promise.resolve();await Promise.resolve();assert.equal(reports.at(-1).phase,"error");
  layer.setScene(moved,environment,[0,0,1],undefined,1);assert.equal(requests.length,3);
  layer.setScene({...moved,layers:{...moved.layers,buildings:false}},environment,[0,0,1]);assert.ok(requests[2].signal.aborted);assert.equal(reports.at(-1).phase,"off");
  // No allocated GPU program when disabled; unload still cancels the controller.
  layer.onRemove();requests[2].resolve({meshes:[],status:{...emptyBuildings,phase:"ready"}});await Promise.resolve();assert.equal(reports.at(-1).phase,"off");
});

function fakeGL(){
  const gl={},names=["VERTEX_SHADER","FRAGMENT_SHADER","COMPILE_STATUS","LINK_STATUS","CURRENT_PROGRAM","VERTEX_ARRAY_BINDING","ARRAY_BUFFER_BINDING","DEPTH_TEST","CULL_FACE","BLEND","STENCIL_TEST","DEPTH_FUNC","DEPTH_RANGE","DEPTH_WRITEMASK","COLOR_WRITEMASK","ARRAY_BUFFER","STATIC_DRAW","FLOAT","TRIANGLES","LEQUAL","ELEMENT_ARRAY_BUFFER","UNSIGNED_INT"];
  names.forEach((n,i)=>gl[n]=i+1);
  const state=new Map([[gl.CURRENT_PROGRAM,{}],[gl.VERTEX_ARRAY_BINDING,{}],[gl.ARRAY_BUFFER_BINDING,{}],[gl.DEPTH_FUNC,999],[gl.DEPTH_RANGE,[0,0.7]],[gl.DEPTH_WRITEMASK,false],[gl.COLOR_WRITEMASK,[false,true,false,true]]]);
  const resources=new Set(),enabled=new Set([gl.BLEND,gl.STENCIL_TEST]),sources=[],draws=[];
  for(const type of ["Shader","Program","Buffer","VertexArray"]){gl["create"+type]=()=>{const o={};resources.add(o);return o;};gl["delete"+type]=o=>resources.delete(o);}
  gl.compile=true;gl.getShaderParameter=()=>gl.compile;gl.getProgramParameter=()=>true;gl.getUniformLocation=(_,name)=>name;
  gl.shaderSource=(_,source)=>sources.push(source);
  for(const name of ["compileShader","attachShader","linkProgram","bufferData","enableVertexAttribArray","vertexAttribPointer","uniformMatrix3fv","uniformMatrix4fv","uniform1f","uniform3fv","uniform4fv"])gl[name]=()=>{};
  gl.getShaderInfoLog=()=>"synthetic compilation failure";
  gl.getParameter=p=>state.get(p);gl.isEnabled=p=>enabled.has(p);gl.enable=p=>enabled.add(p);gl.disable=p=>enabled.delete(p);
  const elements=new Map();
  gl.useProgram=p=>state.set(gl.CURRENT_PROGRAM,p);gl.bindVertexArray=p=>state.set(gl.VERTEX_ARRAY_BINDING,p);gl.bindBuffer=(target,p)=>target===gl.ELEMENT_ARRAY_BUFFER?elements.set(state.get(gl.VERTEX_ARRAY_BINDING),p):state.set(gl.ARRAY_BUFFER_BINDING,p);
  gl.depthFunc=p=>state.set(gl.DEPTH_FUNC,p);gl.depthMask=p=>state.set(gl.DEPTH_WRITEMASK,p);gl.depthRange=(...p)=>state.set(gl.DEPTH_RANGE,p);gl.colorMask=(...p)=>state.set(gl.COLOR_WRITEMASK,p);
  gl.drawArrays=(_,start,count)=>draws.push({start,count,range:state.get(gl.DEPTH_RANGE),write:state.get(gl.DEPTH_WRITEMASK),depth:enabled.has(gl.DEPTH_TEST)});
  gl.drawElements=(_,count,type,start)=>draws.push({start,count,type,index:elements.get(state.get(gl.VERTEX_ARRAY_BINDING)),range:state.get(gl.DEPTH_RANGE),write:state.get(gl.DEPTH_WRITEMASK),depth:enabled.has(gl.DEPTH_TEST)});
  return {gl,state,resources,enabled,sources,draws};
}
const cameraInput={modelViewProjectionMatrix:[1,0,0,0,0,1,0,0,0,0,0,1,-256,-256,0,-10]};
const map={triggerRepaint(){},getZoom:()=>0,getBearing:()=>90,getPitch:()=>94};

test("建筑实际图层使用共享核和可写主深度，绘制/隐藏/关闭/卸载完整恢复 GL",async()=>{
  const {gl,state,resources,enabled,sources,draws}=fakeGL(),before=new Map(state),caps=new Set(enabled),reports=[];
  const mesh={tile:{z:14,x:8192,y:8192},vertices:new Float32Array(buildingGeometry(polygon,0,0))};
  const layer=new BuildingLayer(s=>reports.push(s),"tiles","dem",async()=>({meshes:[mesh],status:{...emptyBuildings,phase:"ready"}}));
  layer.onAdd(map,gl);const plan={...initialPlan,layers:{...initialPlan.layers,buildings:true}};
  layer.setScene(plan,environment,[1,0,0]);await Promise.resolve();layer.render(gl,cameraInput);
  assert.equal(draws.length,1);assert.ok(draws[0].write&&draws[0].depth);assert.deepEqual(draws[0].range,[0,1]);
  assert.ok(sources[0].includes("photoRay"));assert.ok(sources[1].includes("photoFragmentDepth(v_photo_depth)"));assert.ok(sources[1].includes("greaterThanEqual(v_tile"));
  assert.deepEqual(state,before);assert.deepEqual(enabled,caps);
  layer.setVisible(false);layer.render(gl,cameraInput);assert.equal(draws.length,1);
  layer.setVisible(true);layer.render(gl,cameraInput);assert.equal(draws.length,2);
  layer.setScene({...plan,layers:{...plan.layers,buildings:false}},environment,[1,0,0]);layer.render(gl,cameraInput);
  assert.equal(reports.at(-1).phase,"off");assert.equal(resources.size,1,"only compiled program may remain while off");
  layer.onRemove();assert.equal(resources.size,0);assert.deepEqual(state,before);
});

test("建筑绘制失败清理网格并报告独立错误，单独重试恢复",async()=>{
  const {gl,resources}=fakeGL(),reports=[];
  const mesh={tile:{z:14,x:8192,y:8192},vertices:new Float32Array(buildingGeometry(polygon,0,0))};
  const loader=async()=>({meshes:[mesh],status:{...emptyBuildings,phase:"ready"}});
  const layer=new BuildingLayer(s=>reports.push(s),"tiles","dem",loader),plan={...initialPlan,layers:{...initialPlan.layers,buildings:true}};
  layer.onAdd(map,gl);gl.compile=false;layer.setScene(plan,environment,[0,0,1]);await Promise.resolve();layer.render(gl,cameraInput);
  assert.equal(reports.at(-1).phase,"error");assert.equal(resources.size,0);
  gl.compile=true;layer.setScene(plan,environment,[0,0,1],undefined,1);await Promise.resolve();layer.render(gl,cameraInput);
  assert.equal(reports.at(-1).phase,"ready");assert.ok(resources.size>0);layer.onRemove();assert.equal(resources.size,0);
});

const landmarkCompressed=readFileSync(new URL('../../public/landmarks/'+skytree.asset.file,import.meta.url));
const landmarkBytes=gunzipSync(landmarkCompressed),model=decodeLandmark(landmarkBytes);
const landmarkStatus=(result,target=skytree)=>result.status.landmarks?.find(item=>item.id===target.id);
const registeredModels=new Map(landmarks.map(target=>[target.id,{
  compressed:readFileSync(new URL('../../public/landmarks/'+target.asset.file,import.meta.url)),
  model:decodeLandmark(gunzipSync(readFileSync(new URL('../../public/landmarks/'+target.asset.file,import.meta.url))),target),
}]));
test("神户港塔的瞄准点位于避雷针中心，实拍复核与当前模型、朝向相符", () => {
  const target = landmarks.find(t => t.id === "kobe-port-tower");
  const calibration = JSON.parse(readFileSync(new URL("../../docs/plan/kobe-port-tower-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/kobe-port-tower.json", import.meta.url)));
  assert.equal(calibration.sha256, target.asset.sha256);
  assert.equal(calibration.yaw, recipe.frame.yawDegrees);
  assert.equal(target.bounds.height, 108);
  assert.equal(target.credit.author, "Tamatamatori");
  assert.equal(target.credit.license, "CC BY 4.0");
  assert.ok(landmarkPart(target, { z: 14, x: 14344, y: 6507 }, 994579212, 108, 0, target));
  assert.ok(!landmarkPart(target, target.tile, 994579212, 108, 0,
    { ...target, longitude: target.longitude + 0.001 }));
  const { vertices } = registeredModels.get(target.id).model;
  let east = 0, north = 0, count = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < target.bounds.height - 0.001) continue;
    east += vertices[i];
    north += vertices[i + 1];
    count++;
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
});
test("晴空塔三角形基座与屋顶中心对准塔轴，实拍复核绑定当前资源", () => {
  const result = JSON.parse(readFileSync(new URL("../../docs/plan/skytree-v2-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/tokyo-skytree.json", import.meta.url)));
  assert.equal(result.v2.sha256, skytree.asset.sha256);
  assert.equal(result.yaw, recipe.frame.yawDegrees);
  assert.equal(skytree.credit.author, "Tamatamatori");
  assert.equal(skytree.credit.license, "CC BY 4.0");
  assert.ok(result.v2.validationPixels.median < result.v1.validationPixels.median);
  const v = model.vertices;
  let top = 0, east = 0, north = 0;
  const feet = new Set();
  for (let j = 0; j < v.length; j += 6) {
    if (v[j+2] > 633.999) {
      top++;
      east += v[j];
      north += v[j+1];
    }
    // 分离外围三组塔脚与中央心柱、电梯井道。
    if (v[j+2] > 0.001 || Math.hypot(v[j], v[j+1]) < 25) continue;
    const angle = Math.atan2(v[j+1], v[j]) * 180 / Math.PI;
    const sector = Math.round((angle - result.yaw) / 120);
    assert.ok(Math.abs(angle - result.yaw - sector * 120) < 19);
    feet.add((sector+3)%3);
  }
  assert.equal(feet.size, 3);
  assert.ok(top > 0 && Math.hypot(east, north) / top < 0.001);
});
test('晴空塔静态模型有界解析，索引完整且高度634m，截断、错版本与越界被拒绝',()=>{
  assert.equal(model.indices.length/3,64416);assert.equal(model.vertices.length/6,64788);
  let top=-Infinity;for(let i=2;i<model.vertices.length;i+=6)top=Math.max(top,model.vertices[i]);close(top,634,.001);
  assert.throws(()=>decodeLandmark(landmarkBytes.subarray(0,-4)));
  for(const [offset,value] of [[4,2],[8,80001],[16,8],[landmarkBytes.length-4,80000]]){const bad=Buffer.from(landmarkBytes);bad.writeUInt32LE(value,offset);assert.throws(()=>decodeLandmark(bad));}
  const bad=Buffer.from(landmarkBytes);bad.writeFloatLE(NaN,32);assert.throws(()=>decodeLandmark(bad));
});
test('晴空塔加载校验压缩与已解压响应，失败可重试，取消不命中缓存',async()=>{
  const original=globalThis.fetch;let calls=0;
  try{clearLandmarkCache();globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    const a=await loadSkytree(new AbortController().signal);assert.equal(a.indices.length,model.indices.length);
    assert.equal(await loadSkytree(new AbortController().signal),a);assert.equal(calls,1);
    clearLandmarkCache();globalThis.fetch=async()=>new Response(landmarkBytes);assert.equal((await loadSkytree(new AbortController().signal)).vertices.length,model.vertices.length);
    clearLandmarkCache();globalThis.fetch=async()=>new Response('bad');await assert.rejects(loadSkytree(new AbortController().signal),/校验/);
    const aborted=new AbortController();aborted.abort();await assert.rejects(loadSkytree(aborted.signal),{name:'AbortError'});
    globalThis.fetch=async()=>new Response(landmarkCompressed);assert.equal((await loadSkytree(new AbortController().signal)).indices.length,model.indices.length);
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

test('地标缓存按资产身份隔离、有界淘汰，清理后迟到的请求不重新驻留',async()=>{
  const original=globalThis.fetch,signal=new AbortController().signal;let calls=0;
  // Same known payload at four test identities isolates cache policy from I/O.
  const targets=Array.from({length:4},(_,i)=>({...skytree,id:`cache-fixture-${i}`,asset:{...skytree.asset,file:`fixture-${i}.ttlm.gz`}}));
  try{
    clearLandmarkCache();globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    for(const target of targets)await loadLandmark(target,signal);
    assert.equal(calls,4);await loadLandmark(targets[3],signal);assert.equal(calls,4);
    await loadLandmark(targets[0],signal);assert.equal(calls,5,'oldest entry evicted by the 8 MiB bound');
    let release;clearLandmarkCache();globalThis.fetch=()=>new Promise(resolve=>{release=resolve;});
    const pending=loadLandmark(skytree,signal);clearLandmarkCache();release(new Response(landmarkCompressed));await pending;
    calls=0;globalThis.fetch=async()=>{calls++;return new Response(landmarkCompressed);};
    await loadLandmark(skytree,signal);assert.equal(calls,1,'cleared in-flight request did not repopulate the cache');
    const changed={...skytree,asset:{...skytree.asset,sha256:'0'.repeat(64)}};
    await assert.rejects(loadLandmark(changed,signal),/校验/);
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

test('已注册地标实际文件独立校验与跨城市缓存，总高误差有界且单位法线保留',async()=>{
  const original=globalThis.fetch,signal=new AbortController().signal,requests=[];
  try{
    clearLandmarkCache();globalThis.fetch=async url=>{
      requests.push(String(url));const target=landmarks.find(t=>String(url).endsWith(t.asset.file));
      return target?new Response(registeredModels.get(target.id).compressed):new Response('',{status:404});
    };
    for(const target of landmarks){
      const model=await loadLandmark(target,signal);let top=0;
      for(let i=0;i<model.vertices.length;i+=6){top=Math.max(top,model.vertices[i+2]);close(Math.hypot(...model.vertices.subarray(i+3,i+6)),1,1e-5);}
      close(top,target.bounds.height,.1);assert.ok(model.indices.length/3<=100000);
      const part=target.parts[0];if(part){assert.ok(landmarkPart(target,part.tile??target.tile,part.id,part.height,part.base,target));
      assert.ok(!landmarkPart(target,part.tile??target.tile,part.id,part.height+1,part.base,target));}
    }
    assert.equal(requests.length,landmarks.length);
    const last=landmarks.at(-1);await loadLandmark(last,signal);assert.equal(requests.length,landmarks.length,'recent model remains cached');
    for(const target of landmarks)await loadLandmark(target,signal);assert.ok(requests.length>landmarks.length,'three decoded assets exceed 8 MiB; oldest assets are evicted');
    clearLandmarkCache();globalThis.fetch=async()=>new Response(landmarkCompressed);
    await assert.rejects(loadLandmark(shanghaiTower,signal),/校验/,'a Skytree payload must not be reused for Shanghai');
    assert.deepEqual(landmarksInRange(shanghaiTower).map(item=>item.target.id),[shanghaiTower.id,'shanghai-wfc','oriental-pearl'],'same-city landmarks are ordered by distance');
  }finally{globalThis.fetch=original;clearLandmarkCache();}
});

// 水平射线与 TTLM 的三角形相交测试。angle 是投影横轴在 ENU 中的方向。
function landmarkProjection({ vertices, indices }, angle, origin = [0, 0]) {
  const xs = Array.from({ length: vertices.length / 6 }, (_, i) =>
    (vertices[6 * i] - origin[0]) * Math.cos(angle) +
    (vertices[6 * i + 1] - origin[1]) * Math.sin(angle));
  return function blocked(x, z) {
    const side = (a, b) => (xs[a] - x) * (vertices[6 * b + 2] - z) - (xs[b] - x) * (vertices[6 * a + 2] - z);
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2];
      const u = side(a, b), v = side(b, c), w = side(c, a);
      if (Math.abs(u + v + w) > 1e-6 && (Math.min(u, v, w) >= 0 || Math.max(u, v, w) <= 0)) return true;
    }
    return false;
  };
}

function checkTowerEvidence(id, previous, current) {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = `docs/plan/${id}-evidence/`;
  const report = read(dir + "calibration.json");
  const recipe = read(`landmarks/recipes/${id}.json`);
  const tower = landmarks.find(t => t.id === id);
  const a = report[previous], b = report[current];
  assert.equal(tower.asset.sha256, b.sha256);
  assert.equal(tower.asset.file, `${id}-${current}.ttlm.gz`);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  const {polys} = read(dir + "map.json");
  const hits = polys.filter(p => {
    const mid = i => {
      const axis = p.geometry.coordinates[0].map(v => v[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    return landmarkPart(tower, p.tile, p.id, p.height, p.base, {longitude:mid(0), latitude:mid(1)});
  });
  assert.equal(new Set(hits.map(p => p.tile.x + "/" + p.id)).size, tower.parts.length);
  assert.ok(report.validation.length >= 5);
  for (const key of report.validation) {
    assert.ok(!report.training.includes(key));
    assert.ok(b.images[key].edgePixels.median < a.images[key].edgePixels.median);
  }
  for (const key of ["validationPixels","widthPixels"]) {
    assert.ok(b[key].median < a[key].median && b[key].p95 < a[key].p95);
  }
  const model = registeredModels.get(id).model;
  const angle = report.yaw * Math.PI / 180;
  const {vertices:v} = model;
  const tip = [];
  for(let i=0; i<v.length; i+=6) {
    if (v[i+2] >= tower.bounds.height-0.001) tip.push([v[i],v[i+1]]);
  }
  assert.ok(tip.length);
  for (const j of [0,1]) {
    const axis = tip.map(p=>p[j]);
    close((Math.min(...axis)+Math.max(...axis))/2,0,0.001);
  }
  return {tower, model, angle, hits, polys};
}

test("伊丽莎白塔的四面凸起钟盘、钟室与尖顶，保留宫殿分部", () => {
  const {tower,model,angle,hits,polys} = checkTowerEvidence("big-ben","v2","v3");
  assert.deepEqual([tower.bounds.height,tower.bounds.foundationDepth],[96,2]);
  assert.equal(hits.length,54);
  assert.ok(polys.some(p=>p.id===11347911440) && !hits.some(p=>p.id===11347911440));
  const {vertices:v} = model;
  for (let j=0;j<4;j++) {
    const a = angle + j*Math.PI/2;
    const front = landmarkProjection(model,a);
    assert.ok(front(5.5,1) && front(6.14,55) && !front(7,55));
    assert.ok(front(2.7,74) && !front(4,74) && !front(2,86));
    // 去掉材质后仍能在四面读出直径 7 m 的钟面。
    const dial = [];
    for(let i=0; i<v.length; i+=6) {
      const x = v[i]*Math.cos(a)+v[i+1]*Math.sin(a);
      const depth = v[i]*Math.sin(a)-v[i+1]*Math.cos(a);
      if (Math.abs(depth-6.37)<0.001 && Math.abs(Math.hypot(x,v[i+2]-55)-3.5)<0.001) dial.push(x);
    }
    assert.ok(dial.length>=80);
    close(Math.max(...dial)-Math.min(...dial),7,0.001);
  }
});

test("CN 塔的三翼、主舱、上观景台与天线，跨两片瓦片保留周边低层建筑", () => {
  const {tower,model,angle,hits,polys} = checkTowerEvidence("cn-tower","v1","v2");
  assert.deepEqual([tower.bounds.height,tower.bounds.foundationDepth],[553.3,2]);
  assert.deepEqual(hits,polys.filter(p=>p.height>=330));
  for (const x of [4578,4579]) assert.equal(hits.filter(p=>p.tile.x===x).length,13);
  for (let j=0;j<3;j++) {
    const front = landmarkProjection(model,angle+j*2*Math.PI/3);
    assert.ok(front(29,1) && !front(-20,1) && !front(29.5,1));
    assert.ok(!front(20,150) && front(20,334) && front(22,351) && !front(23,351));
    assert.ok(front(7,445) && !front(9,445) && front(3,480) && !front(3,510));
  }
});

test("埃菲尔铁塔的四脚、拱下与层间开口、三层平台和天线定位，保留周边低层建筑", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/eiffel-tower-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/eiffel-tower.json");
  const tower = landmarks.find(t => t.id === recipe.id);
  assert.equal(tower.asset.sha256, report.v2.sha256);
  // 配方坐标保留八位小数。
  close(tower.latitude, report.latitude, 6e-9);
  close(tower.longitude, report.longitude, 6e-9);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [330, 2]);
  const {polys} = read(dir + "map.json");
  const hits = polys.filter(p => {
    const mid = i => {
      const axis = p.geometry.coordinates[0].map(v => v[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    return landmarkPart(tower, p.tile, p.id, p.height, p.base, {longitude:mid(0), latitude:mid(1)});
  });
  assert.deepEqual(hits, polys.filter(p => p.height >= 58 || p.id === 690341270));
  assert.equal(hits.length, 23);
  assert.equal(new Set(hits.map(p => p.id)).size, 9);
  assert.equal(polys.length - hits.length, 11);
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  for (const offset of [0, Math.PI/2]) {
    const front = landmarkProjection(model, angle + offset);
    for (const sign of [-1, 1]) {
      assert.ok(front(sign * 62.4, 0.5) && !front(sign * 62.5, 0.5));
      assert.ok(front(sign * 51, -1) && !front(sign * 36, 2));
    }
    assert.ok(!front(0, 40) && front(0, 41.5));
    assert.ok(front(0, 57.63) && !front(0, 84) && front(0, 115.73));
    assert.ok(front(0, 276.13) && front(0, 329.95));
  }
  assert.ok(landmarkProjection(model, angle + Math.PI/4)(0, 2));
  const {vertices:v} = model;
  const levels = new Set(), tip = [];
  for(let i=0; i<v.length; i+=6) {
    levels.add(Math.round(v[i+2]*100));
    if (v[i+2] > 329.999) tip.push([v[i],v[i+1]]);
  }
  for(const z of [-200, 5763, 11573, 27613, 33000]) assert.ok(levels.has(z));
  assert.ok(tip.length > 0);
  for (let j=0;j<2;j++) {
    const axis = tip.map(p => p[j]);
    close((Math.min(...axis)+Math.max(...axis))/2, 0, 0.001);
  }
  assert.equal(report.validation.length, 5);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  for (const key of ["validationPixels","widthPixels","openingWidthPixels","tipPixels"])
    assert.ok(report.v2[key].median < report.v1[key].median);
  assert.ok(report.v2.validationPixels.p95 < 12);
});

test("帆船酒店的桅尖、开口、悬挑餐厅和停机坪定位，人工岛低层体块保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/burj-al-arab-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/burj-al-arab.json");
  const tower = landmarks.find(t => t.id === recipe.id);
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [321, 4]);
  const {polys} = read(dir + "map.json");
  const hits = polys.filter(p => {
    const mid = i => {
      const axis = p.geometry.coordinates[0].map(v => v[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    return landmarkPart(tower, p.tile, p.id, p.height, p.base, {longitude:mid(0), latitude:mid(1)});
  });
  assert.deepEqual(hits.map(p => p.id), [127005462]);
  assert.equal(polys.filter(p => p.height === 5).length, 6);
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  const side = landmarkProjection(model, angle);
  const front = landmarkProjection(model, angle + Math.PI/2);
  // 侧面看桅杆与弧梁之间要透空，正面能看到两侧的餐厅端部。
  assert.ok(side(-1, 230) && !side(13, 230) && side(28, 230));
  assert.ok(front(34, 191) && front(-34, 191) && !front(32, 197) && !front(-32, 197));
  assert.ok(side(79, 204) && !side(81, 204) && !side(79, 206));
  // 在成品 ENU 坐标直接找停机坪上缘，验证它与地图锚点的相对位置。
  const {vertices:v} = model;
  const pad = [], tip = [];
  for (let i=0; i<v.length; i+=6) {
    if (Math.abs(v[i+2]-205) < 0.001) pad.push([v[i],v[i+1]]);
    if (v[i+2] > 320.999) tip.push([v[i],v[i+1]]);
  }
  const center = (points,j) => {
    const axis = points.map(p => p[j]);
    return (Math.max(...axis)+Math.min(...axis))/2;
  };
  assert.ok(tip.length && pad.length);
  close(center(tip,0), 0, 0.001);
  close(center(tip,1), 0, 0.001);
  close(center(pad,0), (report.padCentre[0]-tower.longitude)*100850, 0.02);
  close(center(pad,1), (report.padCentre[1]-tower.latitude)*110777, 0.02);
  assert.equal(report.validation.length, 6);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
    assert.ok(report.v2.images[id].tipError < report.v1.images[id].tipError);
  }
});

test("哈利法塔的三翼依次退台，塔尖对准推算目标，15 米裙房保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/burj-khalifa-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/burj-khalifa.json");
  const tower = landmarks.find(t => t.id === "burj-khalifa");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [828, 5]);
  assert.deepEqual(report.v2.tipOffsetENU, [0, 0]);
  assert.ok(report.v2.widthPixels.median < report.v1.widthPixels.median);
  assert.equal(tower.parts.length, 27);
  const seen = new Set();
  let replaced = 0;
  for (const part of read(dir + "map.json").polys) {
    const mid = i => {
      const axis = part.geometry.coordinates[0].map(p => p[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    const hit = landmarkPart(tower, part.tile, part.id, part.height, part.base, {longitude:mid(0), latitude:mid(1)});
    assert.equal(hit, !part.hide && part.height >= 35);
    if (hit) { replaced++; seen.add(part.tile.x + "/" + part.id); }
  }
  assert.equal(replaced, 29);
  assert.equal(seen.size, tower.parts.length);
  const model = registeredModels.get(tower.id).model;
  // 依次朝东北、西北、南三翼取剖面，检查外端和内端各自消失的高度。
  for (const [angle, outer, inner] of [[0,102,452], [120,73,398], [240,129,514]]) {
    const blocked = landmarkProjection(model, (report.yaw + angle) * Math.PI / 180);
    assert.ok(blocked(50, outer - 2) && !blocked(50, outer + 2));
    assert.ok(blocked(24, inner - 2) && !blocked(24, inner + 2));
    assert.ok(blocked(0, 827) && !blocked(1, 827));
  }
  const {vertices:v} = model;
  const top = [];
  for (let i=0; i<v.length; i+=6) {
    if (v[i+2] > 827.99) top.push([v[i], v[i+1]]);
  }
  assert.ok(top.length > 0);
  for (const j of [0,1]) close(top.reduce((sum,p)=>sum+p[j],0)/top.length,0,0.005);
  assert.equal(report.validation.length, 4);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
});

test("吉隆坡双子塔的双针沿连线分居两侧，空中桥四足连接，跨瓦片替换圆形附楼", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const dir = "docs/plan/petronas-towers-evidence/";
  const report = read(dir + "calibration.json");
  const recipe = read("landmarks/recipes/petronas-towers.json");
  const tower = landmarks.find(t => t.id === "petronas-towers");
  assert.equal(tower.asset.sha256, report.v3.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.equal(tower.bounds.height, 451.9);
  assert.equal(tower.parts.length, 26);
  const seen = new Set();
  let replaced = 0;
  for (const part of read(dir + "map.json").polys) {
    const mid = i => {
      const axis = part.geometry.coordinates[0].map(p => p[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    const hit = landmarkPart(tower, part.tile, part.id, part.height, part.base, {longitude:mid(0), latitude:mid(1)});
    assert.equal(hit, !part.hide && part.height >= 175);
    if (hit) { replaced++; seen.add(part.tile.x + "/" + part.id); }
  }
  assert.equal(replaced, 39);
  assert.equal(seen.size, tower.parts.length);
  const model = registeredModels.get(tower.id).model;
  const angle = report.yaw * Math.PI / 180;
  const blocked = landmarkProjection(model, angle);
  const side = landmarkProjection(model, angle + Math.PI/2);
  const {vertices:v} = model;
  // 直接读成品，确认两个塔尖都在各自中心正上方，不能把任一根针吸附到中点。
  for (const sign of [-1,1]) {
    const tips = [];
    for (let i=0; i<v.length; i+=6) {
      if (v[i+2] > 451.89 && v[i]*sign > 0) tips.push([v[i],v[i+1]]);
    }
    assert.ok(tips.length > 0);
    const mean = j => tips.reduce((sum,p)=>sum+p[j],0)/tips.length;
    close(mean(0),sign*report.separation/2*Math.cos(angle),0.005);
    close(mean(1),sign*report.separation/2*Math.sin(angle),0.005);
    assert.ok(blocked(sign*10, 170.2) && blocked(sign*10, 179.28));
    assert.ok(!blocked(sign*10, 169) && !blocked(sign*10, 180));
    assert.ok(blocked(sign*12.86,145.7) && !blocked(sign*8,145.7));
  }
  assert.ok(!blocked(0,145) && !blocked(0,250) && !blocked(0,451));
  assert.ok(side(44,184) && !side(44,186));
  assert.equal(report.validation.length, 4);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v3.images[id].edgePixels.median < report.v2.images[id].edgePixels.median);
  }
  assert.ok(report.v3.openingPixels.median < report.v2.openingPixels.median);
  assert.ok(report.v3.tipPixels.median < report.v2.tipPixels.median);
});

test("乐天世界塔按地图双瓣方向开缝，541 米空中桥遮挡视线，周围裙楼保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/lotte-world-tower-evidence/calibration.json");
  const recipe = read("landmarks/recipes/lotte-world-tower.json");
  const {polys} = read("docs/plan/lotte-world-tower-evidence/map.json");
  const tower = landmarks.find(t => t.id === "lotte-world-tower");
  assert.equal(report.v2.sha256, tower.asset.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.ok(report.centerSpread < 0.45);
  assert.ok(Math.abs(report.yaw + 90 - report.topAxis) < 5);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [555, 9]);
  assert.equal(tower.parts.length, 12);
  let replaced = 0;
  for (const part of polys) {
    const mid = i => {
      const axis = part.geometry.coordinates[0].map(p => p[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    const hit = landmarkPart(tower, part.tile, part.id, part.height, part.base, {longitude:mid(0), latitude:mid(1)});
    assert.equal(hit, !part.hide && part.height >= 146);
    if (hit) replaced++;
  }
  assert.equal(replaced, 31);
  const model = registeredModels.get(tower.id).model;
  const blocked = landmarkProjection(model, (report.yaw + 90) * Math.PI / 180);
  for (const z of [518, 530, 548]) {
    assert.ok(!blocked(0, z) && !blocked(-3, z) && !blocked(3, z));
    assert.ok(blocked(-5.1, z) && blocked(5.1, z));
  }
  assert.ok(blocked(0, 510) && blocked(0, 540.6));
  assert.equal(report.validation.length, 4);
  assert.ok(report.validation.every(id => !report.training.includes(id)));
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
  const {gap} = read("docs/plan/lotte-world-tower-evidence/observations.json")[42];
  assert.ok(report.validation.includes(42));
  for (const [i, [, left, right]] of gap.entries()) {
    assert.equal(report.v1.gapWidths[42][i], 0);
    assert.ok(Math.abs(report.v2.gapWidths[42][i] - (right-left)) < 2);
  }
});

test("台北 101 的八节塔身逐段外扩，塔尖与推算轴重合，购物中心保留", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/taipei-101-evidence/calibration.json");
  const recipe = read("landmarks/recipes/taipei-101.json");
  const {polys} = read("docs/plan/taipei-101-evidence/map.json");
  const tower = landmarks.find(t => t.id === "taipei-101");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.deepEqual([tower.latitude, tower.longitude], [report.latitude, report.longitude]);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.ok(report.centerSpread < 0.05);
  assert.equal(tower.bounds.height, 508);
  assert.equal(tower.parts.length, 7);
  let replaced = 0;
  for (const part of polys) {
    const coords = part.geometry.coordinates[0];
    const axis = i => coords.map(p => p[i]);
    const mid = a => (Math.max(...a) + Math.min(...a)) / 2;
    const point = {longitude:mid(axis(0)), latitude:mid(axis(1))};
    const hit = landmarkPart(tower, part.tile, part.id, part.height, part.base, point);
    assert.equal(hit, !part.hide && part.height >= 151);
    if (hit) replaced++;
  }
  assert.equal(replaced, 10);
  const { vertices, indices } = registeredModels.get(tower.id).model;
  const roof = [];
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i+2] > 507.999) roof.push([vertices[i], vertices[i+1]]);
  }
  assert.ok(roof.length > 0);
  for (const axis of [0,1]) {
    assert.ok(Math.abs(roof.reduce((sum,p) => sum+p[axis], 0)) / roof.length < 0.001);
  }
  // 在两层间取实际三角形横截面。避开如意、钱纹与顶部外挑檐口。
  const a = report.yaw * Math.PI / 180;
  const x = i => vertices[6*i]*Math.cos(a) + vertices[6*i+1]*Math.sin(a);
  function extent(h) {
    let max = -Infinity;
    for (let i = 0; i < indices.length; i++) {
      const p = indices[i], q = indices[i%3 === 2 ? i-2 : i+1];
      const z = vertices[6*p+2], w = vertices[6*q+2];
      if ((z < h) !== (w < h)) max = Math.max(max, x(p) + (x(q)-x(p))*(h-z)/(w-z));
    }
    return max;
  }
  for (let j = 0; j < 8; j++) {
    const rim = 390 - j*33.6;
    const bottom = extent(rim-27), top = extent(rim-7);
    assert.ok(bottom > 23.7 && bottom < 24.4);
    assert.ok(top-bottom > 1.5 && top-bottom < 2);
  }
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
  assert.ok(report.v2.validationPixels.p95 < report.v1.validationPixels.p95);
});
test("大阪城以两端金鯱中点为目标，保留同编号邻楼和地下石垣", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/osaka-castle-evidence/calibration.json");
  const recipe = read("landmarks/recipes/osaka-castle.json");
  const {polys} = read("docs/plan/osaka-castle-evidence/map.json");
  const tower = landmarks.find(t => t.id === "osaka-castle");
  assert.equal(tower.asset.sha256, report.v2.sha256);
  assert.equal(tower.latitude, report.latitude);
  assert.equal(tower.longitude, report.longitude);
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.deepEqual([tower.bounds.height, tower.bounds.foundationDepth], [54.8, 8]);
  assert.equal(tower.parts.length, 10);
  const matched = [];
  for (const part of polys) {
    const xy = part.geometry.coordinates[0];
    const mid = i => {
      const axis = xy.map(p => p[i]);
      return (Math.max(...axis) + Math.min(...axis)) / 2;
    };
    const point = {longitude:mid(0), latitude:mid(1)};
    const hit = landmarkPart(tower, part.tile, part.id, part.height, part.base, point);
    const detached = part.id === 22635910 && point.longitude < 135.52565;
    assert.equal(hit, !part.hide && part.height >= 5 && !detached);
    if (hit) matched.push(part);
  }
  assert.equal(matched.length, 12);
  assert.equal(matched.filter(p => p.tile.y === 6506).length, 5);
  const {model:{vertices}, compressed} = registeredModels.get(tower.id);
  const heights = vertices.filter((_, i) => i % 6 === 2);
  assert.equal(Math.min(...heights), -8);
  const peaks = [];
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i+2] > 54.799) peaks.push([vertices[i], vertices[i+1]]);
  }
  assert.ok(peaks.some(([,n]) => n > 6) && peaks.some(([,n]) => n < -6));
  for (const axis of [0, 1]) {
    assert.ok(Math.abs(peaks.reduce((sum, p) => sum+p[axis], 0)) / peaks.length < 0.001);
  }
  const raw = gunzipSync(compressed);
  for (const depth of [undefined, 7]) {
    assert.throws(() => decodeLandmark(raw, {...tower,bounds:{...tower.bounds,foundationDepth:depth}}), /坐标/);
  }
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(report.v2.images[id].tipError < report.v1.images[id].tipError);
  }
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
});
test("上海环球金融中心保留三个可见分部，塔冠开口贯通且两条天桥均能遮挡视线", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const report = read("docs/plan/shanghai-wfc-evidence/calibration.json");
  const recipe = read("landmarks/recipes/shanghai-wfc.json");
  const map = read("docs/plan/shanghai-wfc-evidence/map.json");
  const tower = landmarks.find(target => target.id === "shanghai-wfc");
  assert.equal(report.v2.sha256, tower.asset.sha256);
  assert.equal(tower.bounds.height, 492);
  assert.equal(tower.parts.length, 3);
  for (const part of map.polys) {
    assert.equal(!!landmarkPart(tower, tower.tile, part.id, part.height, part.base, tower), !part.hide);
  }
  assert.equal(report.yaw, recipe.frame.yawDegrees);
  assert.deepEqual(report.center, recipe.frame.center);
  assert.ok(Math.abs(report.roofDirection - report.yaw) < 1);
  const blocked = landmarkProjection(registeredModels.get(tower.id).model, report.yaw * Math.PI / 180, report.axis);
  assert.ok(blocked(0, 439) && blocked(0, 474));
  assert.ok(!blocked(0, 455) && !blocked(20, 455) && blocked(33, 455));
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].openingIoU > report.v1.images[id].openingIoU);
  }
  assert.ok(report.v2.validationPixels.median < report.v1.validationPixels.median);
});

test("东方明珠的三柱方向、塔尖、地图分部与实拍复核对应当前模型", () => {
  const read = file => JSON.parse(readFileSync(new URL("../../" + file, import.meta.url)));
  const recipe = read("landmarks/recipes/oriental-pearl.json");
  const report = read("docs/plan/oriental-pearl-evidence/calibration.json");
  const map = read("docs/plan/oriental-pearl-evidence/map.json");
  const pearl = landmarks.find(target => target.id === "oriental-pearl");
  assert.equal(pearl.asset.sha256, report.v3.sha256);
  assert.equal(pearl.bounds.height, 468);
  assert.equal(pearl.parts.length, 34);
  assert.equal(map.polys.length, 34);
  for (const { id, height, base } of map.polys) {
    assert.ok(landmarkPart(pearl, pearl.tile, id, height, base, pearl));
  }
  assert.equal(recipe.frame.yawDegrees, report.yaw);
  assert.equal(report.columnResiduals.length, 3);
  assert.ok(report.braceResidualRms < 3);
  const { vertices } = registeredModels.get(pearl.id).model;
  let count = 0, east = 0, north = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < 467.999) continue;
    count++;
    east += vertices[i];
    north += vertices[i + 1];
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
  const widths = report.capsule.widthErrorPixels;
  assert.ok(widths[16] < Math.min(widths[14], widths[19]));
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id) && !report.diagnostic.includes(id));
    assert.ok(report.v3.images[id].edgePixels.median < report.v2.images[id].edgePixels.median);
    close(report.v3.images[id].tipDegrees, report.v2.images[id].tipDegrees, .001);
  }
  assert.ok(report.v3.validationPixels.p95 < report.v2.validationPixels.p95);
});

test("上海中心的十层轮廓拟合、塔轴偏移及实拍记录对应当前模型", () => {
  const report = JSON.parse(readFileSync(new URL("../../docs/plan/shanghai-tower-evidence/calibration.json", import.meta.url)));
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/shanghai-tower.json", import.meta.url)));
  assert.equal(report.v2.sha256, shanghaiTower.asset.sha256);
  assert.equal(report.sections.length, 10);
  assert.equal(report.yaw, recipe.frame.yawDegrees);
  assert.deepEqual(report.center, recipe.frame.center);
  const a = report.yaw * Math.PI / 180;
  const [x, y] = report.center;
  close(y * Math.sin(a) - x * Math.cos(a), report.axis[0], .001);
  close(-x * Math.sin(a) - y * Math.cos(a), report.axis[1], .001);
  assert.equal(shanghaiTower.bounds.height, 632);
  assert.equal(shanghaiTower.latitude, 31.235511180721932);
  assert.equal(shanghaiTower.longitude, 121.50132179260254);
  assert.equal(report.validation.length, 3);
  for (const id of report.validation) {
    assert.ok(!report.training.includes(id));
    assert.ok(report.v2.images[id].edgePixels.median < report.v1.images[id].edgePixels.median);
  }
});

test('上海中心确认全部十五个分部后替换并保留邻楼，下载失败或缺少分部时保留普通建筑',async()=>{
  const original=globalThis.fetch,target=shanghaiTower,meta={maxzoom:14,tiles:['https://example.test/planet/v1/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  const x=Math.round(((target.longitude+180)/360*2**14-target.tile.x)*8192),y=Math.round(((1-Math.asinh(Math.tan(target.latitude*Math.PI/180))/Math.PI)/2*2**14-target.tile.y)*8192);
  const map = JSON.parse(readFileSync(new URL("../../docs/plan/shanghai-tower-evidence/map.json", import.meta.url)));
  const parts = map.polys.filter(p => !p.hide).map(({id,height,base})=>({id,height,base,rings:[rectangle(x-8,y-8,16,16)]}));
  assert.equal(parts.length,15);
  assert.equal(target.parts.length,15);
  parts.push({height:40,base:0,rings:[rectangle(x+150,y,40,40)]});
  globalThis.fetch=async url=>new Response(String(url).endsWith('meta')?JSON.stringify(meta):String(url).endsWith(`/14/${target.tile.x}/${target.tile.y}.pbf`)?fixture(parts):fixture([]));
  try{
    clearBuildingCache();const result=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:9}),async item=>registeredModels.get(item.id).model);
    assert.equal(landmarkStatus(result,target).phase,'applied');assert.equal(result.status.polygons,1);assert.equal(result.meshes.filter(m=>m.anchor).length,1);
    assert.equal(result.status.triangles,registeredModels.get(target.id).model.indices.length/3+result.meshes.filter(m=>!m.anchor).reduce((sum,m)=>sum+m.vertices.length/18,0));
    const failed=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:9}),async()=>{throw Error('unavailable');});
    assert.equal(landmarkStatus(failed,target).phase,'fallback');assert.equal(failed.status.polygons,16);assert.ok(!failed.meshes.some(m=>m.anchor));
    clearBuildingCache();
    parts.shift();
    const partial=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:9}),async item=>registeredModels.get(item.id).model);
    assert.equal(landmarkStatus(partial,target).phase,'fallback');
    assert.equal(partial.status.polygons,15);
    assert.ok(!partial.meshes.some(m=>m.anchor));
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test("东京塔 Blender 模型的瞄准点、朝向与实拍复核记录和当前成品一致", () => {
  const recipe = JSON.parse(readFileSync(new URL("../../landmarks/recipes/tokyo-tower.json", import.meta.url)));
  const result = JSON.parse(readFileSync(new URL("../../docs/plan/tokyo-tower-evidence/calibration.json", import.meta.url)));
  assert.equal(tokyoTower.asset.sha256, result.v2.sha256);
  assert.equal(tokyoTower.credit.author, "Tamatamatori");
  assert.equal(tokyoTower.credit.license, "CC BY 4.0");
  assert.equal(tokyoTower.bounds.height, 333);
  assert.equal(recipe.frame.yawDegrees, result.yaw);
  assert.ok(result.v2.validationPixels.median < result.v1.validationPixels.median);
  const { vertices } = registeredModels.get(tokyoTower.id).model;
  let count = 0, east = 0, north = 0;
  for (let i = 0; i < vertices.length; i += 6) {
    if (vertices[i + 2] < 332.999) continue;
    count++;
    east += vertices[i];
    north += vertices[i + 1];
  }
  assert.ok(count > 0 && Math.hypot(east, north) / count < 0.001);
});

test('东京塔替换十一类塔身但保留 FootTown，晴空塔可在同一场景独立应用',async()=>{
  const original=globalThis.fetch,target=tokyoTower,meta={maxzoom:14,tiles:['https://example.test/planet/tokyo/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  const x=Math.round(((target.longitude+180)/360*2**14-target.tile.x)*8192),y=Math.round(((1-Math.asinh(Math.tan(target.latitude*Math.PI/180))/Math.PI)/2*2**14-target.tile.y)*8192);
  // 独立固定 OpenFreeMap 20261220_080001_pt 的 14/14551/6452 塔身签名，轮廓用合成矩形。
  const parts = [
    [12449670040,7], [12449670080,40], [171335723,53], [171335730,66],
    [171335740,77], [171335750,88], [171335763,97], [171335770,106],
    [171335783,120], [3138152462,130,120], [3156575190,150],
  ].map(([id,height,base=0])=>({id,height,base,rings:[rectangle(x-2,y-2,4,4)]}));
  parts.push({id:42473133,height:20,base:0,rings:[rectangle(x-40,y-30,80,60)]});
  globalThis.fetch=async url=>new Response(String(url).endsWith('meta')?JSON.stringify(meta):String(url).endsWith(`/14/${target.tile.x}/${target.tile.y}.pbf`)?fixture(parts):fixture([]));
  try{
    clearBuildingCache();const result=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:12}),async item=>registeredModels.get(item.id).model);
    assert.equal(landmarkStatus(result,target).phase,'applied');assert.equal(landmarkStatus(result,target).message.includes('画面待验'),target.validation.visual==='pending');
    assert.equal(landmarkStatus(result,skytree).phase,'applied');assert.equal(result.meshes.filter(m=>m.anchor).length,2);assert.equal(result.status.polygons,1,'FootTown is retained');
    assert.equal(landmarkStatus(result,target).ground,12);assert.equal(landmarkStatus(result,target).reason,undefined);
    assert.ok(!landmarkPart(target,target.tile,42473133,20,0,target));assert.ok(result.status.triangles<=BUILDING_MAX_TRIANGLES);
    const failed=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:12}),async item=>{if(item.id===target.id)throw Error('Tokyo only');return registeredModels.get(item.id).model;});
    assert.equal(landmarkStatus(failed,target).phase,'fallback');assert.equal(landmarkStatus(failed,skytree).phase,'applied');assert.equal(failed.status.polygons,parts.length);
    assert.equal(landmarkStatus(failed,target).reason,'failed');assert.equal(landmarkStatus(failed,target).ground,undefined);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test('没有粗分部映射时近处保留源数据；预算不足的远景模型不下载',async()=>{
  const original=globalThis.fetch,target=tokyoTower,parts=target.parts,triangles=target.asset.triangles;
  const meta={maxzoom:14,tiles:['https://example.test/planet/budget/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  globalThis.fetch=async url=>new Response(String(url).endsWith('meta')?JSON.stringify(meta):fixture([]));const calls=[];
  const loader=async item=>{calls.push(item.id);return registeredModels.get(item.id).model;};
  try{
    target.parts=[];clearBuildingCache();let result=await loadBuildings(target,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:0}),loader);
    assert.equal(landmarkStatus(result,target).phase,'fallback');assert.match(landmarkStatus(result,target).message,/对应关系未确认/);assert.ok(!calls.includes(target.id));
    assert.equal(landmarkStatus(result,target).reason,'unconfirmed');
    target.parts=parts;target.asset.triangles=BUILDING_MAX_TRIANGLES;calls.length=0;clearBuildingCache();
    // East of both towers: Skytree is nearer, receives budget first.
    result=await loadBuildings({longitude:139.95,latitude:skytree.latitude},'https://example.test/meta','dem',new AbortController().signal,async()=>({height:0}),loader);
    assert.equal(landmarkStatus(result,skytree).phase,'applied');assert.match(landmarkStatus(result,target).message,/预算不足/);assert.ok(!calls.includes(target.id));assert.ok(result.status.limited);
    assert.equal(landmarkStatus(result,target).reason,'budget');
  }finally{target.parts=parts;target.asset.triangles=triangles;globalThis.fetch=original;clearBuildingCache();}
});

test('同城双地标索引网格在 GL 替身共享场景绘制并全部释放',async()=>{
  const {gl,state,resources,draws}=fakeGL(),before=new Map(state),meshes=[skytree,tokyoTower].map(target=>({tile:target.tile,...registeredModels.get(target.id).model,anchor:{...target,ellipsoidalHeight:10}}));
  const layer=new BuildingLayer(()=>{},'tiles','dem',async()=>({meshes,status:{...emptyBuildings,phase:'ready'}}));
  layer.onAdd(map,gl);layer.setScene({...initialPlan,layers:{...initialPlan.layers,buildings:true}},environment,[0,0,1]);await Promise.resolve();layer.render(gl,cameraInput);
  assert.equal(draws.length,2);assert.ok(draws.every(d=>d.type===gl.UNSIGNED_INT&&d.index));assert.deepEqual(draws.map(d=>d.count),meshes.map(m=>m.indices.length));assert.deepEqual(state,before);
  layer.onRemove();assert.equal(resources.size,0);assert.deepEqual(state,before);
});
test('地标局部ENU转换与独立ECEF矩阵相符，保留远景曲率及三维尺度',()=>{
  const axis=p=>{const a=p.latitude*Math.PI/180,b=p.longitude*Math.PI/180;return [[-Math.sin(b),Math.cos(b),0],[-Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)],[Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]];};
  const anchor={...skytree,ellipsoidalHeight:4};
  for(const eye of [{latitude:35.70698835542723,longitude:139.79386910980952,ellipsoidalHeight:104},{latitude:35.70698835542723,longitude:139.765,ellipsoidalHeight:104},{latitude:35.75,longitude:139.81,ellipsoidalHeight:5},{latitude:35.98,longitude:139.81,ellipsoidalHeight:104},{latitude:36.16,longitude:139.81,ellipsoidalHeight:104}]){
    const f=landmarkFrame(eye,anchor),a=axis(anchor),b=axis(eye),origin=geodeticEcef(eye),base=geodeticEcef(anchor);
    for(const p of [[0,0,0],[32,-40,0],[0,0,634]]){
      const dest=base.map((v,i)=>v+a.reduce((s,ax,j)=>s+ax[i]*p[j],0)),d=dest.map((v,i)=>v-origin[i]);
      const independent=b.map(ax=>ax.reduce((s,v,i)=>s+v*d[i],0));
      const actual=f.base.map((v,i)=>v+p.reduce((s,x,j)=>s+x*f.basis[j*3+i],0));actual.forEach((v,i)=>close(v,independent[i],1e-8));
    }
  }
  assert.ok(skytreeInRange({longitude:139.765,latitude:35.70698835542723}));assert.ok(skytreeInRange({longitude:139.7,latitude:35.7}));
  assert.ok(!skytreeInRange({longitude:139,latitude:35.7}));assert.ok(!skytreeInRange({longitude:skytree.longitude-180,latitude:-skytree.latitude}));
  const part=skytree.parts[0];assert.ok(skytreePart(skytree.tile,part.id,part.height,part.base,skytree));
  assert.ok(!skytreePart(skytree.tile,part.id,part.height,part.base,{longitude:139.8,latitude:35.7}));assert.ok(!skytreePart(skytree.tile,part.id,351,part.base,skytree));
});
test('晴空塔确认四分部后替换并保留邻楼，共用全场面数预算；模型失败及对应变化回退',async()=>{
  const original=globalThis.fetch,metadata={maxzoom:14,tiles:['https://example.test/planet/v1/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  const x=Math.round(((skytree.longitude+180)/360*2**14-skytree.tile.x)*8192),y=Math.round(((1-Math.asinh(Math.tan(skytree.latitude*Math.PI/180))/Math.PI)/2*2**14-skytree.tile.y)*8192);
  // © OpenStreetMap contributors，OpenFreeMap 20261220_080001_pt 实际分部和合成轮廓。
  const parts = [[3623514152,350,290],[2882691482,450,0],[5579385930,497,0],[3623514142,634,0]]
    .map(([id,height,base])=>({id,height,base,rings:[rectangle(x-8,y-8,16,16)]}));
  parts.push({height:40,base:0,rings:[rectangle(x+120,y,40,40)]});
  let change=false;globalThis.fetch=async url=>new Response(String(url).endsWith('meta')?JSON.stringify(metadata):String(url).endsWith('/14/14554/6450.pbf')?fixture(change?parts.slice(1):parts):fixture([]));
  const elevation=async()=>({height:7}),signal=new AbortController().signal;
  try{
    clearBuildingCache();let result=await loadBuildings(skytree,'https://example.test/meta','dem',signal,elevation,async()=>model);
    assert.equal(landmarkStatus(result).phase,'applied');assert.equal(result.status.polygons,1);assert.equal(result.meshes.filter(m=>m.anchor).length,1);assert.ok(result.status.triangles<=BUILDING_MAX_TRIANGLES);assert.equal(result.meshes.find(m=>m.anchor).anchor.ellipsoidalHeight,7);
    result=await loadBuildings(skytree,'https://example.test/meta','dem',signal,elevation,async()=>{throw new Error('network');});assert.equal(landmarkStatus(result).phase,'fallback');assert.equal(result.status.polygons,5);assert.ok(!result.meshes.some(m=>m.anchor));
    change=true;clearBuildingCache();result=await loadBuildings(skytree,'https://example.test/meta','dem',signal,elevation,async()=>{throw new Error('must not load');});assert.equal(landmarkStatus(result).phase,'fallback');assert.equal(result.status.polygons,4);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});
test('实际图层同时绘制索引地标与普通体块，索引归属VAO并回收全部资源',async()=>{
  const {gl,state,resources,draws}=fakeGL(),before=new Map(state);
  const coarse={tile:skytree.tile,vertices:new Float32Array(buildingGeometry(polygon,0,0))};
  const fine={tile:skytree.tile,...model,anchor:{...skytree,ellipsoidalHeight:7}};
  const layer=new BuildingLayer(()=>{},'tiles','dem',async()=>({meshes:[fine,coarse],status:{...emptyBuildings,phase:'ready'}}));
  layer.onAdd(map,gl);layer.setScene({...initialPlan,layers:{...initialPlan.layers,buildings:true}},environment,[0,0,1]);await Promise.resolve();layer.render(gl,cameraInput);
  assert.equal(draws.length,2);assert.equal(draws[0].count,model.indices.length);assert.equal(draws[0].type,gl.UNSIGNED_INT);assert.ok(draws[0].index);assert.ok(!draws[1].index);assert.deepEqual(state,before);
  layer.onRemove();assert.equal(resources.size,0);assert.deepEqual(state,before);
});

test('地标50公里上限不扩大普通瓦片窗口，曲率使远处基座下沉而非沿平地悬浮',()=>{
  assert.equal(LANDMARK_RADIUS,50000);assert.equal(BUILDING_RADIUS,5000);
  const pointAt=north=>({latitude:skytree.latitude+north/111000,longitude:skytree.longitude});
  for(const nominal of [10000,30000,49000]){
    const eye={...pointAt(nominal),ellipsoidalHeight:100};const f=landmarkFrame(eye,{...skytree,ellipsoidalHeight:0});
    const distance=skytreeDistance(eye);assert.ok(distance>nominal*.995&&distance<nominal*1.005);assert.ok(skytreeInRange(eye));
    assert.ok(f.base[2]<-100-nominal**2/(2*6500000));assert.ok(f.base[2]>-100-nominal**2/(2*6200000));
    assert.ok(!buildingTiles(eye).tiles.some(t=>t.x===skytree.tile.x&&t.y===skytree.tile.y));
  }
  assert.ok(skytreeInRange(pointAt(50000)));assert.ok(!skytreeInRange(pointAt(50300)));
});

test('较大预算在保留地标的同时增加普通建筑，仍受面数和轮廓点双重上限约束',()=>{
  const candidates=Array.from({length:30000},(_,i)=>({id:String(i),height:20,points:5,triangles:10,east:(i%20)*200,north:Math.floor(i/20)%20*200,footprint:10}));
  const old=selectBuildings(candidates,80000,120000-model.indices.length/3),next=selectBuildings(candidates,BUILDING_MAX_POINTS,BUILDING_MAX_TRIANGLES-model.indices.length/3);
  assert.equal(old.selected.length,Math.floor((120000-model.indices.length/3)/10));
  assert.equal(next.selected.length,Math.floor((BUILDING_MAX_TRIANGLES-model.indices.length/3)/10));
  assert.ok(next.selected.length>old.selected.length);assert.ok(next.points<=BUILDING_MAX_POINTS);assert.ok(next.triangles+model.indices.length/3<=BUILDING_MAX_TRIANGLES);assert.ok(next.limited);
  const pointBound=selectBuildings(candidates,100,BUILDING_MAX_TRIANGLES);assert.equal(pointBound.points,100);
});

test('五公里外的地标无需远处MVT或粗分部，失败不假称保留粗体块，范围外不读取模型',async()=>{
  const original=globalThis.fetch,requests=[];const metadata={maxzoom:14,tiles:['https://example.test/planet/v1/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  globalThis.fetch=async url=>{requests.push(String(url));return new Response(String(url).endsWith('meta')?JSON.stringify(metadata):fixture([]));};
  const signal=new AbortController().signal,point={longitude:139.5,latitude:skytree.latitude};let modelCalls=0;
  try{
    clearBuildingCache();const result=await loadBuildings(point,'https://example.test/meta','dem',signal,async()=>({height:8}),async target=>{if(target.id!==skytree.id)throw Error('fixture only');modelCalls++;return model;});
    assert.equal(result.status.phase,'ready');assert.equal(result.status.polygons,0);assert.equal(landmarkStatus(result).phase,'applied');assert.ok(landmarkStatus(result).distance>27000);assert.equal(result.status.triangles,model.indices.length/3);
    assert.equal(modelCalls,1);assert.ok(!requests.some(r=>r.endsWith('/14554/6450.pbf')));assert.equal(result.status.tiles,buildingTiles(point).tiles.length);
    const failed=await loadBuildings(point,'https://example.test/meta','dem',signal,async()=>({height:8}),async()=>{throw Error('model unavailable');});assert.equal(failed.status.phase,'empty');assert.equal(landmarkStatus(failed).phase,'fallback');assert.match(landmarkStatus(failed).message,/未加载对应粗体块/);assert.equal(failed.meshes.length,0);
    await loadBuildings({longitude:139,latitude:skytree.latitude},'https://example.test/meta','dem',signal,async()=>({height:8}),async()=>{modelCalls++;return model;});assert.equal(modelCalls,1);
    const abort=new AbortController();await assert.rejects(loadBuildings(point,'https://example.test/meta','dem',abort.signal,async()=>({height:8}),async()=>{abort.abort();return model;}),{name:'AbortError'});
  }finally{globalThis.fetch=original;clearBuildingCache();}
});

test('普通窗口边缘仅部分粗分部入选时，仍按整块源瓦片确认替换，避免五公里断层',async()=>{
  const original=globalThis.fetch,point={latitude:skytree.latitude+5000/111000,longitude:skytree.longitude};
  const x=Math.round(((skytree.longitude+180)/360*2**14-skytree.tile.x)*8192),y=Math.round(((1-Math.asinh(Math.tan(skytree.latitude*Math.PI/180))/Math.PI)/2*2**14-skytree.tile.y)*8192);
  const parts=skytree.parts.map((p,i)=>({...p,rings:[rectangle(x-2,y+(i-1)*120-2,4,4)]}));
  const meta={maxzoom:14,tiles:['https://example.test/planet/edge/{z}/{x}/{y}.pbf'],vector_layers:[{id:'building'}]};
  let missing=false;globalThis.fetch=async url=>new Response(String(url).endsWith('meta')?JSON.stringify(meta):String(url).endsWith('/14554/6450.pbf')?fixture(missing?parts.slice(1):parts):fixture([]));
  try{
    clearBuildingCache();const result=await loadBuildings(point,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:0}),async()=>model);
    assert.equal(landmarkStatus(result).phase,'applied');assert.equal(result.status.polygons,0);assert.equal(result.meshes.length,1);
    const fallback=await loadBuildings(point,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:0}),async()=>{throw Error('fail');});assert.equal(landmarkStatus(fallback).phase,'fallback');assert.ok(fallback.status.polygons>0&&fallback.status.polygons<3);
    missing=true;clearBuildingCache();const changed=await loadBuildings(point,'https://example.test/meta','dem',new AbortController().signal,async()=>({height:0}),async()=>{throw Error('must not load');});assert.match(landmarkStatus(changed).message,/对应关系未确认/);
  }finally{globalThis.fetch=original;clearBuildingCache();}
});
