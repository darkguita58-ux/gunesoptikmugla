// Google'a yalnızca Güneş Optik'in sabit site haritasını bildirir.
// Rapor okuyucusunun yetkisini ve dosyalarını değiştirmez.
import fs from 'node:fs'
import http from 'node:http'
import {once} from 'node:events'
import path from 'node:path'
import {randomBytes,createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

const site='https://gunesoptikmugla.com/'
const map=site+'sitemap.xml'
const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(site)
const submission=endpoint+'/sitemaps/'+encodeURIComponent(map)
const scope='https://www.googleapis.com/auth/webmasters'
const helper=new URL('../../UniCampus/tools/search-console/auth.mjs',import.meta.url)
const storage=path.join(process.env.LOCALAPPDATA||'.','GunesOptik','SearchConsole')
const keyFile=path.join(storage,'sitemap.dpapi')
const lastFile=path.join(storage,'sent.json')
const rnd=()=>randomBytes(24).toString('hex')

function requireTrue(ok,msg){
  if(!ok)throw new Error(msg)
}
function store(p,data){
  fs.mkdirSync(storage,{recursive:true})
  const tmp=p+'.'+rnd()
  fs.writeFileSync(tmp,data,{flag:'wx',mode:0o600})
  fs.renameSync(tmp,p)
}
async function owner(client){
  const {data}=await client.request({url:endpoint,timeout:18000})
  requireTrue(data.siteUrl===site && ['siteOwner','siteFullUser'].includes(data.permissionLevel),'Mülk için yazma izni doğrulanamadı.')
}
async function auth(connect=false){
  const {dir,protect,unprotect}=await import(helper)
  const {OAuth2Client}=createRequire(helper)('google-auth-library')
  if(!connect){
    const {clientId,clientSecret,refresh_token}=unprotect(fs.readFileSync(keyFile,'utf8'))
    const client=new OAuth2Client({clientId,clientSecret})
    client.setCredentials({refresh_token})
    await owner(client)
    return client
  }

  // Aynı masaüstü OAuth uygulaması. Okuma anahtarı bu bağlantıda kullanılmaz.
  const {clientId,clientSecret}=unprotect(fs.readFileSync(path.join(dir,'google.dpapi'),'utf8'))
  const state=rnd(), start='/izin/'+rnd()
  const server=http.createServer()
  let timer
  try{
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const host='127.0.0.1:'+server.address().port
    const origin='http://'+host, redirectUri=origin+'/oauth2callback'
    const client=new OAuth2Client({clientId,clientSecret,redirectUri})
    const {codeVerifier,codeChallenge}=await client.generateCodeVerifierAsync()
    const url=client.generateAuthUrl({scope:[scope],access_type:'offline',state,prompt:'consent select_account',
      code_challenge:codeChallenge,code_challenge_method:'S256'})
    await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Google onay süresi doldu.')),900000)
      let used=false
      server.on('request',async(req,res)=>{
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Referrer-Policy','no-referrer')
        res.setHeader('Content-Type','text/plain; charset=utf-8')
        const u=URL.parse(req.url,origin)
        if(used||!u||req.method!=='GET'||req.headers.host!==host||u.origin!==origin)return res.writeHead(404).end()
        if(u.pathname===start)return res.writeHead(302,{Location:url}).end()
        if(u.pathname!=='/oauth2callback'||u.searchParams.get('state')!==state)return res.writeHead(400).end()
        used=true
        try{
          const code=u.searchParams.get('code')
          requireTrue(code&&!u.searchParams.has('error'),'İzin alınamadı.')
          const {tokens}=await client.getToken({code,codeVerifier,redirect_uri:redirectUri})
          requireTrue(tokens.refresh_token&&tokens.scope?.split(' ').includes(scope),'Çevrimdışı izin alınamadı.')
          client.setCredentials(tokens)
          await owner(client)
          store(keyFile,protect({clientId,clientSecret,refresh_token:tokens.refresh_token}))
          res.end('Güneş Optik site haritası bağlantısı kuruldu. Bu sekmeyi kapatabilirsiniz.')
          resolve()
        }catch{
          res.writeHead(403).end('Güneş Optik izni doğrulanamadı. Mevcut bağlantı korundu.')
          reject(new Error('İzin alınamadı.'))
        }
      })
      console.log('Google izni için bu bilgisayarda açın: '+origin+start)
    })
    return client
  }finally{
    clearTimeout(timer)
    server.close()
    // Başarılı onaydan sonra tarayıcının boş ön bağlantısının gönderimi
    // bekletmesini önle. Yanıtın iletilmesi için önce kısa bir süre tanı.
    setTimeout(()=>server.closeAllConnections(),2000).unref()
  }
}

export async function validate(){
  const local=fs.readFileSync(new URL('../docs/sitemap.xml',import.meta.url),'utf8')
  const res=await fetch(map,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)})
  requireTrue(res.ok,'Site haritası okunamadı.')
  const xml=await res.text()
  const clean=s=>s.replaceAll('\r\n','\n')
  requireTrue(clean(local)===clean(xml),'Canlı sürüm uyumsuz.')
  const urls=Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1])
  const required=['','iletisim/','subeler/','subeler/orhaniye/','subeler/emirbeyazit/','subeler/kotekli/']
  requireTrue(required.every(p=>urls.includes(site+p))&&urls.every(s=>{
    const u=new URL(s)
    return s===u.href&&s.startsWith(site)&&!u.search&&!u.hash&&/^\/(?:[a-z0-9-]+\/)*$/.test(u.pathname)
      && !/^\/(market|yonetim|goz-testi|api|taslak)(\/|$)/.test(u.pathname)
  }),'Harita kapsamı hatalı.')
  return {hash:createHash('sha256').update(clean(xml)).digest('hex'),count:urls.length}
}

async function main(mode){
  requireTrue(['--connect','--check','--submit','--status','--mark-confirmed'].includes(mode),'Komut tanınmadı.')
  const {hash,count}=await validate()
  console.log('Canlı harita doğrulandı, adres sayısı',count)
  if(mode==='--check')return
  if(mode==='--connect')await auth(true)
  const connected=fs.existsSync(keyFile)
  const last=fs.existsSync(lastFile)?JSON.parse(fs.readFileSync(lastFile,'utf8')):{}
  if(mode==='--submit'&&last.hash===hash){
    console.log('Google bu haritayı daha önce aldı. Tekrar gönderilmedi.')
    return
  }
  if(mode==='--submit'&&!connected){
    console.log('Google gönderimi için tek seferlik bağlantı gerekli. node tools/google-sitemap.mjs --connect')
    process.exitCode=2
    return
  }
  const client=connected?await auth():(await import(helper)).localAuth()
  if(mode==='--submit'){
    const reply=await client.request({url:submission,method:'PUT',timeout:25000,retry:false})
    requireTrue(reply.status>=200&&reply.status<300,'Gönderim kabul edilmedi.')
    store(lastFile,JSON.stringify({hash,submitted:new Date().toISOString()}))
    console.log('Google site haritası gönderimini kabul etti.')
    return
  }
  const {data:s}=await client.request({url:submission,timeout:20000})
  const found=Number(s.contents?.find(x=>x.type==='web')?.submitted||0)
  console.log(JSON.stringify({lastSubmitted:s.lastSubmitted,lastDownloaded:s.lastDownloaded,found,errors:s.errors,warnings:s.warnings,pending:s.isPending,write:connected,unchanged:last.hash===hash}))
  if(mode==='--mark-confirmed'){
    // Yalnızca Search Console arayüzünde elle doğrulanmış gönderimden sonra çalıştırılır.
    requireTrue(s.path===map&&found===count&&!Number(s.errors)&&!s.isPending&&
      Date.parse(s.lastDownloaded)>=Date.parse(s.lastSubmitted)&&Date.now()-Date.parse(s.lastSubmitted)<3600_000,'Yakın tarihli doğrulanmış gönderim yok.')
    store(lastFile,JSON.stringify({hash,submitted:s.lastSubmitted}))
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  main(process.argv[2]||'--status').catch(e=>{
    console.error('Google site haritası işlemi tamamlanamadı. Bağlantı iznini ve canlı dosyayı kontrol edin.',Number(e.response?.status)||'')
    process.exitCode=1
  })
}
