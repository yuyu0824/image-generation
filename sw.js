/* OVO NovelAI 离线壳：网络优先，断网时回退缓存。
 * 只处理同源 GET 静态文件；API（其他域名）不经过这里，始终保持实时请求。
 * 版本号变更会清理旧缓存；页面每次联网访问都会顺便刷新缓存内容。 */
const CACHE='ovo-shell-v1';
const SHELL=['./','./manifest.json','./icon-192.png','./icon-512.png'];

self.addEventListener('install',e=>{
  e.waitUntil(
    caches.open(CACHE)
      .then(c=>Promise.allSettled(SHELL.map(u=>c.add(u))))
      .then(()=>self.skipWaiting())
  );
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;
  e.respondWith(
    (req.mode==='navigate'
      ? fetch(req.url,{cache:'no-cache',credentials:'same-origin'})
      : fetch(req,{cache:'no-cache'})
    ).then(res=>{
      if(res&&res.ok){
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put(req,copy)).catch(()=>{});
      }
      return res;
    }).catch(async()=>{
      const cached=await caches.match(req,{ignoreSearch:true});
      if(cached)return cached;
      if(req.mode==='navigate'){
        const shell=await caches.match('./');
        if(shell)return shell;
      }
      return new Response('离线且没有缓存',{status:503,statusText:'Offline',headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })
  );
});
