// The original JSON props remain usable without code permission. For known
// builds, feed Blender's triangle groups through the native single-atlas builder.
// Keep the existing origin, tile order, weapon sockets and role identifiers.
export async function installMeshes(api,forge){
  if(!forge?.getRecipe||typeof api.registerRecipe!=='function')return
  try{
    const file=await fetch(api.url+'models/forge.json')
    if(!file.ok)throw Error('Missing Blender mesh data')
    const data=await file.json()
    const recipes=Object.entries(data).map(([id,mesh])=>{
      const source=forge.getRecipe(id),doc=source?.json
      if(!id.startsWith(api.id+':')||!doc?.parts||typeof source.build!=='function')
        throw Error('Unavailable model '+id)
      const tiles=Object.entries(doc.tiles)
      const {xyz,normal,indices}=mesh
      if(!xyz.length||xyz.length%3||!xyz.every(Number.isFinite)||indices.length!==tiles.length||
        normal?.length!==xyz.length||!normal.every(v=>Number.isInteger(v)&&Math.abs(v)<=32767)||
        !indices.every(group=>group.length%3===0&&group.every(i=>Number.isInteger(i)&&i>=0&&3*i<xyz.length)))
        throw Error('Invalid mesh '+id)
      return {id,hand:doc.hand,build(P){
        // lvBox and add are private forge methods. Stay on the stock recipe
        // if a future renderer exposes a different builder.
        if(typeof P.lvBox!=='function'||typeof P.add!=='function')return source.build(P)
        P.origin=doc.origin
        for(let i=0;i<tiles.length;i++){
          const [name,tile]=tiles[i],group=indices[i]
          P.tile(name,t=>{
            t.fill(tile.color)
            for(const [effect,...args] of tile.fx||[]){
              if(effect==='mottle')t.mottle(...args)
              if(effect==='scratches')t.scratches?.(...args)
            }
          },{mat:tile.mat})
          if(!group.length)continue
          // Carry the corner normals from Blender across the atlas split.
          const geometry=P.lvBox(1,1,1)
          const Attribute=geometry.getAttribute('position').constructor
          const positions=new Float32Array(group.length*3),uv=new Float32Array(group.length*2)
          const normals=new Float32Array(positions.length)
          for(let j=0;j<group.length;j++){
            const k=3*group[j]
            normals[3*j]=normal[k]/32767
            normals[3*j+1]=normal[k+1]/32767
            normals[3*j+2]=normal[k+2]/32767
            positions[3*j]=xyz[k]
            positions[3*j+1]=xyz[k+1]
            positions[3*j+2]=xyz[k+2]
            // Continuous projection across the whole casting. Forge fits
            // this to its atlas tile, so weathering flows across seams.
            uv[2*j]=xyz[k]-.47*xyz[k+2]
            uv[2*j+1]=xyz[k+1]+.63*xyz[k+2]
          }
          geometry.clearGroups()
          geometry.setIndex(null)
          geometry.setAttribute('normal',new Attribute(normals,3))
          geometry.setAttribute('position',new Attribute(positions,3))
          geometry.setAttribute('uv',new Attribute(uv,2))
          P.add(name,geometry,{uvWhole:true})
          geometry.dispose()
        }
      }}
    })
    for(const recipe of recipes)api.registerRecipe(recipe.id,recipe)
  }catch(error){
    api.warn('Using the original Rivetjaw recipes. '+error.message)
  }
}
