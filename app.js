const $=id=>document.getElementById(id)
const form=document.querySelector('form'), input=form.querySelector('input')
let db, name='', memory=new Map()
const channel=typeof BroadcastChannel==='function' ? new BroadcastChannel('pingo-v1'):null
function render(s){
  $('save').textContent=(name?'@'+name:'Guest')+(db?' · local save':' · temporary')
  $('guest').hidden=!!window.pingitProfile||!name
  $('food').textContent=s.food+' snacks'
  $('level').textContent='LV '+(1+Math.floor(s.xp/5))
  $('points').textContent=s.points+' pts'
  $('stats').innerHTML=['full','joy','energy'].map(k=>'<label>'+k+' <progress max="100" value="'+s[k]+'"></progress></label>').join('')
  $('tree').replaceChildren(...skills.map(([title,desc,cost,parent],i)=>{
    const b=document.createElement('button')
    const known=s.skills.includes(i)
    b.innerHTML=title+'<span>'+desc+'</span>'+(known?'✓ Learned':cost+' pts')
    b.disabled=known||s.points<cost||(parent!=null&&!s.skills.includes(parent))
    b.classList.toggle('known',known)
    b.onclick=()=>act('learn',i)
    return b
  }))
}
const saveKey = login => window.pingitProfile?.saveKey || login
function act(action,payload,login=name){
  const key=saveKey(login)
  const apply=state=>{
    const s=state||hatch(Date.now())
    const msg=update(s,Date.now(),action,payload)
    return {s,msg}
  }
  function finish({s,msg}){
    if(action) channel?.postMessage(key)
    if(key!==saveKey(name))return
    render(s)
    if(msg)$('message').textContent=msg
    if(['play','feed'].includes(action)&&msg.includes('+1')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('pet').animate([{transform:'translateY(0)'},{transform:'translateY(-9px)'},{transform:'translateY(0)'}],400)
  }
  if(!db){
    const result=apply(memory.get(key))
    memory.set(key,result.s)
    return finish(result)
  }
  const sync=action==='sync'
  const tx=db.transaction(sync?['pets','events']:['pets'], 'readwrite')
  const store=tx.objectStore('pets')
  const read=store.get(key)
  let result
  read.onsuccess=()=>{
    if(sync){
      // Claim event IDs in the same transaction as the snack balance.
      const ledger=tx.objectStore('events')
      const ids=[...new Set(payload)]
      let remaining=ids.length
      payload=[]
      for(const id of ids){
        const check=ledger.count([key,id])
        check.onsuccess=()=>{
          if(!check.result){
            ledger.add(true,[key,id])
            payload.push(id)
          }
          if(!--remaining)commit()
        }
      }
      if(remaining)return
    }
    commit()
  }
  function commit(){
    result=apply(read.result)
    if(sync)result.s.seen=[]
    if(action||!read.result)store.put(result.s,key)
  }
  tx.oncomplete=()=>finish(result)
  tx.onabort=()=>{$('message').textContent='Save failed. Check browser storage.'}
}
function select(key){
  name=input.value=key
  if(!window.pingitProfile)try{localStorage.pingoProfile=key}catch{}
  act()
}
function start(){
  let last=''
  try{last=localStorage.pingoProfile||''}catch{}
  const profile=window.pingitProfile?.login
  select(profile||last)
  if(profile)input.readOnly=true
  for(const id of ['feed','play','rest'])$(id).onclick=()=>act(id)
  $('guest').onclick=()=>{select('');$('message').textContent='Back to guest.'}
  if(channel)channel.onmessage=e=>{if(e.data===saveKey(name))act()}
  document.onvisibilitychange=()=>{if(!document.hidden)act()}
  setInterval(()=>{if(!document.hidden)act()},60000)
  form.onsubmit=async e=>{
    e.preventDefault()
    const key=profile||input.value.toLowerCase()
    const button=form.querySelector('button')
    button.disabled=true
    $('message').textContent='Checking @'+key+'…'
    try{
      const res=await fetch('https://api.github.com/users/'+encodeURIComponent(key)+'/events/public?per_page=100',{signal:AbortSignal.timeout(12000)})
      if(!res.ok)throw Error(res.status===404?'Username not found.':'GitHub unavailable ('+res.status+'). Try later.')
      const ids=(await res.json()).map(event=>event.id)
      select(key)
      act('sync',ids)
    }catch(err){$('message').textContent='Sync failed. '+err.message}
    finally{button.disabled=false}
  }
}
try{
  const request=indexedDB.open('pingo-tamagotchi',1)
  request.onupgradeneeded=()=>{
    request.result.createObjectStore('pets')
    request.result.createObjectStore('events')
  }
  request.onerror=start
  request.onsuccess=()=>{db=request.result;start()}
}catch{start()}
