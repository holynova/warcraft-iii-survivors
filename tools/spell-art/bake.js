// Frames are drawn with the original Warcraft III geometry, particle tracks and BLPs.
const {mat4,vec3,quat}=glMatrix;
const size=384,columns=4,count=16;
let gl;
const paths=p=>p.replaceAll('\\','/').toLowerCase();
function bytes(path){return Uint8Array.from(atob(rawFiles[paths(path)]),c=>c.charCodeAt(0)).buffer;}
const spec={
  // Sequence, world-space view width, camera height above the attachment, start offset, sampled duration.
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
  swarm: ['stand',490,0,70,1166]
};
function pixelsOn(background,renderer,view,projection){
  gl.clearColor(background,background,background,1);gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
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
  if(key==='lightning'){
    const blp=war3model.decodeBLP(bytes(modelPaths.lightning)),data=war3model.getBLPImageData(blp,0);
    const c=document.createElement('canvas');c.width=data.width;c.height=data.height;
    c.getContext('2d').putImageData(data,0,0);return {png:c.toDataURL(),count:1};
  }
  const surface=document.createElement('canvas');surface.width=size;surface.height=size;
  gl=surface.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  const [seq,span,z,start,duration]=spec[key],angle=40*Math.PI/180;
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
    renderer.setSequence(m.Sequences.findIndex(s=>s.Name.toLowerCase()===seq));
    renderer.update(0);renderer.setCamera(eye,facing);renderer.setLightPosition([200,-400,600]);renderer.setLightColor([1,1,1]);
    const sheet=document.createElement('canvas');sheet.width=size*columns;sheet.height=size*Math.ceil(count/columns);
    const ctx=sheet.getContext('2d');let elapsed=0;
    for(let frame=0;frame<count;frame++){
      const time=start+frame*duration/count;
      while(elapsed<time){const dt=Math.min(16,time-elapsed);renderer.update(dt);elapsed+=dt;}
      const black=pixelsOn(0,renderer,view,projection),white=pixelsOn(1,renderer,view,projection);
      ctx.putImageData(unmatte(black,white),size*(frame%columns),size*Math.floor(frame/columns));
    }
    return {png:sheet.toDataURL(),origin:[size/2,size*(.5+z*Math.cos(angle)/span)],count,size,columns};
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
