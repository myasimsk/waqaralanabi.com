// Coordinates in approximate centimetres, positive y downwards from the hook.
// Build each study once. Cross-sections run around the body, including the back.
const {sin,cos,PI,pow,abs,sign}=Math, tau=PI*2;
function make(trousers){
  const verts=[],indices=[];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const normal=([x,y,z],[u,v,w])=>{const a=y*w-z*v,b=z*u-x*w,d=x*v-y*u,l=Math.hypot(a,b,d)||1;return [a/l,b/l,d/l]};
  function surface(n,m,material,point){
    const base=verts.length/7;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const a=i/n,b=j/m,h=.0001,v=point(a,b);
      const du=sub(point(Math.min(1,a+h),b),point(Math.max(0,a-h),b));
      const dv=sub(point(a,Math.min(1,b+h)),point(a,Math.max(0,b-h)));
      verts.push(...v,...normal(du,dv),material);
      if(i<n&&j<m){
        const k=base+j*(n+1)+i;
        indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
      }
    }
  }
  function block(x,y,z,w,h,d,mat){
    for(let axis=0;axis<3;axis++)for(const dir of [-1,1]){
      surface(1,1,mat,(u,v)=>{
        const f=[0,0,0];f[axis]=dir/2;f[(axis+1)%3]=u-.5;f[(axis+2)%3]=v-.5;
        return [x+w*f[0],y+h*f[1],z+d*f[2]];
      });
    }
  }
  function knob(x,y,z,r,mat){
    surface(16,9,mat,(u,v)=>[x+r*cos(tau*u)*sin(v*PI),y+r*cos(v*PI),z+r*.55*sin(tau*u)*sin(v*PI)]);
  }
  // Hook lies across the fixed bar. Only the swivel and everything below it turn.
  surface(36,8,4,(u,v)=>{
    const a=PI*(.43-1.45*u),d=2.65+.28*cos(tau*v);
    return [.28*sin(tau*v)+1.68*cos(a),2.3+d*sin(a),d*cos(a)];
  });
  block(-1.68,7.35,-2.62,.56,10.14,.56,4);
  block(-.76,12.4,-1,2.8,1.5,4.4,2);
  if(trousers){
    block(0,12.6,0,42,2.6,2.4,1);
    for(const d of [-1,1]){
      block(14*d,16,0,2.7,6.5,3.4,2);
      block(14*d,18.3,0,3.3,3,5,2);
    }
    // Hip yoke and waistband, slightly flattened rather than cylindrical.
    const power=x=>sign(x)*pow(abs(x),.7);
    function hip(u,y){let a=u*tau;return [(18.8+3.9*y)*power(sin(a)),18+21*y,(3.2+1.65*y-3.4*y*y)*power(cos(a))+.25*sin(10*a)*y]}
    surface(88,18,0,hip);
    surface(88,4,3,(u,v)=>{const [x,y,z]=hip(u,v*.158);return [x*1.02,y,z*1.12]});
    knob(0,20,3.8,.93,5);
    for(const d of [-1,1]){
      for(const x of [6,16])block(x*d,20.3,3.91-x*.044,1.05,4.85,.4,0);
      block(10*d,29,-5.05,11,.63,.42,3);
      surface(84,48,0,(u,v)=>{
        const a=u*tau,x=power(sin(a)),fall=v*v;
        const fold=sin(6*a+1.52*v)+.56*sin(11*a+2.9*v)+.22*sin(16*a+2*v)+.23*sin(v*17+a*3);
        const pleat=2.3*Math.exp(-80*(x-.09*d)**2)*(1-.62*v);
        return [d*(9.2+6.25*v)+x*(10.35+3.55*v)+.33*sin(4*a+v),
          22+95*v+fall*(.7*sin(3*a)+.45*cos(7*a)),
          (4.15+2.24*sin(PI*v)+.5*v+fold*(.7+.32*v)+pleat)*cos(a)-.85*fall];
      });
      surface(10,1,3,(u,v)=>[d*(17.3-4*u),22+13*u,4.15+u*.75+.31*v]);
    }
    block(0,28,3.55,.42,13,.56,3);
  }else{
    // Walnut shoulder form, shaped torso, separate sleeve tubes and cuffs.
    for(const d of [-1,1]){
      surface(24,16,1,(u,v)=>[d*v*24,12.6+v*10.5+1.5*sin(u*tau),1.8*cos(u*tau)]);
    }
    block(0,19.8,0,45,1.3,1.5,1);
    function torso(u,v){
      const a=u*tau,s=sin(a),c=cos(a);
      const w=24.6+1.2*cos(tau*v)-.58*v;
      const shoulder=12.7+8.8*abs(s)**1.5+Math.max(c,0)**18*4;
      const x=s*w+.48*v*sin(5*a+3*v)+.27*sin(v*7);
      const y=shoulder+(84-shoulder)*v+v**5*(.68*cos(4*a)+.34*sin(9*a));
      const ripple=.67*sin(11*a+v*1.8)+.35*cos(17*a-1.3*v)+.22*sin(26*a+3*v)+.19*sin(24*v+4*a)*v;
      const z=c*(5.7+2*sin(v*PI)+ripple*(.28+.89*v)+.42*sin(24*v+3*a)*s*s);
      return [x,y,z];
    }
    surface(100,48,0,torso);
    // Close shoulder seams between the two hanging fabric panels.
    surface(100,5,0,(u,v)=>{
      const [x,y,z]=torso(u,0);
      return [x*(1-.69*v),y*(1-v)+v*12.85,z*(1-.36*v)];
    });
    surface(100,3,3,(u,v)=>{const [x,y,z]=torso(u,.98+.02*v);return [x*1.004,y,z*1.013]});
    for(const d of [-1,1]){
      function sleeve(u,v){
        const a=u*tau,x=cos(a)*(8.4-.7*v),z=sin(a)*(4.4+.62*sin(a*6+v*2));
        return [d*(16.5+13.5*v+x*.91),19.8+21*v+x*(.32-.79*pow(v,.56))+.55*sin(5*a),z-.25];
      }
      surface(44,22,0,sleeve);
      surface(44,4,0,(u,v)=>{
        const [x,y,z]=sleeve(u,0);return [x*(1-v)+v*d*16.5,y-1.05*v,z*(1-v)];
      });
      surface(44,3,3,(u,v)=>{const [x,y,z]=sleeve(u,.906+.094*v);return [x+d*.09,y+.12,z*1.045]});
    }
    // Placket, neck band and two folded collar leaves.
    block(0,24.2,7,4.1,15.4,.85,3);
    for(const y of [20,24.5,29])knob(0,y,7.56,.67,5);
    surface(54,10,3,(u,v)=>{
      const a=(u-.5)*5.77+PI;
      return [(7.3+v*2)*sin(a),10.8+5.2*v+Math.pow(Math.max(0,cos(a)),3)*4.9,(5.6+v*2)*cos(a)];
    });
    for(const d of [-1,1]){
      surface(16,12,0,(u,v)=>[d*(1.1+u*5.5+v*(5-u*1.2)),18.8-u*7.75+v*(5+1.3*u),7.64-5.9*u*u+.92*v+.5*sin(u*PI)]);
    }
  }
  return {vertices:new Float32Array(verts),indices:new Uint16Array(indices)};
}
const vertex=`
attribute vec3 position,normal;
attribute float material;
uniform vec2 anchor, viewport;
uniform float angle,scale,swing;
varying vec3 n,p;
varying float m;
void main(){
  float a=material==4.0?0.0:angle;
  float cs=cos(a),sn=sin(a);
  mat3 yaw=mat3(cs,0.,-sn,0.,1.,0.,sn,0.,cs);
  float b=material==4.0?0.:swing;
  mat3 sway=mat3(cos(b),sin(b),0.,-sin(b),cos(b),0.,0.,0.,1.);
  vec3 v=sway*yaw*position;
  float lens=1.-v.z/320.;
  vec2 xy=(anchor+(v.xy-vec2(0.,42.))*scale/lens+vec2(0.,42.)*scale)/viewport;
  gl_Position=vec4(xy.x*2.-1.,1.-xy.y*2.,-v.z/90.,1.);
  n=sway*yaw*normal;p=position;m=material;
}`;
const fragment=`
precision highp float;
varying vec3 n,p;
varying float m;
uniform vec3 colour;
uniform float strength;
void main(){
  vec3 N=normalize(n);if(N.z<0.)N=-N;
  vec3 L=normalize(vec3(-.68,-.61,.55));
  float diffuse=max(dot(L,N),0.);
  float rim=pow(1.-abs(N.z),3.);
  float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.54)-.5;
  vec3 base=colour;
  if(m==1.)base=vec3(.42,.235,.126)*(.84+.12*sin(p.y*8.+p.x*.3));
  if(m==3.)base*=.81;
  if(m==5.)base=vec3(.18,.122,.096);
  float shine=pow(max(dot(normalize(L+vec3(0.,0.,1.)),N),0.),25.);
  vec3 fabric=base*(.52+.82*diffuse)+vec3(.11,.088,.075)*rim+grain*.033+shine*.026;
  if(m==2.||m==4.)fabric=vec3(.86,.76,.56)*(.32+.68*diffuse)+.55*shine;
  if(m==0.)fabric*=.76+.24*smoothstep(12.,25.,p.y);
  if(m==5.)fabric+=.49*shine;
  gl_FragColor=vec4(fabric*strength,1.);
}`;
export function build(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const data=[false,true].map(t=>{
    const mesh=make(t);
    const vb=gl.createBuffer(),ib=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    return {vb,ib,count:mesh.indices.length,bytes:mesh.vertices.byteLength+mesh.indices.byteLength};
  });
  const loc=Object.fromEntries(['viewport','scale','angle','anchor','swing','colour','strength'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const attrs=['position','normal','material'].map(name=>gl.getAttribLocation(program,name));
  canvas.dataset.bytes=data.reduce((n,g)=>n+g.bytes,0);
  canvas.dataset.triangles=data.map(g=>g.count/3).join(',');
  return (width,height,slots)=>{
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(loc.viewport,width,height);
    for(const {i,x,y,k,yaw,swing,tone,light} of slots){
      const mesh=data[i];
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);
      attrs.forEach((a,j)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,j===2?1:3,gl.FLOAT,false,28,j*12)});
      gl.uniform2f(loc.anchor,x,y);gl.uniform1f(loc.scale,k/(i?118:85));
      gl.uniform1f(loc.angle,yaw);gl.uniform1f(loc.swing,swing);gl.uniform3fv(loc.colour,tone);
      gl.uniform1f(loc.strength,light);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    }
  };
}
