// Replay cached, versioned real MVT with identical model and synthetic flat DEM.
// Frozen Skytree-only asset set: only point/triangle caps differ, not later landmarks.
// No network or GPU benchmark.
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {stripTypeScriptTypes} from 'node:module';import {gunzipSync} from 'node:zlib';
import {loadBuildings,clearBuildingCache,extractBuildingTile} from '../src/io/buildings.ts';import {decodeLandmark,landmarks} from '../src/domain/buildings/landmarks.ts';
const loaderUrl=new URL('../src/io/buildings.ts',import.meta.url);let code=await readFile(loaderUrl,'utf8');
if(code.split('BUILDING_MAX_POINTS, BUILDING_MAX_TRIANGLES,').length!==2)throw Error('Budget import signature changed');
code=code.replace('BUILDING_MAX_POINTS, BUILDING_MAX_TRIANGLES,','').replaceAll('BUILDING_MAX_POINTS','80000').replaceAll('BUILDING_MAX_TRIANGLES','120000');
code=stripTypeScriptTypes(code,{mode:'transform'}).replace(/from "(\.[^"]+)"/g,(_,p)=>`from "${new URL(p,loaderUrl).href}"`);
await mkdir('.cache/landmark-distance',{recursive:true});
await writeFile('.cache/landmark-distance/old-loader.mjs',code);const old=await import(new URL('../.cache/landmark-distance/old-loader.mjs',import.meta.url).href);
// Both v1 geometry and the three historical part signatures belong to the frozen tile set.
const archived=path=>execFileSync('git',['show','dcc61bff1016c7ee79699e6d9c98ccb1b57d2a02:'+path],{maxBuffer:4*1024*1024});
const skytree=JSON.parse(archived('src/data/landmarks.generated.json')).find(t=>t.id==='tokyo-skytree');
const model=decodeLandmark(gunzipSync(archived('public/landmarks/'+skytree.asset.file)),skytree),version='20261101_080013_pt',meta={maxzoom:14,tiles:[`https://tiles.openfreemap.org/planet/${version}/{z}/{x}/{y}.pbf`],vector_layers:[{id:'building'}]};
const native=globalThis.fetch,requests=[];globalThis.fetch=async url=>{
 if(String(url).endsWith('/meta'))return new Response(JSON.stringify(meta));
 const m=String(url).match(/\/(14)\/(\d+)\/(\d+)\.pbf$/);if(!m)throw Error('Unexpected URL '+url);
 const name=`${version}-${m[1]}-${m[2]}-${m[3]}.pbf`;let b;
 try{b=await readFile('.cache/building-assessment/storage/'+name);}catch{b=await readFile('.cache/building-distance/'+name);}
 requests.push({url:String(url),bytes:b.length,buildingBytes:extractBuildingTile(b).length,sha256:createHash('sha256').update(b).digest('hex')});return new Response(b);
};
const current=landmarks.splice(0,landmarks.length,skytree);
const results=[];try{for(const point of [{name:'original-skytree',latitude:35.70698835542723,longitude:139.79386910980952},{name:'shanghai',latitude:31.2397,longitude:121.5008}]){
 const pairs=[];for(const [name,loader,clear] of [['old-120k-80k',old.loadBuildings,old.clearBuildingCache],['new-300k-160k',loadBuildings,clearBuildingCache]]){
 clear();requests.length=0;const t=performance.now(),result=await loader(point,'https://audit.test/meta','synthetic-zero',new AbortController().signal,async()=>({height:0}),async target=>{if(target.id!==skytree.id)throw Error("Frozen comparison includes Skytree only");return model;});
 pairs.push({name,status:result.status,cpuMilliseconds:performance.now()-t,meshes:result.meshes.length,allFinite:result.meshes.every(m=>m.vertices.every(Number.isFinite)),requests:[...requests]});}
 results.push({point,pairs});console.log(JSON.stringify({point,pairs:pairs.map(p=>({name:p.name,status:p.status,cpuMilliseconds:p.cpuMilliseconds}))}));}
}finally{landmarks.splice(0,landmarks.length,...current);globalThis.fetch=native;clearBuildingCache();old.clearBuildingCache();}
if(!process.argv.includes('--dry-run'))await writeFile('docs/plan/landmark-distance-evidence/cpu-budget.json',JSON.stringify({checkedAt:new Date().toISOString(),scope:'Identical cached real MVT, synthetic flat DEM 0m, identical landmark; old pair changes only selected point/triangle caps. Node wall time is not GPU or browser frame performance.',results},null,2)+'\n');
