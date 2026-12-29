/* Sobre de entrada en 3D (WebGL puro, sin librerías ni video).
   La solapa se dobla como papel, el sello es relieve real y las sombras se calculan en vivo.
   Uso: Sobre({lienzo, alAbrir(), alTerminar()}) -> {abrir(), listo} ; devuelve null si el teléfono no tiene WebGL. */
function Sobre(op) {
  const cv = op.lienzo;
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: !!op.captura });
  if (!gl) return null;

  const COMUN = `precision highp float;
    uniform vec2 uR; uniform float uD;
    vec4 proy(vec3 p){ return vec4((p.x-uR.x*.5)*2./uR.x, (uR.y*.5-p.y)*2./uR.y, 0., 1.) - vec4(0.,0.,p.z/uD*(1.-p.z/uD),p.z/uD); }`;
  // forma de la solapa: V con la punta redondeada
  const FORMA = `
    uniform vec4 uG; /* x centro, y punta, pendiente, radio */
    float ancho(float q){ return sqrt(max(q*q+2.*q*uG.w,0.))/uG.z; }
    float bordeV(float x,float punta){ float a=abs(x-uG.x)*uG.z; return punta+uG.w-sqrt(a*a+uG.w*uG.w); }`;
  const LUZ = `
    uniform sampler2D uP; uniform vec3 uL;
    vec3 papel(vec2 q, vec3 N, vec3 T, float tono){
      vec3 t=texture2D(uP,q/430.).rgb, t2=texture2D(uP,q.yx/1900.+.37).rgb;
      vec2 n=(t.xy-.5)*2.;
      vec3 B=cross(N,T); vec3 nn=normalize(N+T*n.x*.46+B*n.y*.46);
      float d=max(dot(nn,uL),0.);
      vec3 c=mix(vec3(.418,.452,.285),vec3(.490,.525,.345),smoothstep(.25,.75,t2.z*.65+t.z*.35))*tono;
      float v=.30+.86*d; return c*(v<.92?v:.92+(v-.92)*.42);
    }`;

  const P = {};
  function prog(k, vs, fs) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(k + ': ' + gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    });
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(k + ': ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    P[k] = { p, u };
  }
  // curva de la solapa: posición y ángulo a la distancia d de la bisagra
  const DOBLA = `
    uniform vec4 uF; /* bisagra y, largo, ángulo, curva */
    uniform float uZ0;
    vec3 dobla(float d, out float th){
      float t=d/uF.y, c=abs(uF.w)<.002?.002:uF.w; th=uF.z+c*t;
      return vec3(uF.x+uF.y/c*(sin(th)-sin(uF.z)), uZ0-uF.y/c*(cos(th)-cos(uF.z)), 0.);
    }`;
  try {
    prog('solapa', COMUN + FORMA + DOBLA + `
      attribute vec2 a; varying vec2 vQ; varying float vT; varying vec3 vP;
      uniform vec4 uS; /* sombra: desplazamiento xy por altura, z=1 si es sombra */
      void main(){
        float v=1.-(1.-a.y)*(1.-a.y), d=v*uF.y, th; vec3 k=dobla(d,th);
        float x=a.x*ancho(uF.y-d); vT=th; vQ=vec2(uG.x+x,uF.x+d); vP=vec3(vQ.x,k.x,k.y);
        if(uS.z>.5) gl_Position=proy(vec3(vP.xy+uS.xy*max(vP.z,0.),0.)); else gl_Position=proy(vP);
      }`, `precision highp float; ` + FORMA + LUZ + `
      varying vec2 vQ; varying float vT; varying vec3 vP; uniform vec4 uS; uniform vec4 uK; /* sello x,y,radio,despegue */
      uniform float uLarg;
      void main(){
        if(uS.z>.5){ gl_FragColor=vec4(uS.w,0.,0.,uS.w); return; }
        vec3 N=vec3(0.,-sin(vT),cos(vT)), T=vec3(1.,0.,0.);
        if(!gl_FrontFacing){ /* revés: forro crema */ vec3 r=papel(vQ,-N,T,1.)*vec3(2.02,1.80,2.50); gl_FragColor=vec4(r,1.); return; }
        vec3 c=papel(vQ,N,T,1.03);
        float b=(bordeV(vQ.x,uG.y)-vQ.y);                     // canto del papel
        c=mix(c,vec3(.80,.66,.38)*(.80+.25*max(0.,cos(vT))),smoothstep(3.,1.8,b)*.9);  // filo dorado
        c*=1.-.10*smoothstep(22.,0.,b)*smoothstep(0.,4.,b);
        vec2 s=vQ-uK.xy-uK.z*vec2(.07,.11); float r=length(s)/uK.z;  // sombra del sello
        c*=1.-.46*smoothstep(1.10,.80,r);
        c=mix(c,c*vec3(1.,.93,.87),smoothstep(1.5,.9,length(vQ-uK.xy)/uK.z)*.35);
        gl_FragColor=vec4(c,1.);
      }`);
    // cuerpo del sobre + sombra que cae sobre el fondo
    prog('cuerpo', COMUN + `
      attribute vec2 a; varying vec2 vS; void main(){ vS=(a*.5+.5)*uR; vS.y=uR.y-vS.y; gl_Position=vec4(a,0.,1.); }`,
      `precision highp float; ` + FORMA + LUZ + `
      varying vec2 vS; uniform sampler2D uSm; uniform vec2 uR; uniform vec4 uB; /* cae x,y, giro, altura */
      uniform vec4 uS; uniform float uY0; uniform float uV; uniform float uPl; uniform float uH;
      vec2 local(vec2 p){ vec2 c=vec2(uR.x*.5,uR.y*1.2); p-=uB.xy+c; float k=cos(uB.z),s=sin(uB.z); return vec2(k*p.x+s*p.y,-s*p.x+k*p.y)/(1.+uB.w*.0006)+c; }
      void main(){
        vec2 q=local(vS); float nt=uY0;                       // punta de la boca del sobre
        float b=q.y-bordeV(q.x,nt);
        if(uS.z>.5){ vec2 g=local(vS-uS.xy*uB.w); float e=g.y-bordeV(g.x,nt); gl_FragColor=vec4(0.,smoothstep(-1.,1.,e)*uS.w,0.,uS.w); return; }
        vec2 w0=vec2(vS.x/uR.x,1.-vS.y/uR.y), px=7./uR*clamp(uH*14.,.25,5.); vec4 sm=texture2D(uSm,w0)*.2; for(int i=0;i<8;i++){ float an=float(i)*.7854; sm+=texture2D(uSm,w0+vec2(cos(an),sin(an))*px*(i/2*2==i?1.:.55))*.1; }
        float a=smoothstep(-.6,.6,b);
        // pliegue inferior encima de los laterales
        float ax=abs(q.x-uG.x), dz=uG.y-uPl, k=uG.z*.80;
        float inf=(q.y-(dz+sqrt(ax*ax*k*k+400.)-20.))/sqrt(1.+k*k);
        vec3 N=vec3(0.,0.,1.),T=vec3(1.,0.,0.); vec3 c;
        float izq=q.x<uG.x?1.:-1.;
        vec3 lat=papel(vec2(q.y,q.x)*vec2(izq,1.)+vec2(300.,90.),normalize(vec3(.05*izq,-.02,1.)),T,.985);
        lat*=1.-.20*smoothstep(-15.,0.,inf)-.10*smoothstep(-46.,0.,inf);
        vec3 ab=papel(q+vec2(140.,410.),normalize(vec3(0.,-.035,1.)),T,1.);
        ab=mix(ab,vec3(.80,.66,.38),smoothstep(2.6,1.5,inf)*.9); 
        c=mix(lat,ab,smoothstep(-.6,.6,inf));
        c=mix(c,vec3(.80,.66,.38)*.95,smoothstep(2.6,1.5,b)*step(inf,0.)*.9);
        c*=1.-.60*sm.r*vec3(1.02,.95,1.02);                    // sombra cálida
        c*=mix(1.05,.97,smoothstep(.15,1.,vS.y/uR.y));
        float sv=clamp(sm.r*.75+sm.g*(1.-a)*.85,0.,.40)*uV;    // sombra sobre el fondo
        gl_FragColor=vec4(c*a, a+(1.-a)*sv);
      }`);
    prog('sello', COMUN + DOBLA + `
      attribute vec2 a; varying vec2 vU; varying mat3 vM; varying vec3 vP;
      uniform vec4 uK; uniform vec4 uS; uniform sampler2D uT; uniform float uAp;
      void main(){
        vU=a*.5+.5; float h=texture2D(uT,vec2(vU.x*.5,vU.y)).b; float r=uK.z*uAp;
        float th,t0; float d=uK.y-uF.x; vec3 k=dobla(min(d,uF.y),t0); th=t0;
        vec3 T=vec3(1.,0.,0.),B=vec3(0.,cos(th),sin(th)),N=vec3(0.,-sin(th),cos(th));
        vec3 p=vec3(uK.x,k.x,k.y)+T*a.x*r+B*(a.y*r+max(0.,d-uF.y))+N*(h*r*.17+1.);
        vM=mat3(T,B,N); vP=p;
        if(uS.z>.5) gl_Position=proy(vec3(p.xy+uS.xy*max(p.z,0.),0.)); else gl_Position=proy(p);
      }`, `precision highp float; varying vec2 vU; varying mat3 vM; varying vec3 vP;
      uniform sampler2D uT; uniform vec3 uL; uniform vec4 uS; uniform vec2 uR; uniform float uD; uniform float uBr;
      float caja(vec2 p,vec2 c,vec2 t,float s){ vec2 q=abs(p-c)-t; return smoothstep(s,-s,max(q.x,q.y)); }
      void main(){
        vec4 A=texture2D(uT,vec2(vU.x*.5,vU.y)), M=texture2D(uT,vec2(.5+vU.x*.5,vU.y));
        if(M.g<.35) discard;
        if(uS.z>.5){ gl_FragColor=vec4(uS.w,0.,0.,uS.w); return; }
        vec2 xy=(A.xy-.5)*2.; vec3 n=normalize(vM*vec3(xy,sqrt(max(0.,1.-dot(xy,xy)))));
        vec3 V=normalize(vec3(uR*.5,uD)-vP); float nl=max(dot(n,uL),0.); vec3 H=normalize(uL+V);
        float f=pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n);
        float nv=max(dot(n,V),0.), z=length(vU-.5)*2.; float oc=M.r*M.r; float le=smoothstep(.26,.36,A.b)*smoothstep(.66,.62,z); vec3 oroL=mix(vec3(.30,.15,.03),vec3(1.,.72,.32),smoothstep(.35,1.,nl));
 vec3 H1=normalize(normalize(vec3(.6,-.5,.7))+V); float s1=pow(max(dot(n,H),0.),60.), s2=pow(max(dot(n,H),0.),12.), s3=pow(max(dot(n,H1),0.),30.);
 float e1=R.x*.8+R.y*1.5+uBr*.25; float fr=pow(1.-nv,3.);
vec3 c=vec3(.040,.062,.020)*(.35+1.25*nl)*oc; 
 c=mix(c,oroL,le); c+=(vec3(1.,.95,.78)*(s1*.20+s3*.03)*(1.+1.2*smoothstep(.62,.72,z))+vec3(.42,.60,.26)*(s2*.05+fr*.08))*M.r; c=pow(clamp(c,0.,1.),vec3(1./2.2));
        float a=smoothstep(.35,.65,M.g); gl_FragColor=vec4(c*a,a);
      }`);
  } catch (e) { console.warn(e); return null; }

  // mallas
  function malla(nx, ny, x0) {
    const v = [], ix = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(x0 + (i / nx) * (1 - x0), x0 === -1 && nx === ny ? -1 + 2 * j / ny : j / ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const b = gl.createBuffer(), e = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    return { b, e, n: ix.length };
  }
  const mS = malla(24, 72, -1), mK = malla(110, 110, -1), mQ = malla(1, 1, -1);
  function usa(k, m) { gl.useProgram(P[k].p); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return P[k].u; }
  const dib = m => gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);

  function textura(im, rep) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (rep) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  }
  const carga = s => new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = s; });

  let W, H, dpr, g, tP, tT, tSm, fb, sw, sh, vivo = true, t0 = null, avisado = false, br = 0;
  tSm = gl.createTexture(); fb = gl.createFramebuffer();
  function medir() {
    W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const punta = H * .475, pend = Math.min(.80, punta * .92 / (W / 2)), rk = Math.min(W * .152, H * .082, 74);
    const bis = -H * .10;
    g = { x: W / 2, punta, pend, r: 16, bis, largo: punta - bis, rk, ky: punta - rk * .10, boca: punta - H * .055, D: H * 1.75 };
    sw = Math.ceil(W / 3); sh = Math.ceil(H / 3);
    gl.bindTexture(gl.TEXTURE_2D, tSm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tSm, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };

  const DUR = 2.75;
  function estado(t) { // t = segundos desde el toque (<0: en reposo)
    const lento = suave((t - .22) / 1.75), rapido = suave((t - 1.20) / 2.0);
    const ang = .012 + lento * .34 + rapido * 2.25;
    const curva = .035 + .62 * suave((t - .18) / .95) * (1 - suave((t - 1.6) / 1.3));
    const aprieta = t > 0 ? 1 - .055 * Math.sin(cl(t / .30) * Math.PI) : 1;
    return { ang, curva, aprieta, cae: 0, alt: 6 }; // el cuerpo no se mueve: el sobre entero se desvanece
  }
  const JIT = []; for (let i = 0; i < 22; i++) { const r = Math.sqrt((i + .5) / 22), a = i * 2.39996; JIT.push([r * Math.cos(a), r * Math.sin(a)]); }

  function pintar(t, reposo) {
    const e = estado(t), l = [-.42 + br * .10, -.60, .95], m = Math.hypot(...l), L = l.map(x => x / m);
    const B = [e.cae * W * .03, e.cae * H * 1.12, -e.cae * .13, e.alt];
    const base = u => { gl.uniform2f(u.uR, W, H); u.uD && gl.uniform1f(u.uD, g.D); u.uG && gl.uniform4f(u.uG, g.x, g.punta, g.pend, g.r); u.uF && gl.uniform4f(u.uF, g.bis, g.largo, e.ang, e.curva); u.uZ0 && gl.uniform1f(u.uZ0, 1.5); u.uK && gl.uniform4f(u.uK, g.x, g.ky, g.rk * 1.16, 0); u.uAp && gl.uniform1f(u.uAp, e.aprieta); u.uL && gl.uniform3f(u.uL, L[0], L[1], L[2]);
      if (u.uB) { gl.uniform4f(u.uB, ...B); gl.uniform1f(u.uY0, g.boca); gl.uniform1f(u.uPl, H * .028); gl.uniform1f(u.uV, 1); gl.uniform1f(u.uH, e.ang * .5); }
      u.uBr && gl.uniform1f(u.uBr, br * .5 + cl(t / 1.6) * .5); u.uS && gl.uniform4f(u.uS, 0, 0, 0, 0); };
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    // 1. sombras suaves: la misma forma proyectada desde muchos puntos de la ventana
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, sw, sh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE);
    const NJ = JIT.length, sx = -L[0] / L[2], sy = -L[1] / L[2], q = 1 / NJ;
    const enPl = [[ 'solapa', mS ]].concat(e.cae > 0 ? [['cuerpo', mQ]] : []);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tP);
    for (const [k, ml] of enPl) { const u = usa(k, ml); base(u); for (const j of JIT) { gl.uniform4f(u.uS, sx + j[0] * .30, sy + j[1] * .30, 1, q); dib(ml); } }
    // 2. escena
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let u = usa('cuerpo', mQ); base(u); gl.uniform1i(u.uP, 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tSm); gl.uniform1i(u.uSm, 2); dib(mQ);
    if (e.ang < 2.35) {
      u = usa('solapa', mS); base(u); gl.uniform1i(u.uP, 0); dib(mS);
      u = usa('sello', mK); base(u); gl.uniform1i(u.uT, 1); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LEQUAL); dib(mK); gl.disable(gl.DEPTH_TEST);
    }
    // en el siguiente cuadro el búfer de sombras vuelve a la unidad 2, nunca se lee y escribe a la vez
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  }

  let ult = 0;
  function cuadro(ahora) {
    if (!vivo) return;
    if (t0 === null) { // en reposo: la luz se mueve muy despacio sobre el lacre (15 cuadros por segundo)
      if (ahora - ult > 66) { ult = ahora; br = Math.sin(ahora / 1900) * .9; pintar(-1); }
    } else {
      const t = (ahora - t0) / 1000; pintar(t);
      if (!avisado && t > 1.5) { avisado = true; op.alAbrir && op.alAbrir(); }
      if (t > DUR) { vivo = false; op.alTerminar && op.alTerminar(); const x = gl.getExtension('WEBGL_lose_context'); x && !op.captura && x.loseContext(); return; }
    }
    requestAnimationFrame(cuadro);
  }
  const listo = Promise.all([carga('entrada/papel.webp'), carga('entrada/sello.webp')]).then(([p, s]) => {
    tP = textura(p, true); tT = textura(s, false); medir(); pintar(-1);
    if (!op.captura) { addEventListener('resize', () => { if (vivo && (cv.clientWidth !== W || cv.clientHeight !== H)) medir(); }); requestAnimationFrame(cuadro); }
  });
  return { listo, abrir() { if (t0 === null) t0 = performance.now(); }, pintar, medir };
}

/* Arranque: avisa a invitacion.js con los mismos eventos de siempre (sobre:abre, sobre:portada, sobre:fin) */
(() => {
  const caja = document.getElementById('introVideo');
  if (!caja) return;
  const avisa = n => caja.dispatchEvent(new CustomEvent(n)), tema = document.querySelector('meta[name=theme-color]');
  const portada = () => { if (tema) tema.content = '#141a0d'; avisa('sobre:portada'); };
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = calma ? null : Sobre({ lienzo: document.getElementById('sobreLienzo'), alAbrir: () => { caja.classList.add('fuera'); portada(); }, alTerminar: () => avisa('sobre:fin') });
  const listo = S ? S.listo.then(() => { caja.classList.add('viva'); return true; }).catch(() => false) : Promise.resolve(false);
  let abierta = false;
  function abrir() {
    if (abierta) return; abierta = true;
    avisa('sobre:abre'); // dentro del toque: el iPhone lo exige para que suene la música
    listo.then(ok => {
      caja.classList.add('abriendo');
      if (ok) S.abrir(); else { caja.classList.add('sin3d'); portada(); setTimeout(() => avisa('sobre:fin'), 1000); }
    });
  }
  caja.addEventListener('click', abrir);
  caja.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
})();
