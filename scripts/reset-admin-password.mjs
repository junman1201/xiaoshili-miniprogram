import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
const username=process.env.RESET_ACCOUNT;
const password=process.env.RESET_PASSWORD;
if(!username||!password||password.length<16) throw new Error('需通过环境变量设置 RESET_ACCOUNT 和至少 16 位 RESET_PASSWORD');
const db=new DatabaseSync(process.env.DB_PATH||'server/data/xiaoshili.db');
const account=db.prepare('SELECT id FROM accounts WHERE username=?').get(username);
if(!account)throw new Error('账号不存在');
const salt=crypto.randomBytes(16);const hash=salt.toString('base64url')+'.'+crypto.scryptSync(password,salt,64).toString('base64url');
db.exec('BEGIN IMMEDIATE');
try{db.prepare('UPDATE accounts SET password_hash=? WHERE id=?').run(hash,account.id);db.prepare("DELETE FROM sessions WHERE subject_type='staff' AND subject_id=?").run(account.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}finally{db.close();}
console.log('密码已更新，该账号的旧登录会话已失效。');
