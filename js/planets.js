/* Real-time procedural planets (WebGL). One fixed canvas draws every planet at the
   position of its DOM "slot", so planets scroll, scale and warp with normal CSS. */
(function () {
  const VS = "attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos;gl_Position=vec4(aPos,0.,1.);}";

  const FS = `
precision highp float;
varying vec2 vUv;
uniform float uTime,uSpin,uCloud,uTilt,uVT,uExt,uType,uRing,uSeed,uAA,uStorm,uCrat,uDune,uSea,uAlpha,uOct;
uniform vec3 uL,uC1,uC2,uC3,uAtm,uRC1,uRC2;

/* ---------- noise ---------- */
float hash(vec3 p){p=fract(p*0.3183099+vec3(.1,.2,.3));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x),f.y),
             mix(mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),mix(hash(i+vec3(0.,1.,1.)),hash(i+vec3(1.,1.,1.)),f.x),f.y),f.z);
}
const mat3 M=mat3(0.00,0.80,0.60,-0.80,0.36,-0.48,-0.60,-0.48,0.64);
float fbm(vec3 p,float oct){
  float a=.5,s=0.,n=0.;
  for(int i=0;i<7;i++){ if(float(i)>=oct)break; s+=a*noise(p); n+=a; p=M*p*2.02+vec3(1.7,9.2,3.1); a*=.5; }
  return s/n;
}
float ridge(vec3 p,float oct){
  float a=.5,s=0.,n=0.;
  for(int i=0;i<6;i++){ if(float(i)>=oct)break; float v=1.-abs(2.*noise(p)-1.); s+=a*v*v; n+=a; p=M*p*2.1+vec3(4.3,1.1,7.9); a*=.5; }
  return s/n;
}
vec2 worley(vec3 p){
  vec3 i=floor(p),f=fract(p);float d1=9.,id=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z));vec3 c=i+g;
    vec3 o=vec3(hash(c),hash(c+vec3(17.3,3.1,9.7)),hash(c+vec3(5.5,31.2,2.2)));
    vec3 r=g+o-f;float d=dot(r,r);
    if(d<d1){d1=d;id=hash(c+vec3(7.7,1.3,4.1));}
  }
  return vec2(sqrt(d1),id);
}
float craters(vec3 p){
  vec2 w=worley(p);
  float R=(.24+.22*w.y)*step(.35,w.y);
  if(R<=0.)return 0.;
  float t=w.x/R;
  float bowl=-.55*(1.-smoothstep(.1,.92,t))*(1.-step(1.,t));
  float rim=.6*smoothstep(.76,.94,t)*(1.-smoothstep(.94,1.18,t));
  return bowl+rim;
}
vec3 rotX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 rotZ(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);}
vec3 toQ(vec3 n){return rotZ(rotX(n,-uVT),-uTilt);}
vec3 toBody(vec3 n){return rotY(toQ(n),-uSpin);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(vec3(i,uSeed,1.)),hash(vec3(i+1.,uSeed,1.)),f);}
vec3 lin(vec3 c){return pow(max(c,vec3(0.)),vec3(2.2));}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}

/* ---------- surface height field per world type: (height, aux) ---------- */
vec2 F(vec3 b,float oct){
  if(uType<.5){
    vec3 w=b*1.7+uSeed; w+=.45*(vec3(noise(w*1.3),noise(w*1.3+3.7),noise(w*1.3+8.1))-.5);
    float c=fbm(w,oct);
    float e=max(c-uSea,0.);
    float m=ridge(b*4.2+uSeed*1.9,oct);
    return vec2(e*1.2+smoothstep(0.,.12,e)*e*m*.9,c);
  } else if(uType<2.5){
    float f1=fbm(b*3.,oct);
    float rg=1.-abs(2.*noise(b*4.5+f1*2.)-1.);
    float rg2=1.-abs(2.*noise(b*9.+3.)-1.);
    float ln=max(smoothstep(.88,.985,rg),smoothstep(.93,.99,rg2)*.6);
    return vec2(f1*.35-ln*.22+ridge(b*11.,2.)*.06,ln);
  } else if(uType<3.5){
    float f1=fbm(b*2.4+uSeed,oct);
    float rg=1.-abs(2.*fbm(b*3.+f1*1.6,max(oct-1.,3.))-1.);
    return vec2(f1*.5+ridge(b*7.,3.)*.28-smoothstep(.8,.97,rg)*.32,rg);
  } else if(uType<4.5){
    float h=fbm(b*3.+uSeed,oct);
    float cr=0.;
    if(uCrat>0.){ cr=craters(b*uCrat); if(oct>3.5) cr+=.6*craters(b*uCrat*2.3+5.); }
    float dn=uDune>0.? uDune*.022*sin(b.y*46.+h*14.):0.;
    return vec2(h*.4+cr*.5+dn,cr);
  }
  return vec2(0.);
}

float ringDen(float rr){
  float e=smoothstep(1.42,1.48,rr)*(1.-smoothstep(2.28,2.34,rr));
  float gap=smoothstep(1.84,1.88,rr)*(1.-smoothstep(1.96,2.0,rr));
  float s=.42+.58*n1(rr*38.)*(.55+.45*sin(rr*90.))+.22*n1(rr*150.+3.);
  float zone=mix(.4,1.,smoothstep(1.42,1.64,rr))*(1.-.3*smoothstep(2.1,2.3,rr));
  return clamp(e*(1.-.92*gap)*s*zone,0.,1.);
}

float clouds(vec3 q,float oct){
  vec3 c=rotY(q,-uCloud);
  vec3 w=c*2.3+uSeed*3.+7.;
  w+=.6*(vec3(fbm(w*1.3+3.,3.),fbm(w*1.3+11.,3.),fbm(w*1.3+19.,3.))-.5);
  float f=fbm(w,oct);
  float d=fbm(w*3.4+5.,max(oct-1.,2.));
  float cover=.53+.08*cos(abs(q.y)*6.);
  float m=smoothstep(cover,cover+.3,f);
  return clamp(m*(.45+.9*d)-.04,0.,1.);
}

void main(){
  vec2 p=vUv*uExt;
  float rad=length(p), r2=rad*rad;
  vec3 L=normalize(uL);
  float edge=1.-smoothstep(1.-uAA,1.+uAA,rad);
  bool sun=uType>5.5, ghost=(uType>4.5&&uType<5.5);
  float atmL=dot(uAtm,vec3(.3,.5,.2));

  // ---- halo outside the disc: thin limb glow for atmospheres, streamers for the sun
  vec2 dir=p/max(rad,1e-4);
  float lit=smoothstep(-.5,.8,dot(vec3(dir,.25),L));
  float hg;
  if(sun){
    float ang=atan(p.y,p.x);
    float st=.55+.45*noise(vec3(cos(ang)*3.2,sin(ang)*3.2,uTime*.12+uSeed));
    st*=.7+.3*noise(vec3(cos(ang)*9.,sin(ang)*9.,uTime*.2));
    hg=(exp(-max(rad-1.,0.)*3.2)*.8+exp(-max(rad-1.,0.)*1.1)*.28)*st;
  } else {
    hg=exp(-max(rad-1.,0.)*16.)*.55*(.15+.85*lit)+exp(-max(rad-1.,0.)*4.5)*.11*lit;
    if(ghost) hg*=.5;
    hg*=smoothstep(.0,.05,atmL);
  }
  hg*=1.-smoothstep(.5*uExt,.97*uExt,rad);
  vec4 res=vec4(uAtm*hg,hg)*(1.-edge);

  vec3 nR=vec3(-sin(uTilt),cos(uTilt)*cos(uVT),cos(uTilt)*sin(uVT));

  if(rad<1.+uAA){
    float z=sqrt(max(1.-r2,0.));
    vec3 n=normalize(vec3(p,z));
    vec3 q=toQ(n);
    vec3 body=rotY(q,-uSpin);
    float lat=q.y;
    float ndl=dot(n,L);
    float oct=uOct, oct1=max(uOct-1.,2.);
    vec3 alb=vec3(.5),emi=vec3(0.);
    float spec=0.,rough=.4,cl=0.,city=0.,bumpK=0.,atmK=0.,wrap=.1,hgt=0.,gas=0.;
    vec3 col;

    if(sun){
      float g=fbm(body*5.+vec3(0.,uTime*.1,0.),4.);
      vec2 w=worley(body*10.+vec3(uTime*.04,0.,0.));
      float cell=smoothstep(.0,.62,w.x);
      float spots=smoothstep(.3,.22,fbm(body*2.2+4.,3.));
      vec3 c=mix(uC2,uC1,g);
      c=mix(c*.9,c*1.1+.03,cell);
      c*=1.-.7*spots;
      float mu=z;
      c=mix(c*vec3(1.,.55,.3)*.55,c,pow(mu,.5));        // limb darkening and reddening
      col=lin(c)*2.2;
      col=aces(col*1.1);
      col=pow(col,vec3(1./2.2));
      col+=uAtm*pow(1.-z,3.)*.35;
      res+=vec4(col*edge,edge);
    } else {
      if(uType<.5){                                          // ---- ocean world
        vec2 f=F(body,oct1); float c=f.y; hgt=f.x;
        float land=smoothstep(uSea-.004,uSea+.012,c);
        float depth=clamp((uSea-c)*3.4,0.,1.);
        vec3 oceanC=mix(uC1,uC3,pow(depth,.5));
        float shore=1.-smoothstep(0.,.045,uSea-c);
        oceanC=mix(oceanC,vec3(.16,.48,.5),shore*.4*(1.-depth));
        float moist=fbm(body*3.2+uSeed*5.,4.);
        float temp=1.-abs(lat)*1.15-hgt*1.3;
        vec3 landC=mix(vec3(.58,.45,.28),uC2*.85,smoothstep(.36,.6,moist));
        landC=mix(landC,uC2*.42,smoothstep(.5,.78,moist)*smoothstep(.0,.5,temp));
        landC=mix(landC,vec3(.36,.33,.3),smoothstep(.1,.3,hgt));
        landC*=.78+.44*noise(body*32.);
        float snow=smoothstep(.1,.0,temp)+smoothstep(.5,.7,hgt);
        landC=mix(landC,vec3(.9,.93,.97),clamp(snow,0.,1.));
        alb=mix(oceanC,landC,land);
        float ice=smoothstep(.8,.92,abs(lat)+(c-.5)*.22);
        alb=mix(alb,vec3(.88,.92,.97),ice);
        spec=(1.-land)*(1.-ice); rough=.07;
        bumpK=land*.9+.0;
        cl=clouds(q,oct);
        city=land*(1.-ice)*smoothstep(.4,.95,noise(body*30.)*noise(body*29.+3.)*2.)*smoothstep(.5,.72,fbm(body*7.+3.,3.))*smoothstep(uSea+.02,uSea+.08,c);
        atmK=1.; wrap=.18;
      } else if(uType<1.5){                                  // ---- gas giant with turbulent belts
        vec3 bg=rotY(q,-uSpin*(1.+.2*(1.-lat*lat)));
        float turb=fbm(vec3(bg.x*2.2,bg.y*3.2,bg.z*2.2)+uSeed,4.);
        float lt=lat*5.6+(turb-.5)*1.05+.12*sin(lat*23.+uSeed);
        float band=.5+.5*(.62*sin(lt*3.)+.38*sin(lt*7.1+1.3));
        float fine=fbm(vec3(bg.x*1.9,bg.y*17.+turb*4.5,bg.z*1.9),oct);
        float fine2=fbm(vec3(bg.x*5.,bg.y*40.+turb*9.,bg.z*5.),3.);
        alb=mix(uC1,uC2,band);
        alb=mix(alb,uC3,smoothstep(.48,.78,fine)*.6);
        alb*=.72+.5*fine; alb*=.9+.2*fine2;
        alb=mix(alb,uC1*.7+.22,pow(abs(lat),5.)*.5);
        if(uStorm>0.){
          vec3 S=normalize(vec3(.55,-.3,.78)); float fr=dot(body,S);
          if(fr>0.){
            vec3 e1=normalize(cross(S,vec3(0.,1.,0.))); vec3 e2=cross(S,e1); vec3 wv=body-S*fr;
            float u=dot(wv,e1)/.34, v=dot(wv,e2)/.19; float dd=sqrt(u*u+v*v);
            float m=(1.-smoothstep(.72,1.,dd))*uStorm; float ang=atan(v,u);
            float sp=.5+.5*sin(ang*2.+dd*9.-uTime*.5+3.*fbm(body*6.,3.));
            vec3 sc=mix(uC3*.9,uC2*.7,sp);
            sc=mix(sc,uC1*.4,(1.-smoothstep(0.,.35,dd))*.8);
            alb=mix(alb,sc,m);
            alb+=.07*smoothstep(.7,1.,dd)*(1.-smoothstep(1.,1.25,dd))*uStorm;
          }
        }
        gas=1.; atmK=.55; wrap=.5; spec=0.;
      } else if(uType<2.5){                                  // ---- ice world with fractured crust
        vec2 f=F(body,oct1); hgt=f.x; float ln=f.y;
        float f1=fbm(body*3.,3.);
        alb=mix(uC1,uC2,f1);
        alb=mix(alb,uC3,ln*.8);
        alb=mix(alb,vec3(.97,.98,1.),smoothstep(.7,.95,abs(lat))*.7);
        alb*=.95+.1*noise(body*40.);
        spec=.6; rough=.22; bumpK=.8;
        cl=clouds(q,3.)*.35;
        atmK=.5; wrap=.2;
      } else if(uType<3.5){                                  // ---- molten crust with glowing fissures
        vec2 f=F(body,oct1); hgt=f.x; float rg=f.y;
        float glow=smoothstep(.86,.985,rg);
        float halo=smoothstep(.62,.92,rg);
        float pulse=.8+.2*sin(uTime*1.2+hgt*9.);
        alb=mix(uC3*.4,uC3*1.25,hgt)*(.55+.9*noise(body*18.));
        emi=(lin(uC1)*glow*2.3+lin(uC2)*glow*glow*glow*3.2)*pulse+lin(uC1)*halo*.22;
        alb+=uC1*halo*.12;
        spec=.04; rough=.5; bumpK=.9; atmK=.8; wrap=.2;
      } else if(uType<4.5){                                  // ---- rock / desert with craters and dunes
        vec2 f=F(body,oct1); hgt=f.x; float cr=f.y;
        float macro=fbm(body*1.4+uSeed,3.);
        alb=mix(uC1,uC2,smoothstep(.3,.72,hgt+macro*.3-.15));
        alb*=.82+.3*fbm(body*9.,3.);
        alb*=1.+.28*cr;
        spec=.03; rough=.6; bumpK=1.35;
        atmK=smoothstep(.04,.2,atmL); wrap=.08+.2*atmK;
      } else {                                               // ---- uncharted ghost planet: a rotating wireframe
        float lon=atan(body.z,body.x), la=asin(clamp(body.y,-1.,1.));
        float a=la/(3.14159/12.), b=lon/(3.14159/9.);
        float g1=1.-smoothstep(0.,.07,abs(fract(a+.5)-.5));
        float g2=1.-smoothstep(0.,.05,abs(fract(b+.5)-.5));
        float pulse=.6+.4*sin(uTime*1.5+lon*2.+la*3.);
        float scan=.5+.5*sin(la*60.-uTime*2.);
        alb=vec3(.02,.035,.08);
        emi=lin(uC1)*(max(g1,g2)*.7*pulse+.05+.05*scan*pow(1.-z,2.));
        atmK=.8; wrap=.1;
      }

      // ---- bump-mapped normal from the height field
      vec3 nb=n;
      if(bumpK>0.){
        float e=.012;
        float hx=F(toBody(normalize(n+vec3(e,0.,0.))),oct1).x;
        float hy=F(toBody(normalize(n+vec3(0.,e,0.))),oct1).x;
        float hz=F(toBody(normalize(n+vec3(0.,0.,e))),oct1).x;
        vec3 g=vec3(hx-hgt,hy-hgt,hz-hgt)/e;
        g-=n*dot(g,n);
        nb=normalize(n-bumpK*.045*g);
      }

      // ---- ring shadow on the planet
      float rs=1.;
      if(uRing>.5){
        float den=dot(nR,L);
        if(abs(den)>1e-3){
          float s=-dot(nR,n)/den;
          if(s>0.){ float rr=length(n+s*L); rs=1.-.85*ringDen(rr); }
        }
      }

      // ---- cloud shadows on the surface
      float sh=1.;
      if(cl>0.&&uType<2.5&&ndl>-.1){
        float cs=clouds(toQ(normalize(n+L*.05)),3.);
        sh=1.-.5*(uType<.5?cs:cs*.35);
      }

      // ---- lighting (linear space)
      vec3 sunC=vec3(1.,.95,.88)*1.75;
      float day=smoothstep(-.03,.2,ndl);
      float ndlb=dot(nb,L);
      float dif=max(0.,(ndlb+wrap)/(1.+wrap));
      if(gas>.5) dif=smoothstep(-.25,.9,ndl);
      dif*=day*(gas>.5?1.:1.);
      vec3 base=lin(alb);
      if(gas>.5) base*=.55+.45*pow(z,.5);                    // limb darkening
      vec3 amb=lin(uAtm)*.02*(.3+atmK)+vec3(.004,.005,.009);
      col=base*(dif*sunC*rs*sh+amb);

      // specular: sun glint on oceans and ice
      if(spec>0.){
        vec3 Hh=normalize(L+vec3(0.,0.,1.));
        float NH=max(dot(nb,Hh),0.);
        float sp=pow(NH,mix(30.,520.,1.-rough));
        float fr=.04+.96*pow(1.-max(nb.z,0.),5.);
        col+=vec3(1.,.95,.85)*sp*spec*(.4+3.*fr)*day*(1.-cl)*rs*sh*(uType<.5?1.6:.9);
        col+=lin(uAtm)*fr*spec*.28*day*(1.-cl);              // sky reflection at grazing angles
      }
      col+=emi;

      // ---- clouds (lit by the geometric normal, thin so the terminator glows)
      if(cl>0.){
        float cl_l=max(0.,ndl+.12)/1.12*smoothstep(-.1,.2,ndl);
        vec3 cc=vec3(.94,.96,1.)*(cl_l*sunC*.62*rs+.012);
        cc*=1.-.25*cl;
        col=mix(col,cc,clamp(cl,0.,1.)*.86);
      }

      // ---- city lights on the night side
      float night=1.-smoothstep(-.14,.08,ndl);
      col+=vec3(1.,.62,.28)*city*(1.-cl*.9)*night*.4;

      // ---- atmosphere: Rayleigh-like scattering, haze and sunset band at the terminator
      float th=1.-z;
      float sl=smoothstep(-.3,.65,ndl);
      float red=exp(-pow(ndl/.2,2.));
      vec3 sky=lin(uAtm);
      vec3 scat=mix(sky,vec3(1.,.42,.16)*dot(sky,vec3(.33)),red*.55);
      col=mix(col,scat*(.18+1.5*sl)*.65,clamp(pow(th,3.2)*atmK*.7,0.,.85));
      col+=scat*pow(th,2.2)*atmK*sl*.55;
      col+=sky*atmK*.02*pow(th,1.5)*(1.-sl);

      col=aces(col*.92);
      col=pow(col,vec3(1./2.2));
      res+=vec4(col*edge,edge);
    }
  }

  // ---- rings: analytic ray/plane intersection, shadowed by the planet
  if(uRing>.5){
    float zr=-(nR.x*p.x+nR.y*p.y)/nR.z;
    vec3 R=vec3(p,zr);
    float rr=length(R);
    float zs=sqrt(max(1.-r2,0.));
    if(rad>1.-uAA||zr>zs){
      float den=ringDen(rr)*.94;
      float b=dot(R,L); float disc=b*b-(rr*rr-1.);
      float sh=(b<0.&&disc>0.)?smoothstep(0.,.08,disc):0.;
      vec3 rc=mix(uRC1,uRC2,n1(rr*22.))*(.78+.44*n1(rr*210.));
      float side=.55+.45*abs(dot(nR,L));
      rc*=(.14+.9*(1.-sh))*side;
      res=vec4(rc*den,den)+res*(1.-den);
    }
  }
  gl_FragColor=res*uAlpha;
}`;

  function hex(h) {
    h = h.replace('#', '');
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }

  const Planets = { items: [], ok: false };
  let gl, prog, pext, ready = false, U = {}, cv, dpr = 1, W = 0, H = 0, last = 0, mouse = { x: 0, y: 0 }, running = false;
  const LIGHT = new Float32Array([-0.78, 0.34, 0.55]);
  const fixedQuality = /[?&]hq\b/.test(location.search);
  let scale = 1, slow = 0, fast = 0, ema = 16;            // adaptive resolution (keeps scrolling at 60 fps)
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  }

  // second half of the setup: runs right away, or once the driver has finished compiling in the background
  function finish() {
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); document.documentElement.classList.add('no-gl'); running = false; return false; }
    gl.useProgram(prog);
    ['uTime', 'uSpin', 'uCloud', 'uTilt', 'uVT', 'uExt', 'uType', 'uRing', 'uSeed', 'uAA', 'uStorm', 'uCrat', 'uDune', 'uSea', 'uAlpha', 'uOct',
      'uL', 'uC1', 'uC2', 'uC3', 'uAtm', 'uRC1', 'uRC2'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    ready = true; return true;
  }

  Planets.init = function (canvas) {
    cv = canvas;
    gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl) { document.documentElement.classList.add('no-gl'); return false; }
    pext = gl.getExtension('KHR_parallel_shader_compile'); ready = false;
    const vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) { document.documentElement.classList.add('no-gl'); return false; }
    prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!pext) { if (!finish()) return false; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; });
    cv.addEventListener('webglcontextrestored', () => { Planets.init(cv); });
    addEventListener('resize', resize); resize();
    addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    Planets.ok = true;
    if (!running) {
      running = true; last = performance.now();
      if (window.Tick) Tick.add(frame, 40); else (function loop(t) { requestAnimationFrame(loop); frame(t, Math.min(0.05, (t - last) / 1000)); last = t; })(last);
    }
    return true;
  };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.75) * scale;
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }

  // Register a DOM element as a planet. look: see data.js
  Planets.add = function (el, look, opt) {
    opt = opt || {};
    const it = {
      el, look, spin: Math.random() * 6, cloud: Math.random() * 6, boost: 1, hover: false, ext: opt.ext || (look.type === 6 ? 3.6 : look.ring ? 2.45 : 1.34),
      moons: (look.moons || []).map(m => Object.assign({ ang: m.phase || 0, cols: { c1: hex(m.c1 || '#d4d6de'), c2: hex(m.c2 || '#7e8290'), c3: [0, 0, 0], atm: [0, 0, 0], rc1: [0, 0, 0], rc2: [0, 0, 0] } }, m)),
      c: { c1: hex(look.c1), c2: hex(look.c2), c3: hex(look.c3), atm: hex(look.atm || '#88aaff'), rc1: hex(look.rc1 || '#ddd'), rc2: hex(look.rc2 || '#999') },
      alpha: 1, spinRate: look.spin
    };
    if (opt.hoverEl !== false) {
      el.addEventListener('pointerenter', () => it.hover = true);
      el.addEventListener('pointerleave', () => it.hover = false);
    }
    el.style.setProperty('--c1', look.c1); el.style.setProperty('--c2', look.c2); el.style.setProperty('--c3', look.c3);
    Planets.items.push(it);
    return it;
  };

  function setU(look, c, o) {
    gl.uniform1f(U.uTime, o.time); gl.uniform1f(U.uSpin, o.spin); gl.uniform1f(U.uCloud, o.cloud);
    gl.uniform1f(U.uTilt, look.tilt || 0); gl.uniform1f(U.uVT, o.vt); gl.uniform1f(U.uExt, o.ext);
    gl.uniform1f(U.uType, look.type); gl.uniform1f(U.uRing, look.ring ? 1 : 0); gl.uniform1f(U.uSeed, look.seed || 0);
    gl.uniform1f(U.uAA, o.aa); gl.uniform1f(U.uStorm, look.storm || 0); gl.uniform1f(U.uCrat, look.crat || 0);
    gl.uniform1f(U.uDune, look.dune || 0); gl.uniform1f(U.uSea, look.sea == null ? 0.5 : look.sea);
    gl.uniform1f(U.uAlpha, o.alpha); gl.uniform1f(U.uOct, o.oct);
    gl.uniform3fv(U.uL, o.L); gl.uniform3fv(U.uC1, c.c1); gl.uniform3fv(U.uC2, c.c2); gl.uniform3fv(U.uC3, c.c3);
    gl.uniform3fv(U.uAtm, c.atm); gl.uniform3fv(U.uRC1, c.rc1); gl.uniform3fv(U.uRC2, c.rc2);
  }

  function drawQuad(look, c, cx, cy, D, ext, o) {
    const S = D * ext;
    if (cx + S / 2 < 0 || cx - S / 2 > W || cy + S / 2 < 0 || cy - S / 2 > H || S < 6) return;
    const px = S * dpr;
    gl.viewport(Math.round((cx - S / 2) * dpr), Math.round((H - cy - S / 2) * dpr), Math.round(px), Math.round(px));
    o.ext = ext; o.aa = 1.4 * 2 * ext / px; o.oct = D * dpr > 420 ? 5 : D * dpr > 160 ? 4 : 3;
    setU(look, c, o);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const MOON_LOOK = { type: 4, tilt: 0.1, crat: 3.2, seed: 3, ring: false };

  function frame(now, dtSec) {
    if (!running || !gl) return;
    if (!ready) { if (pext && gl.getProgramParameter(prog, 0x91B1)) finish(); if (!ready) return; }
    const dt = Math.min(0.05, dtSec || 0.016);
    const t = now / 1000;
    // adaptive resolution: if frames get slow, render fewer pixels; if there is headroom, win them back
    if (!fixedQuality) {
      ema += (dt * 1000 - ema) * 0.08;
      if (ema > 22) { if (++slow > 20 && scale > 0.5) { scale = Math.max(0.5, scale * 0.88); slow = 0; resize(); } fast = 0; }
      else if (ema < 15.5) { if (++fast > 240 && scale < 1) { scale = Math.min(1, scale * 1.08); fast = 0; resize(); } slow = 0; }
      else { slow = 0; fast = 0; }
    }
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT);
    LIGHT[0] = -0.78 + mouse.x * 0.16; LIGHT[1] = 0.34 - mouse.y * 0.16;
    const L = LIGHT;
    const items = Planets.items;
    for (let i = items.length - 1; i >= 0; i--) if (!items[i].el.isConnected) items.splice(i, 1);
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      const D = r.width;
      if (D < 4) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // cull: skip anything whose quad is fully outside the viewport (keeps the spin state advancing)
      const S = D * it.ext * (it.moons.length ? 1.4 : 1);
      const off = cx + S / 2 < 0 || cx - S / 2 > W || cy + S / 2 < 0 || cy - S / 2 > H;
      const target = it.hover ? 2.6 : 1;
      it.boost += (target - it.boost) * Math.min(1, dt * 4);
      const sp = reduce ? 0 : it.spinRate * it.boost;
      it.spin += dt * sp; it.cloud += dt * sp * (it.look.cloud ? it.look.cloud / (it.look.spin || 1) : 1.2);
      if (!reduce) for (const m of it.moons) m.ang += dt * m.speed;
      if (off) continue;
      const op = parseFloat(getComputedStyle(it.el).opacity);
      if (!(op > 0.01)) continue;
      const o = { time: t, spin: it.spin, cloud: it.cloud, vt: 0.3, L, alpha: it.alpha * op };
      // moons orbit prograde too; far half drawn behind the planet, near half in front
      let front = null, back = null;
      if (it.moons.length) {
        front = []; back = [];
        for (const m of it.moons) {
          const R = D / 2, a = m.r * R;
          const mx = cx + Math.cos(m.ang) * a, my = cy + Math.sin(m.ang) * a * 0.3, md = m.s * D;
          (Math.sin(m.ang) > 0 ? front : back).push({ m, mx, my, md });
        }
      }
      const drawMoon = (q) => drawQuad(MOON_LOOK, q.m.cols, q.mx, q.my, q.md, 1.12,
        { time: t, spin: t * 0.4, cloud: 0, vt: 0.3, L, alpha: o.alpha });
      if (back) back.forEach(drawMoon);
      drawQuad(it.look, it.c, cx, cy, D, it.ext, o);
      if (front) front.forEach(drawMoon);
    }
  }

  window.Planets = Planets;
})();
