import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../menu/'+name,import.meta.url),'utf8');
const bundled=read('index.html')
 .replace('<head>','<head><base href="https://rhythmnrails.com/menu/">')
 .replace(/<link rel="stylesheet" href="(?:\.\.\/menu\/)?([^"?]+)(?:\?[^"]*)?">/g,(_,name)=>'<style>'+read(name)+'</style>')
 .replace(/<script src="(pages.js|manager.js)(?:\?[^"]*)?"><\/script>/g,(_,name)=>'<script>'+read(name)+'</script>')
 .replace('<script defer src="visits.js"></script>','')
 .replace('href="/admin"','href="https://admin.rhythmnrails.com/admin"');
writeFileSync(new URL('./menu-bundle.html',import.meta.url),bundled);
