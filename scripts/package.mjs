import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
if(!['win32','darwin'].includes(process.platform))throw new Error('Installers require Windows or macOS.');
if(process.platform==='darwin'&&process.arch!=='arm64')throw new Error('Build and test this DMG on Apple Silicon.');
const target=process.platform==='win32'?'nsis':'dmg';
const result=spawnSync(process.execPath,['scripts/tauri.mjs','build','--bundles',target],{stdio:'inherit',env:process.env});
if(result.status!==0)process.exit(result.status??1);
if(target==='nsis') {
  // Check what the installer actually includes, independently of Cargo's staging directory.
  const script=fs.readFileSync('src-tauri/target/release/nsis/x64/installer.nsi','utf8');
  const resources=[...script.matchAll(/^\s*File \/a "\/oname=((?:backend|runtime)\\[^"]+)" "([^"]+)"/gm)];
  const expected=['backend','runtime'].flatMap(dir=>fs.readdirSync(path.join('dist',dir)).map(name=>path.join(dir,name)));
  assert.deepEqual(resources.map(([,dest])=>dest).sort(),expected.sort(),'NSIS resource list does not match the packaged backend and runtime');
  for(const [,dest,src] of resources) assert.equal(path.resolve(src),path.resolve('dist',dest));
}
const {version}=JSON.parse(fs.readFileSync('package.json','utf8'));
const source=path.join('src-tauri/target/release/bundle',target);
const extension=target==='nsis'?'.exe':'.dmg';
const file=fs.readdirSync(source).find(name=>name.endsWith(extension)&&name.includes(version));
if(!file)throw new Error('Installer not found.');
fs.mkdirSync('release',{recursive:true});
const name='CLI-Desk-'+version+'-'+(target==='nsis'?'Windows-x64-Setup.exe':'macOS-arm64.dmg');
fs.copyFileSync(path.join(source,file),path.join('release',name));
console.log('Installer: '+name+' ('+(fs.statSync(path.join('release',name)).size/1048576).toFixed(2)+' MiB; private Node runtime and system WebView)');
