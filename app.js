const $=id=>document.getElementById(id)
const form=document.querySelector('form'), input=form.querySelector('input')
let db, name='', memory=new Map()
const channel=typeof BroadcastChannel==='function' ? new BroadcastChannel('pingo-v1'):null
if(window.pingitProfile)window.setPinmon=appearance=>{
  if(appearance.version!==1)return
  const image=document.createElementNS('http://www.w3.org/2000/svg','image')
  image.setAttribute('href',appearance.image)
  image.setAttribute('width',32)
  image.setAttribute('height',32)
  image.setAttribute('y',24-appearance.feet*2/3)
  image.style.imageRendering='pixelated'
  $('pet').replaceChildren(image)
}
// Pingit counts Sparks and levels. The game only asks for one and shows them.
let sparks=null, takeSpark=null, taking=false
if(window.pingitProfile)window.setSparks=(view,take)=>{
  sparks=view
  takeSpark=take
  $('pantry').hidden=true
  $('sparks').hidden=false
  showSparks()
}
function showSparks(){
  const left=sparks.balance+sparks.free
  $('level').textContent='LV '+sparks.level
  $('spark-count').textContent=left+' left'
  $('spark-next').textContent=sparks.next+' '+(left?'Sparks come from new public commits.':'New ones come from public commits, and three are free every day.')
  const hadFocus=document.activeElement===$('spark')
  $('spark').disabled=!left
  if(hadFocus&&!left)$('feed').focus({preventScroll:true})
}
async function feedSpark(){
  if(taking)return
  taking=true
  $('message').textContent='Feeding a Spark…'
  try{
    const result=await takeSpark()
    if(result)act('spark',result.gained?result.level:0)
    else $('message').textContent='No Sparks left for now.'
  }catch{$('message').textContent='Could not reach Pingit. Try again, no Spark is lost.'}
  finally{taking=false}
}
$('spark').onclick=feedSpark
// Pingit's own skill tree says which skills are learned.
let learned=[], skillHint=''
if(window.pingitProfile)window.setSkills=(indexes,hint)=>{
  const changed=String(indexes)!==String(learned)
  learned=indexes
  skillHint=hint
  if(changed&&name)act()
}
function render(s){
  $('save').textContent=(name?'@'+name:'Guest')+(db?' · local save':' · temporary')
  $('guest').hidden=!!window.pingitProfile||!name
  $('food').textContent=s.food+' snacks'
  if(!sparks)$('level').textContent=window.pingitProfile?'LV …':'LV '+(1+Math.floor(s.xp/5))
  // In Pingit the level comes from Sparks, so care has its own.
  $('points').textContent=window.pingitProfile?'Care '+(1+Math.floor(s.xp/5)):s.points+' pts'
  $('skill-hint').hidden=!skillHint
  $('skill-hint').textContent=skillHint
  $('stats').innerHTML=['full','joy','energy'].map(k=>'<label>'+k+' <progress max="100" value="'+s[k]+'"></progress></label>').join('')
  // Rebuilding the tree must not drop the controller or keyboard position.
  const focused=[...$('tree').children].indexOf(document.activeElement)
  $('tree').replaceChildren(...skills.map(([title,desc,cost,parent],i)=>{
    const b=document.createElement('button')
    const known=s.skills.includes(i)||learned.includes(i)
    b.innerHTML=title+'<span>'+desc+'</span>'+(known?'✓ Learned':window.pingitProfile?'Not learned':cost+' pts')
    b.disabled=known||!!window.pingitProfile||s.points<cost||(parent!=null&&!s.skills.includes(parent))
    b.classList.toggle('known',known)
    b.onclick=()=>act('learn',i)
    return b
  }))
  if(focused>=0){
    const b=$('tree').children[focused]
    ;(b.disabled?$('feed'):b).focus({preventScroll:true})
  }
}
// When hosted, the hub's window already has access to the controller.
// Reading it there lets the launch press be ignored until it is released.
const hosted=!!window.pingitProfile
const pads=(hosted?parent:window).navigator
const controller=createPad(!hosted)
let activePad=null
$('pad-keys').textContent='✚ Move · Ⓐ Select'+(hosted?' · Ⓑ Home':'')
// Move to the nearest enabled button in the pressed direction.
function moveFocus(x,y){
  const scope=$('legacy').open?$('legacy'):document
  const buttons=[...scope.querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length)
  const from=buttons.includes(document.activeElement)?document.activeElement:null
  if(!from)return buttons[0]?.focus()
  const center=b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}
  const [fx,fy]=center(from)
  let best,least=Infinity
  for(const b of buttons){
    const [bx,by]=center(b)
    const along=(bx-fx)*x+(by-fy)*y
    const across=Math.abs((bx-fx)*y)+Math.abs((by-fy)*x)
    if(along<5||along+2*across>=least)continue
    best=b
    least=along+2*across
  }
  best?.focus()
}
function readPad(){
  if(document.hidden||!pads.getGamepads)return controller.reset()
  const {pad,x,y,press}=controller.poll(pads.getGamepads(),performance.now())
  activePad=pad
  document.body.classList.toggle('pad',!!pad)
  $('pad-keys').hidden=!pad
  if(press.b&&hosted)parent.location.hash=''
  else if(press.a){
    if(document.activeElement?.matches('button:enabled'))document.activeElement.click()
    else moveFocus(0,1)
  }else if(x||y)moveFocus(x,y)
}
setInterval(readPad,40)
const saveKey = login => window.pingitProfile?.saveKey || login
function act(action,payload,login=name){
  const key=saveKey(login)
  const apply=state=>{
    const s=state||hatch(Date.now())
    const msg=update(s,Date.now(),action,payload,learned)
    return {s,msg}
  }
  function finish({s,msg}){
    if(action) channel?.postMessage(key)
    if(key!==saveKey(name))return
    render(s)
    if(msg)$('message').textContent=(window.pingitProfile?msg.replace('skill point','care'):msg)+(action==='spark'&&payload?' · Level '+payload+'!':'')
    if(['play','feed','spark'].includes(action)&&msg.includes('+1'))rumble(activePad,70,.4)
    if(['play','feed','spark'].includes(action)&&msg.includes('+1')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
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
  request.onsuccess=()=>{db=request.result;checkLegacy()}
}catch{start()}

// Decide before start() creates a new pet. Never hold a transaction open
// while the player is deciding, and check the destination again on copy.
function checkLegacy(){
  if(!window.pingitProfile)return start()
  const {login,saveKey:key}=window.pingitProfile
  const tx=db.transaction('pets')
  const pets=tx.objectStore('pets')
  const source=pets.get(login), occupied=pets.count(key)
  tx.onabort=start
  tx.oncomplete=()=>{
    if(occupied.result||!source.result)return start()
    const dialog=$('legacy')
    $('copy-detail').textContent='This browser has a standalone save for @'+login+
      ' with '+source.result.xp+' care XP. Copy it into your '+
      (key.startsWith('github:')?'GitHub':'nickname')+' profile?'
    $('fresh').onclick=()=>dialog.close()
    $('copy').onclick=()=>dialog.close('copy')
    dialog.onclose=()=>dialog.returnValue==='copy'?copyLegacy(login,key):start()
    dialog.showModal()
  }
}
function copyLegacy(login,key){
  const tx=db.transaction(['pets','events'],'readwrite')
  const pets=tx.objectStore('pets'), events=tx.objectStore('events')
  const source=pets.get(login), occupied=pets.count(key)
  occupied.onsuccess=()=>{
    if(occupied.result||!source.result)return
    pets.add(source.result,key)
    // Public event IDs are strings. Copy their claims with the snack balance.
    const rows=events.openCursor(IDBKeyRange.bound([login],[login,[]]))
    rows.onsuccess=()=>{
      const row=rows.result
      if(!row)return
      events.put(row.value,[key,row.key[1]])
      row.continue()
    }
  }
  tx.oncomplete=start
  tx.onabort=()=>{
    $('message').textContent='Copy failed. Reload to retry. Your original save is unchanged.'
    db.close()
    db=null
    start()
  }
}
