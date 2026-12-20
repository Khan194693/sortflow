import fs from 'node:fs/promises';
const output = 'dist';
const original = 'https://sortflow.sortflow.workers.dev/';
const cloud = process.env.CF_PAGES_URL;
let url = process.env.SORTFLOW_SITE_URL;
if (!url && cloud) {
  const name = new URL(cloud).hostname.split('.');
  if (name.at(-2)==='pages' && name.at(-1)==='dev') url = 'https://' + name.slice(-3).join('.') + '/';
}
url = new URL(url || original).href;
if(!url.startsWith('https://') || !url.endsWith('/')) throw new Error('Use an HTTPS site URL ending in /.');
await fs.rm(output,{recursive:true,force:true}); await fs.mkdir(output);
const files=['index.html','portal.css','boot.js','session.js','workspace.js','config.js','cloud.js','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','mountains.jpg','social-preview.png','robots.txt','sitemap.xml','.nojekyll','_headers','googlea558ef911cc372d2.html','recover.html'];
for(const name of files){
 if(['index.html','robots.txt','sitemap.xml'].includes(name)){
  const s=await fs.readFile(name,'utf8');
  await fs.writeFile(output+'/'+name,s.replaceAll(original,url));
 } else await fs.copyFile(name,output+'/'+name);
}
console.log('Built SortFlow for',url);
