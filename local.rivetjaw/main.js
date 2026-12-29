// Rivetjaw Orks. The native faction, crews and vehicles work without this file.
// Adapted from Voraxis Hive 1.0.11 sections 1, 5, 9, 13 and 14. Each system
// has a saved escalation clock. Galaxy and orbital rules are in waaagh.js.
import {bindings,conquest,warKey,huntsKey as field,mob,titles,ranks,fighter,fighterCap,rok} from './waaagh.js'
import {installMeshes} from './meshes.js'
const ns='local.rivetjaw', bossRole=ns+':boss'
const bosses=['Grubba Tankbiter','Druz Brakejaw','Oggit Sootlug','Krukk Nailgob','Zagga Gutplate','Bregga Geargrin']
const stages=['Scrap scouts','Gun mob','Warboss']
const limits=[5,12]
const opening=120

// Voraxis hiveRandom with a separate salt. Choosing a new mob consumes no
// galaxy, vanilla wave or Hive rolls. Retrying a blocked entry uses the same roll.
function stream(...args){
  const key=JSON.stringify([ns,...args])
  let seed=2166136261
  for(let i=0;i<key.length;i++)seed=Math.imul(seed^key.charCodeAt(i),16777619)
  return ()=>{
    seed=(seed+0x6d2b79f5)|0
    let t=Math.imul(seed^(seed>>>15),seed|1)
    t^=t+Math.imul(t^(t>>>7),t|61)
    return ((t^(t>>>14))>>>0)/4294967296
  }
}

export function startHunts(c){
  const systems=c.systems||[], owned=systems.filter(s=>s.owner===mob)
  const draw=stream(c.seed,'chiefs'), names=[...bosses]
  // Mature saves can have no raider or lawless systems left. Use the
  // faction's Frontier pool as a last resort, away from established bases.
  const outside=systems.filter(s=>!s.anchor&&s.id!==c.startSys&&s.planets?.length&&
    !s.planets.some(p=>p.start||p.sites?.some(site=>site.mode==='outpost')))
  const candidates=['raiders','lost','frontier'].map(k=>outside.filter(s=>s.owner===k)).find(a=>a.length)
  const targets=owned.length?owned:candidates?[candidates[Math.floor(draw()*candidates.length)]]:[]
  return targets.map(s=>({system:s.id,roaming:!owned.length,
    name:names.splice(Math.floor(draw()*names.length),1)[0],
    kills:0,stage:0,round:0,wait:opening,defeated:false}))
}

function newFront(c,s){
  const list=c[field],draw=stream(c.seed,s.id,'warboss')
  const first=['Glukk','Borg','Daag','Orgit','Skraff','Wort','Grazz','Snagga']
  const last=['Pipejaw','Flaktoof','Gunsmoke','Rustlug','Axlebiter','Blastcap','Steelgut','Shank']
  const name=first[Math.floor(draw()*first.length)]+' '+last[Math.floor(draw()*last.length)]
  const row={system:s.id,roaming:false,name:list.some(h=>h.name===name)?name+' '+(list.length+1):name,
    kills:0,stage:0,round:0,wait:opening,defeated:false}
  list.push(row)
  return row
}

export function rollMob(c,h){
  const rng=stream(c.seed,h.system,h.round,h.stage)
  const pick=a=>a[Math.floor(rng()*a.length)]
  const line=[['runt','cleaver','cleaver','shooter','shooter','runt'],
    ['gunner','breaker','cleaver','cleaver','shooter','shooter','runt','rocketeer'],
    ['boss','breaker','cleaver','cleaver','shooter','shooter','gunner','rocketeer']][h.stage].slice()
  const extras=({veteran:2,ironclad:4})[c.difficulty?.preset]||0
  for(let n=0;n<extras;n++)line.push(pick(['runt','cleaver','shooter']))
  for(let n=0;n<(c[warKey]?.tier||0);n++)
    line.push('cleaver',pick(n===2?['breaker','gunner','rocketeer']:['runt','shooter']))
  // One flank is light or heavy. The leader always gets first claim on a spot.
  line[2]=pick(h.stage?['cleaver','shooter','gunner']:['cleaver','shooter','runt'])
  return {roles:line.map(r=>ns+':'+r),angle:rng()*Math.PI*2}
}

function outdoors(g){
  return g?.L&&!g.L.sealed&&!g.L.underground&&!g.site?.orbitSite&&
    ['fob','outpost'].includes(g.site?.mode)&&g.site.status!=='lost'
}
const exposed=u=>u?.alive&&u.pos&&!u.dead&&!u.extracted&&!u.boarded&&!u.indoors&&!u.transit&&!u.away&&!u.civTraffic
const member=u=>u?.faction===mob||u?.ai?.faction===mob||u?.roster===mob
const living=u=>member(u)&&u.alive&&!u.dead&&!u.gone
const clock=s=>Math.floor(Math.ceil(s)/60)+':'+String(Math.ceil(s)%60).padStart(2,'0')

function currentHunt(g){
  const c=g?.campaign, hunts=c?.[field]
  if(!hunts?.length||!g.planet?.id||!outdoors(g))return
  const system=c.systems.find(s=>s.planets?.some(p=>p.id===g.planet.id))
  return hunts.find(h=>h.system===system?.id)
}

// These tactical methods are outside the public mod API. Use the game's own
// arrival search, path and sight checks, then its hostile constructor. If a
// build lacks the methods, leave the ordinary galaxy faction fully usable.
function arrivals(g,leader,roll){
  const positions=[],goal=leader.pos
  for(let i=0;i<roll.roles.length;i++){
    const a=roll.angle+(i%2?1:-1)*Math.ceil(i/2)*.076
    const at={x:goal.x+Math.cos(a)*58,z:goal.z+Math.sin(a)*58}
    const p=g.arrivalPoint(at,{goal,minD:36,maxD:88})
    if(!p||p.fallback||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue
    if(g.squad.some(u=>exposed(u)&&Math.hypot(u.pos.x-p.x,u.pos.z-p.z)<34))continue
    if(positions.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.25))continue
    positions.push(p)
  }
  return positions
}

export default async function setup(api){
  const core=typeof document==='undefined'?null:await bindings(api)
  if(core)await installMeshes(api,core.forge)
  api.registerCampaignField('hunts',()=>null)
  if(core)api.registerCampaignField('waaagh',()=>null)
  const front=core?conquest(api,core,newFront):null
  const board=huntBoard(api,!!front)
  const counted=new WeakSet()
  let disabled=false, lastSite=null, lastWarning=null
  function attach(c){
    // Mod fields are initialized before the owner pass in some builds.
    if(!c?.systems?.length)return
    c[field]??=startHunts(c)
    front?.init(c)
    board(c,null,disabled)
  }
  api.on('unitKilled',(u,from,g)=>{
    if(!member(u)||counted.has(u)||u.consumed)return
    const h=currentHunt(g)
    if(!h||h.defeated)return
    counted.add(u)
    if(u.role===bossRole&&h.stage===2){
      h.defeated=true
      h.wait=0
      h.health=0
      front?.liberate(g.campaign,h)
      g.alert?.(h.name+' is down! Rivetjaw hunting parties have stopped in this system.','good',8)
      board(g.campaign,g)
      return
    }
    if(h.stage===2)return
    h.kills++
    if(h.kills>=limits[h.stage]){
      h.stage++
      // Do not skip the opening grace period when a garrison dies early.
      h.wait=h.round===0?Math.max(h.wait,30):30
      const msg=h.stage===2?h.name+' is coming for you!':'Gun mob assembling. Watch for belt guns and rockets.'
      g.alert?.('Rivetjaw • '+msg,'warn',6)
    }
  })

  api.registerSystem({
    name:'warband',every:.5,
    campaignInit:attach,campaignLoaded:attach,
    campaignUpdate(c,dt,g){
      front?.advance(c,dt)
      const a=front&&c[warKey],f=a?.ship||a?.campsPending
      if(f&&f!==lastWarning&&f.battle==null&&g?.alert){
        const system=c.systems.find(s=>s.id===f.system)
        const planet=system?.planets.find(p=>p.id===f.to)
        const place=(planet?.name||f.to)+' / '+(system?.name||f.system)
        const action=a.ship?'Intercept the Grindstone Rok over ':'Orks landed on '
        g.alert(action+place+' • '+clock(Math.max(0,f.left-a.clock))+' • '+board.shortcut,'warn',9)
        lastWarning=f
      }
      board.refresh?.(c)
    },
    canEncounter(c,enemy,options){return front?.encounter(c,enemy,options)},
    init(g){attach(g.campaign)},
    siteLoaded(g){lastSite=null;attach(g.campaign)},
    update(g,dt){
      front?.tactical(g)
      if(disabled||!(dt>0))return
      const h=currentHunt(g)
      if(!h||h.defeated)return
      if(typeof g.spawnEnemy!=='function'||typeof g.arrivalPoint!=='function'){
        disabled=true
        api.warn('Warboss hunt unavailable on this build. Missing tactical arrival methods.')
        board(g.campaign,g,true)
        return
      }
      const leader=g.squad?.find(exposed)
      if(!leader||g.extracting||!g.nav)return
      const present=(g.enemies||[]).filter(living)
      const chief=present.find(u=>u.role===bossRole)
      if(chief){
        h.health=Math.max(1,Math.ceil(chief.hp))
        h.wait=45
      }else if(!g.waveLive){
        h.wait=Math.max(0,h.wait-dt)
      }
      if(lastSite!==g.site){
        lastSite=g.site
        g.alert?.('Rivetjaw hunt • '+h.name+' • Ctrl+Shift+O for hunt details','warn',6)
      }
      board(g.campaign,g,false,!!chief)
      const tier=g.campaign[warKey]?.tier||0
      if(chief||g.waveLive||h.wait>0||present.length>=14+2*tier)return
      const roll=rollMob(g.campaign,h)
      const spots=arrivals(g,leader,roll)
      if(!spots.length){h.wait=5;return}
      const count=Math.min(roll.roles.length,spots.length,18+2*tier-present.length)
      const team=ns+':rush-'+h.round
      for(let i=0;i<count;i++){
        const {x,z}=spots[i]
        const u=g.spawnEnemy(x,z,{mode:'assault',team,faction:mob,roster:mob},roll.roles[i])
        if(u?.role===bossRole){
          u.name='Warboss '+h.name
          if(h.health>0)u.hp=Math.min(u.hp,h.health)
          h.health=Math.ceil(u.hp)
        }
      }
      h.round++
      h.wait=h.stage===2?45:90-tier*10
      g.alert?.('Rivetjaw • '+(h.stage===2?'Warboss '+h.name:stages[h.stage])+' • '+count+' inbound','warn',6)
    }
  })
}

// The board is local and read-only. Both UI versions use the same campaign
// snapshot. The native HUD owns positioning, focus, folding and key routing.
function huntBoard(api,warAvailable){
  if(typeof document==='undefined')return Object.assign(()=>{},{shortcut:'Warboss hunts'})
  let c,box,rows,game,blocked=false,inFight=false,signature,summary,second
  const el=(tag,text,style)=>{
    const n=document.createElement(tag)
    n.textContent=text
    n.style.cssText=style
    return n
  }
  function snapshot(){
    const local=currentHunt(game)
    const a=warAvailable&&c[warKey]
    let header='Galaxy war unavailable on this build. Local hunts are active.'
    if(a){
      const next=ranks[a.tier+1]
      const strength=titles[a.tier]+'   •   '+a.points+(next?' / '+next:'')+' points'
      const count=(n,one,many=one+'s')=>n+' '+(n===1?one:many)
      const stats=[count(a.worlds,'world'),count(a.armies,'army','armies'),
        count(a.wins,'win'),count(a.losses,'loss','losses')].join('  ·  ')
      const f=a.ship||a.campsPending
      const sys=c.systems.find(s=>s.id===f?.system)
      const dest=sys?.planets.find(p=>p.id===f?.to)
      const time=n=>clock(Math.max(0,n-a.clock))
      const message=f?(a.campsPending?'Takeover in '+time(f.left):f.battle!=null?'Rok in combat':
        'Intercept in orbit in '+time(f.left))+'\n'+(dest?.name||f.to)+'  /  '+(sys?.name||f.system):
        a.launch?'Grindstone Rok   ·   Launch in '+time(a.launch):'Grindstone Rok   ·   No open route'
      header=strength+'\n'+stats+'\n\n'+message
      if(a.ship?.battle!=null){
        const foes=c.encounter?.foes||[]
        const carrier=foes.find(u=>u.cls===rok)
        const live=foes.filter(u=>u.cls===fighter&&u.alive&&!u.fled).length
        header+='\nSnagtooth fighters  '+live+' / '+fighterCap
        if(carrier&&!carrier.alive)header+='  ·  Rok destroyed'
        else if(carrier?.sys?.hangar===0)header+='  ·  Hangar disabled'
      }
    }
    const data=c[field].map(h=>{
      const s=c.systems.find(s=>s.id===h.system)
      const location=s?.name||s?.short||h.system
      const status=h.defeated?'Defeated':blocked?'Hunt unavailable':h===local&&inFight?'In combat':
        stages[h.stage]+'  /  '+clock(h.wait)
      const progress=h.defeated?'Extra raids stopped':h.stage===2?(h.health?h.health+' HP remaining':'Warboss mobilising'):
        h.kills+' / '+limits[h.stage]+' Rivetjaw kills'
      return [location+(h.roaming?'  ·  Roaming':''),h.name,status,progress,h===local,h.defeated]
    })
    return {header,data}
  }
  const groundTip='Hold orbit over the target to intercept the Rok. On the ground, five kills call the gun mob. Twelve draw out the boss. Kill him to free his conquests in the system.'
  const flightTip='The Rok launches Snagtooths in pairs, up to '+fighterCap+' at once. Disable its hangar to stop replacements.'
  const clockTip='Hunt clocks run outdoors at FOBs and settlements between waves. The Rok travels on campaign time.'
  if(typeof api.ui?.panel==='function'&&typeof api.registerAction==='function'){
    try{
      const hud=api.ui.panel({
        id:ns+':warboard',title:'Rivetjaw Orks',width:330,open:false,every:1,
        render({esc}){
          if(!c?.[field])return '<p>Waiting for a campaign.</p>'
          const {header,data}=snapshot()
          const lines=header.split('\n')
          const status=lines.map((text,i)=>i===0?
            '<strong class="ui-t-accent">'+esc(text)+'</strong>':esc(text)).join('<br>')
          const fronts=data.map(([where,name,state,progress,here,done])=>
            '<section class="mod-card"><small class="ui-t-muted">'+(here?'Here · ':'')+esc(where)+'</small>'+
            '<br><strong>'+esc(name)+'</strong><br><span class="'+(done?'ui-t-success':'ui-t-warning')+'">'+
            esc(state)+'</span><br>'+esc(progress)+'</section>').join('')
          return '<h3>Waaagh!</h3><p>'+status+'</p><h3>Warboss Hunts</h3>'+
            (fronts||'<p>No active fronts in this galaxy.</p>')+
            '<hr><p>'+groundTip+'</p><p>'+flightTip+'</p><small class="ui-t-muted">'+clockTip+'</small>'
        }
      })
      // Ctrl chords are reserved by the game on builds with action bindings.
      const action=api.registerAction({
        id:ns+':hunts',label:'Toggle Rivetjaw Warboss Hunts',keys:'Alt+Shift+KeyO',pad:'Orks',layers:'any',
        run:({campaign})=>{if(c&&campaign===c)hud.toggle()}
      })
      const sync=(campaign,g,unavailable=false,fighting=false)=>{
        if(campaign!==c){hud.close();c=campaign}
        game=g
        blocked=unavailable
        inFight=fighting
      }
      sync.shortcut=action?.clash?.length?'Controls → Mods':'Alt+Shift+O'
      return sync
    }catch(error){
      api.warn('Using the legacy hunt board. '+error.message)
    }
  }
  // Earlier builds have no mod HUD or action registry.
  function draw(){
    if(!box)return
    const {header,data}=snapshot()
    if(summary.textContent!==header)summary.textContent=header
    const sig=JSON.stringify(data)
    if(sig===signature)return
    signature=sig
    rows.replaceChildren()
    if(!data.length)rows.textContent='No active fronts in this galaxy.'
    for(const [where,name,status,progress,here,done] of data){
      const row=el('div','','padding:10px 12px;margin:8px 0;background:#252d29;border-left:3px solid '+(here?'#ffc04b':'#53685a'))
      row.append(el('div',where,'color:#c3e575;font-weight:700'),
        el('strong',name,'color:#fff3d9;font-size:16px'),
        el('div',status,'color:'+(done?'#aedd85':'#ffc76d')+';font-variant-numeric:tabular-nums'),
        el('div',progress,'color:#d0d6d2'))
      rows.append(row)
    }
  }
  const close=()=>{box?.remove();box=null;signature=null}
  window.addEventListener('keydown',e=>{
    if(!e.ctrlKey||!e.shiftKey||e.code!=='KeyO'||!c||e.repeat||e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return
    e.preventDefault()
    e.stopPropagation()
    if(box)return close()
    box=el('aside','','position:fixed;right:2vw;top:10vh;width:min(336px,82vw);max-height:72vh;overflow:auto;padding:16px;background:#131a18f7;border:1px solid #778660;border-top:4px solid #b9da60;color:#d7dfd8;z-index:2147483646;pointer-events:auto;font:14px/1.45 system-ui;box-shadow:0 12px 40px #0008')
    box.id='rivetjaw-board'
    const button=el('button','Close','float:right;background:#37483b;color:white;border:0;padding:5px 10px;cursor:pointer')
    button.onclick=close
    rows=el('div','','margin:12px 0')
    summary=el('div','','white-space:pre-line;color:#ffce72;font-weight:600;font-variant-numeric:tabular-nums;margin-top:10px')
    box.append(button,el('strong','RIVETJAW ORKS','color:#c3e575;font-size:17px;letter-spacing:1px'),
      el('div','WAAAGH!   /   WARBOSS HUNTS','font-size:11px;letter-spacing:2px'),summary,rows,
      el('div',groundTip,''),
      el('div',flightTip,'margin-top:8px;color:#ffce72'),
      el('div',clockTip,'margin-top:9px;color:#b5bfba'))
    for(const k of ['pointerdown','pointerup','mousedown','mouseup','wheel','click','contextmenu'])box.addEventListener(k,ev=>ev.stopPropagation())
    document.body.append(box)
    draw()
  },true)
  const board=(campaign,g,unavailable=false,fighting=false)=>{
    if(campaign!==c){close();c=campaign}
    game=g
    blocked=unavailable
    inFight=fighting
    draw()
  }
  board.shortcut='Ctrl+Shift+O'
  board.refresh=campaign=>{
    if(!box||campaign!==c)return
    const stamp=c.encounter?'battle '+Math.floor(c.encounter.t):Math.floor(c.time)
    if(second===stamp)return
    second=stamp
    draw()
  }
  return board
}
