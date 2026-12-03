import os from 'node:os';
const addresses=Object.values(os.networkInterfaces()).flat().filter(a=>a?.family==='IPv4'&&!a.internal);
const lan=addresses.find(a=>a.address.startsWith('192.168.'))||addresses.find(a=>a.address.startsWith('10.'))||addresses[0];
export const apiBase=process.env.VITE_API_BASE || `http://${lan?.address||'127.0.0.1'}:3000`;
export const assetBase=process.env.VITE_ASSET_BASE || apiBase;
