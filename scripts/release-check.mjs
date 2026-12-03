import fs from 'node:fs';
const manifest=JSON.parse(fs.readFileSync('src/manifest.json','utf8'));
const errors=[];
if(!/^wx[a-zA-Z0-9]+$/.test(manifest['mp-weixin'].appid||''))errors.push('需要真实微信 AppID');
for(const key of ['VITE_API_BASE','VITE_ASSET_BASE'])if(!/^https:\/\//.test(process.env[key]||''))errors.push(key+' 必须配置为正式 HTTPS 地址');
if(errors.length){console.error('正式构建被阻止：\n'+errors.join('\n'));process.exit(1);}
console.log('正式构建配置检查通过；合法域名、隐私声明和主体信息仍需在微信后台确认。');
