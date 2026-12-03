import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';

// Windows 上 fs.cpSync 递归复制目录会在目标路径走 \\?\ 前缀时报
// EIO "Access is denied"（Node 22 / 24 均可复现），这里改为逐层建目录 +
// 逐文件复制，行为一致且跨平台稳定。
function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(src, dest);
    else if (entry.isFile()) fs.copyFileSync(src, dest);
  }
}

const target = path.resolve(
  process.argv[2] || 'server/data/backups/' + new Date().toISOString().replace(/[:.]/g, '-'),
);
if (fs.existsSync(target)) throw new Error('备份目录已存在，请使用新的目录');
fs.mkdirSync(target, { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || 'server/data/xiaoshili.db', { readOnly: true });
await backup(db, path.join(target, 'xiaoshili.db'));
db.close();
const uploads = path.resolve(process.env.UPLOAD_DIR || 'server/data/uploads');
if (target === uploads || target.startsWith(uploads + path.sep))
  throw new Error('备份目标不能位于上传目录中');
if (fs.existsSync(uploads)) copyTree(uploads, path.join(target, 'uploads'));

const dbSize = fs.statSync(path.join(target, 'xiaoshili.db')).size;
const files = fs.existsSync(path.join(target, 'uploads'))
  ? fs.readdirSync(path.join(target, 'uploads')).length
  : 0;
console.log(`数据库与上传文件备份完成：${target}`);
console.log(`  xiaoshili.db ${dbSize} bytes，uploads ${files} 个文件`);
console.log('加密密钥须另行安全保存；生产环境请使用外部受保护存储并定期验证恢复。');
