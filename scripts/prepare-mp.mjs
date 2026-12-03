import fs from 'node:fs';
import path from 'node:path';
import { assetBase } from './build-env.mjs';
const root=path.resolve('dist/build/mp-weixin');
const images=path.join(root,'static','images');
if(!fs.existsSync(root)) throw new Error('请先构建微信小程序');
if(!/^https?:\/\//.test(assetBase)) throw new Error('图片服务地址无效');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
for(const file of walk(root).filter(f=>/\.(js|wxml|wxss)$/.test(f))) {
 const source=fs.readFileSync(file,'utf8');
 const replaced=source.replace(/(["'`])\/static\/images\//g,(_,quote)=>quote+assetBase.replace(/\/$/,'')+'/static/images/');
 if(source!==replaced)fs.writeFileSync(file,replaced);
}
// Only exclude generated image copies after rewriting their references. Source assets remain intact.
if(path.dirname(path.dirname(images))!==root)throw new Error('Unexpected build image path');
// Exclude generated image copies from upload; keeping them avoids races with local build watchers.
const configPath=path.join(root,'project.config.json');
const config=JSON.parse(fs.readFileSync(configPath,'utf8'));config.setting.urlCheck=true;config.packOptions ||= {};config.packOptions.ignore=(config.packOptions.ignore||[]).filter(i=>i.value!=='static/images');config.packOptions.ignore.push({type:'folder',value:'static/images'});fs.writeFileSync(configPath,JSON.stringify(config,null,2));
const files=walk(root).filter(file=>!file.startsWith(images+path.sep));const bytes=files.reduce((sum,file)=>sum+fs.statSync(file).size,0);
console.log(`微信构建资源合计 ${(bytes/1024).toFixed(0)} KB；图片由配置的 API / 资源域名加载。`);
if(bytes>2*1024*1024)throw new Error('生成文件超过保守 2 MB 预算，请检查微信上传包体');
