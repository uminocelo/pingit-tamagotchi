const skills = [
  ['Picnic', '+10 fullness per snack', 2],
  ['Slow burn', 'Half hunger loss', 4, 0],
  ['Zoomies', '+10 joy per game', 2],
  ['Catnap', 'Double energy recovery', 4, 2]
]
function hatch(now) {
  return {at:now, food:3, points:0, xp:0, full:55, joy:50, energy:85, skills:[], seen:[], synced:0}
}
// Pingit passes the skills learned in its own tree as extra.
function update(s, now, action, payload, extra=[]) {
  const hours = Math.max(0, now-s.at)/3600000
  const has = i => s.skills.includes(i)||extra.includes(i)
  s.at = Math.max(now,s.at)
  s.full = Math.max(0,s.full-hours*(has(1)?2:4))
  s.joy = Math.max(0,s.joy-hours*3)
  s.energy = Math.min(100,s.energy+hours*(has(3)?40:20))
  if(action==='sync'){
    const fresh = [...new Set(payload)].filter(id=>!s.seen.includes(id))
    s.seen.push(...fresh)
    s.synced=now
    s.food+=fresh.length
    return fresh.length+' new public events · +'+fresh.length+' snacks'
  }
  if(action==='learn'){
    const [name,,cost,parent]=skills[payload]
    if(has(payload)||s.points<cost||(parent!=null&&!has(parent))) return 'Skill unavailable'
    s.points-=cost
    s.skills.push(payload)
    return name+' unlocked!'
  }
  if(action==='rest'){
    s.energy=Math.min(100,s.energy+35)
    return 'A cozy nap. Zzz…'
  }
  if(action==='feed'){
    if(!s.food) return 'Play to find a snack.'
    if(s.full>=99) return 'Already full!'
    s.food--
    s.full=Math.min(100,s.full+(has(0)?40:30))
  }else if(action==='play'){
    if(s.energy<20) return 'Time for a nap!'
    if(s.full<10) return 'Feed pinmon first!'
    s.energy-=20
    s.full-=10
    s.joy=Math.min(100,s.joy+(has(2)?35:25))
    s.food++
  }else if(action==='spark'){
    // Pingit already took the Spark, so this always works, even when full.
    s.full=Math.min(100,s.full+(has(0)?40:30))
    s.joy=Math.min(100,s.joy+10)
  }else return ''
  s.xp++
  s.points++
  return {play:'Found a snack!',feed:'Yum!',spark:'Crackle! A Spark!'}[action]+' +1 skill point'
}
if(typeof module!=='undefined') module.exports={hatch,update}
