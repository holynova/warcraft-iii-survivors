// Frames are drawn with the original Warcraft III geometry, particle tracks and BLPs.
const {mat4,vec3,quat}=glMatrix;
const size=384,columns=4,count=16;
let gl;
const paths=p=>p.replaceAll('\\','/').toLowerCase();
function bytes(path){return Uint8Array.from(atob(rawFiles[paths(path)]),c=>c.charCodeAt(0)).buffer;}
const spec={
  // Sequence, camera span, height above attachment, start offset, sampled duration, display size.
  holy:  ['birth',625,225,90,2250],
  chain: ['stand',208,45,15,650],
  arrow: ['stand',205,0,55,266],
  'arrow-hit':['death',220,12,20,860],
  storm: ['birth',710,265,280,1670],
  clap:  ['stand',650,25,10,1220],
  stars: ['birth',730,280,260,1650],
  armor: ['stand',245,0,0,1067],
  aura:  ['stand',270,0,0,1267],
  nova:  ['birth',540,40,25,1390],
  swarm: ['stand',490,0,70,1166],
  bash: ['stand',240,15,120,930,28],
  'stormBolt-flight': ['birth',250,8,50,300,49],
  stormBolt: ['stand',265,5,45,750,38],
  avatar: ['spell',510,54,10,550,119],
  divineShield: ['stand|birth',245,15,110,1000,76],
  resurrection: ['birth|stand',500,95,120,1850,104],
  quake: ['stand|birth',685,26,400,1380,180],
  feralSpirit: ['birth|stand',440,72,30,1100,85],
  shockwave: ['stand|birth',500,30,110,720,104],
  warStomp: ['birth|stand',720,42,25,1300,172],
  endurance: ['stand',270,0,0,1000,80],
  reincarnation: ['birth|stand',460,155,170,1700,145],
  lightningShield: ['stand|birth',280,18,140,1000,103],
  ensnare: ['stand|birth',270,16,100,950,46],
  'ensnare-flight': ['stand|birth',235,12,75,650,42],
  trueshot: ['stand',280,0,0,1000,78],
  immolation: ['stand|birth',440,28,160,1220,124],
  manaBurn: ['stand|birth',240,28,30,850,48],
  metamorphosis: ['stand alternate',410,65,0,933,105],
  frostArmor: ['stand|birth',470,22,250,1100,101],
  decay: ['stand|birth',700,32,390,1350,171],
  darkRitual: ['birth|stand',390,80,50,1050,90],
  sleep: ['stand|birth',240,8,250,1100,25],
  vampiric: ['stand',286,0,0,1067,84],
  inferno: ['birth|stand',720,228,95,2110,166],
  blackArrow: ['stand|birth',223,0,55,480,49],
  silence: ['birth|stand',550,45,100,1500,143],
  'silence-status': ['stand|birth',230,10,150,1000,31],
  charm: ['birth|stand',410,100,70,1100,80],
  frostArrows: ['stand|birth',218,0,65,270,51],
  manaShield: ['stand|birth',270,21,170,1060,82],
  tornado: ['stand|birth',560,110,360,1530,145],
  rainOfFire: ['birth|stand',740,220,230,1550,150],
  howl: ['birth|stand',620,43,55,1180,155],
  cleave: ['birth|stand',390,12,35,800,84],
  doom: ['stand|birth',385,34,200,1100,92],
  soulBurn: ['stand|birth',380,33,170,1170,78],
  incinerate: ['stand|birth',380,38,150,1050,65],
  'incinerate-explosion': ['birth|stand',570,82,15,1240,118],
  lavaSpawn: ['stand',415,48,50,1200,65],
  'lavaSpawn-flight': ['stand|birth',275,8,40,440,49],
  volcano: ['stand|birth',860,110,180,1067,133],
  'volcano-impact': ['death|stand',420,35,30,1170,99],
  'necromancer-flight': ['stand|birth',250,4,100,660,38],
  lifeDrain: ['stand|birth',260,24,65,950,57],
  'metamorphosis-flight': ['stand|birth',250,8,50,610,56],
  'frostArrows-hit': ['death',245,14,25,970,46],
  'blackArrow-hit': ['death',245,14,25,970,46],
};
function floorOccluder(view,projection){
  const vertex=gl.createShader(gl.VERTEX_SHADER),fragment=gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(vertex,`#version 300 es
    layout(location = 0) in vec2 point;
    uniform mat4 projectionView;
    void main() { gl_Position = projectionView * vec4(point, 0.0, 1.0); }`);
  gl.shaderSource(fragment,`#version 300 es
    precision mediump float;
    out vec4 color;
    void main() { color = vec4(0.0); }`);
  gl.compileShader(vertex);gl.compileShader(fragment);
  const program=gl.createProgram();
  gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
  const vao=gl.createVertexArray(),vertices=gl.createBuffer(),edge=4000;
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-edge,-edge,edge,-edge,edge,edge,-edge,-edge,edge,edge,-edge,edge]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  const transform=mat4.multiply(mat4.create(),projection,view),location=gl.getUniformLocation(program,'projectionView');
  return ()=>{
    // The game terrain hides the underground part of the volcano mesh.
    // Write only depth so the captured pixels stay transparent at ground level.
    gl.useProgram(program);gl.uniformMatrix4fv(location,false,transform);
    gl.bindVertexArray(vao);gl.disable(gl.CULL_FACE);
    gl.colorMask(false,false,false,false);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.colorMask(true,true,true,true);gl.bindVertexArray(null);
  };
}
function pixelsOn(background,renderer,view,projection,occlude){
  gl.clearColor(background,background,background,1);gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  occlude?.();
  renderer.render(view,projection,{wireframe:false});
  const pixels=new Uint8Array(size*size*4);
  gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  return pixels;
}
function unmatte(black,white){
  const image=new ImageData(size,size),out=image.data;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,j=((size-y-1)*size+x)*4;
    const alpha=Math.max(black[i],black[i+1],black[i+2],255-Math.max(white[i]-black[i],white[i+1]-black[i+1],white[i+2]-black[i+2]));
    if(alpha<4)continue;
    for(let channel=0;channel<3;channel++)out[j+channel]=Math.round(black[i+channel]*255/alpha);
    out[j+3]=alpha;
  }
  return image;
}
function renderSpell(key){
  if(modelPaths[key].toLowerCase().endsWith('.blp')){
    const blp=war3model.decodeBLP(bytes(modelPaths[key])),data=war3model.getBLPImageData(blp,0);
    const c=document.createElement('canvas');c.width=data.width;c.height=data.height;
    c.getContext('2d').putImageData(data,0,0);return {png:c.toDataURL(),count:1};
  }
  const surface=document.createElement('canvas');surface.width=size;surface.height=size;
  gl=surface.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  const [seq,span,z,start,duration,width]=spec[key],angle=40*Math.PI/180;
  const target=vec3.fromValues(0,0,z),eye=vec3.fromValues(0,-1000*Math.cos(angle),z+1000*Math.sin(angle));
  const projection=mat4.ortho(mat4.create(),-span/2,span/2,-span/2,span/2,.1,2500);
  const view=mat4.lookAt(mat4.create(),eye,target,[0,0,1]);
  const horizontal=vec3.fromValues(0,-1,0),dir=vec3.normalize(vec3.create(),vec3.subtract(vec3.create(),eye,target));
  const facing=quat.multiply(quat.create(),quat.rotationTo(quat.create(),horizontal,dir),quat.rotationTo(quat.create(),[1,0,0],horizontal));
  const m=war3model.parseMDX(bytes(modelPaths[key])),renderer=new war3model.ModelRenderer(m);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);renderer.initGL(gl);
  try{
    for(const tex of m.Textures)if(tex.Image){
      const blp=war3model.decodeBLP(bytes(tex.Image));
      renderer.setTextureImageData(tex.Image,blp.mipmaps.map((_,i)=>war3model.getBLPImageData(blp,i)));
    }
    const names=seq.split('|');
    const sequence=names.map(name=>m.Sequences.findIndex(s=>s.Name.toLowerCase()===name)).find(i=>i>=0);
    const sequenceIndex=sequence??m.Sequences.findIndex(s=>names.some(name=>s.Name.toLowerCase().startsWith(name)));
    if(sequenceIndex<0)throw new Error(key+': no '+seq+' sequence in '+m.Sequences.map(s=>s.Name).join(', '));
    renderer.setSequence(sequenceIndex);
    renderer.update(0);renderer.setCamera(eye,facing);renderer.setLightPosition([200,-400,600]);renderer.setLightColor([1,1,1]);
    const occlude=key==='volcano'?floorOccluder(view,projection):undefined;
    const sheet=document.createElement('canvas');sheet.width=size*columns;sheet.height=size*Math.ceil(count/columns);
    const ctx=sheet.getContext('2d');let elapsed=0;
    for(let frame=0;frame<count;frame++){
      const time=start+frame*duration/count;
      while(elapsed<time){const dt=Math.min(16,time-elapsed);renderer.update(dt);elapsed+=dt;}
      const black=pixelsOn(0,renderer,view,projection,occlude),white=pixelsOn(1,renderer,view,projection,occlude);
      ctx.putImageData(unmatte(black,white),size*(frame%columns),size*Math.floor(frame/columns));
    }
    return {png:sheet.toDataURL(),origin:[size/2,size*(.5+z*Math.cos(angle)/span)],count,size,columns,width};
  }finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}

}
window.captureSpell=function(key){
  let seed=Array.from(key).reduce((n,c)=>n*31+c.charCodeAt(0),73)>>>0;
  const random=Math.random;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{return renderSpell(key);}finally{Math.random=random;}
};
document.querySelector('#export').onclick=async function(){
  this.disabled=true;
  try{
    const result={};
    for(const key of Object.keys(modelPaths)){
      this.textContent=key;
      await new Promise(resolve=>setTimeout(resolve,0));
      result[key]=captureSpell(key);
    }
    const url=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='spell-frames.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }finally{this.textContent='导出动画帧';this.disabled=false;}
};
