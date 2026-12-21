import {mkdir,cp,readdir,rm,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),out=new URL('../dist/',import.meta.url);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const entry of await readdir(root,{withFileTypes:true})){
 if(entry.isFile()&&['index.html','style.css','script.js','contact.js','black-water.js'].includes(entry.name))await cp(new URL(entry.name,root),new URL(entry.name,out));
}
await cp(new URL('cv/',root),new URL('cv/',out),{recursive:true});
await cp(new URL('img/',root),new URL('img/',out),{recursive:true});
await writeFile(new URL('_routes.json',out),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
await writeFile(new URL('_headers',out),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=86400\n  Content-Security-Policy-Report-Only: default-src \u0027self\u0027; script-src \u0027self\u0027 https://challenges.cloudflare.com; style-src \u0027self\u0027; img-src \u0027self\u0027 https://cdn.jsdelivr.net data:; connect-src \u0027self\u0027 https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; font-src \u0027self\u0027; object-src \u0027none\u0027; base-uri \u0027none\u0027; form-action \u0027self\u0027; frame-ancestors \u0027none\u0027;\n");
console.log('Static build: dist/ (no secrets, archive copies, source or tests)');
