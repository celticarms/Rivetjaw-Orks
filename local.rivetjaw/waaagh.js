// Rivetjaw campaign expansion. The campaign stores only IDs, counters and
// former owners. Native armies handle their own travel, sieges and battles.
export const mob='local.rivetjaw:mob',rok='local.rivetjaw:rok'
export const fighter='local.rivetjaw:snagtooth'
export const fighterCap=6
export const warKey='mod:local.rivetjaw:waaagh',huntsKey='mod:local.rivetjaw:hunts'
export const titles=['Scrap Mob','Warband','Waaagh!','Great Waaagh!']
export const ranks=[0,6,14,25]
const minute=60
const dock=[22,17,12,9],build=[14,12,10,8]
const live=(c,id)=>c.systems.some(s=>s.owner===id)||c.war.armies.some(a=>a.key===id)
const hunt=(c,id)=>c[huntsKey]?.find(h=>h.system===id)
const home=(s,c)=>s.id===c.startSys||s.planets.some(p=>p.start)
const holding=p=>p.held==='player'||p.ward?.faction==='player'||p.sites?.some(t=>
  t.status!=='lost'&&(t.outpost||t.mode==='outpost'||t.mode==='fob'&&t.status==='held'))
const deployed=p=>p.sites?.some(t=>t.mode==='fob'&&t.status==='active')
const reachable=p=>!p.destroyed&&!p.start&&p.sites?.some(t=>!t.orbitSite&&t.mode==='fob')
const adjacent=(c,a,b)=>a===b||c.lanes?.some(pair=>pair.includes(a)&&pair.includes(b))
const canTake=(c,s,p)=>s.owner!=='player'&&reachable(p)&&!holding(p)&&!hunt(c,s.id)?.defeated
const pair=(a,b)=>a<b?a+'|'+b:b+'|'+a
const byID=(c,id)=>c.systems.find(s=>s.id===id)
const rank=points=>ranks.filter(n=>points>=n).length-1
const zero={configurable:true,enumerable:true,get:()=>0,set(){}}

export function record(){
  return {points:0,tier:0,glory:0,wins:0,losses:0,worlds:0,armies:0,
    turn:0,clock:0,launch:5*minute,muster:minute,ship:null,campsPending:null,camps:{},flags:{}}
}

// The boot asset identifies the complete set of private exports. An old key
// can still exist on a newer build with a different meaning.
const builds={
  'boot-BXxf1g9f.js':m=>({ships:m.AB,unit:m.hE,refresh:m.TP,feud:m.n3,factions:m.lp}), // Steam 27749666
  'boot-CV1g4MUk.js':m=>({ships:m.AB,unit:m.hE,refresh:m.TL,feud:m.n3,factions:m.lp}), // Steam 27744807
  'boot-CrqmEBoS.js':m=>({ships:m.XH,unit:m.i5,refresh:m.Ql,feud:m.lS,factions:m.kh}), // Steam 27638004
  'boot-edMHXMsK.js':m=>({ships:m.W3,unit:m.hS,refresh:m.O$,feud:m.ly,factions:m.jZ}), // Steam 27560714
  'boot-C3iwc6_q.js':m=>({ships:m.VK,unit:m.hM,refresh:m.OJ,feud:m.lr,factions:m.jR}) // 0bd3b852
}
async function bootModule(){
  const base=new URL('./assets/',document.baseURI).href
  const links=Array.from(document.querySelectorAll('link[rel="modulepreload"],script[type="module"][src]'),e=>e.href||e.src)
  const resources=globalThis.performance?.getEntriesByType?.('resource')||[]
  const url=links.concat(resources.map(r=>r.name))
    .find(u=>u?.startsWith(base)&&/^boot-[\w-]+\.js(?:[?#].*)?$/.test(u.slice(base.length)))
  if(url){
    const file=url.slice(base.length).split(/[?#]/)[0]
    if(!Object.hasOwn(builds,file))throw Error('Unrecognized Dropnauts module '+file)
    return [file,await import(url)]
  }
  // Some desktop sessions expose neither preload links nor resource history.
  for(const file of Object.keys(builds)){
    try{return [file,await import(base+file)]}catch{ /* Try the other known file. */ }
  }
  throw Error('No supported Dropnauts startup module found')
}

export async function bindings(api){
  if(typeof document==='undefined')return null
  try{
    const [file,m]=await bootModule()
    const {ships,unit,refresh,feud,factions}=builds[file](m)
    const war=Object.values(m).find(x=>['joinWar','flipWorld','flipSystem','worldHolder',
      'wardHeld','raiseArmy','armiesAt','warNote','marchOn','setRelation'].every(k=>typeof x?.[k]==='function'))
    const space=()=>window.__sys?.get?.('space')||window.__sys?.space
    if(!war||!factions?.[mob]||factions!==api.getTable('FACTIONS')||
       !ships?.corvette?.gun||!Object.isExtensible(ships)||typeof unit?.prototype?.update!=='function'||
       typeof refresh!=='function'||refresh.length!==1||typeof feud!=='function'||feud.length!==3||
       typeof space()?.start!=='function')
      throw Error('Incompatible galaxy or orbital combat exports in '+file)
    const forge=Object.values(m).find(x=>typeof x?.getRecipe==='function'&&typeof x?.registerRecipe==='function')
    return {war,refresh,ships,feud,space,forge}
  }catch(error){
    api.warn('Waaagh disabled on this build. '+error.message)
    return null
  }
}

export function conquest(api,{war,refresh,ships,feud,space},makeHunt){
  const factions=api.getTable('FACTIONS')
  // The native carrier clock owns launch timing, hangar damage, the parent
  // link and replacement of losses. Encounter creation only supplies a Rok.
  ships[fighter]={name:'Snagtooth',prop:fighter,bbox:[24,8,23],hp:90,speed:166,turn:1.78,
    ai:'strafe',small:true,evasion:.28,gun:{range:515,dmg:4,rof:.65,acc:.42,guns:2},
    salvage:6,bounty:7,rep:.5}
  ships[rok]={name:'Grindstone Rok',prop:rok,bbox:[107,76,74],hp:2050,speed:27,turn:.17,
    capital:true,ai:'standoff',pref:495,evasion:.025,gun:{range:805,dmg:13,rof:1.25,acc:.45,guns:4},
    launch:{cls:fighter,wing:2,every:24,max:fighterCap},
    salvage:88,bounty:125,rep:4}
  const note=(c,s,p,msg)=>war.warNote(c,'world','Rivetjaw • '+msg,s?.id,true,p?.id,false,{faction:mob})
  const guarded=new WeakSet()
  const lost=new WeakMap()

  // Voraxis uses the war module's pair records. Suppress peace only for
  // Rivetjaw pairs, and respect a pair already managed by another mod.
  function mobilise(c){
    const w=c.war
    const row=c.factions[mob]??={log:[],tributes:0}
    Object.assign(row,{rep:-100,war:true,forever:true,stance:'war',pact:false,
      ally:false,vassal:null,nap:0,ceasefire:0})
    if(!w.members.includes(mob)){
      war.joinWar(c,mob,{armies:false,rel:Object.fromEntries(w.members.map(k=>[k,'war']))})
    }
    for(const id of w.members){
      if(id===mob)continue
      const key=pair(id,mob)
      if(!w.rel[key])war.setRelation(c,mob,id,'war')
      const rel=w.rel[key]
      if(!rel||guarded.has(rel)||Object.getOwnPropertyDescriptor(rel,'st')?.get)continue
      const standing=k=>!lost.get(c)?.has(k)&&live(c,k)
      Object.defineProperties(rel,{
        st:{configurable:true,enumerable:true,get(){
          return standing(mob)&&standing(id)?'war':'hostile'
        },set(){}},wt:zero,truce:zero
      })
      guarded.add(rel)
    }
    const list=c.treaties?.list
    if(Array.isArray(list))for(let i=list.length-1;i>=0;i--)
      if(list[i]?.a===mob||list[i]?.b===mob)list.splice(i,1)
  }
  function tactical(g){
    // Ork remains take the ordinary hostile infantry path. In particular
    // leave colonyBurial.vat undefined so the colony can choose Soylent.
    if(!g.site||!g.enemies?.some(u=>u.alive&&u.faction===mob))return
    for(const u of g.enemies){
      const id=u.faction
      if(!id||id===mob||u.side!=='hostile'||!u.alive||u.neutral||u.civilian)continue
      if(!g.feuds?.get(mob)?.has(id))feud(g,mob,id)
    }
  }
  const lead=(c,s)=>hunt(c,s.id)||makeHunt(c,s)
  function strength(c){
    const a=c[warKey],old=a.tier
    let worlds=0
    for(const s of c.systems){
      const held=s.planets.filter(p=>!p.destroyed&&war.worldHolder(p)===mob).length
      if((s.owner===mob||held)&&!lead(c,s).defeated)worlds+=held
    }
    a.armies=c.war.armies.filter(t=>t.key===mob).length
    a.worlds=worlds
    a.points=3*worlds+a.glory
    a.tier=rank(a.points)
    if(a.tier!==old){
      if(a.tier>old){
        a.launch=Math.min(a.launch,dock[a.tier]*minute)
        a.muster=Math.min(a.muster,build[a.tier]*minute)
      }
      note(c,null,null,titles[a.tier]+' • '+worlds+' worlds backing the Warbosses.')
    }
  }

  function init(c){
    if(!c?.systems?.length||!c.war?.members||!c.factions||!c[huntsKey])return
    c[warKey]??=record()
    mobilise(c)
    strength(c)
  }
  api.on('warBattle',(c,winner,loser)=>{
    const a=c?.[warKey]
    if(!a||winner?.key!==mob&&loser?.key!==mob)return
    if(winner.key===mob){a.glory=Math.min(12,a.glory+2);a.wins++}
    else{a.glory=Math.max(0,a.glory-2);a.losses++}
    strength(c)
  })
  api.on('systemFlipped',(c,s,old,owner)=>{
    const a=c?.[warKey]
    if(!a)return
    if(old&&!c.systems.some(t=>t.owner===old)){
      if(!lost.has(c))lost.set(c,new Set())
      lost.get(c).add(old)
    }
    if(owner===mob){
      lead(c,s)
      a.flags[s.id]??={previous:old||'lost',added:s.ownerBase==null,native:true}
      s.ownerBase??=old||'lost'
    }else if(old===mob){
      const claim=a.flags[s.id]
      if(claim?.added&&s.ownerBase===claim.previous)delete s.ownerBase
      delete a.flags[s.id]
    }
  })
  api.on('worldFlipped',(c,p,old,owner)=>{
    const a=c?.[warKey]
    if(!a)return
    if(owner===mob){
      a.camps[p.id]??={previous:old||'lost',ward:true}
      const s=c.systems.find(x=>x.planets.includes(p))
      if(s)lead(c,s)
    }else if(old===mob)delete a.camps[p.id]
  })

  // A strict majority transfers the flag, without also converting the rest
  // of the system. Native conquests follow the game's own siege rules.
  function control(c,s,liberate=false){
    const a=c[warKey],claim=a.flags[s.id]
    const majority=s.planets.filter(p=>!p.destroyed&&war.worldHolder(p)===mob).length>s.planets.length/2
    if(!liberate&&majority&&s.owner!==mob&&!s.anchor&&!home(s,c)&&s.owner!=='player'&&
        !s.planets.some(holding)&&!hunt(c,s.id)?.defeated){
      const old=s.owner||'lost'
      a.flags[s.id]={previous:old,added:s.ownerBase==null}
      s.ownerBase??=old
      war.flipSystem(c,s,old,mob,{worlds:false})
    }else if(claim&&(liberate||!claim.native&&!majority)){
      if(s.owner===mob){
        const prior=factions[claim.previous]?claim.previous:'lost'
        war.flipSystem(c,s,mob,prior,{worlds:false})
        if(claim.added&&s.ownerBase===claim.previous)delete s.ownerBase
      }
      delete a.flags[s.id]
    }
  }
  function occupy(c,s,p){
    const a=c[warKey],old=war.wardHeld(p),entry={previous:old||p.held||null,ward:!!old}
    a.camps[p.id]=entry
    if(old){
      entry.original={}
      for(const k of ['faction','col','name','short','label','rival','control','occupied'])
        entry.original[k]=p.ward[k]??null
      war.flipWorld(c,p,old,mob)
    }else{
      p.held=mob
      refresh(c)
    }
    const h=lead(c,s)
    h.roaming=false
    control(c,s)
    strength(c)
    note(c,s,p,h.name+' took '+p.name+'. '+a.points+' Waaagh points.')
  }
  function liberate(c,h){
    const a=c?.[warKey],s=byID(c,h.system)
    if(!s||!a)return
    for(const key of ['ship','campsPending']){
      const f=a[key]
      if(f&&(f.from===s.id||f.system===s.id))a[key]=null
    }
    a.glory=Math.max(0,a.glory-6)
    for(const p of s.planets){
      const row=a.camps[p.id]
      if(!row)continue
      delete a.camps[p.id]
      if(war.worldHolder(p)!==mob)continue
      const old=factions[row.previous]?row.previous:'lost'
      if(row.ward&&war.wardHeld(p)===mob){
        war.flipWorld(c,p,mob,old)
        if(row.original&&old===row.previous){
          for(const [k,v] of Object.entries(row.original)){
            if(v===null)delete p.ward[k]
            else p.ward[k]=v
          }
          if(!row.original.occupied)delete c.war.occ[p.id]
        }
      }else if(p.held===mob){
        if(row.previous&&factions[row.previous])p.held=row.previous
        else delete p.held
        refresh(c)
      }
    }
    control(c,s,true)
    strength(c)
    note(c,s,null,h.name+' fell. The crew has lost its conquests in '+s.name+'.')
  }

  // Never recruit from a captured flag that has since changed hands. A crew
  // from a pre-mod save gets a local landing attempt before its first base.
  function bases(c){
    return c.systems.filter(s=>!hunt(c,s.id)?.defeated&&
      (s.owner===mob||s.planets.some(p=>!p.destroyed&&war.worldHolder(p)===mob)))
  }
  function muster(c,a){
    const homes=bases(c)
    if(!homes.length||a.armies>=a.tier+1)return
    const s=homes[(c.war.n[mob]||0)%homes.length]
    const army=war.raiseArmy(c,mob,s.id,13+4*a.tier)
    if(!army)return
    army.name='Rivetjaw Mob '+c.war.n[mob]
    a.armies++
    note(c,s,null,army.name+' mustered at '+s.name+'.')
  }
  function route(c,a){
    const homes=bases(c)
    const options=[]
    for(const s of c.systems){
      const source=homes.find(b=>b===s)||homes.find(b=>adjacent(c,b.id,s.id))
      if(!source&&!hunt(c,s.id)?.roaming)continue
      for(const p of s.planets){
        // Pass over active FOBs when plotting a route. A player deploying
        // after the warning can fight the invasion without cancelling it.
        if(!canTake(c,s,p)||deployed(p)||war.worldHolder(p)===mob)continue
        // After a defeat, send one expedition elsewhere if another world
        // is reachable. One parked ship cannot pin the entire warband.
        const priority=p.id===a.repelled?3:source===s?1:!source?0:2
        options.push({s,p,from:source?.id??null,priority})
      }
    }
    if(!options.length)return
    const best=Math.min(...options.map(v=>v.priority))
    const choices=options.filter(v=>v.priority===best)
    const pick=choices[((c.seed>>>0)+a.turn)%choices.length]
    const {s,p,from}=pick
    delete a.repelled
    const duration=(from&&from!==s.id?10:5)*minute
    a.ship={from,to:p.id,system:s.id,left:duration,duration}
    a.turn++
    a.launch=dock[a.tier]*minute
    note(c,s,p,'Grindstone Rok inbound for '+p.name+' in '+duration/minute+' min. Intercept in orbit.')
  }
  function target(c,f){
    const s=byID(c,f.system),p=s?.planets.find(p=>p.id===f.to)
    if(!p||!canTake(c,s,p)||war.worldHolder(p)===mob)return
    if(f.from&&!bases(c).some(b=>b.id===f.from&&adjacent(c,b.id,s.id)))return
    return {s,p}
  }
  function repel(c,a,f,why){
    a.ship=null
    a.repelled=f.to
    a.glory=Math.max(0,a.glory-2)
    a.launch=Math.max(a.launch,20*minute)
    const s=byID(c,f.system),p=s?.planets.find(p=>p.id===f.to)
    note(c,s,p,why+' Invasion cancelled.')
    strength(c)
  }
  function land(c,a,f){
    const t=target(c,f)
    a.ship=null
    if(!t)return
    const {s,p}=t
    lead(c,s)
    const seconds=(8-a.tier)*minute
    a.campsPending={...f,left:seconds,battle:null}
    // Send a real army if one is resting at the launch system. Its march,
    // casualties and any intervening fights belong to the native simulation.
    if(f.from&&f.from!==s.id){
      const reserve=war.armiesAt(c,f.from).find(u=>u.key===mob&&u.mode==='idle'&&!u.lend)
      if(reserve)war.marchOn(c,reserve,s.id)
    }
    note(c,s,p,'Orks landed on '+p.name+'. Kill '+hunt(c,s.id).name+' before the takeover.')
  }
  function resolveGround(c,a,f){
    a.campsPending=null
    const t=target(c,f)
    if(!t)return
    const {s,p}=t
    const forces=war.armiesAt(c,s.id)
    const power=u=>Math.max(0,u.str||0)
    let attack=14+5*a.tier,defence=war.wardHeld(p)?4:0
    for(const u of forces){
      if(u.key===mob)attack+=power(u)
      else if(u.key===s.owner||u.key===war.worldHolder(p))defence+=power(u)
    }
    if(defence>=attack){
      repel(c,a,f,p.name+' repelled the Rivetjaw landing.')
      return
    }
    occupy(c,s,p)
  }
  function arrive(c,a,f){
    if(f.battle!=null){
      if(c.encounter?.id!==f.battle)repel(c,a,f,'Contact lost.')
      return
    }
    if(!target(c,f)){a.ship=null;return}
    const ship=c.ship
    if(ship?.state==='orbit'&&!ship.landed&&ship.planet===f.to&&ship.system===f.system){
      if(c.encounter)return
      const battle=space()?.start?.(c,mob,{kind:'raid',title:'Intercept the Grindstone Rok',fleet:[[rok,1]],landers:0})
      if(battle?.faction===mob)f.battle=battle.id
      return
    }
    land(c,a,f)
  }
  api.on('encounterEnded',(c,battle)=>{
    const a=c?.[warKey],f=a?.ship
    if(!f||f.battle==null||f.battle!==battle?.id||battle.faction!==mob)return
    const ship=battle.foes?.find(u=>u.cls===rok)
    if(!ship?.alive||ship.fled||battle.result==='victory')repel(c,a,f,'Grindstone Rok repelled.')
    else land(c,a,f)
  })

  // A 30-second campaign pulse bounds galaxy scans. Store the remainder so
  // time acceleration and reloading do not move a launch to a later pulse.
  function step(c,a){
    mobilise(c)
    for(const id of Object.keys(a.flags)){
      const s=byID(c,id)
      if(!s||s.owner!==mob)delete a.flags[id]
      else if(!a.flags[id].native)control(c,s)
    }
    strength(c)
    a.muster=Math.max(0,a.muster-30)
    if(!a.muster){
      muster(c,a)
      a.muster=build[a.tier]*minute
    }
    if(a.campsPending){
      const f=a.campsPending
      f.left-=30
      if(!target(c,f))a.campsPending=null
      else if(f.left<=0)resolveGround(c,a,f)
    }else if(a.ship){
      const f=a.ship
      f.left=Math.max(0,f.left-30)
      if(!f.left)arrive(c,a,f)
    }else{
      a.launch=Math.max(0,a.launch-30)
      if(!a.launch)route(c,a)
    }
  }
  function advance(c,dt){
    if(!c?.[warKey])init(c)
    const a=c?.[warKey]
    if(!a||!(dt>0)||!Number.isFinite(dt))return
    lost.delete(c)
    a.clock+=dt
    while(a.clock>=30){a.clock-=30;step(c,a)}
  }
  function encounter(c,who,opts){
    if(who!==mob||!opts)return
    const f=c[warKey]?.ship
    if(f&&(f.left>0||c.ship?.planet!==f.to||f.battle!=null))return false
    opts.fleet=[[rok,1]]
    opts.landers=0
  }
  return {init,advance,liberate,tactical,encounter}
}
