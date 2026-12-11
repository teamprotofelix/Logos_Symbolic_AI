// Procedural WebGL 3D robot. No external models, textures, or dependencies.
const P=Math.PI,I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function tr(x,y,z){let m=I();m[12]=x;m[13]=y;m[14]=z;return m;}function sc(x,y,z){let m=I();m[0]=x;m[5]=y;m[10]=z;return m;}
function rx(a){let m=I(),c=Math.cos(a),s=Math.sin(a);m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m;}function ry(a){let m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[2]=-s;m[8]=s;m[10]=c;return m;}function rz(a){let m=I(),c=Math.cos(a),s=Math.sin(a);m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m;}
function perspective(f,a,n,z){let q=1/Math.tan(f/2),m=new Float32Array(16);m[0]=q/a;m[5]=q;m[10]=(z+n)/(n-z);m[11]=-1;m[14]=2*z*n/(n-z);return m;}
function mesh(fn,nu,nv){let p=[],n=[],idx=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){let [a,b]=fn(i/nu,j/nv);p.push(...a);n.push(...b);}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){let a=j*(nu+1)+i,b=a+nu+1;idx.push(a,b,a+1,a+1,b,b+1);}return {p,n,idx};}
function sphere(){return mesh((u,v)=>{let t=u*2*P,h=v*P,p=[Math.sin(h)*Math.cos(t),Math.cos(h),Math.sin(h)*Math.sin(t)];return [p,p];},32,22);}function ring(){return mesh((u,v)=>{let a=u*2*P,b=v*2*P,r=.13,c=Math.cos(a),s=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);return [[(1+r*cb)*c,(1+r*cb)*s,r*sb],[cb*c,cb*s,sb]];},40,10);}
function normal(m){let a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]],cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],x=cross(b,c),y=cross(c,a),z=cross(a,b),d=a.reduce((s,v,i)=>s+v*x[i],0);return new Float32Array([...x,...y,...z].map(v=>v/d));}
export function initRobot(canvas,fallback){let gl,program;const failed=()=>{fallback.hidden=false;return {setState(){},reset(){},toggle(){return false;},motion:false};};try{gl=canvas.getContext('webgl',{alpha:true,antialias:true});if(!gl)return failed();const shader=(type,code)=>{let s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`attribute vec3 aPos,aNor;uniform mat4 uModel,uVP;uniform mat3 uNormal;varying vec3 vN,vP;void main(){vec4 p=uModel*vec4(aPos,1.);vP=p.xyz;vN=normalize(uNormal*aNor);gl_Position=uVP*p;}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec3 vN,vP;uniform vec3 uColor;uniform float uEmit;void main(){vec3 n=normalize(vN),v=normalize(vec3(0.,0.,8.)-vP),l=normalize(vec3(-3.,4.,5.));float d=max(dot(n,l),0.),d2=max(dot(n,normalize(vec3(4.,1.,-2.))),0.);float spec=pow(max(dot(n,normalize(l+v)),0.),38.);float rim=pow(1.-max(dot(n,v),0.),2.5);vec3 c=uColor*(.18+.8*d+.26*d2)+vec3(.65,.8,1.)*spec*.6+vec3(.12,.43,.56)*rim*.48;c=mix(c,uColor*1.4,uEmit);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.85)),1.);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');}catch{return failed();}
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);let a=x=>gl.getAttribLocation(program,x),u=x=>gl.getUniformLocation(program,x),loc={p:a('aPos'),n:a('aNor'),model:u('uModel'),vp:u('uVP'),normal:u('uNormal'),color:u('uColor'),emit:u('uEmit')};let buf=(target,data)=>{let b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;},shapes={};for(let [k,m] of Object.entries({s:sphere(),r:ring()}))shapes[k]={p:buf(gl.ARRAY_BUFFER,new Float32Array(m.p)),n:buf(gl.ARRAY_BUFFER,new Float32Array(m.n)),i:buf(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(m.idx)),count:m.idx.length};
 let white=[.60,.71,.80],light=[.79,.86,.92],dark=[.018,.035,.055],gray=[.10,.15,.21],cyan=[.10,.92,.97],blue=[.03,.29,.39],yaw=-.19,pitch=.02,drag=null,state='idle',motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=null,alive=true,inView=true,dirty=true;
 function scheduleFrame() {
  if (!alive || document.hidden || !inView || frame !== null || (!motion && !dirty)) return;
  frame = requestAnimationFrame(render);
 }
 function invalidate() {
  dirty = true;
  scheduleFrame();
 }
 function cancelFrame() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
 }
 const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(invalidate) : null;
 const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) invalidate();
  else cancelFrame();
 }) : null;
 if (resize) resize.observe(canvas);
 else window.addEventListener('resize', invalidate);
 intersection?.observe(canvas);
 function visibilityChanged() {
  if (document.hidden) cancelFrame();
  else invalidate();
 }
 document.addEventListener('visibilitychange', visibilityChanged);
 function draw(k,parent,pos,size,color,emit=0,rot=I()){let m=mul(mul(mul(parent,tr(...pos)),rot),sc(...size)),o=shapes[k];gl.uniformMatrix4fv(loc.model,false,m);gl.uniformMatrix3fv(loc.normal,false,normal(m));gl.uniform3fv(loc.color,color);gl.uniform1f(loc.emit,emit);gl.bindBuffer(gl.ARRAY_BUFFER,o.p);gl.enableVertexAttribArray(loc.p);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,o.n);gl.enableVertexAttribArray(loc.n);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.i);gl.drawElements(gl.TRIANGLES,o.count,gl.UNSIGNED_SHORT,0);}
 function render(t){
  frame = null;
  if (!alive || !inView || document.hidden) return;
  dirty = false;
  let dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);let aspect=w/h,dist=Math.max(7.2,5.25/aspect);gl.uniformMatrix4fv(loc.vp,false,mul(perspective(.65,aspect,.1,50),tr(0,0,-dist)));let time=motion?t/1000:0,root=mul(rx(pitch),ry(yaw+Math.sin(time*.65)*.05)),head=mul(root,mul(tr(0,1.02,0),ry(Math.sin(time*.85)*.05))),pulse=state==='thinking'?.72+.25*Math.sin(time*11):.8+.1*Math.sin(time*2),eye=state==='unknown'?[.97,.60,.23]:cyan;
 draw('s',root,[0,-1.83,0],[1.5,.13,1.0],dark);draw('r',root,[0,-1.73,0],[1.28,.83,.22],blue,.6,rx(P/2));draw('r',root,[0,-1.65,0],[.97,.65,.11],cyan,.6,rx(P/2));draw('s',root,[0,-.94,0],[1.11,.83,.56],gray);draw('s',root,[0,-.76,.16],[.91,.63,.49],white);draw('s',root,[0,-.67,.46],[.56,.45,.24],dark);draw('s',root,[0,-.77,.65],[.23,.23,.08],blue,.3);draw('r',root,[0,-.77,.74],[.19,.19,.35],cyan,pulse);draw('s',root,[0,-.77,.77],[.115,.115,.042],cyan,.94);
 for(let side of [-1,1]){draw('s',root,[side*1.06,-.73,0],[.47,.48,.48],dark);draw('s',root,[side*1.08,-.61,.08],[.49,.31,.47],light);draw('s',root,[side*1.31,-1.22,0],[.25,.47,.29],white);draw('s',root,[side*.62,-1.14,.45],[.23,.035,.075],blue,.3,rz(side*.32));draw('s',root,[side*.81,-.66,.50],[.10,.10,.045],cyan,.8);}
 draw('s',root,[0,.05,0],[.34,.47,.31],dark);for(let i=0;i<4;i++)draw('r',root,[0,-.19+i*.13,0],[.33,.33,.21],i===2?blue:gray,i===2?.7:0,rx(P/2));
 draw('s',head,[0,0,0],[.79,.99,.67],gray);draw('s',head,[0,.15,-.055],[.8,.83,.66],light);draw('s',head,[0,-.09,.32],[.66,.76,.40],dark);draw('s',head,[0,.20,.43],[.64,.39,.32],dark);draw('s',head,[0,.52,.14],[.62,.37,.52],white);draw('s',head,[0,.73,.44],[.065,.16,.035],blue,.35);draw('s',head,[0,.72,.48],[.025,.095,.022],cyan,pulse);
 for(let side of [-1,1]){draw('s',head,[side*.61,-.24,.24],[.19,.52,.29],white,0,rz(side*.2));draw('s',head,[side*.49,-.53,.37],[.18,.28,.22],light,0,rz(side*.4));draw('s',head,[side*.81,.04,0],[.18,.26,.26],dark);draw('s',head,[side*.93,.04,0],[.085,.21,.21],white);draw('r',head,[side*1.01,.04,0],[.16,.16,.24],cyan,pulse,ry(P/2));draw('s',head,[side*.30,.15,.65],[.24,.087,.065],eye,pulse,rz(-side*.12));draw('s',head,[side*.30,.15,.705],[.15,.036,.018],[.72,1,1],1,rz(-side*.12));draw('s',head,[side*.31,.31,.64],[.22,.023,.029],gray,0,rz(-side*.14));draw('s',head,[side*.51,-.15,.60],[.045,.075,.03],blue,.55);}
 draw('s',head,[0,-.14,.65],[.095,.24,.11],gray);draw('s',head,[0,-.50,.52],[.29,.19,.17],white);draw('s',head,[0,-.385,.666],[.21,.035,.022],dark);draw('s',head,[0,-.385,.69],[.14,.009,.009],cyan,state==='speaking'?pulse:.35);draw('s',head,[0,-.69,.34],[.27,.13,.20],gray);scheduleFrame();}
 canvas.addEventListener('pointerdown', event => {
  drag = {x:event.clientX, y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
 });
 canvas.addEventListener('pointermove', event => {
  if (!drag) return;
  yaw += (event.clientX-drag.x)*.008;
  pitch = Math.max(-.52, Math.min(.52, pitch+(event.clientY-drag.y)*.006));
  drag = {x:event.clientX, y:event.clientY};
  invalidate();
 });
 for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, () => { drag = null; });
 }
 canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  alive = false;
  cancelFrame();
  resize?.disconnect();
  intersection?.disconnect();
  if (!resize) window.removeEventListener('resize', invalidate);
  document.removeEventListener('visibilitychange', visibilityChanged);
  fallback.hidden = false;
 });
 scheduleFrame();
 return {
  setState(next) {
   if (state === next) return;
   state = next;
   invalidate();
  },
  reset() {
   yaw = -.19;
   pitch = .02;
   invalidate();
  },
  toggle() {
   motion = !motion;
   invalidate();
   return motion;
  },
  get motion() { return motion; }
 };
}
