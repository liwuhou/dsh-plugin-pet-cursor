(()=>{"use strict";(function(UA){const Kq=Math.PI/180,aV=()=>({root:{x:0,y:0,z:0,yaw:0,pitch:0,roll:0,pivotY:0,squash:1},pelvis:{x:0,y:25,z:-15,roll:0},chest:{x:0,y:27,z:13,roll:0,inflate:0},head:{x:0,y:50,z:22,yaw:0,pitch:0,roll:0},earL:{pitch:0,splay:0,roll:0,yaw:0},earR:{pitch:0,splay:0,roll:0,yaw:0},legFL:{x:10,y:0,z:17,curl:0},legFR:{x:-10,y:0,z:17,curl:0},legBL:{x:10,y:0,z:-17,curl:0},legBR:{x:-10,y:0,z:-17,curl:0},tail:{lift:35*Kq,side:0,curlUp:40*Kq,curlSide:0,wave:0,phase:0,ground:1},eyes:{open:1,lookX:0,lookY:0,happy:0,dizzy:0,phase:0,squint:0,brow:0,pupil:0},mouth:{open:0,tongue:0},spinner:{alpha:0,phase:0},shadow:{alpha:1,scale:1},fx:{zzz:0,hearts:0,stars:0,impactL:0,impactR:0,purr:0,meow:0,loud:1,boil:0,phase:0,sweat:0,steam:0,question:0}}),B=new Set(["root.yaw","root.roll","root.pitch","head.yaw","tail.phase"]),VA=(qq,QA)=>{for(const lA in QA)qq[lA]&&Object.assign(qq[lA],QA[lA]);return qq},z=qq=>VA(aV(),qq||{}),rA=qq=>Math.atan2(Math.sin(qq),Math.cos(qq)),aq=(qq,QA,lA)=>{const $A={};for(const JA in qq){$A[JA]={};for(const OA in qq[JA]){const jA=qq[JA][OA],Gq=QA[JA][OA];$A[JA][OA]=B.has(JA+"."+OA)?jA+rA(Gq-jA)*lA:jA+(Gq-jA)*lA}}return $A};UA.CatPose={rest:aV,make:z,merge:VA,lerp:aq,wrap:rA,DEG:Kq},typeof module<"u"&&(module.exports=UA.CatPose)})(typeof globalThis<"u"?globalThis:window),function(UA){"use strict";const Kq={elev:22,head:.8,headPull:.85},aV=Kq.elev*Math.PI/180,B=Math.sin(aV),VA=Math.cos(aV),{sin:z,cos:rA,sqrt:aq,abs:qq,min:QA,max:lA,PI:$A,hypot:JA,atan2:OA}=Math,jA=$A*2,Gq={ink:"#050505",sticker:"#F6F6F3",rim:"#414141",amber:"#EAB73C",grey:"#8d8d8d",shadow:"0,0,0"},Iq={skull:[26,20,21.5],thigh:11.5,shin:11,upper:10.5,fore:10.5,tailN:12,tailLen:52,tailR0:4.5,tailR1:1.7,outline:3.1,eyeAz:.485,eyeEl:.12,eyeR:5.6,eyeW:1.5,spinEl:.99,spinR:7.4,spokeL:5.4,spokeW:3.5},IV={black:{label:"Black cat",fur:Gq.ink,rim:Gq.rim,eye:Gq.amber,lid:Gq.amber,pupil:null,spin:[[255,255,255],[62,62,62]],stripe:null,mouth:"#A32A38"},orange:{label:"Orange striped cat",fur:"#EE8E35",rim:"#B4520F",eye:"#FFF3D6",lid:"#4A1F06",pupil:"#1D0D04",spin:[[255,255,255],[190,92,20]],stripe:"#C55F14",mouth:"#6B1420"}},yq={dim:Iq,head:Kq.head,headPull:Kq.headPull,scale:1,body:{pelvis:[14.8,19],mid:[14.4,19],chest:[14.6,16.4],neck:[10.6,12.6],front:[7.4,6.4],back:[[8.6,12],[7.2,9.5]],paw:5.1,foot:[4.5,7,5.2]},earMelt:2,word:"MEOW",eyes:!0,mouth:!0},DV={cat:yq};let Fq="black",gq=IV.black,Eq=yq,fA=Iq;function eq(o){gq=IV[o]||IV[Fq],Eq=DV[gq.animal||"cat"],fA=Eq.dim}function iq(o,Q){const y=DV[o]=Object.assign({},yq,Q,{dim:Object.assign({},Iq,Q.dim),body:Object.assign({},yq.body,Q.body)});for(const F in Q.coats)IV[F]=Object.assign({animal:o,stripe:null},Q.coats[F]);return y}const cq=(o,Q,y)=>o<Q?Q:o>y?y:o,HA=(o,Q,y)=>{const F=cq((o-Q)/(y-Q),0,1);return F*F*(3-2*F)},LA=(o,Q,y)=>o+(Q-o)*y,tA=(o,Q,y)=>({x:o,y:Q,z:y}),Qq=(o,Q,y=1)=>tA(o.x+Q.x*y,o.y+Q.y*y,o.z+Q.z*y),wA=(o,Q)=>tA(o.x-Q.x,o.y-Q.y,o.z-Q.z),Wq=(o,Q)=>o.x*Q.x+o.y*Q.y+o.z*Q.z,tV=o=>JA(o.x,o.y,o.z),fq=(o,Q)=>{const y=tV(o);return y>1e-6?tA(o.x/y,o.y/y,o.z/y):Q||tA(0,0,1)},Oq=(o,Q,y)=>tA(LA(o.x,Q.x,y),LA(o.y,Q.y,y),LA(o.z,Q.z,y)),wV=(o,Q)=>tA(o.y*Q.z-o.z*Q.y,o.z*Q.x-o.x*Q.z,o.x*Q.y-o.y*Q.x),_q=(o,Q,y,F)=>{const J=1-F,G=J*J,X=2*J*F,A=F*F;return tA(o.x*G+Q.x*X+y.x*A,o.y*G+Q.y*X+y.y*A,o.z*G+Q.z*X+y.z*A)},iV=(o,Q,y)=>{const F=rA(y),J=z(y),G=Wq(o,Q)*(1-F),X=wV(Q,o);return tA(o.x*F+X.x*J+Q.x*G,o.y*F+X.y*J+Q.y*G,o.z*F+X.z*J+Q.z*G)},Tq=o=>({x:o.x,y:o.z*B-o.y*VA,depth:o.z*VA+o.y*B});function gV(o){const Q=cq(o.squash==null?1:o.squash,.4,2),y=1/aq(Q),F=o.pivotY||0,J=rA(o.yaw),G=z(o.yaw),X=rA(o.pitch),A=z(o.pitch),e=rA(o.roll),a=z(o.roll),c=(p,T,R)=>{const iA=p*e-T*a,W=p*a+T*e,b=W*X-R*A,qA=W*A+R*X;return tA(iA*J+qA*G,b,-iA*G+qA*J)},h={lift:0,kx:y,sq:Q,dir:p=>c(p.x,p.y,p.z),vec:p=>c(p.x*y,p.y*Q,p.z*y),pt:p=>{const T=c(p.x*y,p.y*Q-F,p.z*y);return tA(T.x+o.x,T.y+F+o.y+h.lift,T.z+o.z)}};return h}function uV(o,Q,y,F,J){let G=wA(Q,o),X=tV(G);const A=(y+F)*.985;let e=Q;if(X>A){const R=QA(X/A,1.7);y*=R,F*=R,X>A*1.7&&(e=Qq(o,G,A*1.7/X),G=wA(e,o),X=A*1.7)}const a=fq(G,tA(0,-1,0)),c=lA(X,qq(y-F)+.5);let h=Qq(J,a,-Wq(J,a));tV(h)<.05&&(h=Qq(tA(0,1,0),a,-a.y)),h=fq(h,tA(0,1,0));const p=cq((y*y-F*F+c*c)/(2*c),-y,y),T=aq(lA(0,y*y-p*p));return{knee:Qq(Qq(o,a,p),h,T),paw:e}}function cA(o){const Q=o,y=gV(Q.root),F=tA(Q.pelvis.x,Q.pelvis.y,Q.pelvis.z),J=tA(Q.chest.x,Q.chest.y,Q.chest.z),G=wA(J,F),X=fq(G),A=tV(G),e=HA(X.y,.05,.85),a=fq(tA(G.x,0,lA(G.z,-6)+9+6*e)),c=tA(a.z,0,-a.x),h=(Yq,CA,sq,Vq,Mq,Jq)=>{const sV=rA(Jq),CV=z(Jq),cV=CA*sq,UV=-Vq,dV=cV*sV-UV*CV,GV=cV*CV+UV*sV;return Qq(Qq(tA(Yq.x,Yq.y+GV,Yq.z),c,dV),a,Mq)};let p=tA(-a.x*e,1-e,-a.z*e);p=fq(Qq(p,X,-Wq(p,X)),tA(0,1,0));const T=cq(1.5+(28-A)*.35,-2,7),R=Qq(Oq(F,J,.5),p,T),iA=8-QA(y.pt(F).y-Q.root.y,y.pt(J).y-Q.root.y);y.lift=lA(0,iA);const W=Q.head,b=rA(W.yaw),qA=z(W.yaw),i=rA(W.pitch),I=z(W.pitch),E=rA(W.roll),S=z(W.roll),U=(Yq,CA,sq)=>{const Vq=Yq*E-CA*S,Mq=Yq*S+CA*E,Jq=Mq*i-sq*I,sV=Mq*I+sq*i;return tA(Vq*b+sV*qA,Jq,-Vq*qA+sV*b)},m=Eq.head,D=y.vec(U(m,0,0)),u=y.vec(U(0,m,0)),k=y.vec(U(0,0,m)),f=y.pt(Oq(J,tA(W.x,W.y,W.z),Eq.headPull)),v=fA.skull,BA=JA(D.y*v[0],u.y*v[1],k.y*v[2]);f.y+=lA(0,BA-(f.y-Q.root.y));const uA=(Yq,CA,sq)=>tA(f.x+D.x*Yq+u.x*CA+k.x*sq,f.y+D.y*Yq+u.y*CA+k.y*sq,f.z+D.z*Yq+u.z*CA+k.z*sq),AA={},N=(Yq,CA,sq,Vq)=>{const Mq=sq?h(J,CA,8.6,5+1*e,1+9.5*e,Q.chest.roll||0):h(F,CA,9.2+2*e,5-4*e,2.5*e,Q.pelvis.roll||0),Jq=HA(Vq.y,4,16),sV=cq(Vq.curl||0,0,1),CV=fq(Qq(tA(.1*CA,0,1),a,.6)),cV=tA(Vq.x,Vq.y+4.6,Vq.z),UV=fq(wA(cV,Mq),tA(0,-1,0)),dV=wV(UV,c),GV=sq?-1:1,FV=Qq(Qq(tA(dV.x*GV,dV.y*GV,dV.z*GV),sq?tA(0,1,0):a,.7*GV*Wq(UV,c)**2),c,.28*CA),KV=sq?uV(Mq,cV,fA.upper,fA.fore,FV):uV(Mq,cV,fA.thigh,fA.shin,FV),LV=fq(Qq(fq(wA(KV.paw,KV.knee),tA(0,-1,0)),a,sq?.9:0));let fV=fq(Oq(CV,LV,Jq*.85),CV);fV=fq(Oq(fV,tA(0,-1,-.25),sV*.8),CV);const TV=Qq(KV.paw,fV,1.8);TV.y-=.2,AA[Yq]={hip:y.pt(Mq),knee:y.pt(KV.knee),paw:y.pt(KV.paw),foot:y.pt(TV),toe:y.pt(Qq(TV,fV,6.5)),dir:fV,_side:CA,_front:sq,floor:y.pt(tA(Vq.x,Vq.y,Vq.z))}};N("legFL",1,!0,Q.legFL),N("legFR",-1,!0,Q.legFR),N("legBL",1,!1,Q.legBL),N("legBR",-1,!1,Q.legBR);const O=Q.tail,H=fA.tailN,aA=fA.tailLen/H;let MA=tA(-a.x*rA(O.lift),z(O.lift),-a.z*rA(O.lift)),x=tA(a.x*z(O.lift),rA(O.lift),a.z*z(O.lift));MA=iV(MA,tA(0,1,0),-O.side),x=iV(x,tA(0,1,0),-O.side);let gA=Qq(Qq(Qq(F,X,-9-1*e),a,-3-7*e),p,3*(1-e));MA=y.dir(MA),x=y.dir(x);const TA=[y.pt(gA)],NA=Q.root.y,Cq=cq(O.ground==null?1:O.ground,0,1),K=Yq=>LA(fA.tailR0,fA.tailR1,Math.pow(Yq/H,.9));Cq&&(TA[0].y=lA(TA[0].y,LA(TA[0].y,NA+K(0),Cq)));let sA=0,dA=y.dir(tA(-a.x,0,-a.z));{const Yq=y.dir(iV(tA(-a.x,0,-a.z),tA(0,1,0),-O.side)),CA=JA(Yq.x,Yq.z);dA=CA>.05?{x:Yq.x/CA,z:Yq.z/CA}:{x:0,z:1}}for(let Yq=1;Yq<=H;Yq++){const CA=wV(x,MA),sq=Yq/H,Vq=(O.wave||0)*z((O.phase||0)-3.6*sq)*(.15+.85*sq),Mq=(O.curlSide||0)/H+(Vq-sA),Jq=(O.curlUp||0)/H;sA=Vq;const sV=fq(Qq(Qq(MA,CA,-Math.tan(cq(Mq,-1.2,1.2))),x,0)),CV=Qq(tA(sV.x*rA(Jq),sV.y*rA(Jq),sV.z*rA(Jq)),x,z(Jq));x=fq(Qq(x,sV,-z(Jq)/lA(.2,rA(Jq)))),MA=fq(CV),x=fq(Qq(x,MA,-Wq(x,MA)));const cV=TA[Yq-1];let UV=Qq(cV,MA,aA);const dV=NA+K(Yq);if(Cq&&UV.y<dV){const GV=UV,FV=x,KV=QA(1,(dV-UV.y)/aA),LV=LA(UV.y,dV,Cq),fV=cq(LV-cV.y,-aA,aA),TV=aq(lA(.05,aA*aA-fV*fV)),ZV=lA(0,.45-(MA.x*dA.x+MA.z*dA.z));let zV=MA.x+dA.x*ZV,WV=MA.z+dA.z*ZV;const jV=JA(zV,WV);zV/=jV,WV/=jV,UV=tA(cV.x+zV*TV,LV,cV.z+WV*TV),MA=fq(wA(UV,cV)),x=Qq(x,tA(0,1,0),3*KV*Cq),x=fq(Qq(x,MA,-Wq(x,MA)),tA(0,1,0)),Cq<1&&(UV=Oq(GV,UV,Cq),MA=fq(wA(UV,cV)),x=Oq(FV,x,Cq),x=fq(Qq(x,MA,-Wq(x,MA)),FV))}{const GV=JA(MA.x,MA.z),FV=dA.x*(1-GV)+MA.x,KV=dA.z*(1-GV)+MA.z,LV=JA(FV,KV)||1;dA={x:FV/LV,z:KV/LV}}TA.push(UV)}const $={pelvis:y.pt(F),chest:y.pt(J),spine:y.pt(Oq(Oq(F,J,.5),R,.5))},KA=Qq(J,X,6),Dq=tA(KA.x,KA.y,KA.z),bq=Oq(y.pt(Dq),f,.45),QV=(Yq,CA)=>{if(Eq.ears){const Mq=Eq.ears(Yq,CA,!1,nq),Jq=Mq[0],sV=Mq[Mq.length-1];return{tip:uA(Jq.x,Jq.y,Jq.z),base:uA(sV.x,sV.y,sV.z)}}const sq=ZA(Yq,CA,0),Vq=ZA(Yq,CA,lq.H);return{base:uA(Vq.x,Vq.y,Vq.z),tip:uA(sq.x,sq.y,sq.z)}},hV={root:tA(Q.root.x,Q.root.y,Q.root.z),pelvis:$.pelvis,spine:$.spine,chest:$.chest,neck:bq,head:f,earL:QV(1,Q.earL),earR:QV(-1,Q.earR),legFL:AA.legFL,legFR:AA.legFR,legBL:AA.legBL,legBR:AA.legBR,tail:TA,headAxes:{x:D,y:u,z:k}};return hV.tail.forEach((Yq,CA)=>{hV["tail"+CA]=Yq}),Object.defineProperty(hV,"_",{value:{F:y,mid:y.pt(R),neckCtl:y.pt(Dq),back:y.dir(p),up:e,sl:A,tr:K,hp:uA},enumerable:!1}),hV}const lq={tipX:15.5,tipY:41,tipZ:-2.5,H:25},_A=(o,Q,y)=>Q*Math.pow(1-Math.pow(1-QA(o/34,1),y),.86),SA=o=>({o:1+_A(o,10.4,1.9),i:1+_A(o,12.5,1.6),th:1+_A(o,9.5,1.5)});function ZA(o,Q,y){const F=SA(y),J=HA(-y,-34,-10);let G=lq.tipX+(F.o-F.i)/2,X=lq.tipY-y,A=lq.tipZ+.06*y;const e=15,a=13,c=-2,h=-(Q.pitch||0)*J,p=-(Q.splay||0)*J;let T=G-e,R=X-a,iA=A-c,W;return W=R*rA(h)-iA*z(h),iA=R*z(h)+iA*rA(h),R=W,W=T*rA(p)-R*z(p),R=T*z(p)+R*rA(p),T=W,{x:o*(e+T),y:a+R,z:c+iA,hw:(F.o+F.i)/2,th:F.th,a:h,b:o*p}}const oA=150,GA=Float64Array,kA=new GA(oA),PA=new GA(oA),Uq=new GA(oA),pq=new GA(oA),Pq=new GA(oA),wq=new GA(oA),Bq=new GA(oA),$q=new GA(oA),xq=new GA(oA),RA=new GA(oA),rV=new GA(oA),lV=new GA(oA),RV=new GA(oA),eV=new GA(oA),MV=new GA(oA),M=new GA(oA),_=new GA(oA),hA=new GA(oA),d=new GA(oA),DA=new GA(oA),n=new GA(oA),Y=new GA(oA),s=new GA(oA),t=new Uint8Array(oA),l=48,q=new GA(l),V=new GA(l);for(let o=0;o<l;o++)q[o]=rA(o/l*jA),V[o]=z(o/l*jA);const r=new GA(oA*l),g=new GA(oA*l),C=new GA(oA*l),w=new GA(oA*l),L=.34,P=.13,EA=34;let Z=0,IA=[];const zA=0,rq=5,nA=6,vA=7,WA=8;function jq(o,Q,y,F,J,G,X,A,e){const a=Z++;if(e!=null){const E=aq(G),S=Q.y-e;if(S<E){const U=lA(.3,S/E),m=Math.pow(U,-.22);F*=U*m,X*=U*m,G*=U*U,y*=m*m,J*=m*m,A*=m*m}}t[a]=o,pq[a]=Q.y,kA[a]=Q.x,PA[a]=Q.z*B-Q.y*VA,Uq[a]=Q.z*VA+Q.y*B;const c=y,h=J*B-F*VA,p=A*B*B-2*X*B*VA+G*VA*VA,T=J*VA+F*B,R=A*B*VA+X*(B*B-VA*VA)-G*B*VA,iA=A*VA*VA+2*X*B*VA+G*B*B;Bq[a]=c,$q[a]=h,xq[a]=p,RA[a]=T,rV[a]=R;const W=lA(c*p-h*h,1e-6);lV[a]=p/W,RV[a]=-h/W,eV[a]=c/W,MV[a]=lV[a]*T+RV[a]*R,M[a]=RV[a]*T+eV[a]*R,_[a]=lA(0,iA-(MV[a]*T+M[a]*R)),Pq[a]=lA(c,p)*1.001+.001,Pq[a]=c+p,wq[a]=aq((c+p)/2);const b=Math.exp(-lA(0,Q.y)/EA),qA=L*b,i=P*b,I=EA*(1-b);hA[a]=Q.x+L*I,d[a]=Q.z+P*I,DA[a]=y+2*qA*F+qA*qA*G,n[a]=J+qA*X+i*F+qA*i*G,Y[a]=A+2*i*X+i*i*G;{const E=(DA[a]+Y[a])/2,S=JA((DA[a]-Y[a])/2,n[a]);s[a]=aq(lA(0,o>=vA?E+S:E-S))}return a}function YA(o,Q,y){Z=0,IA=[];const F=o._,J=F.F,G=F.up,X=Q.root.y,A=J.vec(tA(1,0,0)),e=J.vec(tA(0,1,0)),a=J.vec(tA(0,0,1)),c=[A,e,a],h=(N,O)=>c[0][N]*c[0][O]+c[1][N]*c[1][O]+c[2][N]*c[2][O],p=[h("x","x"),h("x","y"),h("x","z"),h("y","y"),h("y","z"),h("z","z")],T=(N,O,H,aA)=>{const MA=H*H;return jq(N,O,p[0]*MA,p[1]*MA,p[2]*MA,p[3]*MA,p[4]*MA,p[5]*MA,aA)},R=(N,O,H)=>IA.push({part:N,a:O,b:Z-1,rim:H});let iA=0;const W=N=>{R(nA,N,iA++?0:2)};let b=Z;const qA=cq(Math.pow(28/lA(F.sl,8),.25),.93,1.13),i=Eq.body,I=LA(...i.pelvis,G)*qA,E=LA(...i.mid,G)*qA,S=LA(...i.chest,G)*qA,U=LA(...i.neck,G),m=y?10:5,D=y?8:3;for(let N=0;N<=m;N++){const O=N/m,H=(1-O)*(1-O)*I+2*O*(1-O)*E+O*O*S;T(zA,_q(o.pelvis,F.mid,o.chest,O),H,X)}for(let N=1;N<=D;N++){const O=N/D;T(zA,_q(o.chest,F.neckCtl,o.head,O),LA(S,U,aq(O)),X)}R(zA,b,0),F.chestAt=b+m,["legFL","legFR","legBL","legBR"].forEach((N,O)=>{const H=o[N],aA=Oq(H.hip,H._front?o.chest:o.pelvis,.22);b=Z;const MA=tA(H.knee.x*1.7-(H.hip.x+H.paw.x)*.35,H.knee.y*1.7-(H.hip.y+H.paw.y)*.35,H.knee.z*1.7-(H.hip.z+H.paw.z)*.35),x=H._front?i.front[0]:LA(...i.back[0],G),gA=H._front?i.front[1]:LA(...i.back[1],G),TA=i.paw,NA=y?8:4;for(let Dq=0;Dq<=NA;Dq++){const bq=Dq/NA;T(1+O,_q(aA,MA,H.paw,bq),(1-bq)*(1-bq)*x+2*bq*(1-bq)*gA+bq*bq*TA,X)}const Cq=J.vec(H.dir),K=i.foot[0]**2,sA=i.foot[1]**2-K,dA=fq(wV(tA(0,1,0),H.dir),tA(1,0,0)),$=J.vec(dA),KA=i.foot[2]**2-K;jq(1+O,H.foot,p[0]*K+Cq.x*Cq.x*sA+$.x*$.x*KA,p[1]*K+Cq.x*Cq.y*sA+$.x*$.y*KA,p[2]*K+Cq.x*Cq.z*sA+$.x*$.z*KA,p[3]*K+Cq.y*Cq.y*sA+$.y*$.y*KA,p[4]*K+Cq.y*Cq.z*sA+$.y*$.z*KA,p[5]*K+Cq.z*Cq.z*sA+$.z*$.z*KA,X),R(1+O,b,1)}),b=Z;const u=fA.tailN;for(let N=0;N<=u;N++)if(T(rq,o.tail[N],F.tr(N)),y&&N<u){const O=o.tail[lA(0,N-1)],H=o.tail[N],aA=o.tail[N+1],MA=o.tail[QA(u,N+2)];T(rq,tA((9*(H.x+aA.x)-O.x-MA.x)/16,(9*(H.y+aA.y)-O.y-MA.y)/16,(9*(H.z+aA.z)-O.z-MA.z)/16),F.tr(N+.5))}R(rq,b,1);const k=o.headAxes,f=fA.skull,v=k.x,BA=k.y,uA=k.z,AA=(N,O,H,aA,MA,x,gA,TA)=>{const NA=x*x,Cq=gA*gA,K=TA*TA;return jq(N,O,H.x*H.x*NA+aA.x*aA.x*Cq+MA.x*MA.x*K,H.x*H.y*NA+aA.x*aA.y*Cq+MA.x*MA.y*K,H.x*H.z*NA+aA.x*aA.z*Cq+MA.x*MA.z*K,H.y*H.y*NA+aA.y*aA.y*Cq+MA.y*MA.y*K,H.y*H.z*NA+aA.y*aA.z*Cq+MA.y*MA.z*K,H.z*H.z*NA+aA.z*aA.z*Cq+MA.z*MA.z*K)};if(b=Z,AA(nA,o.head,v,BA,uA,f[0],f[1],f[2]),Eq.skull)for(const N of Eq.skull(Q,nq)){W(b),b=Z;for(const O of N)AA(nA,F.hp(O.x,O.y,O.z),v,BA,uA,...O.r)}if(W(b),Eq.lumps)for(const N of Eq.lumps(o,Q,nq)){b=Z;for(const O of N)T(zA,O.p,O.r,O.free?null:X);R(zA,b,0)}[[vA,1,Q.earL],[WA,-1,Q.earR]].forEach(([N,O,H])=>{b=Z;const aA=Eq.ears&&Eq.ears(O,H,y,nq),MA=aA?aA.length:y?12:6;for(let x=0;x<MA;x++){const gA=x/(MA-1),TA=lq.H*(.4*gA+.6*gA*gA),NA=aA?aA[x]:ZA(O,H,TA),Cq=rA(NA.a),K=z(NA.a),sA=rA(NA.b),dA=z(NA.b),$=(KA,Dq,bq)=>{const QV=Dq*Cq-bq*K,hV=Dq*K+bq*Cq,Yq=KA*sA-QV*dA,CA=KA*dA+QV*sA;return tA(v.x*Yq+BA.x*CA+uA.x*hV,v.y*Yq+BA.y*CA+uA.y*hV,v.z*Yq+BA.z*CA+uA.z*hV)};AA(N,F.hp(NA.x,NA.y,NA.z),$(1,0,0),$(0,1,0),$(0,0,1),NA.hw,aA?NA.hh:1+.03*TA,NA.th)}R(N,b,3),!(aA&&Eq.earLoose)&&(b=Z-1,AA(nA,o.head,v,BA,uA,f[0]*.995,f[1]*.995,f[2]*.995),R(N,b,0))})}function vq(o){for(let Q=0;Q<Z;Q++){const y=Bq[Q],F=$q[Q],J=xq[Q],G=kA[Q],X=PA[Q],A=Q*l;for(let e=0;e<l;e+=o){const a=q[e],c=V[e],h=y*a+F*c,p=F*a+J*c,T=aq(h*a+p*c);r[A+e]=G+h/T,g[A+e]=X+p/T,C[A+e]=G*a+X*c+T}}}function hq(o,Q,y){let F=-1e9;for(let J=0;J<Z;J++){if(y>>t[J]&1)continue;const G=o-kA[J],X=Q-PA[J];if(G*G+X*X>Pq[J])continue;const A=1-(G*G*lV[J]+2*G*X*RV[J]+X*X*eV[J]);if(A<=0)continue;const e=Uq[J]+MV[J]*G+M[J]*X+aq(A*_[J]);e>F&&(F=e)}return F}function oq(o,Q,y){const F=cq(Q.shadow.alpha,0,1)*.16;if(F<=.002)return;const J=Q.shadow.scale==null?1:Q.shadow.scale,G=y?11:8,X=Q.root.x,A=Q.root.z,e=4;o.save(),o.transform(1,0,0,B,0,0);for(let a=0;a<Z;a++){const c=a*l,h=X+(hA[a]-X)*J,p=A+(d[a]-A)*J,T=DA[a]*J*J,R=n[a]*J*J,iA=Y[a]*J*J;for(let W=0;W<l;W+=e){const b=q[W],qA=V[W],i=T*b+R*qA,I=R*b+iA*qA,E=aq(i*b+I*qA);r[c+W]=h+i/E,g[c+W]=p+I/E,C[c+W]=h*b+p*qA+E,w[c+W]=E*.95}}o.fillStyle="rgba("+Gq.shadow+","+(1-Math.pow(1-F,1/G)).toFixed(5)+")";for(let a=0;a<G;a++){const c=LA(-4.5,4.5,a/(G-1));o.beginPath();for(const h of IA){const p=h.part>=vA&&h.b>h.a?h.b-h.a:h.a===h.b?1:h.part===rq?2:1,T=lA(h.b,h.a+1);for(let R=h.a;R<T;R+=p){const iA=QA(R+p,h.b),W=R*l,b=iA*l,qA=c*(.55+lA(0,pq[R])/38),i=c*(.55+lA(0,pq[iA])/38);if(!(qA<-s[R]&&i<-s[iA])){for(let I=0;I<l;I+=e){const E=q[I],S=V[I],U=C[W+I],m=C[b+I],D=lA(qA,-w[W+I]),u=lA(i,-w[b+I]),k=U+D>=m+u,f=(k?W:b)+I,v=k?D:u;I?o.lineTo(r[f]+E*v,g[f]+S*v):o.moveTo(r[f]+E*v,g[f]+S*v)}o.closePath()}}}o.fill()}o.restore()}const XA=7,Sq=30;let FA=0,pA=0,mq=0,qV=0,uq=1,yV=0,j=[],xA=null,eA=null,yA=null,tq=null;function mA(o){let Q=1e9,y=1e9,F=-1e9,J=-1e9;for(let X=0;X<Z;X++){const A=aq(Bq[X]),e=aq(xq[X]);Q=QA(Q,kA[X]-A),F=lA(F,kA[X]+A),y=QA(y,PA[X]-e),J=lA(J,PA[X]+e)}uq=o>3?.55:cq(3.2/o,1,1.25),mq=Math.floor((Q-XA)/uq)*uq,qV=Math.floor((y-XA)/uq)*uq,FA=Math.ceil((F+XA-mq)/uq)+1,pA=Math.ceil((J+XA-qV)/uq)+1;const G=FA*pA;G>yV&&(yV=Math.ceil(G*1.3),j=Array.from({length:9},()=>new Float32Array(yV)),xA=new Float32Array(yV),eA=new Float32Array(yV),yA=new Float32Array(yV),tq=new Int32Array(yV*2))}function bA(o,Q,y,F,J,G=0){const X=Q*l,A=y*l,e=w,a=l/8;for(let D=0;D<l;D+=F)e[D]=lA(C[X+D],C[A+D])-G;const c=lA(0,Math.floor((-e[l/2]-XA-mq)/uq)),h=QA(FA-1,Math.ceil((e[0]+XA-mq)/uq)),p=lA(0,Math.floor((-e[l*3/4]-XA-qV)/uq)),T=QA(pA-1,Math.ceil((e[l/4]+XA-qV)/uq)),R=e[0],iA=e[a],W=e[2*a],b=e[3*a],qA=e[4*a],i=e[5*a],I=e[6*a],E=e[7*a],S=(kA[Q]+kA[y])/2,U=(PA[Q]+PA[y])/2,m=lA(aq(lA(Bq[Q],xq[Q])*1+qq($q[Q])),aq(lA(Bq[y],xq[y])+qq($q[y])))+JA(kA[Q]-kA[y],PA[Q]-PA[y])/2-G;for(let D=p;D<=T;D++){const u=qV+D*uq,k=(u-U)*(u-U);for(let f=c;f<=h;f++){const v=mq+f*uq,BA=D*FA+f,uA=o[BA];if(uA<-7)continue;const AA=m+(uA+J<XA?uA+J:XA);if(AA<0||(v-S)*(v-S)+k>AA*AA)continue;const N=(v+u)*Math.SQRT1_2,O=(u-v)*Math.SQRT1_2;let H=v-R,aA=0,MA=N-iA;if(MA>H&&(H=MA,aA=a),MA=u-W,MA>H&&(H=MA,aA=2*a),MA=O-b,MA>H&&(H=MA,aA=3*a),MA=-v-qA,MA>H&&(H=MA,aA=4*a),MA=-N-i,MA>H&&(H=MA,aA=5*a),MA=-u-I,MA>H&&(H=MA,aA=6*a),MA=-O-E,MA>H&&(H=MA,aA=7*a),H>uA+J||H>XA)continue;let x=aA+F;x===l&&(x=0);let gA=v*q[x]+u*V[x]-e[x],TA;if(x=aA?aA-F:l-F,TA=v*q[x]+u*V[x]-e[x],gA>H)do TA=H,H=gA,aA=aA+F===l?0:aA+F,x=aA+F===l?0:aA+F,gA=v*q[x]+u*V[x]-e[x];while(gA>H);else for(;TA>H;)gA=H,H=TA,aA=aA?aA-F:l-F,x=aA?aA-F:l-F,TA=v*q[x]+u*V[x]-e[x];const NA=2*H-TA-gA;if(NA>1e-6&&(H+=(gA-TA)*(gA-TA)/(8*NA)),J){const Cq=lA(J-qq(H-uA),0)/J;o[BA]=QA(H,uA)-Cq*Cq*J/4}else H<uA&&(o[BA]=H)}}}function Xq(o,Q,y){for(;Q>0;Q--){const[F,J,G,X]=y||[0,0,FA-1,pA-1];for(let A=J;A<=X;A++){const e=A*FA+F,a=A*FA+G;yA[e]=o[e],yA[a]=o[a];for(let c=e+1;c<a;c++)yA[c]=(o[c-1]+2*o[c]+o[c+1])*.25}for(let A=J+1;A<X;A++)for(let e=A*FA+F,a=A*FA+G;e<=a;e++)o[e]=(yA[e-FA]+2*yA[e]+yA[e+FA])*.25}}function zq(o,Q,y,F){const J=FA*pA,G=[];tq.fill(-1,0,J*2);const[X,A,e,a]=F||[0,0,FA-1,pA-1];for(let c=A;c<a;c++)for(let h=c*FA+X,p=c*FA+e;h<p;h++){const T=(o[h]<Q?1:0)|(o[h+1]<Q?2:0)|(o[h+FA+1]<Q?4:0)|(o[h+FA]<Q?8:0);if(T===0||T===15)continue;const R=h*2,iA=(h+1)*2+1,W=(h+FA)*2,b=h*2+1;switch(T){case 1:tq[b]=R;break;case 2:tq[R]=iA;break;case 3:tq[b]=iA;break;case 4:tq[iA]=W;break;case 6:tq[R]=W;break;case 7:tq[b]=W;break;case 8:tq[W]=b;break;case 9:tq[W]=R;break;case 11:tq[W]=iA;break;case 12:tq[iA]=b;break;case 13:tq[iA]=R;break;case 14:tq[R]=b;break;case 5:tq[b]=R,tq[iA]=W;break;case 10:tq[R]=iA,tq[W]=b;break}}for(let c=A*FA*2,h=QA(J,(a+1)*FA)*2;c<h;c++){if(tq[c]<0)continue;let p=[];for(let T=c;T>=0&&tq[T]>=0;){const R=T>>1,iA=T&1,W=o[R],b=o[iA?R+FA:R+1],qA=cq((Q-W)/(b-W),0,1),i=R%FA,I=(R-i)/FA;p.push(mq+(i+(iA?0:qA))*uq,qV+(I+(iA?qA:0))*uq);const E=tq[T];tq[T]=-1,T=E}if(!(p.length<12)){for(let T=0;T<y;T++){const R=p.length,iA=new Array(R);for(let W=0;W<R;W++)iA[W]=(p[(W-2+R)%R]+2*p[W]+p[(W+2)%R])/4;p=iA}G.push(p)}}return G}function Nq(o,Q){o.beginPath();for(const y of Q){const F=y.length;o.moveTo((y[F-2]+y[0])/2,(y[F-1]+y[1])/2);for(let J=0;J<F;J+=2){const G=(J+2)%F;o.quadraticCurveTo(y[J],y[J+1],(y[J]+y[G])/2,(y[J+1]+y[G+1])/2)}o.closePath()}}const Zq=o=>{let Q=1e9,y=1e9,F=-1e9,J=-1e9;for(let G=0;G<Z;G++)if(t[G]===o||o>=vA&&t[G]===nA){const X=wq[G]*1.5+4;Q=QA(Q,kA[G]-X),F=lA(F,kA[G]+X),y=QA(y,PA[G]-X),J=lA(J,PA[G]+X)}return[lA(0,Math.floor((Q-mq)/uq)),lA(0,Math.floor((y-qV)/uq)),QA(FA-1,Math.ceil((F-mq)/uq)),QA(pA-1,Math.ceil((J-qV)/uq))]};function Aq(o,Q,y,F){mA(o);const J=FA*pA,G=[];for(const i of IA){const I=j[i.part];G[i.part]||(G[i.part]=!0,I.fill(Sq,0,J));const E=lA(i.b,i.a+1),S=i.rim===1&&i.part!==rq;for(let U=i.a;U<E;U++)bA(I,U,QA(U+1,i.b),Q,S&&U===E-1?2.5:0)}const X=F.root.y,A=y._.up,e=(1-HA(y.pelvis.y-X,17,24))*(1-HA(qq(F.root.roll),.2,.6));if(e>.02){const i=IA.filter(I=>I.rim===1&&I.part!==rq).map(I=>({i:I.b,up:lA(0,pq[I.b]-X-5)}));for(let I=0;I<4;I++){for(let E=I+1;E<4;E++)bA(j[zA],i[I].i,i[E].i,Q,0,14*(1-e)+1.2*lA(i[I].up,i[E].up));I<2&&A>.05&&bA(j[zA],y._.chestAt,i[I].i,Q,0,14*(1-e*A)+1.2*i[I].up)}}const a=.5+4.5*(1-e),c=j[zA],h=(i,I,E)=>{const S=E-qq(i-I);return(i<I?i:I)-(S>0?S*S/E/4:0)},p=i=>Math.round(2*i*i/(uq*uq));for(let i=1;i<=4;i++)G[i]&&Xq(j[i],p(1.1),Zq(i));const T=j[nA],R=j[vA],iA=j[WA],W=j[rq];for(let i=0;i<J;i++){const I=c[i];let E=h(I,T[i],4);for(let S=1;S<=4;S++){const U=h(I,j[S][i],a);U<E&&(E=U)}xA[i]=QA(E,h(T[i],QA(R[i],iA[i]),Eq.earMelt))}eA.set(xA.subarray(0,J)),Xq(xA,p(1.7));const b=Tq(y.earL.tip),qA=Tq(y.earR.tip);for(let i=0,I=0;i<pA;i++)for(let E=0;E<FA;E++,I++){const S=mq+E*uq,U=qV+i*uq,m=(S-b.x)*(S-b.x)+(U-b.y)*(U-b.y),D=(S-qA.x)*(S-qA.x)+(U-qA.y)*(U-qA.y),u=m<D?m:D;u<144&&(xA[I]=LA(eA[I],xA[I],HA(aq(u),4,12))),xA[I]=h(xA[I],W[I],5)}Xq(xA,1)}function dq(o,Q,y){const F=lA(.85,1/Q);o.fillStyle=gq.rim,o.beginPath();for(const J of IA){if(!J.rim)continue;const G=J.rim,X=1<<J.part,A=G===1?X:G===2?X|1<<vA|1<<WA:X|1<<nA,e=G===3?5:G===2?.8:.6,a=G===3?14:G===2?5:3.6,c=G===3?Tq((J.part===vA?y.earL:y.earR).tip):null;for(const h of zq(j[J.part],0,3,Zq(J.part))){const p=h.length/2;let T=new Float32Array(p),R=new Float32Array(p),iA=new Float32Array(p),W=!1;for(let I=0;I<p;I++){const E=(I-2+p)%p,S=(I+2)%p,U=h[S*2]-h[E*2],m=h[S*2+1]-h[E*2+1],D=JA(U,m)||1;R[I]=m/D,iA[I]=-U/D;const u=h[I*2],k=h[I*2+1];let f=0,v=0;for(let AA=J.a;AA<=J.b;AA++){const N=u-kA[AA],O=k-PA[AA],H=aq(N*N+O*O)-wq[AA];if(H>12)continue;const aA=H>0?Math.exp(-H/1.5):1;f+=aA*(Uq[AA]+MV[AA]*N+M[AA]*O),v+=aA}if(v<1e-9)continue;f/=v;const BA=hq(u+R[I]*.6,k+iA[I]*.6,A),uA=-xA[cq(Math.round((k-qV)/uq),0,pA-1)*FA+cq(Math.round((u-mq)/uq),0,FA-1)];BA>-1e8&&BA<f+.4&&(T[I]=HA(f-BA,e,a)*HA(uA,.8,2.6)*(c?1-HA(JA(u-c.x,k-c.y),7,15):1),T[I]>0&&(W=!0))}if(!W)continue;const b=lA(1,Math.round(2.6/uq)),qA=I=>{const E=new Float32Array(p);for(let S=0;S<p;S++){let U=T[S];for(let m=-b;m<=b;m++)U=I(U,T[(S+m+p)%p]);E[S]=U}T=E};qA(lA),qA(QA),qA(QA),qA(lA);for(let I=0;I<2;I++){const E=new Float32Array(p);for(let S=0;S<p;S++){let U=0;for(let m=-b;m<=b;m++)U+=T[(S+m+p)%p];E[S]=U/(2*b+1)}T=E}let i=0;for(;i<p&&T[i]>.04;)i++;i===p&&(i=0);for(let I=0;I<p;){if(T[(i+I)%p]<=.04){I++;continue}let E=I,S=0,U=0;for(;E<p&&T[(i+E)%p]>.04;){const m=(i+E)%p,D=(m+1)%p;S+=JA(h[D*2]-h[m*2],h[D*2+1]-h[m*2+1]),U=lA(U,T[m]),E++}if(S>9&&U>.45){for(let m=I;m<E;m++){const D=(i+m)%p;m===I?o.moveTo(h[D*2],h[D*2+1]):o.lineTo(h[D*2],h[D*2+1])}for(let m=E-1;m>=I;m--){const D=(i+m)%p,u=T[D]*F;o.lineTo(h[D*2]-R[D]*u,h[D*2+1]-iA[D]*u)}o.closePath()}I=E}}}o.fill()}function Lq(o,Q,y,F,J,G=1){let X=[],A=!1;const e=p=>{const T=Q(p),R=Tq(T.p);return{k:p,s:T,q:R,no:T.n.y*B+T.n.z*VA<-.12?1:hq(R.x,R.y,0)>R.depth+J?2:0}},a=(p,T)=>{let R=p,iA=T;for(let W=0;W<4;W++){const b=e((R.k+iA.k)/2);b.no?iA=b:R=b}return{p:R,cut:iA.no===2}},c=p=>{const T=X.length;if(T<2){X=[];return}const R=[0];for(let qA=1;qA<T;qA++)R.push(R[qA-1]+JA(X[qA].q.x-X[qA-1].q.x,X[qA].q.y-X[qA-1].q.y));const iA=R[T-1],W=HA(iA,y*1.4,y*4),b=y*4;if(W>.05){const qA=[],i=[];X.forEach((E,S)=>{let U=y*W*(G?Math.pow(lA(0,1-E.k*E.k),.6):1);G&&A&&(U*=aq(QA(1,R[S]/b))),G&&p&&(U*=aq(QA(1,(iA-R[S])/b))),qA.push(Tq(Qq(E.s.p,E.s.t,U))),i.push(Tq(Qq(E.s.p,E.s.t,-U)))});const I=E=>{for(let S=1;S<T;S++)o.quadraticCurveTo(E[S-1].x,E[S-1].y,(E[S-1].x+E[S].x)/2,(E[S-1].y+E[S].y)/2);o.lineTo(E[T-1].x,E[T-1].y)};o.moveTo(qA[0].x,qA[0].y),I(qA),i.reverse(),o.lineTo(i[0].x,i[0].y),I(i),o.closePath()}X=[]};let h=null;for(let p=0;p<=F;p++){const T=e(p/F*2-1);if(T.no){if(h&&!h.no){const R=a(h,T);R.p!==h&&X.push(R.p),c(R.cut)}}else{if(h&&h.no){const R=a(T,h);A=R.cut,R.p!==T&&X.push(R.p)}else h||(A=!1);X.push(T)}h=T}c(!1)}function nV(o,Q,y,F){const J=Q._,G=J.F,X=F?28:16;o.fillStyle=gq.stripe,o.beginPath();const A=(m,D,u,k,f)=>{const v=fq(Qq(u,D,-Wq(u,D)),tA(0,1,0)),BA=wV(D,v);return uA=>{const AA=uA*f,N=Qq(tA(v.x*rA(AA),v.y*rA(AA),v.z*rA(AA)),BA,z(AA));return{p:Qq(m,N,k),n:N,t:D}}},e=(m,D,u,k)=>fq(wA(_q(m,D,u,QA(1,k+.05)),_q(m,D,u,lA(0,k-.05))),tA(0,0,1)),a=J.up,c=cq(Math.pow(28/lA(J.sl,8),.25),.93,1.13),h=LA(14.8,19,a)*c,p=LA(14.4,19,a)*c,T=LA(14.6,16.4,a)*c;[[-.02,1.5,1.9],[.24,1.95,2.1],[.49,1.5,2.1],[.74,1.95,2.1],[.98,1.45,1.9]].forEach(([m,D,u])=>{const k=_q(Q.pelvis,J.mid,Q.chest,m),f=(1-m)*(1-m)*h+2*m*(1-m)*p+m*m*T;Lq(o,A(k,e(Q.pelvis,J.mid,Q.chest,cq(m,0,1)),J.back,f,D),u,X,4)});for(const m of["legFL","legFR","legBL","legBR"]){const D=Q[m],u=Oq(D.hip,D._front?Q.chest:Q.pelvis,.22),k=G.dir(tA(D._side,0,.35)),f=tA(D.knee.x*1.7-(D.hip.x+D.paw.x)*.35,D.knee.y*1.7-(D.hip.y+D.paw.y)*.35,D.knee.z*1.7-(D.hip.z+D.paw.z)*.35),v=D._front?7.4:LA(8.6,12,a),BA=D._front?6.4:LA(7.2,9.5,a);for(const uA of[.56,.86])Lq(o,A(_q(u,f,D.paw,uA),e(u,f,D.paw,uA),k,(1-uA)*(1-uA)*v+2*uA*(1-uA)*BA+uA*uA*5.1,1.35),1.35,10,2.5)}const R=Q.tail,iA=fA.tailN;for(const m of[2.5,4.7,6.9,9.1]){const D=Math.floor(m),u=Oq(R[D],R[D+1],m-D),k=fq(wA(R[D+1],R[D]),tA(0,1,0)),f=tA(0,B,VA);Lq(o,A(u,k,f,J.tr(m),1.75),1.25,10,2,0)}o.fill();{const m=(u,k)=>hq(u.x,u.y,1<<rq)<k+1,D=Tq(R[iA]);if(m(D,D.depth)){o.beginPath();for(const u of[10.9,11.4,12]){const k=QA(iA-1,Math.floor(u)),f=Tq(Oq(R[k],R[k+1],u-k));o.moveTo(f.x+3.2,f.y),o.arc(f.x,f.y,J.tr(u)+.9,0,jA)}o.fill()}}const W=fA.skull,b=J.hp,qA=Q.headAxes,i=[fq(qA.x),fq(qA.y),fq(qA.z)],I=(m,D)=>{const u=W[0]*z(m),k=W[1]*rA(m)*z(D),f=W[2]*rA(m)*rA(D),v=u/W[0]**2,BA=k/W[1]**2,uA=f/W[2]**2;return{p:b(u,k,f),n:fq(Qq(Qq(tA(i[0].x*v,i[0].y*v,i[0].z*v),i[1],BA),i[2],uA))}},E=(m,D,u,k,f,v)=>Lq(o,BA=>{const uA=(BA+1)/2,AA=I(LA(m,u,uA),LA(D,k,uA)),N=I(LA(m,u,uA+.03),LA(D,k,uA+.03));return{p:AA.p,n:AA.n,t:fq(wV(wA(N.p,AA.p),AA.n))}},f,v,1.2),S=1-cq(y.spinner.alpha||0,0,1),U=o.globalAlpha;o.beginPath();for(const m of[1,-1])E(m*.98,.02,m*1.5,-.25,1.25,8),E(m*.94,-.42,m*1.42,-.95,1.2,8),E(m*.36,1.85,m*.42,2.75,1.5,10);if(E(0,1.75,0,2.95,1.7,12),o.fill(),S>.01){o.globalAlpha=U*S,o.beginPath(),E(0,.62,0,1.6,1.7,12);for(const m of[1,-1])E(m*.27,.68,m*.3,1.5,1.5,12);o.fill(),o.globalAlpha=U}}function SV(o,Q,y,F=.3){const J=fA.skull,G=o._.hp,X=o.headAxes,A=z(Q)*rA(y),e=z(y),a=rA(Q)*rA(y),c=1/aq((A/J[0])**2+(e/J[1])**2+(a/J[2])**2),h=A*c,p=e*c,T=a*c;let R=fq(tA(h/J[0]**2,p/J[1]**2,T/J[2]**2));const iA=fq(tA(R.z,0,-R.x),tA(1,0,0)),W=wV(R,iA);return(b,qA)=>{let i=h+iA.x*b+W.x*qA,I=p+iA.y*b+W.y*qA,E=T+iA.z*b+W.z*qA;const S=1/aq((i/J[0])**2+(I/J[1])**2+(E/J[2])**2);i*=S,I*=S,E*=S;const U=i/J[0]**2,m=I/J[1]**2,D=E/J[2]**2,u=JA(U,m,D),k=X.x.y*U+X.y.y*m+X.z.y*D,f=X.x.z*U+X.y.z*m+X.z.z*D,v=G(i,I,E),BA=(k*B+f*VA)/u/Eq.head,uA=v.x,AA=v.z*B-v.y*VA,N=v.z*VA+v.y*B;return{u:uA,v:AA,f:BA,ok:BA>.06&&hq(uA,AA,1<<nA)<N+F}}}function EV(o,Q,y,F,J){const G=Q.length;let X=0,A=0;for(const e of Q)e.ok&&(X+=e.f,A++);if(!(A<2)){if(o.lineWidth=lA(J,F*(.45+.55*cq(X/A*1.15,0,1))),o.beginPath(),y&&A===G)Q.forEach((e,a)=>a?o.lineTo(e.u,e.v):o.moveTo(e.u,e.v)),o.closePath();else{let e=0;if(y)for(;Q[e].ok;)e++;let a=!1;for(let c=0;c<G;c++){const h=Q[(e+c)%G];h.ok?(a?o.lineTo(h.u,h.v):o.moveTo(h.u,h.v),a=!0):a=!1}}o.stroke()}}function mV(o,Q,y,F,J){const G=y.eyes,X=fA.eyeAz,A=.95/F;Eq.faceUnder&&(o.save(),Eq.faceUnder(o,Q,y,nq,{hi:J,minW:A,coat:gq}),o.restore()),o.lineCap="round",o.lineJoin="round";const e=o.globalAlpha,a=cq(G.open,0,1.25),c=cq(G.happy||0,0,1),h=cq(G.dizzy||0,0,1);if(Eq.eyes)for(const iA of[1,-1]){const W=SV(Q,iA*X+cq(G.lookX||0,-1,1)*.17,fA.eyeEl+cq(G.lookY||0,-1,1)*.14),b=HA(W(0,0).f,.08,.26);if(b<=0)continue;o.globalAlpha=e*b;const qA=[],i=lA(c,1-HA(a,.3,.55));if(o.strokeStyle=h>.5||i>.5?gq.lid:gq.eye,h>.5){const k=J?44:30,f=(G.phase||0)*iA,v=fA.eyeR+.5;for(let BA=0;BA<=k;BA++){const uA=BA/k,AA=uA*jA*2.15+f,N=v*(.06+.94*uA);qA.push(W(rA(AA)*N*iA,z(AA)*N))}EV(o,qA,!1,fA.eyeW*.92,A);continue}const I=fA.eyeR*LA(1,.75,h*2),E=J?40:26,S=QA(a,1);let U=S>.12?LA(.3,1,(S-.12)/.88):LA(-.5,.3,S/.12),m=LA(-.5,-1,QA(1,S/.3));const D=.16*HA(S,0,.3)*(1-HA(S,.45,.95))*(1-c)*iA;a>1&&(U=a,m=-a),U=LA(U,.62,c),m=LA(m,.62,c);const u=LA(LA(1.2,0,S),-2,c);for(let k=0;k<E;k++){const f=k/E*jA,v=z(f);qA.push(W(rA(f)*I*LA(1,1.04,lA(c,1-S)),u+I*((v>0?U*v:-m*v)-(v>0?D*rA(f)*v:0))))}if(gq.pupil&&i<=.5){const k=qA.filter(f=>f.ok);k.length>5&&(o.fillStyle=gq.pupil,o.beginPath(),k.forEach((f,v)=>v?o.lineTo(f.u,f.v):o.moveTo(f.u,f.v)),o.closePath(),o.fill())}EV(o,qA,!0,fA.eyeW*LA(1,1.12,c),A)}o.globalAlpha=e;const p=cq(y.mouth&&y.mouth.open||0,0,1.15);if(Eq.face&&(o.save(),Eq.face(o,Q,y,nq,{hi:J,minW:A,coat:gq}),o.restore()),Eq.mouth&&p>.03&&!(y.mouth.tongue>.1)){const iA=SV(Q,0,-.3,.6),W=HA(iA(0,0).f,.06,.24),b=LA(2.8,8,Math.sqrt(QA(1,p))),qA=12.5*p,i=(m,D)=>{const u=m.map(k=>iA(k[0],k[1])).filter(k=>k.ok);u.length<3||(o.fillStyle=D,o.beginPath(),u.forEach((k,f)=>f?o.lineTo(k.u,k.v):o.moveTo(k.u,k.v)),o.closePath(),o.fill())},I=3.2,E=(m,D)=>{const u=z(m);return[rA(m)*b*D*(u<0?1-.1*u*u:1),I-1.6*p+u*(u>0?2.2*p:qA)*D]},S=J?36:22,U=Array.from({length:S},(m,D)=>D/S*jA);if(W>0){if(o.globalAlpha=e*W,i(U.map(m=>E(m,1)),gq.mouth),i(U.map(m=>{const D=z(m),u=I-1.6*p-qA*.72+D*qA*(D>0?.26:.2);return[rA(m)*b*.62,u]}),"#F2878C"),p>.35)for(const m of[1,-1])i([[m*b*.74,I-.5*p],[m*b*.34,I+.3*p],[m*b*.52,I-4.2*p]],"#FFFFFF");o.globalAlpha=e}}const T=y.spinner,R=cq(T.alpha||0,0,1)*HA(Q.headAxes.z.y*B+Q.headAxes.z.z*VA,-.5,-.15);if(R>.01){const iA=SV(Q,0,fA.spinEl,5),W=fA.spinR,b=(fA.spokeL-fA.spokeW)/2,qA=fA.spokeW/2,i=((T.phase||0)%1+1)%1;for(let I=0;I<8;I++){const E=I/8*jA,S=z(E),U=rA(E),m=(BA,uA)=>iA(-(S*BA)-U*uA,U*BA-S*uA),D=m(W,0),u=D.ok?HA(D.f,.16,.42):0;if(u<.02)continue;const k=((i-I/8)%1+1)%1,f=HA(k,.12,.98),v=[0,1,2].map(BA=>Math.round(LA(gq.spin[0][BA],gq.spin[1][BA],f)));o.fillStyle="rgba("+v+","+R*u+")",o.beginPath();for(let BA=0;BA<14;BA++){const uA=BA<7?1:-1,AA=BA%7/6*$A-$A/2+(uA<0?$A:0),N=m(W+uA*b+rA(AA)*qA,z(AA)*qA);BA?o.lineTo(N.u,N.v):o.moveTo(N.u,N.v)}o.closePath(),o.fill()}}}function AV(o,Q,y,F,J,G){o.lineJoin=o.lineCap="round",o.strokeStyle=Gq.sticker,o.lineWidth=(F?J:0)+2.6,Q(),o.stroke(),y&&(o.fillStyle=y,Q(),o.fill()),F&&(o.strokeStyle=F,o.lineWidth=J,Q(),o.stroke())}const oV={M:[10.6,[[.2,10.3],[.9,.1],[4.7,6.6],[8.5,-.3],[9.5,10]]],E:[6.6,[[6.3,.2],[.5,0],[0,9.8],[6.6,10.1]],[[-.3,5.1],[5.3,4.6]]],O:[9.4,[[5.4,-.2],[1.5,.9],[-.1,5.2],[1.8,9.4],[5.2,10.1],[8.8,8],[9.3,4],[7.3,.6],[4,.1]]],W:[12,[[0,-.2],[2.8,10.1],[6,2.6],[8.9,9.8],[12.1,-.6]]],"!":[1.2,[[.9,-.9],[.4,6.3]],[[.1,9.7],[.4,10]]]},pV=[[-7,.7],[4,-.8],[-3,.5],[6,-.3],[9,-.9]],Rq=o=>{const Q=Math.sin(o*127.1+3.7)*43758.5453;return(Q-Math.floor(Q))*2-1};function BV(o,Q,y){const F=Q.length,J=[],G=[];Q.forEach((X,A)=>{const e=Q[lA(0,A-1)],a=Q[QA(F-1,A+1)],c=JA(a[0]-e[0],a[1]-e[1])||1,h=y(A/(F-1))/2,p=-(a[1]-e[1])/c*h,T=(a[0]-e[0])/c*h;J.push([X[0]+p,X[1]+T]),G.push([X[0]-p,X[1]-T])}),o.beginPath(),J.concat(G.reverse()).forEach((X,A)=>A?o.lineTo(X[0],X[1]):o.moveTo(X[0],X[1])),o.closePath(),o.fill();for(const[X,A]of[[Q[0],0],[Q[F-1],1]])o.beginPath(),o.arc(X[0],X[1],y(A)/2,0,jA),o.fill()}function kV(o,Q,y,F,J){const G=y.loud==null?1:cq(y.loud,0,1),X=cq(y.meow,0,1),A=Eq.word+(G>.5?"!":""),e=3.1,a=(y.boil||0)*31,c=LA(.72,1,G)*LA(.35,1,X),h=[...A].reduce((D,u)=>D+oV[u][0]+e,-e),p=(h/2+10.5)*c,T=13.6*c,R=Tq(Q.head),iA=cq(Q.headAxes.z.x/Eq.head*1.5,-1,1);let W=R.x+iA*24,b=R.y-53.5-4*G-(Eq.bubble||0);F.view&&(W=cq(W,F.view[0]+p+5,F.view[2]-p-5),b=cq(b,F.view[1]+T+4.5,F.view[3]));const qA=(D,u,k,f,v,BA,uA)=>{const AA=rA(v),N=z(v),O=1+uA*(z(2*v+BA)*.5+z(3*v+BA*1.7)*.35+z(5*v+BA*2.3)*.18),H=k>9*c?.86:1;return[D+Math.sign(AA)*Math.pow(qq(AA),H)*k*O,u+Math.sign(N)*Math.pow(qq(N),H)*f*O]},i=(D,u,k,f,v,BA,uA,AA)=>{const N=MA=>qA(D,u,k,f,MA,v,BA),O=k>9*c?64:24,H=-2.2;o.fillStyle="#FFFFFF",o.beginPath();for(let MA=0;MA<O;MA++){const x=N(H+MA/O*jA);MA?o.lineTo(x[0],x[1]):o.moveTo(x[0],x[1])}o.closePath(),o.fill();const aA=[];for(let MA=0;MA<=O;MA++){const x=MA/O,gA=H+x*(jA+uA),TA=N(gA),NA=1+BA*1.5*(HA(x,.8,1)-HA(1-x,.86,1)*.5);aA.push([D+(TA[0]-D)*NA,u+(TA[1]-u)*NA])}k<9*c&&(o.strokeStyle="#FFFFFF",o.lineWidth=AA+3*c,o.stroke()),o.fillStyle=Gq.ink,BV(o,aA,MA=>AA*(.8+.3*z(MA*9+v)*z(MA*4+1))*(.45+.55*HA(QA(MA,1-MA),0,.09)))};o.globalAlpha=J*HA(X,.05,.4),o.lineJoin=o.lineCap="round";const I=R.x+iA*5,E=W+cq((I-W)*.55,-p*.62,p*.62),S=T*Math.sqrt(1-Math.pow((E-W)/p,2))+1.2*c,U=cq(I-E,-8,8)*c;i(E+U*.35,b+S+4.6*c,3.9*c,3*c,1.3+a,.1,.4,1.7*c),i(E+U,b+S+11.2*c,2.2*c,1.8*c,4.1+a,.1,.4,1.4*c),i(W,b,p,T,.6+a*.4,.045,.3,3*c),o.strokeStyle=Gq.ink;let m=W-h/2*c;[...A].forEach((D,u)=>{const[k,...f]=oV[D],v=pV[u%pV.length],BA=(v[0]+1.6*Rq(u+a))*$A/180,uA=rA(BA),AA=z(BA);f.forEach((N,O)=>{const H=N.map(([aA,MA],x)=>{const gA=u*40+O*9+x+a,TA=(aA-k/2+Rq(gA)*.32)*c,NA=(MA-5+Rq(gA+.5)*.32)*c;return[m+k/2*c+TA*uA-NA*AA,b+v[1]*c+TA*AA+NA*uA]});o.lineWidth=(2.45+.35*Rq(u*3+O))*c,o.beginPath(),o.moveTo(H[0][0],H[0][1]);for(let aA=1;aA<H.length;aA++){const MA=H[aA-1],x=H[aA];if(D==="O"){const gA=H[aA+1];gA?o.quadraticCurveTo(x[0],x[1],(x[0]+gA[0])/2,(x[1]+gA[1])/2):o.lineTo(x[0],x[1])}else{const gA=.045*Rq(u*7+O*3+aA);o.quadraticCurveTo((MA[0]+x[0])/2-(x[1]-MA[1])*gA,(MA[1]+x[1])/2+(x[0]-MA[0])*gA,x[0],x[1])}}o.stroke()}),m+=(k+e)*c})}function VV(o,Q,y,F){const J=y||{},G=Q.fx||{},X=J.layer;if(!((G.zzz||0)>.01||(G.hearts||0)>.01||(G.stars||0)>.01||(G.impactL||0)>.01||(G.impactR||0)>.01||(G.purr||0)>.01||(G.meow||0)>.01||G.sweat>.01||G.steam>.01||G.question>.01))return;const A=F||cA(Q),e=((G.phase||0)%1+1)%1,a=X!=="back",c=X!=="front";o.save(),F||(o.translate(J.x||0,J.y||0),o.scale(J.scale||1,J.scale||1));const h=Tq(A.head),p=o.globalAlpha;if(a&&UA.CatExpressions)UA.CatExpressions.drawFx(o,A,G,nq,e);if(G.stars>.01){const qA=24*(.7+.3*G.stars),i=A.head.y+40,I=[];for(let E=0;E<5;E++){const S=(E/5+e)*jA;I.push(tA(A.head.x+rA(S)*qA,i+1.5*z(S*2),A.head.z+z(S)*qA))}I.sort((E,S)=>E.z-S.z);for(const E of I){if(E.z<A.head.z?!c:!a)continue;const U=Tq(E),m=4.1*(.85+.15*(E.z-A.head.z)/qA)*LA(.4,1,G.stars);o.globalAlpha=p*cq(G.stars*1.5,0,1),AV(o,()=>{o.beginPath();for(let D=0;D<10;D++){const u=-$A/2+D*$A/5,k=D&1?m*.52:m;D?o.lineTo(U.x+rA(u)*k,U.y+z(u)*k):o.moveTo(U.x+rA(u)*k,U.y+z(u)*k)}o.closePath()},Gq.amber,null,0)}}if(a&&G.zzz>.01)for(let b=0;b<3;b++){const qA=(e+b/3)%1,i=HA(qA,0,.18)*(1-HA(qA,.72,1))*G.zzz;if(i<.02)continue;const I=LA(2.4,5.4,qA),E=h.x+17+qA*17+z(qA*7)*2.2,S=h.y-20-qA*30,U=-.14+.1*z(qA*6);o.globalAlpha=p*i,o.save(),o.translate(E,S),o.rotate(U),AV(o,()=>{o.beginPath(),o.moveTo(-I*.8,-I),o.lineTo(I*.8,-I),o.lineTo(-I*.8,I),o.lineTo(I*.8,I)},null,"#3a3a3a",LA(1.5,2.2,qA)),o.restore()}if(a&&G.hearts>.01)for(let b=0;b<3;b++){const qA=(e+b/3)%1,i=HA(qA,0,.15)*(1-HA(qA,.7,1))*G.hearts;if(i<.02)continue;const I=b===1?-1:1,E=LA(2.6,4.8,HA(qA,0,.5)),S=h.x+I*(22+9*qA+2.5*z(qA*9+b)),U=h.y-14-qA*32;o.globalAlpha=p*i,o.save(),o.translate(S,U),o.rotate(.16*z(qA*8+b)),o.scale(E,E);const m=()=>{o.beginPath(),o.moveTo(0,1),o.bezierCurveTo(-1.5,-.05,-1.15,-1.15,-.5,-1.05),o.bezierCurveTo(-.2,-1,0,-.75,0,-.5),o.bezierCurveTo(0,-.75,.2,-1,.5,-1.05),o.bezierCurveTo(1.15,-1.15,1.5,-.05,0,1),o.closePath()};o.lineJoin="round",o.strokeStyle=Gq.sticker,o.lineWidth=2.6/E,m(),o.stroke(),o.fillStyle=Gq.amber,o.fill(),o.restore()}if(a&&G.meow>.01&&kV(o,A,G,J,p),c&&G.purr>.01){const b=Tq(Oq(A.chest,A.head,.15)),qA=A.pelvis.x,i=A.chest.x,I=QA(qA-17,i-18,h.x-24),E=lA(qA+17,i+18,h.x+24);o.lineCap="round";for(const S of[-1,1])for(let U=0;U<3;U++){const m=(e*2+U/3)%1,D=29+m*11,u=HA(m,0,.25)*(1-HA(m,.55,1))*G.purr;if(u<.02)continue;o.globalAlpha=p*u,o.strokeStyle=Gq.grey,o.lineWidth=1.5;const k=.3;o.beginPath(),o.arc(S>0?E-24:I+24,b.y,D,S>0?-k:$A-k,S>0?k:$A+k),o.stroke()}}const T=A._.F.dir(tA(0,0,1)),R=G.impactL||0,iA=G.impactR||0,W=R>.01&&iA>.01;if(T.z>.1?a:c)for(const[b,qA]of W?[[lA(R,iA),Oq(A.legFL.foot,A.legFR.foot,.5)]]:[[R,A.legFL.foot],[iA,A.legFR.foot]]){if(b<.01)continue;const i=qA,I=Q.root.y,E=(W?17:11)+(1-b)*7,S=(3+5*b)*(W?1.15:1),U=OA(T.x,T.z);o.globalAlpha=p*cq(b*1.8,0,1),o.lineCap="round";for(const m of[0,1]){o.beginPath();for(let D=-2;D<=2;D++){const u=U+D*.62,k=D&1?.6:1,f=z(u),v=rA(u);o.moveTo(i.x+f*E,(i.z+v*E)*B-I*VA),o.lineTo(i.x+f*(E+S*k),(i.z+v*(E+S*k))*B-I*VA)}o.strokeStyle=m?"#2b2b2b":Gq.sticker,o.lineWidth=m?2:4.4,o.stroke()}}o.restore()}function xV(o,Q,y){const F=1/y,J=(G,X)=>{o.strokeStyle=X,o.lineWidth=lA(1.1,1.4*F),o.beginPath(),G.forEach((A,e)=>{const a=Tq(A);e?o.lineTo(a.x,a.y):o.moveTo(a.x,a.y)}),o.stroke(),o.fillStyle="#fff",G.forEach(A=>{const e=Tq(A);o.beginPath(),o.arc(e.x,e.y,lA(1.15,1.5*F),0,jA),o.fill(),o.lineWidth=lA(.5,.7*F),o.stroke()})};o.lineCap=o.lineJoin="round",J([Q.chest,Q.legFL.hip,Q.legFL.knee,Q.legFL.paw,Q.legFL.toe],"#33b5e5"),J([Q.pelvis,Q.legBL.hip,Q.legBL.knee,Q.legBL.paw,Q.legBL.toe],"#33b5e5"),J([Q.chest,Q.legFR.hip,Q.legFR.knee,Q.legFR.paw,Q.legFR.toe],"#ff5d73"),J([Q.pelvis,Q.legBR.hip,Q.legBR.knee,Q.legBR.paw,Q.legBR.toe],"#ff5d73"),J([Q.pelvis].concat(Q.tail),"#b07cff"),J([Q.head,Q.earL.base,Q.earL.tip],"#5fd38d"),J([Q.head,Q.earR.base,Q.earR.tip],"#5fd38d"),J([Q.pelvis,Q.spine,Q.chest,Q.neck,Q.head],"#EAB73C")}function YV(o,Q,y,drawBack){const F=y||{},J=F.scale||1;eq(F.coat),Eq.pose&&(Q=Eq.pose(Q,nq));let G=J;if(o.getTransform){const a=o.getTransform();G*=JA(a.a,a.b)||1}const X=G>3,A=X?1:2,e=cA(Q);return YA(e,Q,!1),o.save(),o.translate(F.x||0,F.y||0),o.scale(J,J),F.shadow!==!1&&oq(o,Q,X),drawBack&&drawBack(o,e,nq,Q,Eq),F.fx!==!1&&VV(o,Q,{layer:"back"},e),X&&YA(e,Q,!0),vq(A),Aq(G,A,e,Q),F.outline!==!1&&(o.fillStyle=Gq.sticker,Nq(o,zq(xA,fA.outline,6)),o.fill()),o.fillStyle=gq.fur,Nq(o,zq(xA,0,1)),o.fill(),Eq.paint&&(o.save(),o.clip(),Eq.paint(o,e,Q,nq,{hi:X,coat:gq}),o.restore(),Nq(o,zq(xA,0,1))),gq.stripe&&(o.save(),o.clip(),nV(o,e,Q,X),o.restore()),mV(o,e,Q,G/1,X),F.rim!==!1&&dq(o,G,e),F.fx!==!1&&VV(o,Q,{layer:"front",view:F.view&&[(F.view[0]-(F.x||0))/J,(F.view[1]-(F.y||0))/J,(F.view[2]-(F.x||0))/J,(F.view[3]-(F.y||0))/J]},e),F.debug&&xV(o,e,J),o.restore(),e}const nq={V:tA,add:Qq,sub:wA,dot:Wq,len:tV,nrm:fq,lerpV:Oq,cross:wV,bez:_q,rot:iV,mix:LA,clamp:cq,smooth:HA,project:Tq,decal:SV,strokeDecal:EV,band:Lq,inkLine:BV,sticker:AV,LETTERS:oV,COL:Gq,SE:B,CE:VA,TAU:jA,depthAt:hq,BODY:zA,TAIL:rq,SKULL:nA,EARL:vA,EARR:WA,get DIM(){return fA},hp:(o,Q,y,F)=>o._.hp(Q,y,F),dir:(o,Q)=>o._.F.dir(Q),up:o=>o._.up,back:o=>o._.back,spine:(o,Q)=>_q(o.pelvis,o._.mid,o.chest,Q),lump:(o,Q,y,F,J,G,X,A)=>{const e=Q.headAxes,a=Tq(Q._.hp(y,F,J)),c=[Tq(e.x),Tq(e.y),Tq(e.z)],h=[G,X,A];for(let p=0;p<40;p++){const T=p/40*jA,R=rA(T),iA=z(T);let W=0,b=0,qA=0;const i=c.map((I,E)=>{const S=(I.x*R+I.y*iA)*h[E];return qA+=S*S,S});qA=aq(qA)||1,c.forEach((I,E)=>{W+=I.x*h[E]*i[E]/qA,b+=I.y*h[E]*i[E]/qA}),p?o.lineTo(a.x+W,a.y+b):o.moveTo(a.x+W,a.y+b)}o.closePath()}},Hq={solve:(o=>(Q,...y)=>(eq(),o(Eq.pose?Eq.pose(Q,nq):Q,...y)))(cA),draw:YV,drawFx:VV,project:Tq,vectors:{sub:wA,nrm:fq,cross:wV,dot:Wq,lerpV:Oq},addAnimal:iq,ANIMALS:DV,get animal(){return IV[Fq].animal||"cat"},get DIM(){return fA},COLORS:Gq,COATS:IV,ELEVATION:aV,get coat(){return Fq},set coat(o){IV[o]&&(Fq=o)}};UA.CatRig=Hq,typeof module<"u"&&(module.exports=Hq)}(typeof globalThis<"u"?globalThis:window),function(UA){const Kq=UA.CatPose||(typeof require<"u"?require("./pose.js"):null),{make:aV,DEG:B}=Kq,VA=Math.PI*2,z=q=>Math.sin(q*VA),rA=q=>Math.cos(q*VA),aq=(q,V=0,r=1)=>q<V?V:q>r?r:q,qq=(q,V,r)=>q+(V-q)*r,QA=(q,V,r)=>(r=aq((r-q)/(V-q)),r*r*(3-2*r)),lA=q=>q-Math.floor(q),$A=(q,V,r)=>{const g=Math.abs(q-V)/r;return g>=1?0:(1+Math.cos(g*Math.PI))/2},JA=(q,V,r,g)=>QA(V,V+g,q)*(1-QA(r-g,r,q)),OA=q=>{const V={};for(const r in q)V[r]=Object.assign({},q[r]);return V},jA=(q,V)=>Kq.merge(OA(q),V),Gq=(q,V)=>{for(const r in V)for(const g in V[r])q[r][g]+=V[r][g];return q};function Iq(q,V={}){const r=q.length,g=q.map(P=>P[0]),C=Object.keys(q[0][1]),w={};for(const P of C){w[P]={};for(const EA in q[0][1][P]){const Z=q.map(nA=>nA[1][P][EA]),IA=[],zA=new Array(r).fill(0),rq=new Array(r).fill(0);for(let nA=0;nA<r-1;nA++)IA.push((Z[nA+1]-Z[nA])/(g[nA+1]-g[nA]));for(let nA=1;nA<r-1;nA++){if(q[nA][2]==="hit"){zA[nA]=2*IA[nA-1],rq[nA]=0;continue}if(IA[nA-1]*IA[nA]>0){const vA=g[nA]-g[nA-1],WA=g[nA+1]-g[nA],jq=2*WA+vA,YA=WA+2*vA;zA[nA]=rq[nA]=(jq+YA)/(jq/IA[nA-1]+YA/IA[nA])}}w[P][EA]={v:Z,mi:zA,mo:rq}}}const L=(P,EA)=>{let Z=0;for(;Z<r-2&&EA>=g[Z+1];)Z++;const IA=g[Z+1]-g[Z],zA=aq((EA-g[Z])/IA),rq=zA*zA,nA=rq*zA;return(2*nA-3*rq+1)*P.v[Z]+(nA-2*rq+zA)*IA*P.mo[Z]+(3*rq-2*nA)*P.v[Z+1]+(nA-rq)*IA*P.mi[Z+1]};return P=>{const EA={};for(const Z of C){const IA=V[Z]||0,zA=IA?aq(P-IA*QA(0,3*IA,P)*(1-QA(1-3*IA,1,P))):P;EA[Z]={};for(const rq in w[Z])EA[Z][rq]=L(w[Z][rq],zA)}return EA}}const IV=q=>Kq.merge(aV({pelvis:{y:28,z:-16.5},chest:{y:29.5,z:14},head:{y:53,z:23}}),q||{}),yq=IV({tail:{lift:50*B,curlUp:55*B,side:0,curlSide:0}});function DV(q){const V=OA(yq),r=.5-.5*rA(2*q);V.chest.y+=.9*r,V.pelvis.y+=.5*r,V.head.y+=1.4*(.5-.5*rA(2*q-.08)),V.head.x+=.9*z(q),V.head.yaw+=6*B*$A(q,.62,.2),V.head.roll+=4*B*$A(q,.62,.22),V.pelvis.x+=.7*z(q),V.chest.x+=.7*z(q),V.tail.side+=14*B*z(q),V.tail.curlSide+=30*B*z(q-.14),V.tail.curlUp+=8*B*z(2*q-.2),V.eyes.open=1-$A(q,.3,.035)-0;const g=$A(q,.545,.022)+.7*$A(q,.6,.022);return V.earL.splay+=24*B*g,V.earL.pitch+=14*B*g,V}const Fq=DV(0),gq={stride:40,duty:.62},Eq={legBL:0,legFL:.25,legBR:.5,legFR:.75};function fA(q,V,r,g){q=lA(q);const C=V*r/2;if(q<r)return{z:C-V*q,y:0,curl:0,swing:0};const w=(q-r)/(1-r),L=1-r,P=-V*L,EA=w*w,Z=EA*w,IA=(2*Z-3*EA+1)*-C+(Z-2*EA+w)*P+(3*EA-2*Z)*C+(Z-EA)*P,zA=g*Math.pow(Math.sin(Math.PI*Math.pow(w,.85)),1.25);return{z:IA,y:zA,curl:Math.pow(Math.sin(Math.PI*Math.pow(w,.7)),2),swing:Math.sin(Math.PI*w)}}function eq(q){const V=IV();for(const r in Eq){const g=fA(q-Eq[r],gq.stride,gq.duty,r[3]==="F"?10.5:9),C=r[4]==="L"?1:-1,w=V[r];w.z+=g.z,w.y=g.y,w.curl=.8*g.curl,w.x=C*(8.6-1.4*g.swing)}return V.pelvis.y=27.4+1.3*rA(2*q-.62),V.chest.y=29+1.3*rA(2*q-.62-.5),V.pelvis.x=1.6*rA(q-.31),V.chest.x=1.4*rA(q-.56),V.pelvis.roll=6*B*rA(q-.31),V.chest.roll=5*B*rA(q-.56),V.head.y=52+1.2*rA(2*q-1.28),V.head.z=24.5+.8*rA(2*q-.3),V.head.x=1*rA(q-.62),V.head.pitch=3*B+2.2*B*rA(2*q-.2),V.head.roll=-2*B*rA(q-.6),V.earL.pitch=V.earR.pitch=5*B+3*B*rA(2*q-.45),Object.assign(V.tail,{lift:48*B+4*B*rA(2*q-.8),curlUp:62*B+9*B*rA(2*q-1.05),side:12*B*rA(q-.45),curlSide:30*B*rA(q-.68)}),V}const iq={stride:100,duty:.27},cq={legBL:0,legBR:.07,legFR:.43,legFL:.51};function HA(q){const V=IV(),r=rA(q-.36),g=.5+.5*rA(2*q-.74);for(const C in cq){const w=C[3]==="F",L=C[4]==="L"?1:-1,P=fA(q-cq[C],iq.stride,iq.duty,w?13:12),EA=V[C];EA.z=(w?22:-16)+P.z,EA.y=P.y,EA.curl=.9*P.curl,EA.x=L*(w?7.5:9)}return V.pelvis.y=26+4*g+4.5*rA(q-.86),V.chest.y=27+4*g+4*rA(q-.3),V.pelvis.z=-16-4.5*r,V.chest.z=14+5*r,V.head.y=47+4*g+2.6*rA(q-.36),V.head.z=27+5*r,V.head.pitch=7*B-6*B*rA(q-.42),V.earL.pitch=V.earR.pitch=18*B+7*B*rA(q-.62),V.earL.splay=V.earR.splay=6*B,Object.assign(V.tail,{lift:20*B+13*B*rA(q-.16),curlUp:12*B+28*B*rA(q-.42),side:5*B*z(q),curlSide:10*B*z(q-.15),wave:.1,phase:-VA*q}),V.shadow.scale=1-.1*g,V.shadow.alpha=1-.15*g,V}const LA=aV({pelvis:{y:14,z:-6},chest:{y:33,z:3.5},head:{y:62.5,z:12,yaw:.47,roll:.15,pitch:-.04},legFL:{x:7.5,z:18},legFR:{x:-7.5,z:18},legBL:{x:16,z:8},legBR:{x:-16,z:8},tail:{lift:0,side:2.35,curlUp:0,curlSide:-2.1}});function tA(q){const V=OA(LA),r=.5-.5*rA(2*q);V.chest.y+=.9*r,V.head.y+=1.3*(.5-.5*rA(2*q-.08)),V.head.x+=.5*z(q),V.head.roll+=3*B*z(q),V.tail.curlSide+=16*B*z(q-.1),V.tail.side+=4*B*z(q),V.tail.curlUp+=14*B*$A(q,.55,.13),V.eyes.open=1-$A(q,.4,.035);const g=$A(q,.7,.025);return V.earR.splay+=22*B*g,V.earR.pitch+=12*B*g,V}function Qq(q){const V=OA(LA),r=.5-.5*rA(2*q);V.chest.y+=.8*r,V.head.y+=1.3*(.5-.5*rA(2*q-.08));const g=JA(q,.12,.46,.09),C=JA(q,.58,.92,.09);return V.head.roll+=9*B*g-8*B*C,V.head.x+=1.6*g-1.4*C,V.earL.splay+=5*B*g,V.earR.splay+=5*B*C,V.eyes.lookX=0,V.eyes.open=1-$A(q,.53,.03),V.tail.curlSide+=16*B*z(q-.1),V.tail.side+=4*B*z(q),V.spinner.alpha=1,V.spinner.phase=lA(.75+4*q),V}const wA=aV({pelvis:{x:6,y:12,z:-15},chest:{x:-2,y:12,z:5},head:{x:4,y:14,z:22,yaw:52*B,pitch:10*B,roll:14*B},earL:{pitch:8*B,splay:6*B},earR:{pitch:8*B,splay:4*B},legFL:{x:13,z:9,curl:1},legFR:{x:-4,z:16,curl:1},legBL:{x:17,z:1,curl:.6},legBR:{x:-9,z:-10,curl:.6},tail:{lift:-10*B,side:84*B,curlUp:0,curlSide:140*B},eyes:{open:0},shadow:{scale:1.05}});function Wq(q){const V=OA(wA),r=.5-.5*rA(q);V.root.squash=1+.035*r,V.chest.y+=1.3*r,V.pelvis.y+=1*r,V.head.y+=.7*(.5-.5*rA(q-.08)),V.tail.curlSide+=5*B*r;const g=$A(q,.72,.03)+.6*$A(q,.79,.03);return V.earL.splay+=14*B*g,V.fx.zzz=1,V.fx.phase=q,V}const tV=Wq(0),fq=(()=>{const q=jA(LA,{eyes:{open:1},head:{pitch:3*B}}),V=jA(LA,{pelvis:{y:11,z:-12},chest:{y:12,z:6},head:{y:32,z:16,pitch:6*B,yaw:8*B},legFL:{x:8,z:24},legFR:{x:-8,z:24},legBL:{x:13,z:-5},legBR:{x:-12,z:-6},tail:{side:112*B,curlSide:0},eyes:{open:.78}}),r=jA(wA,{pelvis:{y:13},head:{y:22,x:5,z:21,yaw:36*B,roll:5*B,pitch:2*B},chest:{y:13},legFL:{z:19,curl:.6},legFR:{z:19,curl:.6},tail:{curlSide:100*B},eyes:{open:.08}}),g=jA(tV,{root:{squash:.95},head:{y:13.2},fx:{zzz:0}});return Iq([[0,Fq],[.26,q],[.36,jA(q,{head:{y:61}})],[.58,V],[.78,r],[.9,g],[1,tV]],{tail:.05,earL:.03,earR:.03,head:.02})})();function Oq(q){const V=fq(q);return V.eyes.open*=1-$A(q,.33,.045),V.legBL.y+=3.5*$A(q,.12,.07),V.legBR.y+=3.5*$A(q,.19,.07),V.legFL.y+=3*$A(q,.43,.05),V.legFR.y+=3*$A(q,.5,.05),V.fx.zzz=QA(.92,1,q),V.fx.phase=0,V}const wV=(()=>{const q=jA(wA,{head:{y:24,x:8,yaw:26*B,roll:4*B,pitch:0},eyes:{open:.55},fx:{zzz:0}}),V=jA(Fq,{pelvis:{y:21,z:-14},chest:{y:19,z:7},head:{y:40,z:18,pitch:4*B},legFL:{z:20},legFR:{z:20},tail:{lift:30*B,side:20*B,curlSide:30*B},eyes:{open:.6}}),r=jA(Fq,{pelvis:{y:32,z:-18},chest:{y:13,z:7},head:{y:27,z:21,pitch:-8*B},legFL:{x:11,z:38},legFR:{x:-11,z:38},legBL:{x:11,z:-18},legBR:{x:-11,z:-18},earL:{pitch:13*B,splay:10*B},earR:{pitch:13*B,splay:10*B},tail:{lift:88*B,curlUp:55*B},eyes:{open:0}}),g=jA(r,{pelvis:{y:33.5,z:-19},chest:{y:11.5},head:{y:25,pitch:-14*B},legFL:{z:40},legFR:{z:40},tail:{lift:96*B,curlUp:40*B}}),C=jA(Fq,{pelvis:{y:27},chest:{y:31,z:15},head:{y:55,z:24,pitch:-3*B},eyes:{open:.35}});return Iq([[0,tV],[.13,q],[.2,jA(q,{head:{y:24.6}})],[.34,V],[.46,r],[.6,g],[.74,C],[.9,jA(Fq,{})],[1,Fq]],{tail:.035,earL:.025,earR:.025})})();function _q(q){const V=wV(q);V.fx.zzz=1-QA(0,.09,q),V.fx.phase=0,V.legFL.y+=4*$A(q,.27,.05)+3*$A(q,.4,.05)+5*$A(q,.66,.05),V.legFR.y+=4*$A(q,.31,.05)+3*$A(q,.43,.05)+5*$A(q,.7,.05);const r=JA(q,.44,.62,.05)*Math.sin(q*230);return V.tail.curlSide+=8*B*r,iV(V,q,.76,.93,3.5),V.eyes.open*=1-$A(q,.17,.03),V}function iV(q,V,r,g,C){if(V<=r||V>=g)return;const w=(V-r)/(g-r),L=Math.pow(Math.sin(Math.PI*w),1.2),P=z(C*w),EA=z(C*w-.16);q.head.roll+=15*B*L*P,q.head.yaw+=13*B*L*P,q.earL.splay+=20*B*L*(.6-EA),q.earR.splay+=20*B*L*(.6+EA),q.chest.roll+=4*B*L*z(C*w-.1),q.tail.curlSide-=14*B*L*z(C*w-.3),q.eyes.open*=1-.95*QA(0,.2,w)*(1-QA(.8,1,w))}const Tq=.4,gV={x:5,z:40};function uV(q){const V=OA(q);for(const g of["ear","leg"])for(const C in q)if(C.startsWith(g)&&C.endsWith("L")){const w=C.slice(0,-1)+"R";V[C]=Object.assign({},q[w]),V[w]=Object.assign({},q[C])}for(const g in V)for(const C of["x","yaw","roll","side","curlSide","lookX"])C in V[g]&&(V[g][C]=-V[g][C]||0);const r=V.fx.impactL;return V.fx.impactL=V.fx.impactR,V.fx.impactR=r,V}const cA=(q,V)=>{const r=V?jA(q,{root:{yaw:24*B},pelvis:{x:0,y:21,z:-13},chest:{x:-4,y:36,z:7,roll:10*B},head:{x:-9,y:57,z:14,yaw:2*B,pitch:2*B,roll:-16*B},legFL:{x:38,y:55,z:10,curl:.1}}):jA(q,{root:{yaw:0},pelvis:{x:0,y:21,z:-15},chest:{x:-4,y:36,z:2,roll:10*B},head:{x:-9,y:57,z:6,yaw:4*B,pitch:2*B,roll:-14*B},legFL:{x:27,y:47,z:26,curl:.15}});Kq.merge(r,{legFR:{z:16},earL:{pitch:10*B},earR:{pitch:10*B},tail:{side:-10*B,curlSide:-24*B}});const g=jA(q,{pelvis:{x:0,y:26.5,z:-12},chest:{x:2,y:20.5,z:18,roll:7*B},head:{x:0,y:39,z:25,yaw:6*B,pitch:14*B,roll:5*B},legFL:{x:gV.x,y:0,z:gV.z,curl:0},legFR:{z:16},earL:{pitch:24*B,splay:6*B},earR:{pitch:24*B,splay:6*B},tail:{lift:60*B,side:4*B,curlSide:4*B}}),C=jA(g,{chest:{y:19.8},head:{y:38},legFL:{z:gV.z+.6}}),w=jA(q,{chest:{y:28,z:14.5},head:{y:50,z:23.5,pitch:4*B},legFL:{x:9,y:7,z:25,curl:.5}});return Iq([[0,q],[.24,r],[Tq,g,"hit"],[.55,C],[.76,w],[1,q]],{tail:.07,earL:.03,earR:.03})},lq=q=>{const V=cA(q,!0),r=cA(q,!1);return(g,C)=>Kq.lerp(r(g),V(g),C)},_A=lq(Fq),SA=lq(uV(Fq)),ZA=-45*B;function oA(q,V,r){let g=(r>0?_A:SA)(q,V);const C=Math.cos(g.root.yaw),w=Math.sin(g.root.yaw);for(const L of["legFR","legBL","legBR"]){const P=g[L],EA=P.x,Z=P.z;P.x=EA*C-Z*w,P.z=Z*C+EA*w}return g.fx.impactL=q<Tq?0:Math.pow(aq(1-(q-Tq)/.36),1.4),q>=Tq&&(g.fx.phase=q<1?aq((q-Tq)/.36):0),r>0?g:uV(g)}const GA=(q,V)=>Math.max(QA(-.6,.6,-V*Math.sin(q)),QA(-.1,.6,-Math.cos(q))),kA=(q,V=ZA)=>oA(q,GA(V,1),1),PA=(q,V=ZA)=>oA(q,GA(V,-1),-1),Uq=(()=>{const q=(L,P)=>jA(Fq,Object.assign(L,{legFL:P,legFR:Object.assign({},P,{x:-P.x})})),V=q({pelvis:{y:22,z:-15},chest:{y:25,z:9},head:{x:0,y:46,z:19,pitch:6*B},earL:{pitch:8*B},earR:{pitch:8*B}},{x:11,y:4,z:19,curl:.5}),r=q({pelvis:{x:0,y:21,z:-13},chest:{x:0,y:43,z:0},head:{x:0,y:65,z:6,yaw:0,pitch:-4*B,roll:0},earL:{pitch:10*B,splay:8*B},earR:{pitch:10*B,splay:8*B},tail:{lift:25*B,curlUp:50*B,side:0,curlSide:0},eyes:{open:1.12}},{x:39,y:58,z:9,curl:.1}),g=q({pelvis:{x:0,y:28,z:-11},chest:{x:0,y:19.5,z:18},head:{x:0,y:37,z:26,yaw:0,pitch:16*B,roll:0},earL:{pitch:28*B,splay:10*B},earR:{pitch:28*B,splay:10*B},tail:{lift:72*B,side:0,curlSide:0}},{x:7.5,y:0,z:gV.z,curl:0}),C=jA(g,{chest:{y:18.6},head:{y:35.5}}),w=q({chest:{y:28,z:14.5},head:{x:0,y:50,z:23.5,pitch:4*B}},{x:9.5,y:6,z:25,curl:.5});return Iq([[0,Fq],[.07,V],[.27,r],[Tq,g,"hit"],[.56,C],[.78,w],[1,Fq]],{tail:.07,earL:.03,earR:.03})})();function pq(q,V=ZA){const r=Uq(q),g=-38*B*Math.sin(V)*QA(.04,.24,q)*(1-QA(.28,Tq,q));r.root.yaw+=g;for(const C of["legBL","legBR"]){const w=r[C],L=w.x,P=w.z;w.x=L*Math.cos(g)-P*Math.sin(g),w.z=P*Math.cos(g)+L*Math.sin(g)}return r.fx.impactL=r.fx.impactR=q<Tq?0:Math.pow(aq(1-(q-Tq)/.36),1.4),q>=Tq&&(r.fx.phase=q<1?aq((q-Tq)/.36):0),r}function Pq(q,V,r,g,C,w,L){for(const P in L){const EA=lA(V/r-L[P]),Z=q[P];let IA,zA=0,rq=0;if(EA<g)IA=r*(g/2-EA);else{const WA=(EA-g)/(1-g);IA=r*g*(QA(0,1,WA)-.5),zA=Math.sin(Math.PI*WA),rq=zA*zA}IA*=w;const nA=Z.x,vA=Z.z;Z.x=nA*Math.cos(IA)+vA*Math.sin(IA),Z.z=vA*Math.cos(IA)-nA*Math.sin(IA),Z.y+=C*w*zA,Z.curl=Math.max(Z.curl,.9*w*rq)}}const wq={legFL:0,legBR:.04,legFR:.5,legBL:.54},Bq=(()=>{const q=jA(Fq,{chest:{y:27},head:{y:49,pitch:6*B},pelvis:{y:26},tail:{lift:60*B}}),V=jA(Fq,{chest:{y:32,z:14},pelvis:{y:29.5},head:{y:57,z:22,pitch:-7*B},tail:{lift:90*B,curlUp:6*B}});return Iq([[0,Fq],[.07,q],[.17,V],[.84,V],[.93,jA(Fq,{chest:{y:28.5},head:{y:51}})],[1,Fq]],{tail:.03,earL:.02,earR:.02})})();function $q(q){const V=Bq(q),r=JA(q,.07,.95,.1),g=aq((q-.09)/.8),C=.16,w=VA*(g<C?g*g/(2*C):g>1-C?1-C-(1-g)*(1-g)/(2*C):g-C/2)/(1-C);V.root.yaw=q>=.89?VA:w;const L=6,P=V.root.yaw/VA*L;Pq(V,V.root.yaw,VA/L,.56,12,JA(q,.08,.92,.07),wq);const EA=.5-.5*rA(2*P-.05);return V.chest.y+=1.9*r*EA,V.pelvis.y+=1.6*r*(.5-.5*rA(2*P-.12)),V.head.y+=2*r*(.5-.5*rA(2*P-.16)),V.head.roll+=7*B*r*z(P-.1),V.head.yaw+=14*B*r,V.chest.roll+=4*B*r*z(P),V.pelvis.roll-=4*B*r*z(P),V.tail.wave+=.1*r,V.tail.phase=-VA*9*q,V.tail.curlSide+=9*B*r*Math.sin(VA*17*q)-10*B*r*JA(q,.1,.9,.15),V.eyes.happy=QA(.09,.14,q)*(1-QA(.9,.95,q)),V.fx.purr=r,V.fx.hearts=JA(q,.16,.97,.1),V.fx.phase=q<1?lA(q*2):0,V}const xq={a:.05,b:.4,turns:3},RA=(()=>{const V=g=>Math.min(1,g/.14)*Math.pow(1-g,.75),r=[0];for(let g=0;g<200;g++)r.push(r[g]+V((g+.5)/200));return g=>{const C=aq((g-xq.a)/(xq.b-xq.a))*200,w=Math.min(199,Math.floor(C));return xq.turns*VA*qq(r[w],r[w+1],C-w)/r[200]}})(),rV=(()=>{const q={legFL:{x:14,z:19},legFR:{x:-14,z:19},legBL:{x:14,z:-19},legBR:{x:-14,z:-19}},V=jA(Fq,{root:{yaw:-26*B},chest:{y:22},pelvis:{y:21},head:{y:42,yaw:-14*B},tail:{side:20*B,curlSide:40*B},earL:{pitch:8*B},earR:{pitch:8*B}}),r=jA(jA(Fq,q),{chest:{y:26},pelvis:{y:24},head:{y:48,pitch:-2*B},earL:{pitch:8*B,splay:14*B},earR:{pitch:8*B,splay:14*B},tail:{lift:30*B,curlUp:10*B,side:-25*B,curlSide:-95*B},eyes:{dizzy:.7}}),g=jA(jA(Fq,q),{root:{roll:-10*B},chest:{x:6,y:24},pelvis:{x:3,y:22},head:{x:12,y:44,roll:-18*B,pitch:4*B},tail:{lift:45*B,side:25*B,curlSide:60*B},eyes:{dizzy:1},legFR:{y:9,x:-14,z:21,curl:.3},legBR:{y:4}}),C=jA(jA(Fq,q),{root:{roll:13*B,yaw:-10*B},chest:{x:-6,y:25},pelvis:{x:-4,y:22},head:{x:-14,y:45,roll:20*B,pitch:-6*B},tail:{lift:60*B,side:-20*B,curlSide:-50*B},eyes:{dizzy:1},legFL:{y:17,x:18,z:22,curl:.2},legBL:{y:9,x:17}}),w=jA(Fq,{root:{roll:90*B,yaw:-30*B,x:24,z:6,y:7},chest:{y:25,z:11},pelvis:{y:25},head:{x:-2,y:38,z:27,yaw:8*B,pitch:40*B},legFL:{x:12,y:-6,z:18},legFR:{x:-6,y:-8,z:23},legBL:{x:12,y:-6,z:-18},legBR:{x:-6,y:-8,z:-23},tail:{lift:25*B,side:-10*B,curlUp:25*B,curlSide:0},eyes:{dizzy:1}}),L=jA(w,{root:{roll:150*B,yaw:-35*B,x:12,z:9,y:9},head:{y:34,yaw:-25*B,pitch:62*B},legFL:{x:24,y:-13,z:13},legFR:{x:-24,y:-9,z:12},legBL:{x:26,y:-8,z:-22},legBR:{x:-18,y:-13,z:-22},tail:{side:0,curlUp:-20*B,curlSide:-55*B}}),P=jA(L,{root:{roll:162*B,y:13},head:{pitch:50*B},legFL:{x:28,y:-14,z:18},legBL:{x:30,y:-8,z:-28},legFR:{x:-23,y:-10},legBR:{x:-21,y:-14},tail:{curlUp:20*B}}),EA=jA(Fq,{root:{roll:34*B,yaw:-14*B,x:8,y:3},chest:{y:18},pelvis:{y:17},head:{x:5,y:37,z:21,pitch:14*B,roll:-16*B},eyes:{dizzy:.5},legFL:{x:15,z:20},legFR:{x:-6,z:17},legBL:{x:14},legBR:{x:-7}}),Z=jA(jA(Fq,q),{chest:{y:25},pelvis:{y:23.5},head:{y:46,pitch:5*B}});return Iq([[0,Fq],[.05,V],[.13,r],[.34,r],[.43,g],[.51,C],[.57,w,"hit"],[.61,P],[.65,L],[.82,L],[.885,EA],[.925,Z],[1,Fq]],{tail:.02,earL:.012,earR:.012})})();function lV(q){const V=q.root.x,r=q.root.z,g=Math.cos(q.root.roll),C=Math.sin(q.root.roll);q.root.x=q.root.z=0;for(const w of["pelvis","chest","head","legFL","legFR","legBL","legBR"])q[w].x+=V*g,q[w].y-=V*C,q[w].z+=r;return q}function RV(q){const V=lV(rV(q)),r=aq((q-xq.a)/(xq.b-xq.a)),g=RA(q),C=JA(q,.07,.43,.05);V.root.yaw+=g,Pq(V,g,VA*.42,.5,12,C,wq),V.root.x+=3.5*C*z(g/VA),V.root.z+=3.5*C*rA(g/VA),V.root.roll+=6*B*C*z(r*3),V.head.roll+=9*B*C*z(r*3-.12);const w=JA(q,.64,.85,.05),L=(q-.64)/.115;return V.legFL.z+=3.5*w*z(L),V.legBL.z+=3*w*z(L-.3),V.legFR.z+=2*w*z(L-.5),V.legBR.y+=2*w*z(L-.2),V.head.roll+=7*B*w*z(L*.5),V.tail.curlUp+=40*B*$A(q,.745,.05),V.eyes.dizzy=QA(.12,.2,q)*(1-QA(.885,.9,q)),iV(V,q,.885,.985,3),V.eyes.phase=q<.92?3*q*VA:0,V.fx.stars=QA(.52,.6,q)*(1-QA(.85,.9,q)),V.fx.phase=q<.95?lA(q*3):0,V}function eV(q,V){const r=aq(V/34),g=.5-.5*rA(2*q),C=.5-.5*rA(q),w=jA(Fq,{pelvis:{x:0,y:32-2*r,z:-20-1.5*C},chest:{x:0,y:15.5+8*r+.6*g,z:11-C},head:{x:0,y:32+27*r+.8*g,z:21-9*r-C,yaw:0,roll:3*B*z(q),pitch:(4-2*r)*B},earL:{pitch:14*B,splay:8*B},earR:{pitch:14*B,splay:8*B},tail:{lift:74*B,curlUp:34*B,side:12*B*z(q),curlSide:34*B*z(q-.14)}});for(const L of[1,-1]){const P=w[L>0?"legFL":"legFR"],EA=w[L>0?"legBL":"legBR"];P.x=L*(6.5-r),P.y=V,P.z=gV.z,P.curl=0,EA.z=-22}return w.eyes.open=1-$A(q,.5,.05),w}const MV=q=>eV(q,0),M={pelvis:{y:-1.5},chest:{y:3,z:1.5},head:{y:6,z:3,pitch:-19*B},earL:{pitch:20*B,splay:16*B},earR:{pitch:20*B,splay:16*B},tail:{lift:16*B,curlUp:-22*B}},_={up:.17,down:.72,end:.95},hA=q=>QA(.03,_.up,q)*(1-QA(_.down,_.end,q))-.16*$A(q,.03,.05);function d(q,V,r,g){const C=V*(.6+.4*r),w=aq(V),L=Math.max(0,V)*r;for(const P in M)for(const EA in M[P])q[P][EA]+=M[P][EA]*C;return q.mouth.open=Math.max(q.mouth.open,w*(.62+.38*r)*(1+.07*Math.sin(g*41))),q.head.x+=.5*L*Math.sin(g*67),q.head.roll+=1.6*B*L*Math.sin(g*53),q.eyes.happy=Math.max(q.eyes.happy,QA(.3,.7,V)),q.fx.meow=Math.max(q.fx.meow,w),q.fx.loud=r,q.fx.boil=Math.floor(g*7)%3,q}function DA(q){return d(OA(Fq),hA(q),1,q*1.1)}const n=aV({root:{pivotY:22},pelvis:{y:18,z:-10},chest:{y:26,z:0},head:{y:21,z:14,pitch:32*B},legFL:{x:7,y:3,z:6,curl:1},legFR:{x:-7,y:3,z:6,curl:1},legBL:{x:9,y:2,z:-2,curl:1},legBR:{x:-9,y:2,z:-2,curl:1},tail:{lift:-115*B,curlUp:-120*B,ground:0}});function Y(q){const V=OA(n),r=VA*q;V.root.pitch=r;const g=Math.pow(.5+.5*Math.cos(r-130*B),1.5);return V.earL.pitch=V.earR.pitch=(10+85*g)*B,V.root.y=2*g,V.shadow.scale=1-.06*g,V}const s={idle:{label:"Idle",duration:4,loop:!0,frames:32,pose:DV},walk:{label:"Walk",duration:.72,loop:!0,frames:16,pose:eq,strideLength:gq.stride},run:{label:"Run",duration:.44,loop:!0,frames:12,pose:HA,strideLength:iq.stride},sit:{label:"Sit",duration:4,loop:!0,frames:32,pose:tA},loading:{label:"Loading",duration:3.2,loop:!0,frames:32,pose:Qq},lieDown:{label:"Lie down",duration:2.1,loop:!1,frames:32,pose:Oq,next:"sleep"},sleep:{label:"Sleep",duration:3.6,loop:!0,frames:32,pose:Wq},wake:{label:"Wake up",duration:2.8,loop:!1,frames:42,pose:_q,next:"idle"},pawLeft:{label:"Left paw",duration:.42,loop:!1,frames:16,pose:kA,next:"idle",hit:Tq,reach:{x:gV.x,z:gV.z}},pawRight:{label:"Right paw",duration:.42,loop:!1,frames:16,pose:PA,next:"idle",hit:Tq,reach:{x:-gV.x,z:gV.z}},pawBoth:{label:"Both paws",duration:.52,loop:!1,frames:20,pose:pq,next:"idle",hit:Tq,reach:{x:0,z:gV.z}},spinFall:{label:"Spin and fall",duration:3.6,loop:!1,frames:48,pose:RV,next:"idle"},purr360:{label:"Purr and turn",duration:2.6,loop:!1,frames:40,pose:$q,next:"idle"},stretch:{label:"Stretch",duration:2.8,loop:!0,frames:24,pose:MV},meow:{label:"Meow",duration:1.1,loop:!1,frames:28,pose:DA,next:"idle"},roll:{label:"Roll",duration:.64,loop:!0,frames:24,pose:Y}},t={};let l="cat";for(const q in s){const V=s[q].pose;s[q].pose=(r,g)=>{const C=t[l]&&t[l][q];return C?C(r,g,V):V(r,g)}}UA.CatClips={own:t,get animal(){return l},set animal(q){l=q},tools:{sin:z,cos:rA,clamp:aq,mix:qq,ss:QA,frac:lA,bump:$A,win:JA,clone:OA,over:jA,add:Gq,seq:Iq,DEG:B,TAU:VA},clips:s,scream:d,meowAt:hA,MEOW:_,stretchAt:eV,names:Object.keys(s),strideLength:{walk:gq.stride,run:iq.stride}},typeof module<"u"&&(module.exports=UA.CatClips)}(typeof globalThis<"u"?globalThis:window),function(UA){"use strict";const Kq=typeof require<"u"&&typeof module<"u",aV=UA.CatRig||(Kq?require("./rig.js"):null),B=UA.CatClips||(Kq?require("./clips.js"):null),{sin:VA,cos:z,sqrt:rA,abs:aq,min:qq,max:QA,atan2:lA,asin:$A,hypot:JA,PI:OA}=Math,jA=[0,-1,0],Gq=["legFL","legFR","legBL","legBR"],Iq={F:[6.4,[[6.4,0],[.4,.2],[.1,10.3]],[[-.2,5.2],[5,4.7]]],A:[8.6,[[-.2,10.2],[4.4,-.3],[8.7,9.9]],[[1.9,6.7],[6.9,6.3]]],R:[7,[[.3,10.3],[.2,.1]],[[-.3,.3],[4.4,-.2],[6.4,2.4],[4.2,5.1],[.4,5.5]],[[2.9,5.4],[7.1,10.2]]]};function IV(s){let t=0,l=-1,q=0,V;const r=g=>{let C=z(g.yaw),w=VA(g.yaw);V=t*C-q*w,q=t*w+q*C,t=V,C=z(g.pitch),w=VA(g.pitch),V=l*C+q*w,q=-l*w+q*C,l=V,C=z(g.roll),w=VA(g.roll),V=t*C+l*w,l=-t*w+l*C,t=V};return r(s.root),r(s.head),[t,l,q]}const yq=(s,t,l,q,V,r)=>({x:s,y:t,z:l,r:[q,V,r]}),DV=s=>Math.max(0,qq(1.1,s.mouth&&s.mouth.open||0)),Fq=(s,t)=>{const l=QA(0,qq(1,(t-.12)/.3)),q=1-QA(0,qq(1,(s.fx.meow||0)*10));return l*l*(3-2*l)*q},gq=24,Eq=[],fA=[];for(let s=0;s<gq;s++)Eq.push(z(s/gq*2*OA)),fA.push(VA(s/gq*2*OA));function eq(s,t,l,q,V=1){const r=s.headAxes.x,g=s.headAxes.y,C=s.headAxes.z,w=t.project(t.hp(s,l.x,l.y,l.z)),L=l.r||[l.hw,l.hh,l.th],P=z(l.a||0),EA=VA(l.a||0),Z=z(l.b||0),IA=VA(l.b||0);let zA=0,rq=0,nA=0;for(const[YA,vq,hq,oq]of[[Z,IA,0,L[0]],[-P*IA,P*Z,EA,L[1]],[EA*IA,-EA*Z,P,L[2]]]){const XA=r.x*YA+g.x*vq+C.x*hq,Sq=r.y*YA+g.y*vq+C.y*hq,FA=r.z*YA+g.z*vq+C.z*hq,pA=XA*oq*V,mq=(FA*t.SE-Sq*t.CE)*oq*V;zA+=pA*pA,rq+=pA*mq,nA+=mq*mq}const vA=[],WA=[],jq=[];for(let YA=0;YA<gq;YA++){const vq=Eq[YA],hq=fA[YA],oq=zA*vq+rq*hq,XA=rq*vq+nA*hq,Sq=rA(oq*vq+XA*hq)||1e-6;vA.push(w.x+oq/Sq+q*vq),WA.push(w.y+XA/Sq+q*hq),jq.push(vA[YA]*vq+WA[YA]*hq)}return{PX:vA,PY:WA,H:jq}}function iq(s,t,l){const q=l.project(s),V=[],r=[],g=[];for(let C=0;C<gq;C++)V.push(q.x+t*Eq[C]),r.push(q.y+t*fA[C]),g.push(V[C]*Eq[C]+r[C]*fA[C]);return{PX:V,PY:r,H:g}}function cq(s,t){for(let l=0;l<QA(1,t.length-1);l++){const q=t[l],V=t[l+1]||q;let r=q.H[gq-1]>=V.H[gq-1]?q:V,g=r.PX[gq-1],C=r.PY[gq-1];for(let w=0;w<=gq;w++){const L=w%gq,P=q.H[L]>=V.H[L]?q:V,EA=P.PX[L],Z=P.PY[L];w?s.quadraticCurveTo(g,C,(g+EA)/2,(C+Z)/2):s.moveTo((g+EA)/2,(C+Z)/2),g=EA,C=Z}s.closePath()}}const HA=(s,t,...l)=>{s.fillStyle=t,s.beginPath();for(const q of l)cq(s,q);s.fill()};function LA(s,t,l,q,V,r,g,C){const w=t.V(0,t.SE,t.CE),L=[q,V,r].map(oq=>t.dot(oq,w)/t.dot(oq,oq)),P=JA(...L),EA=L.map(oq=>oq/P),Z=JA(...g),IA=g.map(oq=>oq/Z),zA=aq(IA[1])<.9?[0,1,0]:[1,0,0],rq=(oq,XA)=>[oq[1]*XA[2]-oq[2]*XA[1],oq[2]*XA[0]-oq[0]*XA[2],oq[0]*XA[1]-oq[1]*XA[0]];let nA=rq(IA,zA);{const oq=JA(...nA);nA=nA.map(XA=>XA/oq)}const vA=rq(IA,nA),WA=z(C),jq=VA(C),YA=[];let vq=IA[0]*EA[0]+IA[1]*EA[1]+IA[2]*EA[2]>0;for(let oq=0;oq<28;oq++){const XA=VA(oq/28*2*OA)*jq,Sq=z(oq/28*2*OA)*jq;let FA=[0,1,2].map(mq=>IA[mq]*WA+nA[mq]*Sq+vA[mq]*XA);const pA=FA[0]*EA[0]+FA[1]*EA[1]+FA[2]*EA[2];if(pA>0)vq=!0;else{FA=FA.map((qV,uq)=>qV-pA*EA[uq]);const mq=JA(...FA)||1;FA=FA.map(qV=>qV/mq*1.05)}YA.push(t.project(t.V(l.x+q.x*FA[0]+V.x*FA[1]+r.x*FA[2],l.y+q.y*FA[0]+V.y*FA[1]+r.y*FA[2],l.z+q.z*FA[0]+V.z*FA[1]+r.z*FA[2])))}if(!vq)return YA.length=0,YA;let hq=YA[27];return s.moveTo((hq.x+YA[0].x)/2,(hq.y+YA[0].y)/2),YA.forEach((oq,XA)=>{const Sq=YA[(XA+1)%28];s.quadraticCurveTo(oq.x,oq.y,(oq.x+Sq.x)/2,(oq.y+Sq.y)/2)}),s.closePath(),YA}function tA(s,t){const{HEAD:l,SK:q,BODY:V,EAR:r,UPPER:g,NOSE:C,CORNER:w,LIP:L,JAW:P,MARKS:EA,SICKLE:Z=0,TIP:IA=!0,LOW:zA=0,LONG:rq=0,SWIRL:nA,SOCKS:vA,MASK:WA}=t,jq=.12;function YA(j,xA,eA,yA){const tq=eA?17:8,mA=20,bA=xA.g||jA,Xq=(xA.floor==null?99:xA.floor)-2.6,zq=1.5*(xA.splay||0),Nq=1.1*(xA.pitch||0);let Zq=bA[0]+j*(zq+r.flare),Aq=bA[1]-.25,dq=yA.clamp(bA[2],-.8,.4)-Nq;{const AV=JA(Zq,Aq,dq)||1;Zq/=AV,Aq/=AV,dq/=AV}const Lq=[[j*r.x,r.y,r.z]];let nV=Lq[0][0],SV=Lq[0][1],EV=Lq[0][2];for(let AV=1;AV<=mA;AV++){const oV=yA.smooth(AV/mA,0,.45);let pV=j*.5*(1-oV)+Zq*oV,Rq=-.8*(1-oV)+Aq*oV,BV=dq*oV,kV=nV*bA[0]+SV*bA[1]+EV*bA[2]-Xq;if(kV>-3){const YV=yA.smooth(kV,-3,0),nq=QA(0,pV*bA[0]+Rq*bA[1]+BV*bA[2])*YV;pV+=j*.35*YV-nq*bA[0],Rq-=nq*bA[1],BV-=nq*bA[2]}const VV=r.len/mA/(JA(pV,Rq,BV)||1);nV+=pV*VV,SV+=Rq*VV,EV+=BV*VV,kV=nV*bA[0]+SV*bA[1]+EV*bA[2]-Xq,kV>0&&(nV-=kV*bA[0],SV-=kV*bA[1],EV-=kV*bA[2]);const xV=JA(nV/(q[0]+1.6),SV/(q[1]+1.6),EV/(q[2]+1.6));xV<1&&(nV/=xV,SV/=xV,EV/=xV),Lq.push([nV,SV,EV])}for(let AV=0;AV<14;AV++)for(let oV=1,pV=Lq[0];oV<mA;oV++){const Rq=Lq[oV],BV=Lq[oV+1];Lq[oV]=[(pV[0]+2*Rq[0]+BV[0])/4,(pV[1]+2*Rq[1]+BV[1])/4,(pV[2]+2*Rq[2]+BV[2])/4],pV=Rq}const mV=[];for(let AV=0;AV<tq;AV++){const oV=1-AV/(tq-1),pV=qq(mA-1,Math.floor(oV*mA)),Rq=oV*mA-pV,BV=Lq[pV],kV=Lq[pV+1],VV=Lq[QA(0,pV-1)],xV=Lq[qq(mA,pV+2)];let YV=xV[0]-VV[0],nq=xV[1]-VV[1],kq=xV[2]-VV[2];const Hq=JA(YV,nq,kq)||1;YV/=Hq,nq/=Hq,kq/=Hq;const o=oV*4,Q=qq(3,Math.floor(o)),y=F=>yA.mix(F[Q],F[Q+1],yA.smooth(o-Q,0,1));mV.push({x:BV[0]+(kV[0]-BV[0])*Rq,y:BV[1]+(kV[1]-BV[1])*Rq,z:BV[2]+(kV[2]-BV[2])*Rq,hw:y(r.thick),hh:3.6,th:y(r.wide),a:$A(yA.clamp(-kq,-.96,.96)),b:lA(YV,-nq)})}return mV}function vq(j){const xA=.95*j,eA=z(xA),yA=VA(xA),{hy:tq,hz:mA,y:bA,z:Xq,r:zq}=P;return[g[1],yq(0,tq+bA*eA-Xq*yA,mA+bA*yA+Xq*eA,zq,3.5,5)]}function hq(j,xA){const eA=vq(j)[1];return[yq(0,eA.y+2.2,eA.z-3,4.4,2,4),yq(0,eA.y+1.4-.6*xA,eA.z+3.4,4.5,1.9,2.6),yq(0,eA.y-1-5.6*xA,eA.z+3.6+1.5*xA,4.1,2.6,1.7)]}function oq(j){const xA=vq(j)[1];return[w,L,yq(0,xA.y+2.7,xA.z+.2,P.lip,1.8,3.8),w]}function XA(j){const xA=DV(j),eA=[g,[g[2],C]];if(xA>.02){const yA=vq(xA),tq=Fq(j,xA);eA.push(yA,oq(xA)),tq>.02&&eA.push(hq(xA,tq).slice(1))}return eA}function Sq(j,xA,eA,yA,tq,mA){const bA=xA.headAxes.x,Xq=xA.headAxes.y,zq=xA.headAxes.z,Nq=(Aq,dq)=>eA.V(Aq.x*dq,Aq.y*dq,Aq.z*dq),Zq=[];j.fillStyle=yA.tan,j.beginPath();for(const[Aq,dq,Lq]of EA)for(const nV of Aq?[1,-1]:[1])Zq.push(...LA(j,eA,xA.head,Nq(bA,q[0]),Nq(Xq,q[1]),Nq(zq,q[2]),[nV*VA(Aq)*z(dq),VA(dq),z(Aq)*z(dq)],Lq).filter((SV,EV)=>EV%4===0));j.fill(),Zq.forEach(Aq=>{Aq.depth+=1.5}),tq(Zq,mA)}function FA(j,xA,eA,yA,tq,mA){const bA=xA.tail,Xq=eA.DIM.tailN,zq=[],Nq=eA.nrm(eA.cross(eA.sub(bA[1],bA[0]),eA.sub(bA[4],bA[3]))),Zq=1.5*eA.smooth(aq(Nq.y*eA.SE+Nq.z*eA.CE),.2,.5);if(!(Zq<.1)){for(let Aq=nA;Aq<Xq;Aq++){const dq=eA.sub(bA[Aq],bA[Aq-1]),Lq=eA.sub(bA[Aq+1],bA[Aq]),nV=eA.sub(Lq,dq),SV=JA(nV.x,nV.y,nV.z)||1,EV=eA.mix(eA.DIM.tailR0,eA.DIM.tailR1,Math.pow(Aq/Xq,.9))*eA.mix(.4,.95,Aq/Xq);zq.push(eA.project(eA.V(bA[Aq].x+nV.x/SV*EV,bA[Aq].y+nV.y/SV*EV,bA[Aq].z+nV.z/SV*EV)))}j.strokeStyle=yA.rim,j.lineWidth=Zq,j.lineCap=j.lineJoin="round",j.beginPath(),j.moveTo(zq[0].x,zq[0].y);for(let Aq=1;Aq<zq.length-1;Aq++)j.quadraticCurveTo(zq[Aq].x,zq[Aq].y,(zq[Aq].x+zq[Aq+1].x)/2,(zq[Aq].y+zq[Aq+1].y)/2);j.stroke(),zq.forEach(Aq=>{Aq.depth+=8}),tq(zq,[eA.BODY,1,2,3,4]),!mA&&zq.some(Aq=>eA.depthAt(Aq.x,Aq.y,1<<eA.SKULL)>Aq.depth)&&HA(j,yA.fur,[eq(xA,eA,yq(0,0,0,...q),1.2)])}}function pA(j,xA,eA,yA,tq){const mA=(Nq,Zq)=>{const Aq=eA.sub(Nq,Zq);return(Aq.y*eA.SE+Aq.z*eA.CE)/(JA(Aq.x,Aq.y,Aq.z)||1)},bA=mA(xA.chest,xA.pelvis),Xq=mA(xA.legFL.hip,xA.legFR.hip);mq.map((Nq,Zq)=>{const Aq=xA[Nq],dq=QA(0,Zq<2?-bA:bA)+QA(0,Zq%2?Xq:-Xq),Lq=1-eA.smooth(dq,.68,.86),nV=eA.project(Aq.paw);return nV.depth+=12,{i:Zq,q:nV,w:Lq,foot:EV=>[iq(eA.lerpV(Aq.paw,Aq.knee,vA),6.6*Lq+EV,eA),iq(Aq.paw,7.2*Lq+EV,eA),iq(Aq.foot,7*Lq+EV,eA)]}}).sort((Nq,Zq)=>Nq.q.depth-Zq.q.depth).forEach(({i:Nq,q:Zq,w:Aq,foot:dq})=>{Aq<.05||(HA(j,yA.fur,dq(1.3*Aq)),HA(j,yA.tan,dq(0)),tq([Zq],[eA.BODY,1,2,3,4].filter(Lq=>Lq!==Nq+1)))})}const mq=["legFL","legFR","legBL","legBR"];function qV(j,xA,eA,yA,tq){const mA=tq.coat,bA=DV(eA),Xq=yA.V(0,yA.SE,yA.CE),zq=yA.up(xA),Nq=511,Zq=(...nq)=>nq.reduce((kq,Hq)=>kq&~(1<<Hq),Nq),Aq=(nq,kq=.5,Hq=1)=>eq(xA,yA,nq,kq,Hq),dq=nq=>{if(nq===yA.TAIL)return xA.tail.map((G,X)=>iq(G,yA.mix(yA.DIM.tailR0,yA.DIM.tailR1,Math.pow(X/yA.DIM.tailN,.9)),yA));if(nq===yA.BODY)return[0,.25,.5,.75,1].map(G=>{const X=(1-G)*(1-G),A=2*G*(1-G),e=G*G,a=c=>yA.mix(V[c][0],V[c][1],zq);return iq(yA.spine(xA,G),(X*a("pelvis")+A*a("mid")+e*a("chest"))*.96,yA)});const kq=xA[mq[nq-1]],Hq=yA.lerpV(kq.hip,kq._front?xA.chest:xA.pelvis,.22),o=G=>kq.knee[G]*1.7-(kq.hip[G]+kq.paw[G])*.35,Q=yA.V(o("x"),o("y"),o("z")),y=aV.ANIMALS[s].body,F=kq._front?y.front[0]:yA.mix(...y.back[0],zq),J=kq._front?y.front[1]:yA.mix(...y.back[1],zq);return[0,.25,.5,.75,1].map(G=>iq(yA.bez(Hq,Q,kq.paw,G),(1-G)*(1-G)*F+2*G*(1-G)*J+G*G*y.paw,yA)).concat([iq(kq.foot,5,yA)])},Lq=(nq,kq)=>{const Hq=Zq(...kq);let o=kq.slice(),Q=[];for(const y of nq)if(o.length&&yA.depthAt(y.x,y.y,Hq)>y.depth+1)for(const F of o.slice())yA.depthAt(y.x,y.y,Zq(F))>y.depth+1&&(Q.push(F),o=o.filter(J=>J!==F));Q.length&&HA(j,mA.fur,...Q.map(dq))},nV=[yA.BODY,1,2,3,4,yA.TAIL],SV=nq=>{const kq=yA.mix(.74,1,yA.smooth(-nq,-jq,.38-jq));nq<jq&&HA(j,mA.fur,[Aq(yq(0,0,0,...q),0,kq)])},EV=()=>{if(!IA)return;const nq=xA.tail,kq=yA.DIM.tailN,Hq=yA.project(nq[kq]);if(yA.depthAt(Hq.x,Hq.y,1<<yA.TAIL)>Hq.depth+14)return;const o=[.72,.8,.88,.94,1].map(Q=>{const y=qq(kq-1,Math.floor(Q*kq));return yA.lerpV(nq[y],nq[y+1],Q*kq-y)});HA(j,mA.tan,o.map((Q,y)=>iq(Q,4.6+.4*(y+1)/5,yA))),Lq(o.map(yA.project),[yA.BODY,1,2,3,4]),o.some(Q=>{const y=yA.project(Q);return yA.depthAt(y.x,y.y,Zq(yA.SKULL))>y.depth})&&HA(j,mA.fur,[Aq(yq(0,0,0,...q),1.2)])},mV=xA.tail[yA.DIM.tailN].z*yA.CE+xA.tail[yA.DIM.tailN].y*yA.SE>xA.head.z*yA.CE+xA.head.y*yA.SE;mV||EV(),nA&&!mV&&FA(j,xA,yA,mA,Lq,!1);const AV=[1,-1].map(nq=>{const kq=YA(nq,nq>0?eA.earL:eA.earR,tq.hi,yA),Hq=xA.headAxes,o=(kq.length>>1)+1;let Q=0,y=0,F=0;for(let G=0;G<o;G++)Q+=kq[G].x/q[0],y+=kq[G].y/q[1],F+=kq[G].z/q[2];const J=yA.dot(yA.V(Hq.x.x*Q+Hq.y.x*y+Hq.z.x*F,Hq.x.y*Q+Hq.y.y*y+Hq.z.y*F,Hq.x.z*Q+Hq.y.z*y+Hq.z.z*F),Xq)/l/(JA(Q,y,F)||1);return{L:kq,f:J}}).sort((nq,kq)=>nq.f-kq.f),oV=nq=>mA.ear&&HA(j,mA.ear,nq.L.map(kq=>Aq(kq,.6))),pV=nq=>{if(!mA.ear)return;const kq=[],Hq=xA.headAxes.z;nq.L.forEach((o,Q)=>{if(Q%2===0)for(const y of[-.75,0,.75]){const F=yA.project(yA.add(yA.hp(xA,o.x,o.y,o.z),Hq,o.th*y));F.depth+=2,kq.push(F)}}),Lq(kq,nV)},Rq=yA.dot(xA.headAxes.z,Xq)/l,BV=bA>.02?vq(bA):null,kV=BV?Fq(eA,bA):0,VV=()=>{const nq=[];if(BV&&(nq.push([mA.tan,BV],[mA.mouth,oq(bA)]),kV>.02&&nq.push([mA.tongue,hq(bA,kV)])),nq.push([mA.tan,g.slice(1)],[mA.nose,[C]]),Rq<-.1){const kq=nq.pop(),Hq=nq[2]&&nq[2][0]===mA.tongue?nq.splice(2,1):[];nq.unshift(kq,...Hq)}vA&&HA(j,mA.fur,g.slice(1).map(kq=>Aq(kq,2.2)));for(const[kq,Hq]of nq)HA(j,kq,Hq.map(o=>Aq(o,kq===mA.tan?.7:.2)))},xV=()=>Lq(g.slice(1).concat(C).map(nq=>{const kq=yA.project(yA.hp(xA,nq.x,nq.y,nq.z));return kq.depth+=nq.r[2]*.6,kq}),nV),YV=()=>{WA&&Rq<.3&&HA(j,mA.fur,[Aq(yq(0,0,0,...q),0,yA.mix(.05,1,yA.smooth(-Rq,-.3,.12)))])};Rq<0&&(VV(),WA?YV():SV(Rq));for(const nq of AV)nq.f<jq&&(oV(nq),pV(nq),SV(nq.f));vA&&pA(j,xA,yA,mA,Lq),EA&&Sq(j,xA,yA,mA,Lq,nV),Rq>=0&&(VV(),YV()),xV();for(const nq of AV)nq.f>=jq&&(mA.ear===mA.tan&&HA(j,mA.fur,nq.L.map(kq=>Aq(kq,2.4))),oV(nq),pV(nq));mV&&EV(),nA&&mV&&FA(j,xA,yA,mA,Lq,!0)}function uq(j){const xA=QA(0,qq(1,(j.pelvis.y-12)/10)),eA=xA*xA*(3-2*xA),yA=(tq,mA)=>Object.assign({},tq,{y:tq.y-zA*eA,z:tq.z+mA*eA});return Object.assign({},j,{pelvis:yA(j.pelvis,-rq),chest:yA(j.chest,rq),head:yA(j.head,rq)})}function yV(j,xA){for(const mV in Iq)xA.LETTERS[mV]||(xA.LETTERS[mV]=Iq[mV]);zA&&(j=uq(j));const eA=Object.assign({},j),yA=IV(j),tq=j.tail,mA=QA(0,qq(1,(tq.lift-.2)/.5)),bA=j.root,Xq=bA.squash||1,zq=bA.pivotY||0,Nq=1/rA(Xq),Zq=(mV,AV,oV)=>(mV*Nq*VA(bA.roll)+(AV*Xq-zq)*z(bA.roll))*z(bA.pitch)-oV*Nq*VA(bA.pitch)+zq,Aq=j.pelvis,dq=j.chest,Lq=j.head,nV=aV.ANIMALS[s].headPull,SV=QA(0,8-qq(Zq(Aq.x,Aq.y,Aq.z),Zq(dq.x,dq.y,dq.z))),EV=QA(Zq(xA.mix(dq.x,Lq.x,nV),xA.mix(dq.y,Lq.y,nV),xA.mix(dq.z,Lq.z,nV))+SV,JA(yA[0]*q[0],yA[1]*q[1],yA[2]*q[2])*l)/l;return eA.earL=Object.assign({},j.earL,{g:yA,floor:EV}),eA.earR=Object.assign({},j.earR,{g:yA,floor:EV}),eA.tail=Object.assign({},tq,{curlUp:tq.curlUp+Z*mA}),eA}return{kind:"dog",head:l,mouth:!1,ears:YA,skull:XA,tonguePath(ctx,s,pose,rig){const open=DV(pose),amount=Fq(pose,open);if(amount>.02)cq(ctx,hq(open,amount).slice(1).map(p=>eq(s,rig,p,.22)))},paint:qV,pose:yV,body:V,dim:Object.assign({skull:q},t.dim),earLoose:!0,earMelt:3}}const Qq={eye:"#FFE9C6",lid:"#2B1509",pupil:"#1D0D04",mouth:"#701B27",tongue:"#F08C91",nose:"#17100D"};if(aV.addAnimal("dog",Object.assign(tA("dog",{HEAD:.88,SK:[25.2,21.3,21],BODY:{pelvis:[14.2,18.4],mid:[13.6,18.4],chest:[15.6,17.4],neck:[11.6,13.4]},SICKLE:.45,EAR:{x:18.6,y:12.6,z:-3,len:27.5,flare:.16,thick:[2.6,3.5,4.1,3.9,3],wide:[6.6,8.4,9,8.5,5.4]},UPPER:[yq(0,-6.8,11,13,8.4,9),yq(0,-7.2,20.5,10.6,7.6,8),yq(0,-7.4,27.8,8.8,6.4,6.4)],NOSE:yq(0,-3.6,32.2,4.4,3.4,3.1),CORNER:yq(0,-9.2,18,5.4,1.6,2.6),LIP:yq(0,-9.6,27,6.9,2.8,5),JAW:{hy:-8.5,hz:11,y:-2,z:14,r:7.4,lip:5.6},dim:{tailLen:36,tailR0:5.3,tailR1:3.3,eyeAz:.44,eyeEl:.24,eyeR:5.3,spinEl:1.14,spinR:7}}),{scale:1,badge:[25,55.5,.66],word:"WOOF",coats:{dog:Object.assign({},Qq,{label:"Brown dog",fur:"#93603C",rim:"#56331E",ear:"#56331E",tan:"#EFCB99",spin:[[255,255,255],[84,48,25]]})}})),aV.addAnimal("pug",Object.assign(tA("pug",{HEAD:.95,SK:[27,20.8,19.6],BODY:{pelvis:[14,19],mid:[14.8,19.4],chest:[17,18.8],neck:[13.6,15.4]},TIP:0,LOW:3,SWIRL:2,MASK:!0,EAR:{x:20,y:14.6,z:-1,len:14,flare:.45,thick:[2.4,3,3.2,3,2.4],wide:[6,7,6.6,5.4,3.2]},UPPER:[yq(0,-5.8,9,13.6,9,8.5),yq(0,-6.8,11.8,15.4,9.4,8.6),yq(0,-7,19.6,11.4,8,6.2)],NOSE:yq(0,-1.6,24.8,4.4,3,2.4),CORNER:yq(0,-9.6,13,6,1.6,2.6),LIP:yq(0,-9.8,18.8,8.4,2.6,5),JAW:{hy:-9,hz:6,y:-2,z:12.4,r:8.8,lip:6.8},dim:{tailLen:45,tailR0:5.5,tailR1:5,eyeAz:.55,eyeEl:.17,eyeR:5.8,spinEl:1.12,spinR:7}}),{scale:.95,badge:[25,55.5,.66],word:"ARF",coats:{pug:Object.assign({},Qq,{label:"Pug",fur:"#D8C2A0",rim:"#46362F",tan:"#46362F",ear:"#46362F",mouth:"#B4384A",nose:"#120C0B",spin:[[255,255,255],[128,102,68]]})}})),aV.addAnimal("dachshund",Object.assign(tA("dachshund",{HEAD:.8,SK:[22.2,19.4,21.6],BODY:{pelvis:[12,16.4],mid:[11.6,16.4],chest:[13.4,15.6],neck:[10,12]},TIP:0,LOW:10,LONG:8,MARKS:[[.34,.64,.18]],SOCKS:.2,EAR:{x:17,y:11.4,z:-4,len:31,flare:.12,thick:[2.6,3.4,4,3.8,3],wide:[6,7.6,9,9,6]},UPPER:[yq(0,-5.8,11,11,8,9),yq(0,-6.8,25,8.4,6.6,9),yq(0,-7.4,38,6.6,5.2,6)],NOSE:yq(0,-4.4,42.4,3.9,3.1,2.8),CORNER:yq(0,-8.6,21,4.4,1.6,2.6),LIP:yq(0,-9,36,5.4,2.4,5),JAW:{hy:-8,hz:12,y:-2,z:22,r:5.8,lip:4.3},dim:{tailLen:40,tailR0:4.2,tailR1:1.9,eyeAz:.44,eyeEl:.26,eyeR:4.9,spinEl:1.14,spinR:6.6}}),{scale:1,badge:[25,55.5,.66],word:"WOOF",coats:{dachshund:Object.assign({},Qq,{label:"Dachshund",lid:"#F0CB98",fur:"#2D221E",rim:"#584336",ear:"#584336",tan:"#CB8742",spin:[[255,255,255],[90,76,70]]})}})),!B)return;const{sin:wA,cos:Wq,clamp:tV,mix:fq,ss:Oq,frac:wV,bump:_q,win:iV,clone:Tq,over:gV,seq:uV,DEG:cA,TAU:lq}=B.tools,_A=B.clips,SA=(()=>{const s=B.animal;B.animal="cat";const t=[_A.idle.pose(0),_A.sit.pose(0)];return B.animal=s,t})(),ZA=SA[0],oA=SA[1],GA=(s,t,l,q)=>{s.tail.side+=q*wA(l*t),s.tail.curlSide+=q*1.1*(wA(l*t-.16)+wA(.16))},kA=(s,t,l,q)=>{s.mouth.open=QA(s.mouth.open,t*(.5+.1*wA(q*l)))},PA=(s,t,l,q=0)=>{s.earL.splay+=t,s.earR.splay+=l,s.earL.pitch+=q,s.earR.pitch+=q},Uq={legFL:0,legBR:.04,legFR:.5,legBL:.54};function pq(s,t,l,q,V,r){for(const g in Uq){const C=wV(t/l-Uq[g]),w=s[g];let L,P=0,EA=0;if(C<q)L=l*(q/2-C);else{const zA=(C-q)/(1-q);L=l*q*(Oq(0,1,zA)-.5),P=VA(OA*zA),EA=P*P}L*=r;const Z=w.x,IA=w.z;w.x=Z*z(L)+IA*VA(L),w.z=IA*z(L)-Z*VA(L),w.y+=V*r*P,w.curl=QA(w.curl,.9*r*EA)}}function Pq(s,t,l,q,V){if(t<=l||t>=q)return;const r=(t-l)/(q-l),g=Math.pow(VA(OA*r),1.2),C=wA(V*r),w=wA(V*r-.17);s.head.roll+=17*cA*g*C,s.head.yaw+=14*cA*g*C,s.chest.roll+=6*cA*g*wA(V*r-.1),s.pelvis.roll+=5*cA*g*wA(V*r-.22),PA(s,g*(.55-.5*w),g*(.55+.5*w)),s.tail.side-=.3*g*wA(V*r-.3),s.eyes.open*=1-.95*Oq(0,.2,r)*(1-Oq(.8,1,r))}const wq=gV(ZA,{pelvis:{x:0,y:11.5,z:-15,roll:0},chest:{x:0,y:12,z:6,roll:0},head:{x:3,y:21.8,z:21,yaw:20*cA,pitch:9*cA,roll:7*cA},earL:{pitch:0,splay:0},earR:{pitch:0,splay:0},legFL:{x:13,y:0,z:45,curl:0},legFR:{x:-9,y:0,z:43,curl:0},legBL:{x:21,y:0,z:-9,curl:0},legBR:{x:-20,y:0,z:-10,curl:0},tail:{lift:-8*cA,side:66*cA,curlUp:0,curlSide:62*cA},eyes:{open:0},shadow:{scale:1.05}});function Bq(s){const t=Tq(wq),l=.5-.5*Wq(s);t.root.squash=1+.035*l,t.chest.y+=1.4*l,t.pelvis.y+=l,t.head.y+=.6*(.5-.5*Wq(s-.08));const q=_q(s,.7,.03)+.7*_q(s,.77,.03);return t.earL.splay+=.25*q,t.tail.curlSide+=16*cA*q,t.fx.zzz=1,t.fx.phase=s,t}const $q=Bq(0),xq=(()=>{const s=gV(oA,{head:{pitch:3*cA}}),t=gV(ZA,{pelvis:{y:21,z:-14},chest:{y:21,z:11},head:{y:38,z:21,yaw:16*cA,pitch:17*cA},tail:{lift:34*cA,curlUp:40*cA}}),l=gV($q,{pelvis:{y:13},chest:{y:13.5,z:6},head:{x:1,y:33,z:23,yaw:12*cA,pitch:4*cA,roll:2*cA},eyes:{open:.6},fx:{zzz:0}}),q=gV($q,{root:{squash:.95},head:{y:20.5},fx:{zzz:0}});return uV([[0,ZA],[.15,s],[.19,s],[.29,t],[.6,t],[.75,l],[.81,gV(l,{head:{y:32}})],[.92,q],[1,$q]],{tail:.03,earL:.02,earR:.02,head:.015})})();function RA(s){const t=xq(s),l=Oq(.22,.68,s)*.45+tV((s-.22)/.46)*.55,q=lq*l,V=iV(s,.21,.69,.08);t.root.yaw=q,pq(t,q,lq/4,.56,8,V);const r=q/lq*4;return t.chest.y+=1.2*V*Wq(2*r),t.pelvis.y+=1.1*V*Wq(2*r-.2),t.head.y+=1.5*V*Wq(2*r-.15),t.pelvis.roll+=4*cA*V*wA(r),PA(t,.12*V*(1+Wq(2*r-.3)),.12*V*(1+Wq(2*r-.3))),PA(t,.35*_q(s,.91,.06),.35*_q(s,.91,.06)),t.tail.side+=.3*iV(s,.02,.26,.06)*wA(s*14),t.fx.zzz=Oq(.93,1,s),t.fx.phase=0,t}const rV=(()=>{const s=gV($q,{head:{y:30,z:25,yaw:10*cA,pitch:2*cA,roll:8*cA},eyes:{open:.6},fx:{zzz:0}}),t=gV(ZA,{pelvis:{y:22,z:-15},chest:{y:17,z:7},head:{y:37,z:20,pitch:4*cA},legFL:{z:24},legFR:{z:24},eyes:{open:.7}}),l=gV(ZA,{pelvis:{y:32,z:-18},chest:{y:13,z:7},head:{y:30,z:20,pitch:-8*cA},legFL:{x:11,z:38},legFR:{x:-11,z:38},legBL:{x:11,z:-18},legBR:{x:-11,z:-18},tail:{lift:70*cA},eyes:{open:0}}),q=gV(l,{pelvis:{y:33.5,z:-19},chest:{y:11.5},head:{y:28.5,pitch:-15*cA},legFL:{z:40},legFR:{z:40},mouth:{open:.75}}),V=gV(ZA,{chest:{y:30.5,z:15},head:{y:54,z:24},eyes:{open:.8}});return uV([[0,$q],[.13,s],[.2,gV(s,{head:{y:31,roll:-4*cA}})],[.34,t],[.46,l],[.59,q],[.72,V],[.92,ZA],[1,ZA]],{tail:.03,earL:.02,earR:.02})})();function lV(s){const t=rV(s);return t.fx.zzz=1-Oq(0,.09,s),t.fx.phase=0,t.legFL.y+=4*_q(s,.27,.05)+3*_q(s,.4,.05)+5*_q(s,.66,.05),t.legFR.y+=4*_q(s,.31,.05)+3*_q(s,.43,.05)+5*_q(s,.7,.05),t.eyes.open*=1-_q(s,.17,.03),Pq(t,s,.71,.9,4),t.tail.side+=.45*iV(s,.46,.7,.06)*wA(s*20)+.4*iV(s,.88,1,.05)*wA(s*20),t}function RV(s,t,l){const q=l(s,t),V=tV(t/34);return q.head.y+=3.5-2*V,q.head.pitch-=9*cA,q.head.roll+=5*cA*wA(s),q.pelvis.y+=1.2*(.5-.5*Wq(4*s)),q.earL.pitch=q.earR.pitch=.04,q.earL.splay=q.earR.splay=.08+.06*Wq(4*s-.2),q.tail.side=0,q.tail.curlSide=0,GA(q,s,8,34*cA),q.pelvis.x+=1.5*wA(8*s-.1),kA(q,1,s,8),q}function eV(s,t,l,q,V){const r=q/.36,g=Math.pow(.5-.5*Wq(r-.02),.7),C=tV(t),w=s.mouth.open,L=s.eyes.happy;s.mouth.open=0,V(s,t*(.3+.7*g),l,q),s.mouth.open=fq(w,C*(.3+.75*g)*(.7+.3*l),Oq(0,.3,C)),s.fx.meow=QA(s.fx.meow,C),s.eyes.happy=QA(L,Oq(.3,.7,C));const P=C*(.55+.45*l);return s.head.pitch-=5*cA*P*g,s.head.z+=2.5*P*g,s.chest.y+=1.5*P*g,s.pelvis.y-=P*g,s.earL.pitch=s.earR.pitch=fq((s.earL.pitch+s.earR.pitch)/2,.15,C),s.earL.splay=s.earR.splay=fq((s.earL.splay+s.earR.splay)/2,.1+.6*Math.pow(.5-.5*Wq(r-.2),.7),C),s}const MV=B.scream,M=B.stretchAt,_=()=>(aV.ANIMALS[B.animal]||{}).kind==="dog";B.scream=(s,t,l,q)=>_()?eV(s,t,l,q,MV):MV(s,t,l,q),B.stretchAt=(s,t)=>_()?n(RV(s,t,M),"stretch",s):M(s,t),B.own.dog={idle(s,t,l){const q=l(s);return GA(q,s,9,24*cA),q.head.roll+=12*cA*iV(s,.4,.8,.09),q.head.y-=iV(s,.4,.8,.09),q.pelvis.x+=.8*wA(9*s),q},walk(s,t,l){const q=l(s);GA(q,s,2,26*cA);const V=.5+.5*Wq(2*s-.55);return q.earL.pitch=q.earR.pitch=.05,PA(q,.05+.2*V,.05+.2*V),q.pelvis.roll+=2*cA*wA(2*s),q},run(s,t,l){const q=l(s),V=.5+.5*Wq(s-.72);return q.earL.pitch=q.earR.pitch=.75-.35*V,q.earL.splay=q.earR.splay=.15+.75*V,q.tail.lift+=12*cA,q.tail.curlUp+=10*cA,kA(q,1,s,1),q},sit(s,t,l){const q=l(s),V=iV(s,.05,.93,.05);return q.earR.splay=q.earR.pitch=0,q.tail.curlSide=-100*cA,q.tail.side=128*cA,q.tail.curlUp=0,GA(q,s,10,17*cA),q.chest.y+=.5*V*(.5-.5*Wq(16*s)),kA(q,V,s,16),q.head.pitch-=4*cA*V,q},loading(s,t,l){const q=l(s),V=iV(s,.1,.48,.08),r=iV(s,.56,.94,.08);return q.head.roll+=3*cA*V-17*cA*r,q.head.pitch+=7*cA,q.head.x+=1.5*V-2*r,q.head.yaw-=8*cA*r,q.earL.splay=q.earR.splay=0,PA(q,.14*(_q(s,.19,.07)+_q(s,.65,.07)),.14*(_q(s,.19,.07)+_q(s,.65,.07))),q.tail.curlSide=-100*cA,q.tail.side=128*cA,GA(q,s,5,13*cA),q},lieDown:RA,sleep:Bq,wake:lV,purr360(s,t,l){const q=l(s),V=iV(s,.05,.97,.09),r=.5+.5*Wq(12*s-.2);q.fx.purr=0,q.tail.wave=0,q.tail.curlSide=0,q.tail.lift=fq(q.tail.lift,62*cA,V),q.tail.curlUp=fq(q.tail.curlUp,45*cA,V),q.tail.side=0;const g=V*wA(12*s);return q.tail.side+=42*cA*g,q.tail.curlSide+=50*cA*V*wA(12*s-.15)+ZA.tail.curlSide*(1-V),q.pelvis.x+=2.6*g,q.pelvis.roll-=6*cA*g,q.chest.x-=1.2*g,PA(q,.1*V+.4*V*r,.1*V+.4*V*r),kA(q,iV(s,.1,.92,.07),s,9),q},spinFall(s,t,l){const q=l(s),V=iV(s,.07,.46,.06);return PA(q,.75*V,.75*V),q.earL.pitch*=1-V,q.earR.pitch*=1-V,kA(q,iV(s,.6,.87,.04),s,14),q},stretch:s=>B.stretchAt(s,0),meow:s=>B.scream(Tq(ZA),B.meowAt(s),1,s*1.1),roll(s,t,l){const q=l(s),V=Math.pow(.5+.5*z(lq*s-130*cA),1.5);return q.root.y=2*V,q.shadow.scale=1-.06*V,q.earL.pitch=q.earR.pitch=2,q.earL.splay=q.earR.splay=-.1,q}};const hA={},d={dog:{}},DA={idle:[9,.34],walk:[2,.3],run:[2,.2],sit:[10,.36],loading:[5,.26],stretch:[8,.5],purr360:[12,.6,.05,.97],wake:[20,.4,.46,1],lieDown:[14,.3,.02,.26]};function n(s,t,l){const q=d[B.animal];if(!q)return s;if(!q.curl)return q.trait&&q.trait(s,t,l)||s;const V=DA[t],r=V?V[1]*(V[2]==null?1:iV(l,V[2],V[3],.06)):0,g=V?wA(V[0]*l)*r:0,C=V?(wA(V[0]*l-.12)-(V[2]==null?wA(-.12):0))*r:0;return Object.assign(s.tail,{lift:q.curl.lift,curlUp:q.curl.up,side:q.curl.side+g,curlSide:q.curl.out+.5*C,wave:0,phase:0,ground:0}),q.trait&&q.trait(s,t,l)||s}function Y(s,t){d[s]=t;const l=B.own.dog,q=B.own[s]={};for(const V of B.names)q[V]=V==="stretch"?l.stretch:V==="meow"?r=>B.scream(q.idle(0,0,()=>Tq(ZA)),B.meowAt(r),1,r*1.1):(r,g,C)=>n(l[V]?l[V](r,g,C):C(r,g),V,r)}Y("pug",{curl:{lift:.05,up:5.5,side:0,out:.12},trait(s,t,l){if((t==="sit"||t==="loading")&&(s.tail.lift=0,s.tail.curlUp=4.4),t==="roll"&&(s.tail.lift=1.4,s.tail.curlUp=6),t==="sit"&&(s.head.roll+=17*cA*iV(l,.2,.44,.05)-15*cA*iV(l,.58,.8,.05)),t==="walk"||t==="run"){const q=wA(l-.1)*(t==="walk"?1:.5);s.pelvis.roll+=6*cA*q,s.pelvis.x+=1.6*q,s.chest.roll+=4*cA*q}}}),Y("dachshund",{trait(s,t,l){if(t==="idle"){const q=iV(l,.28,.92,.25);s.head.roll-=12*cA*q,s.head.y-=7*q,s.head.z+=2*q,s.head.pitch+=cA*q*(17+4*wA(9*l)),s.head.yaw+=14*cA*q*wA(4*l)}if(t==="roll"){for(const q of["pelvis","chest","head"])s[q].y+=10,s[q].z+=q==="pelvis"?8:-8;s.head.z-=4,s.head.pitch+=.25}}})}(typeof globalThis<"u"?globalThis:window),function(UA){"use strict";const Kq=typeof require<"u",aV=UA.CatRig||(Kq?require("./rig.js"):null),B=UA.CatClips||(Kq?require("./clips.js"):null),{sin:VA,cos:z,sqrt:rA,max:aq,min:qq,abs:QA,PI:lA,hypot:$A}=Math,JA=lA*2,OA=B.tools,{clamp:jA,mix:Gq,ss:Iq,bump:IV,win:yq,clone:DV,over:Fq,add:gq,seq:Eq,DEG:fA}=OA,eq={head:.92,skull:[24.5,20.5,21],cheek:[12,10,11],cx:15,cy:-8.5,cz:6,bodyR:18,earX:19,earY:16,earR:7.2,bz:.55,hy:.62,hz:.6,hz0:4,by:10.5,tl:-40,tlen:11.5,tr:[3,2.6]};function iq(M,_,hA){const d={x:0,y:M.SE,z:M.CE},DA=M.nrm(M.V(...hA.map(l=>M.dot(l,d)/M.dot(l,l)))),n=M.nrm(M.cross(QA(DA.y)<.9?M.V(0,1,0):M.V(1,0,0),DA)),Y=M.cross(DA,n),s=M.project(_),t=hA.map(M.project);return{q:DA,e1:n,e2:Y,at:(l,q,V)=>[s.x+t[0].x*l+t[1].x*q+t[2].x*V,s.y+t[0].y*l+t[1].y*q+t[2].y*V],depth:s.depth,rim(l){const q=z(l),V=VA(l);return this.at(n.x*q+Y.x*V,n.y*q+Y.y*V,n.z*q+Y.z*V)}}}const cq=(M,_)=>{_.forEach((hA,d)=>d?M.lineTo(hA[0],hA[1]):M.moveTo(hA[0],hA[1])),M.closePath()},HA=(M,_,hA,d,DA)=>{const n=$A(d.x-_.x,d.y-_.y),Y=Math.atan2(d.y-_.y,d.x-_.x),s=Math.acos(aq(-1,qq(1,(hA-DA)/aq(n,.001))));if(n<=QA(hA-DA)){const[t,l]=hA>DA?[_,hA]:[d,DA];M.moveTo(t.x+l,t.y),M.arc(t.x,t.y,l,0,JA);return}M.arc(_.x,_.y,hA,Y+s,Y-s+JA),M.arc(d.x,d.y,DA,Y-s,Y+s),M.closePath()},LA=(M,_,hA=28)=>cq(M,Array.from({length:hA},(d,DA)=>_.rim(DA/hA*JA)));function tA(M,_,hA,d,DA,n,Y=24){d=_.nrm(d);const s=hA.q,t=_.dot(d,s),l=rA(1-DA*DA),q=_.sub(s,_.V(d.x*t,d.y*t,d.z*t)),V=_.len(q),r=_.nrm(q,QA(d.y)<.9?_.nrm(_.V(d.z,0,-d.x)):_.V(1,0,0)),g=_.cross(d,r),C=V<1e-5?t>0?-2:2:-DA*t/(l*V);if(C>=1&&t<DA)return;const w=[],L=C>=1?0:C<=-1?lA:Math.acos(C),P=EA=>{const Z=l*z(EA),IA=l*VA(EA);return _.V(d.x*DA+r.x*Z+g.x*IA,d.y*DA+r.y*Z+g.y*IA,d.z*DA+r.z*Z+g.z*IA)};if(M.fillStyle=n,M.beginPath(),!L)LA(M,hA,40);else{const EA=aq(6,Math.ceil(Y*L/lA));for(let Z=0;Z<=EA;Z++){const IA=P(L*(2*Z/EA-1));w.push(hA.at(IA.x,IA.y,IA.z))}if(L<lA){const Z=P(L),IA=Math.atan2(_.dot(Z,hA.e2),_.dot(Z,hA.e1)),zA=Math.atan2(_.dot(d,hA.e2),_.dot(d,hA.e1))-IA,rq=Math.atan2(VA(zA),z(zA)),nA=Math.ceil(QA(rq)*6);for(let vA=1;vA<2*nA;vA++)w.push(hA.rim(IA+rq*vA/nA))}cq(M,w)}M.fill()}const Qq=(()=>{const M=l=>{const q=$A(...l);return l.map(V=>V/q)},_=(l,q)=>l[0]*q[0]+l[1]*q[1]+l[2]*q[2],d=[],DA=[[M([.62,-.5,.62]),.79],[M([-.62,-.5,.62]),.79],[M([0,-.6,1]),.82]],n=M([0,-.62,1]),Y=[1,0,0],s=[0,n[2],-n[1]],t=(l,q)=>[0,1,2].map(V=>n[V]*z(q)+(Y[V]*z(l)+s[V]*VA(l))*VA(q));for(let l=0;l<64;l++){let q=1.6;for(;q>.1&&!DA.some(([V,r])=>_(t(l/64*JA,q),V)>r);)q-=.005;d.push(q)}for(let l=0;l<5;l++){const q=d.slice();for(let V=0;V<64;V++)d[V]=(q[(V+64-1)%64]+2*q[V]+q[(V+1)%64])/4}return d.map((l,q)=>{const V=t(q/64*JA,l);return{x:V[0],y:V[1],z:V[2]}})})();function wA(M,_,hA,d){const DA=Qq,n=DA.length,Y=DA.map(g=>_.dot(g,hA.q));let s=0;for(;s<n&&Y[s]>0;)s++;if(s<n){let g=0;for(;g<n&&Y[(s+g)%n]<=0;)g++;if(g===n)return}const t=[],l=(g,C)=>{const w=Y[g]/(Y[g]-Y[C]),L=_.lerpV(DA[g],DA[C],w);return Math.atan2(_.dot(L,hA.e2),_.dot(L,hA.e1))};let q=null,V=null;const r=(g,C)=>{let w=(C-g)%JA;w<0&&(w+=JA),w>lA*1.5&&(w-=JA);const L=Math.ceil(QA(w)*6);for(let P=1;P<L;P++)t.push(hA.rim(g+w*P/L))};for(let g=0;g<n;g++){const C=(s+g)%n,w=(C+1)%n;if(Y[C]>0&&t.push(hA.at(DA[C].x,DA[C].y,DA[C].z)),Y[C]>0!=Y[w]>0){const L=l(C,w);Y[w]>0?q!=null?r(q,L):V=L:q=L,t.push(hA.rim(L))}}q!=null&&V!=null&&r(q,V),M.fillStyle=d,M.beginPath(),cq(M,t),M.fill()}const Wq=(M,_)=>({x:M.x*_,y:M.y*_,z:M.z*_}),tV=M=>{const _=(M.ham||{}).cheek||0;return{x:eq.cx+2.5*_,y:eq.cy,z:eq.cz,r:[eq.cheek[0]+3.4*_,eq.cheek[1]+2.6*_,eq.cheek[2]+2*_]}};function fq(M){const _=tV(M);return[[Object.assign({},_),Object.assign({},_,{x:-_.x})]]}const Oq=(M,_)=>{const hA=-jA(_.pitch,-.5,1.7)*.8,d=-.52-.5*jA(_.splay,-.6,1),DA=eq.earR,n=eq.earX-4,Y=eq.earY-5,s=-2,t=DA*.95*z(hA),l=DA*.95*VA(hA);return{x:M*(n-t*VA(d)),y:Y+t*z(d),z:s+l,a:hA,b:M*d,r:DA}};function wV(M,_){const hA=Oq(M,_),d=[];for(let DA=0;DA<3;DA++){const n=1-DA*.18;d.push({x:hA.x*n+M*(eq.earX-6)*(1-n),y:hA.y*n+(eq.earY-7)*(1-n),z:hA.z*n-2*(1-n),hw:hA.r,hh:hA.r,th:hA.r,a:hA.a,b:hA.b})}return d}const _q={S:[7,[[6.9,1.6],[5.4,.1],[2.6,-.1],[.5,1.7],[1.1,3.9],[3.6,5],[6.1,6.3],[6.6,8.3],[4.7,10],[2,10],[-.2,8.3]]],Q:[10.2,[[5.4,-.2],[2.3,.4],[.3,2.8],[0,6],[1.5,9],[4.4,10.2],[7.4,9],[9.1,6.2],[9,3],[7.1,.6],[4.2,-.1]],[[5.4,6.9],[9.8,10.9]]],U:[8.4,[[.1,-.2],[0,4.2],[.5,7.6],[1.9,9.6],[4.1,10.2],[6.3,9.6],[7.8,7.5],[8.2,4],[8.3,-.4]]],A:[8.8,[[-.2,10.2],[4.3,-.4],[8.9,10]],[[1.7,6.8],[7.2,6.5]]],K:[7.4,[[.4,-.3],[.2,10.2]],[[7,-.2],[.6,5.6]],[[2.5,4.2],[7.6,10.2]]]};function iV(M,_){for(const g in _q)_.LETTERS[g]||(_.LETTERS[g]=_q[g]);M=DV(M);const hA=M.pelvis,d=M.chest,DA=M.head,n=DA.x-d.x,Y=DA.y-d.y,s=DA.z-d.z,t=d.y-hA.y;hA.y=eq.by+1+.36*hA.y,d.y=hA.y-1+.62*t,hA.z*=eq.bz,d.z*=eq.bz,DA.x=d.x+.75*n,DA.y=d.y+eq.hy*Y,DA.z=d.z+eq.hz*s+eq.hz0;const l=M.legFL,q=M.legFR,V=Iq(0,34,qq(l.y,q.y))*Iq(28,38,qq(l.z,q.z));d.y+=11*V,d.z+=4*V,DA.y+=11*V,DA.z+=3*V;for(const g of[M.legBL,M.legBR])g.y>0&&(g.y*=.5);const r=M.eyes.open;return M.eyes.open=r<.42?.1*r:Gq(.042,aq(r,.6),Iq(.42,.5,r)),M.ham={cheek:jA(aq(M.tail.wave,M.spinner.alpha*(.72+.28*OA.sin(M.spinner.phase)))),nose:VA(M.tail.phase)},M.tail=Object.assign(M.tail,{lift:Gq(180,Gq(eq.tl,35,Iq(4,16,t)),jA(M.tail.ground))*fA,curlUp:.6,side:.4*jA(M.tail.side,-.6,.6),curlSide:0,wave:0,phase:0}),M}function Tq(M,_,hA,d,DA){const n=hA.headAxes,Y=[n.x,n.y,n.z].map(_.project),s=_.project(_.hp(hA,0,d.y*DA,d.z*DA)),t=Y[0].x*d.x*DA,l=Y[0].y*d.x*DA,q=[];for(let V=0;V<40;V++){const r=V/40*JA,g=z(r),C=VA(r),w=Y.map((IA,zA)=>(IA.x*g+IA.y*C)*d.r[zA]*DA),L=$A(...w)||1,P=t*g+l*C>0?1:-1;let EA=s.x+P*t,Z=s.y+P*l;Y.forEach((IA,zA)=>{EA+=IA.x*d.r[zA]*DA*w[zA]/L,Z+=IA.y*d.r[zA]*DA*w[zA]/L}),q.push([EA,Z])}cq(M,q)}function gV(M,_,hA,d,{coat:DA}){const{V:n,project:Y,smooth:s}=d,t=_.headAxes,l=d.DIM.skull,q=Y(_.head).depth,V=d.nrm(d.sub(_.chest,_.pelvis),n(0,1,0)),r=d.back(_),g=d.cross(r,V),C=d.len(d.sub(_.chest,_.pelvis))/2,w=eq.bodyR+1.5,L=d.up(_),P=iq(d,d.lerpV(_.pelvis,_.chest,.5),[Wq(g,w),Wq(r,w),Wq(V,C+w)]),EA=["legFL","legFR","legBL","legBR"].map(vA=>{const WA=_[vA],jq=Y(WA._front?d.lerpV(WA.hip,_.chest,.22):WA.knee),YA=Y(WA.paw),vq=WA.dir,hq=d.nrm(d.cross(n(0,1,0),vq),n(1,0,0)),oq=iq(d,WA.foot,[Wq(hq,5.4),Wq(d.cross(vq,hq),4.8),Wq(vq,7.2)]),XA=Y(WA.foot),Sq=WA._front?s(WA.paw.y-hA.root.y,12,26):1,FA=s(oq.depth-P.depth,-7,-1),pA=qq(FA,s(oq.depth-q,3,9)),mq=uq=>{uq>0&&Sq>0&&(M.fillStyle=DA.fur,M.beginPath(),WA._front?HA(M,jq,5*Sq*uq,YA,4.6*Sq*uq):HA(M,jq,8.2*uq,YA,5*uq),M.fill())},qV=uq=>{uq<=0||(M.fillStyle=DA.pink,M.beginPath(),cq(M,Array.from({length:20},(yV,j)=>{const xA=oq.rim(j/20*JA);return[XA.x+(xA[0]-XA.x)*uq,XA.y+(xA[1]-XA.y)*uq]})),M.fill())};return{depth:oq.depth,overBody:FA,overHead:pA,fur:mq,paw:qV}}).sort((vA,WA)=>vA.depth-WA.depth),Z=vA=>{for(const WA of EA)WA.fur(vA(WA));for(const WA of EA)WA.paw(vA(WA))},IA=tV(hA),zA=iq(d,_.head,[Wq(t.x,l[0]*1.14),Wq(t.y,l[1]*1.06),Wq(t.z,l[2]*1.05)]),rq=vA=>{vA<=0||(M.save(),M.beginPath(),d.lump(M,_,0,0,0,l[0]*vA,l[1]*vA,l[2]*vA),Tq(M,d,_,IA,vA),M.fillStyle=DA.fur,M.fill(),M.clip(),wA(M,d,zA,DA.cream),M.restore())},nA=s(q-P.depth,-8,0);Z(vA=>vA.overBody<1?1:0),nA<1&&rq(1),M.fillStyle=DA.fur,M.beginPath(),LA(M,P),M.fill(),tA(M,d,P,n(0,-1,Gq(.35,.1,L)),Gq(.56,.42,L),DA.cream),Z(vA=>vA.overHead<1?vA.overBody:0),rq(nA);for(const vA of[1,-1]){const WA=Oq(vA,vA>0?hA.earL:hA.earR),jq=z(WA.a),YA=VA(WA.a),vq=z(WA.b),hq=VA(WA.b),oq=(pA,mq,qV)=>{const uq=mq*jq-qV*YA,yV=mq*YA+qV*jq,j=pA*vq-uq*hq,xA=pA*hq+uq*vq;return n(t.x.x*j+t.y.x*xA+t.z.x*yV,t.x.y*j+t.y.y*xA+t.z.y*yV,t.x.z*j+t.y.z*xA+t.z.z*yV)},XA=iq(d,d.hp(_,WA.x,WA.y,WA.z),[oq(WA.r,0,0),oq(0,WA.r,0),oq(0,0,WA.r)]),Sq=Y((vA>0?_.earL:_.earR).tip),FA=s(Sq.depth+WA.r-d.depthAt(Sq.x,Sq.y,1<<d.EARL|1<<d.EARR|1<<d.SKULL),2,7)*s(XA.depth-q,-16,-9);FA<=0||tA(M,d,XA,n(vA*.6,.05,1),Gq(1,.72,FA),DA.pink,16)}for(const vA of EA)vA.fur(vA.overHead**4);for(const vA of EA)vA.paw(vA.overHead)}function uV(M,_,hA,d,{hi:DA,coat:n}){const Y=jA(hA.mouth.open,0,1.15),s=M.globalAlpha,t=(hA.ham||{}).nose||0,l=d.decal(_,0,-.2,.4),q=d.smooth(l(0,0).f,.05,.22);if(q<=0)return;M.globalAlpha=s*q;const V=(r,g)=>{const C=r.map(w=>l(w[0],w[1])).filter(w=>w.ok);C.length<3||(M.fillStyle=g,M.beginPath(),cq(M,C.map(w=>[w.u,w.v])),M.fill())};if(Y>.03){const r=Gq(2,6,rA(qq(1,Y))),g=10.5*Y,C=-3.2;V(Array.from({length:24},(L,P)=>{const EA=P/24*JA,Z=VA(EA);return[z(EA)*r*(Z>0?1:1-.12*Z*Z),C+Z*(Z>0?1.6:g)]}),n.mouth);const w=3.4*qq(1,Y*1.5);V([[-2.3,C+1.4],[2.3,C+1.4],[2,C-w],[-2,C-w]],"#FFFFFF")}V(Array.from({length:16},(r,g)=>{const C=g/16*JA,w=VA(C);return[z(C)*(2.7+.25*t)*(w<0?1+.45*w:1),.7*t+w*(w>0?1.5:2.1)]}),n.nose)}aV.addAnimal("hamster",{coats:{hamster:{label:"Golden hamster",fur:"#EDBB72",rim:"#D99F52",eye:"#FFF6E2",lid:"#5A3512",pupil:"#1D0D04",spin:[[255,255,255],[176,112,42]],mouth:"#7A1E2A",cream:"#FFF3DC",pink:"#F2A79B",nose:"#D9695F"}},dim:{skull:eq.skull,thigh:9,shin:8.5,upper:10,fore:10,tailN:12,tailLen:eq.tlen,tailR0:eq.tr[0],tailR1:eq.tr[1],eyeAz:.45,eyeEl:.16,eyeR:5.7,eyeW:1.5,spinEl:.92,spinR:6.6,spokeL:4.8,spokeW:3.1},head:eq.head,headPull:1,scale:.94,badge:[23,52,.68],body:{pelvis:[eq.bodyR+2,eq.bodyR+2.5],mid:[eq.bodyR+1,eq.bodyR+1],chest:[eq.bodyR-1.5,eq.bodyR-1],neck:[eq.bodyR-2,eq.bodyR-.5],front:[6.4,5.4],back:[[8,10],[6.6,8]],paw:4.5,foot:[4.2,6.4,4.8]},earMelt:3,earLoose:!0,word:"SQUEAK",mouth:!1,skull:fq,ears:wV,pose:iV,paint:gV,face:uV});const cA=(M,_,hA,d,DA)=>(M.tail.phase=1.5*yq(_,hA,d,(d-hA)*.25)*OA.sin(DA*(_-hA)/(d-hA)),M),lq=(M,_,hA)=>{if(hA)for(const d in _)for(const DA in _[d])M[d][DA]+=_[d][DA]*hA;return M},_A=(M,_)=>{const hA={};for(const d in M){hA[d]={};for(const DA in M[d])hA[d][DA]=M[d][DA]-_[d][DA]}return hA},SA=M=>{const _=B.animal;B.animal="cat";const hA=B.clips[M].pose(0);return B.animal=_,hA},ZA=M=>(gq(M,{pelvis:{y:2},chest:{y:6},head:{y:5,roll:-.05}}),Object.assign(M.legFL,{x:5.4,y:21,z:20.5,curl:.4}),Object.assign(M.legFR,{x:-5.4,y:21,z:20.5,curl:.4}),M),oA=(M,_,hA)=>{const d=cA(hA(M),M,.08,.26,5);return M>.6&&cA(d,M,.76,.96,6),d.tail.wave=.75*yq(M,.36,.72,.08)*(.85+.15*OA.cos(8*M)),d},GA=(M,_,hA)=>{const d=cA(ZA(hA(M)),M,.06,.34,9);M>.5&&cA(d,M,.62,.94,10);const DA=yq(M,.62,.94,.08)*OA.sin(5*M),n=yq(M,.08,.36,.08);return d.legFL.y+=1.5*DA,d.legFR.y-=1.5*DA,d.head.y+=1.5*n,d.head.pitch-=7*fA*n,d},kA=(M,_,hA)=>{const d=ZA(hA(M)),DA=OA.sin(4*M);return d.legFL.y+=.8*DA,d.legFR.y+=.8*DA,d.head.y+=.5*DA,cA(d,M,0,1,16)},PA=M=>(Object.assign(M.pelvis,{x:2,y:22,z:-7}),Object.assign(M.chest,{x:0,y:19,z:3}),Object.assign(M.head,{x:3,y:8,z:7,yaw:38*fA,pitch:20*fA,roll:8*fA}),Object.assign(M.legFL,{x:12,z:6,curl:0}),Object.assign(M.legFR,{x:-5,z:9,curl:0}),M.tail.ground=0,Object.assign(M.legBL,{x:11,z:2}),Object.assign(M.legBR,{x:-9,z:-6}),M),Uq=(M,_,hA)=>{const d=hA(M),DA=.5-.5*OA.cos(M);return PA(d),d.pelvis.y+=3*DA,d.chest.y+=3*DA,d.head.y+=1.2*DA,d},pq=_A(PA(SA("sleep")),SA("sleep")),Pq=_A(ZA(SA("sit")),SA("sit")),wq=(M,_,hA)=>lq(lq(hA(M),Pq,Iq(.05,.24,M)*(1-Iq(.36,.56,M))),pq,Iq(.56,.9,M)),Bq=(M,_,hA)=>lq(hA(M),pq,1-Iq(.06,.32,M)),$q=(M,_,hA)=>{const d=hA(M);return d.pelvis.x+=1.2*OA.cos(M-.31),d.pelvis.y+=1.6*OA.cos(4*M),d.chest.y+=1.6*OA.cos(4*M-.3),d.head.y-=1.5,d},xq=(M,_,hA)=>{const d=hA(M),DA=.35;for(const Y of["pelvis","chest","head"])for(const s of["y","z"])d[Y][s]=Gq({pelvis:{y:27,z:-16.5},chest:{y:26,z:15},head:{y:46,z:29}}[Y][s],d[Y][s],DA);const n=1.6*OA.cos(4*M);return d.pelvis.y+=n,d.chest.y+=n,d.head.y+=.6*n,d.earL.pitch+=.2,d.earR.pitch+=.2,d},RA=M=>Math.atan2(VA(M),z(M)),rV=(()=>{const M=SA("idle"),_=ZA(Fq(SA("sit"),{head:{x:0,z:13,yaw:0,roll:0,pitch:6*fA},legBL:{x:13,z:8},legBR:{x:-13,z:8},tail:M.tail})),hA=Fq(M,{pelvis:{y:20},chest:{y:24},head:{y:44}});return Eq([[0,M],[.06,hA],[.2,_],[.84,_],[1,M]])})(),lV=(M,_,hA)=>{const d=rV(M),DA=hA(M),n=-.9*RA(_??-lA/4),Y=yq(M,.2,.86,.08),s=6*(M-.2)/.66;d.root.yaw=n*Iq(.06,.2,M)*(1-Iq(.86,.98,M));const t=(IV(M,.13,.07)+IV(M,.92,.06))*qq(1,.35+QA(n));d.root.y=9*t,d.shadow.scale=1-.1*t;for(const l of[1,-1]){const q=l>0?d.legFL:d.legFR,V=OA.sin(s+(l>0?0:.08));q.x+=l*(7.5-1.5*V)*Y,q.y+=(10+6*V)*Y,q.z+=(8+2*V)*Y,q.curl=Gq(q.curl,.3,Y)}return d.head.pitch+=(7+6*OA.sin(s-.1))*fA*Y,d.head.roll=5*fA*Y*OA.sin(s/2),d.head.y-=1.5*Y*OA.sin(s),d.eyes.happy=DA.eyes.happy,Object.assign(d.fx,DA.fx),d},RV=Fq(SA("roll"),{root:{pivotY:20.5,pitch:0,y:0},pelvis:{y:26,z:-2},chest:{y:26,z:2},head:{y:20,z:3,pitch:20*fA},earL:{pitch:1.5,splay:0},earR:{pitch:1.5,splay:0},shadow:{scale:1},legFL:{x:7.5,y:10,z:11},legFR:{x:-7.5,y:10,z:11},legBL:{x:10,y:8,z:-3},legBR:{x:-10,y:8,z:-3}}),eV=M=>{const _=DV(RV);return _.root.pitch=JA*M,_},MV=(M,_,hA)=>{const d=hA(M),DA=Iq(.5,.57,M)*(1-Iq(.86,.91,M));d.root.pivotY=20.5*Iq(0,.05,M)*(1-Iq(.95,1,M)),d.root.y*=1-DA,d.tail.ground=1-DA;for(const n of["legFL","legFR","legBL","legBR"]){const Y=d[n];Y.y=Y.y<0?.45*Y.y:Y.y,Y.x*=1-.35*DA,Y.z*=1-.2*DA}return d};B.own.hamster={idle:oA,walk:$q,run:xq,sit:GA,loading:kA,lieDown:wq,sleep:Uq,wake:Bq,purr360:lV,roll:eV,spinFall:MV},typeof module<"u"&&(module.exports=UA.CatRig)}(typeof globalThis<"u"?globalThis:window),function(UA){"use strict";const Kq=typeof require<"u",aV=UA.CatRig||(Kq?require("./rig.js"):null),B=UA.CatClips||(Kq?require("./clips.js"):null),{sin:VA,cos:z,sqrt:rA,max:aq,min:qq,abs:QA,PI:lA,hypot:$A}=Math,JA=lA*2,OA=B.tools,{clamp:jA,mix:Gq,ss:Iq,bump:IV,win:yq,clone:DV,over:Fq,add:gq,seq:Eq,frac:fA,DEG:eq}=OA,iq={head:.84,skull:[22.5,20.5,21.5],cheek:[9,8.5,9.5],cx:12,cy:-8,cz:8,earLen:35,earW:6.6,earT:4,earX:8.5,earY:12,earZ:-3,splay:.2,fold:[0,0]};function cq(n,Y,s){const t={x:0,y:n.SE,z:n.CE},l=n.nrm(n.V(...s.map(C=>n.dot(C,t)/n.dot(C,C)))),q=n.nrm(n.cross(QA(l.y)<.9?n.V(0,1,0):n.V(1,0,0),l)),V=n.cross(l,q),r=n.project(Y),g=s.map(n.project);return{q:l,e1:q,e2:V,at:(C,w,L)=>[r.x+g[0].x*C+g[1].x*w+g[2].x*L,r.y+g[0].y*C+g[1].y*w+g[2].y*L],depth:r.depth,rim(C){const w=z(C),L=VA(C);return this.at(q.x*w+V.x*L,q.y*w+V.y*L,q.z*w+V.z*L)}}}const HA=(n,Y)=>{Y.forEach((s,t)=>t?n.lineTo(s[0],s[1]):n.moveTo(s[0],s[1])),n.closePath()},LA=(n,Y,s,t,l)=>{const q=$A(t.x-Y.x,t.y-Y.y),V=Math.atan2(t.y-Y.y,t.x-Y.x),r=Math.acos(aq(-1,qq(1,(s-l)/aq(q,.001))));if(q<=QA(s-l)){const[g,C]=s>l?[Y,s]:[t,l];n.moveTo(g.x+C,g.y),n.arc(g.x,g.y,C,0,JA);return}n.arc(Y.x,Y.y,s,V+r,V-r+JA),n.arc(t.x,t.y,l,V-r,V+r),n.closePath()},tA=(n,Y,s=28)=>HA(n,Array.from({length:s},(t,l)=>Y.rim(l/s*JA)));function Qq(n,Y,s,t,l,q,V=24){t=Y.nrm(t);const r=s.q,g=Y.dot(t,r),C=rA(1-l*l),w=Y.sub(r,Y.V(t.x*g,t.y*g,t.z*g)),L=Y.len(w),P=Y.nrm(w,QA(t.y)<.9?Y.nrm(Y.V(t.z,0,-t.x)):Y.V(1,0,0)),EA=Y.cross(t,P),Z=L<1e-5?g>0?-2:2:-l*g/(C*L);if(Z>=1&&g<l)return;const IA=[],zA=Z>=1?0:Z<=-1?lA:Math.acos(Z),rq=nA=>{const vA=C*z(nA),WA=C*VA(nA);return Y.V(t.x*l+P.x*vA+EA.x*WA,t.y*l+P.y*vA+EA.y*WA,t.z*l+P.z*vA+EA.z*WA)};if(n.fillStyle=q,n.beginPath(),!zA)tA(n,s,40);else{const nA=aq(6,Math.ceil(V*zA/lA));for(let vA=0;vA<=nA;vA++){const WA=rq(zA*(2*vA/nA-1));IA.push(s.at(WA.x,WA.y,WA.z))}if(zA<lA){const vA=rq(zA),WA=Math.atan2(Y.dot(vA,s.e2),Y.dot(vA,s.e1)),jq=Math.atan2(Y.dot(t,s.e2),Y.dot(t,s.e1))-WA,YA=Math.atan2(VA(jq),z(jq)),vq=Math.ceil(QA(YA)*6);for(let hq=1;hq<2*vq;hq++)IA.push(s.rim(WA+YA*hq/vq))}HA(n,IA)}n.fill()}const wA=(()=>{const n=C=>{const w=$A(...C);return C.map(L=>L/w)},Y=(C,w)=>C[0]*w[0]+C[1]*w[1]+C[2]*w[2],t=[],l=[[n([.3,-.52,.85]),.86],[n([-.3,-.52,.85]),.86]],q=n([0,-.55,.9]),V=[1,0,0],r=[0,q[2],-q[1]],g=(C,w)=>[0,1,2].map(L=>q[L]*z(w)+(V[L]*z(C)+r[L]*VA(C))*VA(w));for(let C=0;C<64;C++){let w=1.6;for(;w>.1&&!l.some(([L,P])=>Y(g(C/64*JA,w),L)>P);)w-=.005;t.push(w)}for(let C=0;C<6;C++){const w=t.slice();for(let L=0;L<64;L++)t[L]=(w[(L+64-1)%64]+2*w[L]+w[(L+1)%64])/4}return t.map((C,w)=>{const L=g(w/64*JA,C);return{x:L[0],y:L[1],z:L[2]}})})();function Wq(n,Y,s,t){const l=wA,q=l.length,V=l.map(EA=>Y.dot(EA,s.q));let r=0;for(;r<q&&V[r]>0;)r++;if(r<q){let EA=0;for(;EA<q&&V[(r+EA)%q]<=0;)EA++;if(EA===q)return}const g=[],C=(EA,Z)=>{const IA=V[EA]/(V[EA]-V[Z]),zA=Y.lerpV(l[EA],l[Z],IA);return Math.atan2(Y.dot(zA,s.e2),Y.dot(zA,s.e1))};let w=null,L=null;const P=(EA,Z)=>{let IA=(Z-EA)%JA;IA<0&&(IA+=JA),IA>lA*1.5&&(IA-=JA);const zA=Math.ceil(QA(IA)*6);for(let rq=1;rq<zA;rq++)g.push(s.rim(EA+IA*rq/zA))};for(let EA=0;EA<q;EA++){const Z=(r+EA)%q,IA=(Z+1)%q;if(V[Z]>0&&g.push(s.at(l[Z].x,l[Z].y,l[Z].z)),V[Z]>0!=V[IA]>0){const zA=C(Z,IA);V[IA]>0?w!=null?P(w,zA):L=zA:w=zA,g.push(s.rim(zA))}}w!=null&&L!=null&&P(w,L),n.fillStyle=t,n.beginPath(),HA(n,g),n.fill()}const tV=(n,Y)=>({x:n.x*Y,y:n.y*Y,z:n.z*Y}),fq={x:iq.cx,y:iq.cy,z:iq.cz,r:iq.cheek},Oq=()=>[[Object.assign({},fq),Object.assign({},fq,{x:-fq.x})]],wV=n=>.62+.38*Math.sin(Math.min(1,n/.62)*lA/2)-.5*Math.pow(jA((n-.62)/.38),2);function _q(n,Y,s,t){const l=[],q={x:n*iq.earX,y:iq.earY,z:iq.earZ},V=iq.earLen/t,r=iq.fold[n>0?0:1];for(let g=0;g<=t;g++){const C=g/t,w=-(jA(Y.pitch,-.6,2.4)*Gq(.8,1.06,C)+(.12+s)*C*C),L=-(iq.splay+jA(Y.splay,-.7,2.2)-.16*C+r*Iq(.3,.62,C))*n,P=wV(C);l.push({x:q.x,y:q.y,z:q.z,a:w,b:L,hw:iq.earW*P,hh:2.6+.6*P,th:iq.earT*P}),q.x+=-Math.sin(L)*z(w)*V,q.y+=z(L)*z(w)*V,q.z+=VA(w)*V}return l}let iV=0;const Tq=(n,Y,s)=>_q(n,Y,iV,s?12:7).reverse(),gV={T:[8,[[-.2,.3],[8.3,-.1]],[[4.2,.2],[3.9,10.3]]],H:[8.2,[[.3,-.3],[.1,10.2]],[[8,-.2],[8.1,10]],[[.2,5.2],[8,4.8]]],U:[8.4,[[.1,-.2],[0,4.2],[.5,7.6],[1.9,9.6],[4.1,10.2],[6.3,9.6],[7.8,7.5],[8.2,4],[8.3,-.4]]],M:[10.6,[[.2,10.3],[.9,.1],[4.7,6.6],[8.5,-.3],[9.5,10]]],P:[7,[[.4,10.3],[.2,0]],[[.1,.2],[4.4,-.1],[6.6,1.2],[6.8,3.4],[5.2,5.2],[.4,5.8]]]};function uV(n,Y){for(const Z in gV)Y.LETTERS[Z]||(Y.LETTERS[Z]=gV[Z]);n=DV(n);const s=n.pelvis,t=n.chest,l=n.head,q=l.x-t.x,V=l.y-t.y,r=l.z-t.z,g=t.y-s.y;s.y=3.5+.74*s.y,t.y=s.y-2+.86*g,s.z*=.72,t.z*=.74,l.x=t.x+.85*q,l.y=t.y+.76*V,l.z=t.z+.66*r+2.5;const C=n.legFL,w=n.legFR,L=Iq(8,34,qq(C.y,w.y))*Iq(28,38,qq(C.z,w.z));t.y+=7*L,t.z+=5*L,l.y+=7*L,l.z+=4*L;const P=n.eyes.open;n.eyes.open=P<.42?.1*P:Gq(.042,aq(P,.6),Iq(.42,.5,P)),n.rab={tip:jA(n.tail.wave,-1.6,2.2),nose:VA(n.tail.phase)};const EA=jA(Math.atan2(t.y-s.y,aq(4,$A(t.x-s.x,t.z-s.z))),-.6,.5)*(1-Iq(8,18,g));return Object.assign(n.tail,{lift:Gq(180,Gq(-42-22*EA,12,Iq(8,18,g)),jA(n.tail.ground))*eq,curlUp:0,side:0,curlSide:0,wave:0,phase:0,ground:0}),n}const cA=(n,Y,s)=>["legBL","legBR"].map(t=>{const l=n[t];return[{p:s.add(l.foot,l.dir,-1),r:4.4},{p:s.add(l.foot,l.dir,7),r:3.9}]});function lq(n,Y,s,t,l){const q=s.headAxes,V=[q.x,q.y,q.z].map(Y.project),r=Y.project(Y.hp(s,0,t.y*l,t.z*l)),g=V[0].x*t.x*l,C=V[0].y*t.x*l,w=[];for(let L=0;L<40;L++){const P=L/40*JA,EA=z(P),Z=VA(P),IA=V.map((WA,jq)=>(WA.x*EA+WA.y*Z)*t.r[jq]*l),zA=$A(...IA)||1,rq=g*EA+C*Z>0?1:-1;let nA=r.x+rq*g,vA=r.y+rq*C;V.forEach((WA,jq)=>{nA+=WA.x*t.r[jq]*l*IA[jq]/zA,vA+=WA.y*t.r[jq]*l*IA[jq]/zA}),w.push([nA,vA])}w.reduce((L,P,EA)=>{const Z=w[(EA+1)%w.length];return L+P[0]*Z[1]-Z[0]*P[1]},0)<0&&w.reverse(),HA(n,w)}function _A(n,Y,s,t,{hi:l,coat:q}){const{V,project:r,smooth:g}=t,C=Y.headAxes,w=t.DIM.skull,L=r(Y.head).depth,P=t.up(Y),EA=t.nrm(t.sub(Y.chest,Y.pelvis),V(0,1,0)),Z=t.back(Y),IA=t.cross(Z,EA),zA=t.len(t.sub(Y.chest,Y.pelvis))/2,rq=17.5,nA=cq(t,t.lerpV(Y.pelvis,Y.chest,.55),[tV(IA,rq),tV(Z,rq),tV(EA,zA+rq)]),vA=1-g(s.rab.tip,.75,1.15),WA=vA*aq(g(P,.5,.9),g(t.dot(nA.q,V(0,-1,.35)),.3,.6));WA>0&&Qq(n,t,nA,V(0,-1,.35),Gq(1,.5,WA),q.light);const jq=["legFL","legFR","legBL","legBR"].map(hq=>{const oq=Y[hq],XA=r(oq._front?t.lerpV(oq.hip,Y.chest,.22):oq.knee),Sq=r(oq.paw),FA=r(oq.foot),pA=oq._front?aq(g(oq.paw.y-s.root.y,12,24),1-g(P,.35,.55)):1,mq=vA*pA*g(FA.depth-nA.depth,-16,-8);return{over:mq,top:qq(mq,g(FA.depth-L,6,12)),draw(qV){qV<=0||(n.fillStyle=q.fur,n.beginPath(),oq._front?LA(n,XA,5.2*qV,Sq,4.8*qV):LA(n,XA,9.5*qV,Sq,5*qV),n.fill(),n.beginPath(),LA(n,Sq,4.8*qV,FA,5*qV),n.fill())}}});for(const hq of jq)hq.draw(hq.over);const YA=g(L-nA.depth,-8,0);if(YA>0){const hq=cq(t,Y.head,[tV(C.x,w[0]*1.08),tV(C.y,w[1]*1.06),tV(C.z,w[2]*1.05)]);n.save(),n.beginPath(),t.lump(n,Y,0,0,0,w[0]*YA,w[1]*YA,w[2]*YA),lq(n,t,Y,fq,YA),n.fillStyle=q.fur,n.fill(),n.clip(),Wq(n,t,hq,q.light),n.restore()}const vq=[1,-1].map(hq=>{const oq=hq>0?s.earL:s.earR,XA=_q(hq,oq,s.rab.tip,12),Sq=[],FA=[];let pA=0;return XA.forEach((mq,qV)=>{const uq=z(mq.a),yV=VA(mq.a),j=z(mq.b),xA=VA(mq.b),eA=t.hp(Y,mq.x,mq.y,mq.z),yA=(Nq,Zq,Aq)=>V(C.x.x*Nq+C.y.x*Zq+C.z.x*Aq,C.x.y*Nq+C.y.y*Zq+C.z.y*Aq,C.x.z*Nq+C.y.z*Zq+C.z.z*Aq),tq=yA(j,xA,0),mA=yA(xA*yV,-j*yV,uq),bA=.5*hq,Xq=t.nrm(t.add(tV(mA,z(bA)),tq,VA(bA))),zq=Xq.y*t.SE+Xq.z*t.CE;if(FA.push([r(eA),mq.hw*iq.head]),qV>1&&qV<12){const Nq=Math.sin(lA*jA((qV-1)/11.4))**.7*.56*g(zq,.02,.4);pA=aq(pA,Nq);const Zq=t.add(t.add(eA,mA,mq.th*z(bA)),tq,mq.hw*VA(bA)*.7),Aq=tV(tq,z(bA)),dq=tV(mA,-VA(bA)),Lq=t.add(Aq,dq);Sq.push([r(t.add(Zq,Lq,mq.hw*Nq)),r(t.add(Zq,Lq,-mq.hw*Nq))])}}),{depth:FA[8][0].depth,P:Sq,F:FA,face:pA}}).sort((hq,oq)=>hq.depth-oq.depth);vq.forEach((hq,oq)=>{if(oq&&vq[0].face>=.05){const FA=pA=>hq.F[pA][1]*g(hq.F[pA][0].depth-L,-12,-4);n.fillStyle=q.fur;for(let pA=3;pA<12;pA++)FA(pA)>0&&FA(pA+1)>0&&(n.beginPath(),LA(n,hq.F[pA][0],FA(pA),hq.F[pA+1][0],FA(pA+1)),n.fill())}if(hq.face<.05)return;const XA=hq.P.map(FA=>FA[0]).concat(hq.P.map(FA=>FA[1]).reverse()),Sq=XA.length;n.fillStyle=q.pink,n.beginPath(),n.moveTo((XA[Sq-1].x+XA[0].x)/2,(XA[Sq-1].y+XA[0].y)/2),XA.forEach((FA,pA)=>{const mq=XA[(pA+1)%Sq];n.quadraticCurveTo(FA.x,FA.y,(FA.x+mq.x)/2,(FA.y+mq.y)/2)}),n.closePath(),n.fill()});for(const hq of jq)hq.draw(hq.top);{const hq=Y.tail[Y.tail.length-1],oq=r(hq),XA=g(oq.depth+11-t.depthAt(oq.x,oq.y,1<<t.TAIL),0,5)*g(oq.depth-r(Y.pelvis).depth,-17.5,-14);XA>0&&(n.fillStyle=q.light,n.beginPath(),n.arc(oq.x,oq.y,5*XA,0,JA),n.fill())}}function SA(n,Y,s,t,{coat:l}){const q=s.rab.nose,V=t.decal(Y,0,-.17,.4),r=t.smooth(V(0,0).f,.05,.22);if(r<=0)return;n.globalAlpha*=r;const g=Array.from({length:16},(C,w)=>{const L=w/16*JA,P=VA(L);return V(z(L)*(2.8+.3*q)*(P<0?1+.6*P:1),.6*q+P*(P>0?1.4:2.3))}).filter(C=>C.ok);g.length>2&&(n.fillStyle=l.nose,n.beginPath(),HA(n,g.map(C=>[C.u,C.v])),n.fill())}aV.addAnimal("rabbit",{kind:"rabbit",bubble:18,coats:{rabbit:{label:"Grey rabbit",fur:"#98A2AF",rim:"#78828F",eye:"#FFFFFF",lid:"#2E343C",pupil:"#14171B",spin:[[255,255,255],[92,101,112]],mouth:"#7A1E2A",light:"#EDEFF2",pink:"#F0A9AC",nose:"#E07C86"}},dim:{skull:iq.skull,thigh:11,shin:10,upper:10.5,fore:10.5,tailN:12,tailLen:13,tailR0:5.6,tailR1:6,eyeAz:.52,eyeEl:.12,eyeR:5.5,eyeW:1.5,spinEl:.86,spinR:6.4,spokeL:4.7,spokeW:3},head:iq.head,headPull:1,scale:1,badge:[24,54,.6],body:{pelvis:[18.5,19.5],mid:[19.5,18],chest:[13.8,14.5],neck:[11.5,13],front:[6.6,5.4],back:[[10.5,13],[8.5,10.5]],paw:4.6,foot:[4.3,6.8,4.9]},earMelt:3,earLoose:!0,word:"THUMP",mouth:!1,skull:n=>(iV=n.rab?n.rab.tip:0,Oq()),ears:Tq,lumps:cA,pose:uV,paint:_A,face:SA});const ZA=OA.sin,oA=OA.cos,GA=(n,Y,s)=>{if(s)for(const t in Y)for(const l in Y[t])n[t][l]+=Y[t][l]*s;return n},kA=(n,Y)=>{const s={};for(const t in n){s[t]={};for(const l in n[t])s[t][l]=n[t][l]-Y[t][l]}return s},PA=n=>{const Y=B.animal;B.animal="cat";const s=B.clips[n].pose(0);return B.animal=Y,s},Uq={},pq=(n,Y,s=0)=>(n.earL.pitch+=Y,n.earR.pitch+=Y,n.earL.splay+=s,n.earR.splay+=s,n),Pq=(n,Y,s)=>(n.tail.wave=0,n.tail.phase=JA*s*Y,n);Uq.idle=(n,Y,s)=>{const t=Pq(s(n),n,14),l=yq(n,.66,.92,.06);return t.earR.splay+=.3*l,t.earR.pitch+=.2*l,pq(t,.04*(1-oA(n))),t};const wq=B.strideLength.walk,Bq={legBL:[0,.44],legBR:[.02,.44],legFL:[.52,.4],legFR:[.6,.4]};function $q(n,Y,s){n=fA(n);const t=wq*Y/2;if(n<Y)return{z:t-wq*n,y:0,curl:0};const l=1-Y,q=(n-Y)/l,V=-wq*l,r=q*q,g=r*q;return{z:(2*g-3*r+1)*-t+(g-2*r+q)*V+(3*r-2*g)*t+(g-r)*V,y:s*Math.pow(VA(lA*Math.pow(q,.85)),1.25),curl:Math.pow(VA(lA*Math.pow(q,.7)),2)}}Uq.walk=(n,Y,s)=>{const t=Pq(s(n),n,2),l=PA("idle");for(const V in Bq){const r=$q(n-Bq[V][0],Bq[V][1],V[3]==="F"?9:10),g=t[V];g.x=(V[4]==="L"?1:-1)*8.6,g.z=(V[3]==="F"?17:-17)+r.z,g.y=r.y,g.curl=.6*r.curl}const q=oA(n-.46);return Object.assign(t.pelvis,{x:0,y:27.5+5.5*oA(n-.72),z:-15.5-3*q,roll:0}),Object.assign(t.chest,{x:0,y:28.5+5*oA(n-.28),z:13.5+3*q,roll:0}),Object.assign(t.head,{x:0,y:53+5.5*oA(n-.33),z:24+3*q,yaw:0,roll:0,pitch:3*eq-7*eq*oA(n-.24)}),pq(t,.3+.26*oA(n-.4)-t.earL.pitch),t.earL.splay=t.earR.splay=-.16,t.tail.wave=.15+.4*oA(n-.52),t.shadow.scale=1-.05*(.5+.5*q),t},Uq.run=(n,Y,s)=>{const t=Pq(s(n),n,2),l=oA(n-.36),q=.5+.5*oA(2*n-.74);return t.pelvis.y=25+5*q+6*oA(n-.74),t.chest.y=26+5*q+6*oA(n-.22),t.pelvis.z=-16-5*l,t.chest.z=14+6*l,t.head.y=47+5*q+6*oA(n-.27),t.head.z=27+5*l,t.head.pitch=5*eq-9*eq*oA(n-.2),t.earL.pitch=t.earR.pitch=.95+.25*oA(n-.36),t.earL.splay=t.earR.splay=.02,t.tail.wave=.25+.35*oA(n-.5),t};const xq=n=>gq(n,{pelvis:{y:1},chest:{y:1},head:{y:1,roll:-.06}});Uq.sit=(n,Y,s)=>{const t=Pq(xq(s(n)),n,14),l=yq(n,.14,.36,.05),q=yq(n,.58,.86,.05);return t.earL.splay+=.45*l,t.earL.pitch+=.25*l,t.earR.splay+=.45*q,t.earR.pitch+=.3*q,t.head.yaw+=5*eq*(l-q),t},Uq.loading=(n,Y,s)=>{const t=Pq(xq(s(n)),n,12);for(const l of[1,-1]){const q=l>0?t.earL:t.earR,V=2*n+(l>0?0:.5);q.pitch+=.38-.38*oA(V),q.splay+=.1-.1*oA(V-.08)}return t.tail.wave=0,t};const RA=n=>(Object.assign(n.pelvis,{x:1,y:20,z:-11}),Object.assign(n.chest,{x:0,y:14.5,z:7}),Object.assign(n.head,{x:1,y:26,z:17,yaw:14*eq,pitch:7*eq,roll:4*eq}),Object.assign(n.legFL,{x:7,z:14,curl:.4}),Object.assign(n.legFR,{x:-6,z:15,curl:.4}),Object.assign(n.legBL,{x:11,z:-1,curl:0}),Object.assign(n.legBR,{x:-11,z:-1,curl:0}),Object.assign(n.earL,{pitch:1.42,splay:-.1}),Object.assign(n.earR,{pitch:1.42,splay:-.1}),n.tail.wave=.45,n.tail.phase=0,n);Uq.sleep=(n,Y,s)=>{const t=s(n),l=.5-.5*oA(n),q=IV(n,.72,.03)+.6*IV(n,.79,.03);return RA(t),t.pelvis.y+=2*l,t.chest.y+=2*l,t.head.y+=1.6*(.5-.5*oA(n-.08)),t.earL.pitch-=.25*q,t};const rV=kA(Uq.sleep(0,0,()=>PA("sleep")),PA("sleep")),lV=kA(xq(PA("sit")),PA("sit"));Uq.lieDown=(n,Y,s)=>{const t=GA(GA(s(n),lV,Iq(.05,.24,n)*(1-Iq(.36,.56,n))),rV,Iq(.5,.88,n));return t.tail.phase=JA*6*qq(1,n/.8),t.tail.wave=.45*Iq(.5,.88,n),t},Uq.wake=(n,Y,s)=>{const t=GA(s(n),rV,1-Iq(.04,.3,n));return t.tail.phase=JA*9*n,t.tail.wave=.45*(1-Iq(.04,.3,n))+.3*yq(n,.4,.68,.1),pq(t,.6*yq(n,.4,.68,.1)),t};const RV=(n,Y,s)=>{const t=s(n,Y);t.tail.wave=0,t.tail.phase=JA*2*n;const l=.35*IV(n,.3,.14)-.3*IV(n,.47,.1);return pq(t,l),t.tail.wave=.9*l,t};Uq.pawLeft=Uq.pawRight=Uq.pawBoth=RV;const eV=(()=>{const n=PA("idle"),Y=Fq(n,{pelvis:{y:19},chest:{y:20},head:{y:41,pitch:5*eq}}),s=Fq(n,{pelvis:{y:31,z:-19},chest:{y:33,z:17},head:{y:58,z:26,pitch:-10*eq},legFL:{y:7,z:24,curl:.5},legFR:{y:7,z:24,curl:.5},legBL:{y:3,z:-27},legBR:{y:3,z:-27}}),t=Fq(xq(PA("sit")),{head:{x:0,yaw:.1,roll:0},legBL:{x:11,z:-10},legBR:{x:-11,z:-10},legFL:{x:8.6,z:17},legFR:{x:-8.6,z:17},pelvis:{y:17,z:-11}});return Eq([[0,n],[.09,Y],[.2,s],[.36,Y],[.42,Y],[.53,s],[.69,Y],[.77,t],[.88,t],[1,n]])})();Uq.purr360=(n,Y,s)=>{const t=eV(n),l=s(n),q=s(n).fx;let V=0,r=0,g=0;for(const w of[.12,.45]){const L=jA((n-w)/.23);V+=4*L*(1-L),r+=lA*Iq(0,1,L),g+=(w<.3?1:-1)*VA(JA*L)*(L>0&&L<1?1:0)*VA(lA*L)}t.root.yaw=r,t.root.y=27*V,t.shadow.scale=1-.3*V,t.shadow.alpha=1-.45*V,t.pelvis.roll=.5*g,t.chest.roll=-.3*g,t.root.roll=.26*g,t.head.roll+=.35*g,t.legBL.x+=7*g,t.legBR.x+=7*g;const C=w=>{let L=0;for(const P of[.12,.45])L+=.55*IV(w,P+.05,.07)-.35*IV(w,P+.18,.07)+.45*IV(w,P+.27,.05);return L};return pq(t,C(n)+.12*yq(n,.74,.95,.06),.25*V),t.tail.wave=1.2*C(n-.02)*yq(n,.02,.98,.04),t.tail.phase=JA*8*n,t.eyes.happy=l.eyes.happy,Object.assign(t.fx,q),t},Uq.spinFall=(n,Y,s)=>{const t=s(n),l=Iq(.5,.57,n)*(1-Iq(.86,.91,n)),q=yq(n,.07,.46,.08),V=.3*ZA((n-.64)/.115)*yq(n,.62,.86,.05);t.root.pivotY=20*Iq(0,.05,n)*(1-Iq(.95,1,n)),t.root.y*=1-l;for(const r of["legFL","legFR","legBL","legBR"]){const g=t[r];g.y=g.y<0?.6*g.y:g.y,g.x*=1-.3*l,g.z*=1-.15*l}return pq(t,.35*q+.5*l+V,1*q+.25*l),t.tail.wave=.2*q+V,t.tail.phase=0,t.tail.ground=1,t};const MV=Fq(PA("roll"),{root:{pivotY:21,pitch:0,y:0},pelvis:{y:23.5,z:-4},chest:{y:25.5,z:3},head:{y:24,z:5,pitch:22*eq},earL:{pitch:1.95,splay:-.05},earR:{pitch:1.95,splay:-.05},shadow:{scale:1},tail:{wave:1.3,phase:0,ground:0},legFL:{x:7,y:9,z:10},legFR:{x:-7,y:9,z:10},legBL:{x:9,y:8,z:0},legBR:{x:-9,y:8,z:0}});Uq.roll=n=>{const Y=DV(MV);return Y.root.pitch=JA*n,Y};const M=n=>{let Y=0,s=0;const t=Math.round((n-.12)/.36);for(let l=aq(0,t-1);l<=t+1;l++){if(l%3===2)continue;const q=n-.12-.36*l;q>-.12&&q<0&&(Y+=q<-.05?Iq(-.12,-.05,q):1-((q+.05)/.05)**2),q>=0&&q<.24&&(s+=Iq(0,.03,q)*(1-q/.24)**2*z(q*26))}return[Y,s]};function _(n,Y,s,t){const l=jA(Y),q=Iq(0,.1,Y)*(.6+.4*s),[V,r]=M(t);n.pelvis.y+=(-2.5*l+7*V-3.5*r)*q,n.pelvis.roll+=.14*V*q,n.chest.y+=(2.5*l-1.6*r)*q,n.head.y+=(3.5*l-2.4*r)*q,n.head.pitch-=5*eq*l*q,n.legBL.y+=22*V*q,n.legBL.z-=5*V*q,n.legBL.x+=3*V*q;for(const g of[n.earL,n.earR])g.pitch=Gq(g.pitch,.02+.16*r*s,l),g.splay=Gq(g.splay,-.06+.05*r,l);return n.tail.wave=Gq(n.tail.wave,.35*r*s,l),n.eyes.open=aq(n.eyes.open,Gq(n.eyes.open,1.12,l)),n.fx.meow=aq(n.fx.meow,l),n.fx.loud=s,n.fx.boil=Math.floor(t*7)%3,n}const hA=B.scream;B.scream=(n,Y,s,t)=>B.animal==="rabbit"?_(n,Y,s,t):hA(n,Y,s,t);const d=PA("idle");Uq.meow=n=>{const Y=_(DV(d),B.meowAt(n),1,n*1.1);return Y.tail.phase=JA*3*n,Y};const DA=B.stretchAt;B.stretchAt=(n,Y)=>{const s=DA(n,Y);return B.animal!=="rabbit"||(s.pelvis.y-=3-2.4*jA(Y/32),pq(s,1.05-.4*jA(Y/34)+.05*ZA(n)),s.tail.wave=.15,s.tail.phase=JA*10*n),s},Uq.stretch=n=>B.stretchAt(n,0),B.own.rabbit=Uq,typeof module<"u"&&(module.exports=UA.CatRig)}(typeof globalThis<"u"?globalThis:window),function(UA){"use strict";const Kq=typeof require<"u"?require:null,aV=UA.CatPose||Kq("./pose.js"),B=()=>UA.CatClips||Kq("./clips.js"),VA=()=>UA.CatClips||Kq("./clips.js"),{sin:z,cos:rA,sqrt:aq,abs:qq,min:QA,max:lA,exp:$A,PI:JA,hypot:OA,atan2:jA,sign:Gq,floor:Iq}=Math,IV=()=>{let lq=UA.CatRig;if(!lq&&Kq)try{lq=Kq("./rig.js")}catch{}return lq&&lq.ELEVATION||22*JA/180},yq=JA*2,DV=z(IV()),Fq=Math.pow(DV,.62),gq=(lq,_A,SA)=>lq<_A?_A:lq>SA?SA:lq,Eq=(lq,_A,SA)=>(SA=gq((SA-lq)/(_A-lq),0,1),SA*SA*(3-2*SA)),fA=(lq,_A,SA)=>lq+(_A-lq)*SA,eq=lq=>lq-Iq(lq),iq=aV.wrap,cq=(lq,_A)=>_A*Math.tanh(lq/_A),HA=-JA/4,LA={left:"pawLeft",right:"pawRight",both:"pawBoth"},tA={left:["legFL"],right:["legFR"],both:["legFL","legFR"]},Qq=["legFL","legFR","legBL","legBR"],wA={tow:.026,towMax:34,back:200,backLag:.06,lead:[.045,.115],look:.12,turn:21,turnMax:17,dash:.3,jumpPx:150,walkOn:20,walkOff:9,runOn:185,runOff:130,walkRate:3.5,runRate:4.6,stretch:[1.32,1.8],ease:{walk:2.4,run:2.9},stepAt:9,stepMax:17,settleAt:2.2,sitAfter:1,sleepAfter:2.2,faceAfter:.5,wakePx:5,runWakePx:26,fastWake:.26,hard:{strokes:4,within:1,len:55,speed:1100,each:420,even:.25},soft:{strokes:3,min:.45,within:2.6,lenMin:7,lenMax:200,durMin:.06,dur:.36,speedMin:40,speed:1100,even:.3,grow:1.5},straight:1.27,cooldown:1.2,quiet:.35,roll:{rate:[1.15,3],px:[250,4500],quiet:.16,finish:3.3,up:.9,demo:1.6},touchLift:44,tapMs:260,longPressMs:480,slop:10};class Wq{constructor(){this.reset()}reset(){this.S=[],this.L=null,this.k=null}add(_A,SA,ZA){const oA=this.L;if(!oA)return this.L={x:_A,y:SA,t:ZA},this.k={px:_A,py:SA,pt:ZA,ex:_A,ey:SA,et:ZA,path:0,pathE:0},!1;const GA=OA(_A-oA.x,SA-oA.y),kA=this.k;if(GA<2.5)return OA(kA.ex-kA.px,kA.ey-kA.py)<4&&(kA.pt=ZA),!1;this.L={x:_A,y:SA,t:ZA},kA.path+=GA;const PA=kA.ex-kA.px,Uq=kA.ey-kA.py,pq=OA(PA,Uq);if(pq<4)return kA.ex=_A,kA.ey=SA,kA.et=ZA,kA.pathE=kA.path,!1;const Pq=((_A-kA.ex)*PA+(SA-kA.ey)*Uq)/pq;return Pq>=0?(kA.ex=_A,kA.ey=SA,kA.et=ZA,kA.pathE=kA.path,!1):-Pq<lA(5,.1*pq)?!1:(this.S.push({len:pq,dur:lA(.004,(kA.et-kA.pt)/1e3),path:kA.pathE,ux:PA/pq,uy:Uq/pq,t0:kA.pt,t:kA.et,mx:(kA.ex+kA.px)/2,my:(kA.ey+kA.py)/2}),this.S.length>24&&this.S.shift(),this.k={px:kA.ex,py:kA.ey,pt:kA.et,ex:_A,ey:SA,et:ZA,path:OA(_A-kA.ex,SA-kA.ey),pathE:OA(_A-kA.ex,SA-kA.ey)},!0)}chain(_A,SA){const ZA=[];for(let oA=this.S.length-1;oA>=0;oA--){const GA=this.S[oA],kA=ZA[ZA.length-1];if(GA.len<_A||GA.dur>SA||GA.path/GA.len>wA.straight+(GA.len<32?4.5:1.5)/GA.len||kA&&(GA.ux*kA.ux+GA.uy*kA.uy>-.78||kA.t0-GA.t>60))break;ZA.push(GA)}return ZA}read(_A){const SA=wA.hard,ZA=wA.soft,oA=this.chain(ZA.lenMin,.6),GA=this.k,kA=oA.length&&_A-oA[0].t<420?oA:[],PA={kind:null,n:kA.length,x:0,y:0,len:0};if(!kA.length)return PA;const Uq=kA.slice(0,2);for(const Bq of Uq)PA.x+=Bq.mx/Uq.length,PA.y+=Bq.my/Uq.length,PA.len=lA(PA.len,Bq.len);const pq=(Bq,$q)=>Bq.reduce((xq,RA)=>xq+$q(RA),0),Pq=Bq=>QA(...Bq.map($q=>$q.len))/lA(...Bq.map($q=>$q.len));if(kA.length>=SA.strokes){const Bq=kA.slice(0,SA.strokes),$q=pq(Bq,RA=>RA.len),xq=pq(Bq,RA=>RA.dur);if(xq<=SA.within&&$q/Bq.length>=SA.len&&$q/xq>=SA.speed&&Bq.every(RA=>RA.len/RA.dur>=SA.each)&&Pq(Bq)>=SA.even)return PA.kind="hard",PA}const wq=kA.filter(Bq=>_A-Bq.t0<ZA.within*1e3&&Bq.len<=ZA.lenMax&&Bq.dur>=ZA.durMin);if(wq.length>=ZA.strokes&&wq.length===kA.slice(0,wq.length).length&&wq[wq.length-1]===kA[wq.length-1]){const Bq=pq(wq,M=>M.len),$q=pq(wq,M=>M.dur),xq=wq.length,RA=M=>pq(M,_=>_.len)/pq(M,_=>_.dur),rV=wq.slice(0,ZA.strokes),lV=OA(rV[0].mx-rV[rV.length-1].mx,rV[0].my-rV[rV.length-1].my),RV=lA(.03,(GA.et-GA.pt)/1e3),eV=OA(GA.ex-GA.px,GA.ey-GA.py),MV=RA(wq.slice(0,2))>ZA.grow*RA(wq.slice(2))||eV>.6*wq[0].len&&eV/RV>ZA.grow*1.25*Bq/$q;(_A-wq[xq-1].t0)/1e3>=ZA.min&&$q/xq<=ZA.dur&&Bq/$q>=ZA.speedMin&&Bq/$q<ZA.speed&&RA(wq.slice(0,2))<ZA.speed&&Pq(rV)>=ZA.even&&lV<1.1*Bq/xq&&!MV&&(PA.kind="soft")}return PA}}const tV={"root.yaw":1,"root.roll":1,"root.pitch":1,"head.yaw":1,"tail.phase":1},fq={"eyes.phase":1,"fx.phase":1,"spinner.phase":1,"spinner.alpha":1},Oq=[];{const lq=aV.rest();for(const _A in lq)for(const SA in lq[_A])fq[_A+"."+SA]||Oq.push([_A,SA,!!tV[_A+"."+SA]])}const wV=Oq.length,_q=(lq,_A)=>{for(let SA=0;SA<wV;SA++)_A[SA]=lq[Oq[SA][0]][Oq[SA][1]];return _A},iV=(lq,_A)=>{const SA=QA(1,_A/lq),ZA=SA*SA*SA,oA=ZA*SA,GA=oA*SA;return[1-10*ZA+15*oA-6*GA,(SA-6*ZA+8*oA-3*GA)*lq]},Tq=(lq,_A)=>{for(const SA of _A)lq[SA]=gq(lq[SA],0,1)};function gV(){const lq=VA().clips,_A={C:lq},SA=(GA,kA,PA,Uq)=>{let pq=kA,Pq=1e9;for(let wq=0;wq<=80;wq++){const Bq=fA(kA,PA,wq/80),$q=lq[GA].pose(Bq);let xq=0;for(const RA of["pelvis","chest","head"])for(const rV of["x","y","z"])xq+=($q[RA][rV]-Uq[RA][rV])**2;xq<Pq&&(Pq=xq,pq=Bq)}return pq};_A.sitAt=SA("lieDown",0,.6,lq.sit.pose(0));const ZA=lq.idle.pose(0);_A.riseAt=.35;for(let GA=0;GA<=100;GA++)if(lq.wake.pose(GA/100).pelvis.y>.8*ZA.pelvis.y){_A.riseAt=GA/100;break}_A.gait={};for(const GA of["walk","run"]){const PA={stride:lq[GA].strideLength||(VA().strideLength||{})[GA]||60,mid:{},air:[],down:{}};for(const pq of Qq)PA.mid[pq]=[1e9,-1e9];const Uq=[];for(let pq=0;pq<72;pq++){const Pq=lq[GA].pose(pq/72);let wq=1e9;for(const Bq of Qq)wq=QA(wq,Pq[Bq].y),PA.mid[Bq][0]=QA(PA.mid[Bq][0],Pq[Bq].z),PA.mid[Bq][1]=lA(PA.mid[Bq][1],Pq[Bq].z);Uq.push(wq>.4)}for(const pq of Qq)PA.mid[pq]=(PA.mid[pq][0]+PA.mid[pq][1])/2;for(let pq=0;pq<72;pq++){if(!Uq[pq]){PA.air.push(-1);continue}let Pq=0,wq=0;for(;Pq<72&&Uq[(pq-Pq-1+72)%72];)Pq++;for(;wq<72&&Uq[(pq+wq+1)%72];)wq++;PA.air.push((Pq+.5)/(Pq+wq+1))}PA.airAt=pq=>PA.air[Iq(eq(pq)*72)%72],_A.gait[GA]=PA}const oA=lq.pawLeft;return _A.hit=oA.hit||.4,_A.reach=(oA.reach&&oA.reach.z||lq.pawLeft.pose(_A.hit).legFL.z)+1.8,_A.spin=(lq.loading.pose(.02).spinner.phase-lq.loading.pose(0).spinner.phase+1)%1/.02/lq.loading.duration,_A.spin0=lq.loading.pose(0).spinner.phase,_A}function uV(lq){const _A=Object.assign({x:0,y:0,scale:1,reducedMotion:!1,heading:HA},lq),SA=gV(),ZA=SA.C,oA=SA.reach;let GA=_A.scale,kA=!!_A.reducedMotion,PA=1/0,Uq=1/0;const pq={state:new Set,hit:new Set,meow:new Set},Pq=(i,I)=>{for(const E of[...pq[i]])E(I)},wq=i=>i/GA,Bq=i=>i/(GA*DV),$q=i=>i*GA,xq=i=>i*GA*DV,RA={x:_A.x,y:_A.y,t:null,hist:[],seen:!1},rV=new Wq;let lV=0,RV=null,eV=0,MV=0,M=0,_={n:0,kind:null},hA=!0,d=-1e9,DA=-1e9,n=-1e9,Y=null,s=!1,t={x:0,z:0},l={x:0,z:0},q=_A.heading,V=0,r=0,g=_A.heading;t.x=wq(RA.x)-oA*z(q),t.z=Bq(RA.y)-oA*rA(q);let C={x:wq(RA.x),z:Bq(RA.y)},w=null,L=0,P=!1,EA=0,Z=null,IA=null,zA=null,rq=0,nA="idle",vA=0,WA=0,jq=0,YA=0,vq=0,hq=0,oq=0,XA=0,Sq={x:RA.x,y:RA.y},FA=0,pA={name:"idle",t:0},mq=!1,qV=0,uq=0,yV=0,j=null,xA=[],eA=null,yA="idle",tq=null,mA=null;const bA={d:0,dir:1,rate:0,until:-1e9,demo:-1e9},Xq=new Float64Array(wV),zq=new Float64Array(wV),Nq=new Float64Array(wV),Zq=new Float64Array(wV),Aq=new Float64Array(wV);let dq=null,Lq=1/60,nV=0,SV=0;const EV={vx:0,vz:0,tx:0,tz:0,ax:0,az:0},mV={x:0,v:0},AV={yaw:0,ex:0,ey:0,w:1},oV={};let pV=null;const Rq=i=>i==="spinFall"||i==="purr360",BV=i=>i==="sit"||i==="lieDown"||i==="sleep"||i==="bellyPant",isHoldRest=()=>pA.name==="bellyPant"||pA.name==="lieDown"&&!!pA.hold;function kV(i){dq={dur:i,t:0,fresh:!0}}function VV(i,I,E){if(Rq(pA.name)||pA.name==="lieDown"){const S=Xq[xV];q=iq(q+S),g=iq(g+S),zq[xV]-=S,Xq[xV]=0,V=0}pA={name:i,t:E||0},kV(I)}const xV=Oq.findIndex(i=>i[0]==="root"&&i[1]==="yaw");function YV(i,I,E){if(!isFinite(i)||!isFinite(I))return;(E==null||!isFinite(E))&&(E=lV),i=gq(i,0,PA),I=gq(I,0,Uq);const S=OA(i-RA.x,I-RA.y),U=RA.t==null?1e9:E-RA.t;U<0&&(E=RA.t);const m=S>wA.jumpPx&&(U>70||!RA.seen);RA.x=i,RA.y=I,RA.t=E,RA.seen=!0;if(isHoldRest())return;m&&(kq(),rV.reset(),RA.hist.length=0),RA.hist.push({x:i,y:I,t:E}),RA.hist.length>400&&RA.hist.splice(0,200),IA&&OA(i-IA.px,I-IA.py)>18&&(IA=null),!(m||IA)&&rV.add(i,I,E)&&nq(E)}function nq(i){const I=_=rV.read(i);I.n>=2&&(d=i),I.kind&&(pA.name==="spinFall"||mA||!hA||i<DA||I.kind==="soft"&&(s||i<n||pA.name==="purr360")||(Y=I.kind==="hard"?"spinFall":"purr360",hA=!1))}function kq(){const i=OA(wq(RA.x)-t.x,Bq(RA.y)-t.z)-oA;w={v:0,max:gq(i/wA.dash,500,9e3)}}function Hq(i,I,E){const S=qq(I)>=qq(i)?+I:+i;!S||!isFinite(S)||(bA.d+=gq(S,-600,600),bA.dir=Gq(S),bA.until=lA(bA.until,(E!=null&&isFinite(E)?QA(E,lV+100):lV)+wA.roll.quiet*1e3))}function o(){rV.reset(),_={n:0,kind:null},RA.seen=!1}function Q(i,I,E,S){if(LA[i]||(i="left"),isFinite(I)&&isFinite(E)&&I!=null&&E!=null&&YV(I,E,S),IA=null,zA=null,XA=0,Sq.x=RA.x,Sq.y=RA.y,FA=0,!(pA.name==="spinFall"||mA&&mA.on)){if(eA){eA.push(i),eA.length>3&&eA.shift();return}if(w){y(!0),eA=[i];return}F(i)}}function y(i){const I=pA.name,E=S=>{VV("idle",S),nA="idle",WA=0};isHoldRest()?E(.35):I==="sit"||I==="loading"||I==="roll"||I==="lieDown"&&pA.t<SA.sitAt+.12?E(.17):I==="purr360"?E(.14):I==="lieDown"||I==="sleep"?(VV("wake",I==="sleep"?.05:.12),pA.full=!i,i&&!kA&&(hq=1)):I==="wake"&&i&&pA.full&&(pA.t>SA.riseAt?E(.16):pA.full=!1)}function F(i){if(pA.name==="purr360"&&VV("idle",.12),(BV(pA.name)||pA.name==="wake"||pA.name==="loading"||pA.name==="roll")&&(VV("idle",.13),WA=0,nA="idle"),!j){j={side:i,t:0,hit:!1},xA=[];return}xA.length<3?xA.push(i):xA[2]=i}function J(i){if(pA.name==="spinFall"||isHoldRest())return;if(i=i==null||!isFinite(i)?1:gq(+i,0,1),XA=0,FA=0,Sq.x=RA.x,Sq.y=RA.y,Pq("meow",{loud:i}),(pA.name==="lieDown"||pA.name==="sleep"||pA.name==="wake")&&(VV("idle",.16),WA=0,nA="idle"),!tq){tq={t:0,clock:0,loud:i,to:i};return}const I=B().MEOW,E=B().meowAt;if(tq.to=i,tq.t>I.down){const S=E(tq.t);let U=.05,m=I.up;for(let D=0;D<12;D++){const u=(U+m)/2;E(u)<S?U=u:m=u}tq.t=U}else tq.t>I.up&&(tq.t=I.up)}function G(i){if(pA.name==="spinFall")return!1;i=i||{},IA=null,Z=null,zA=null,eA=null,j=null,xA=[],FA=0,pA.name!=="idle"&&(VV("idle",.16),WA=0,nA="idle");const I=mA;return mA={on:!0,g:I?I.g:0,h:i.height||0,dy:i.dy||0,off:I?I.off:0,t:I?I.t:0,until:i.until||1/0,x:0,z:0,c:0,s:0},!0}function X(){mA&&(mA.on=!1)}function A(i,hold){if(mA&&mA.until<1/0&&X(),!ZA[i])return;IA=null,w=null,Z=null,zA=null;const I=()=>{XA=0,Sq.x=RA.x,Sq.y=RA.y,FA=24},E=Object.keys(LA).find(S=>LA[S]===i);if(E){pA.name!=="spinFall"&&(F(E),XA=0);return}if(j=null,xA=[],eA=null,Rq(i)){Y=i,hA=!1,I();return}
// Interrupt gestures and hold position. Rising blends directly to idle
// over 350 ms so it never samples the sleeping part of the wake clip.
if(i==="bellyPant"||(i==="lieDown"&&hold)){
    I(); Y=tq=mA=null; rV.reset(); RA.hist.length=0; _.n=0;
    bA.until=bA.demo=-1e9; VV(i,i==="bellyPant"?.38:.28); if(i==="lieDown")pA.hold=true; return;
}
if(isHoldRest()&&(i==="wake"||i==="idle")){
    I(); VV(i,.35); pA.rising=true; pA.full=true; WA=0; nA="idle"; return;
}
if(i==="meow"){J(1);return}if(i==="stretch"){I(),G({until:lV+2400});return}if(i==="roll"){bA.dir=1,bA.rate=1800,bA.demo=lV+wA.roll.demo*1e3,bA.until=bA.demo,I();return}if(i==="loading"){qV=lV+4e3,I();return}if(i==="walk"||i==="run"){const S=i==="run"&&!kA,U=S?135:46,m=S?340:105,D=isFinite(PA)?wq(PA/2)-t.x:1,u=isFinite(Uq)?Bq(Uq/2)-t.z:0,k=D*rA(q)-u*z(q)>=0?1:-1;if(y(!0),pA.name==="spinFall")return;IA={t:0,dur:yq*U/m,r:U,s:k,yaw:q,x:wq(RA.x),z:Bq(RA.y),px:RA.x,py:RA.y},I();return}if(I(),BV(i)){if(qq(iq(c()-q))>.05||pA.name==="spinFall"){pA.name!=="idle"&&(VV("idle",.16),WA=0),nA="idle",zA=i;return}e(i)}else i==="idle"?(VV("idle",.16),WA=0,nA="idle"):(VV(i,.32),pA.full=!0)}function e(i){zA=null,XA=i==="sleep"?wA.sleepAfter:wA.sitAfter,VV(i,i==="lieDown"?.16:.32)}function a(){const i=RA.hist;if(i.length<2)return{x:0,y:0};const I=lA(lV,i[i.length-1].t),E=I-50;let S=i.length-1;for(;S>0&&i[S].t>E;)S--;let U=i[S];if(U.t<E&&S+1<i.length){const D=i[S+1],u=gq((E-U.t)/lA(1,D.t-U.t),0,1);U=D.t-U.t>120?D:{x:fA(U.x,D.x,u),y:fA(U.y,D.y,u)}}const m=i[i.length-1];return{x:(m.x-U.x)/.05,y:(m.y-U.y)/.05}}function c(){const i=iq(q),I=-1.35,E=-.5,S=D=>{const u=$q(wq(RA.x)-oA*z(D)),k=xq(Bq(RA.y)-oA*rA(D));return .06*lA(0,20-u/GA,u/GA-(PA/GA-20))+(k>60*GA&&k<Uq?0:50)};if(i>I&&i<E&&!S(i))return i;let U=null,m=1e9;for(let D=-20;D<=20;D++){const u=D*JA/20,k=qq(iq(u-i))+3*qq(iq(u-gq(u,I+.25,E-.25)))+S(u);k<m&&(m=k,U=u)}return U}function h(i,I,E){let S=I.x-t.x,U=I.z-t.z,m=OA(S,U)||1e-6;const D=OA(E.x,E.z*Fq);!P&&L>7&&D>110&&!eV&&!Z&&(P=!0),P&&(D<70||eV||S*E.x+U*E.z>.3*oA*OA(E.x,E.z))&&(P=!1);const u=fA(wA.lead[0],wA.lead[1],Eq(150,420,D))*(1-eV);let k=E.x*u,f=E.z*u;const v=OA(k,f),BA=1.6*oA;v>BA&&(k*=BA/v,f*=BA/v);const uA=S+k,AA=U+f;Z?g=iq(g+gq(iq(Z.to-g),-Z.w*i,Z.w*i)):P?g=jA(E.x,E.z):eV<.3&&OA(uA,AA)>fA(.45,.2,Eq(150,420,D))*oA&&(g=jA(uA,AA));let N=iq(g-q);qq(N)>2.6&&!r&&(r=z(q)>0?-1:1),qq(N)>2.4&&r&&Gq(N)!==r?N+=yq*r:r=qq(N)>.6?Gq(N):0;const O=wA.turn,H=O*O*N-2*O*V;V=gq(V+H*i,-wA.turnMax,wA.turnMax),q=iq(q+V*i);const aA=t.x,MA=t.z;if(Z){const x=I.x-oA*z(q)-t.x,gA=I.z-oA*rA(q)-t.z,TA=QA(1,700*i/(OA(x,gA)||1));t.x+=x*TA,t.z+=gA*TA}else if(m>oA){let x=m-oA,gA;w?(w.max=lA(w.max,x/.35),w.v=QA(w.v+w.max/.07*i,w.max,x/.055+40),gA=lA(0,x-w.v*i),gA<5&&(w=null)):gA=QA(x*$A(-i/wA.tow),wA.towMax),t.x+=S/m*(x-gA),t.z+=U/m*(x-gA)}else w=null;if(!Z&&!w){S=I.x-t.x,U=I.z-t.z,m=OA(S,U)||1e-6;const x=z(q),gA=rA(q),TA=m<.45*oA?1:Eq(-.1,.7,(S*x+U*gA)/m),NA=S-oA*x,Cq=U-oA*gA,K=OA(NA,Cq),sA=wA.back*(K/(OA(NA,Cq*Fq)||1))*TA*(1-.92*Eq(260,700,D))*(m<oA+.5?1:.4)*(P?.15:1),dA=Eq(4,13,L)*(1-Eq(95,125,D)),$=E.x*x+E.z*gA,KA=(1-.85*dA*Eq(4,25,-$))*QA(K*(1-$A(-i/wA.backLag)),sA*i);if(K>1e-6&&(t.x+=NA/K*KA,t.z+=Cq/K*KA),$<-4){L=QA(60,L-$*i*OA(x,gA*Fq));const Dq=E.x*gA-E.z*x;(qq(Dq)>.3*D?L<10:!EA)&&(EA=qq(Dq)>.3*D?Dq>0?-1:1:x>0?1:-1);const bq=QA(5.5*dA*-$,430)*i;t.x+=gA*bq*EA,t.z-=x*bq*EA}else L=lA(0,L-40*i-lA(0,$)*i),L||(EA=0)}l.x=(t.x-aA)/i,l.z=(t.z-MA)/i}function p(i){let I=0,E=1e9;const S=rA(q),U=z(q);for(let m=0;m<24;m++){const D=ZA[i].pose(m/24);let u=0;for(const k of Qq){const f=oV[k];if(!f)return 0;const v=f.x-t.x,BA=f.z-t.z,uA=v*U+BA*S;u+=(uA-D[k].z)**2+2*(f.y-D[k].y)**2}u<E&&(E=u,I=m/24)}return I}function T(i,I){if(i=gq(+i||0,0,.05),lV=I!=null&&isFinite(I)?I:lV+i*1e3,i<1e-4){if(pV)return pV;i=1e-4}const E=a(),S=OA(E.x,E.y),U=OA(RA.x-Sq.x,RA.y-Sq.y);XA+=i;const m=lA(FA,pA.name==="sleep"||pA.name==="lieDown"?wA.wakePx:BV(pA.name)?3.5:2.5),D=U>m;if(_.n&&lV-d>wA.quiet*1e3&&(_={n:0,kind:null}),lV-d>wA.quiet*1e3&&lV>DA&&!Rq(pA.name)&&(hA=!0,s=!1),mA&&(XA=0,lV>mA.until&&X()),Y){const CA=Y;Y=null,CA==="purr360"&&pA.name==="spinFall"||(j=null,xA=[],eA=null,Z=null,IA=null,w=null,VV(CA,.1),pA.hx=eV>0?MV:C.x,pA.hz=eV>0?M:C.z,pA.len=wq(_.len||40),CA==="purr360"&&(hA=!0,pA.far=0),s=!0)}i>0&&(bA.rate+=((lV<bA.demo?1800:qq(bA.d)/i)-bA.rate)*(1-$A(-i/.14))),bA.d=0;const u=lV<bA.until;if(u&&!isHoldRest()&&pA.name!=="roll"&&pA.name!=="spinFall"&&!j&&!eA&&!mA){IA=null,Z=null,zA=null,VV("roll",.15),pA.v=0,pA.sum=0;const CA=65*JA/180*(z(q)>0?1:-1);!w&&rq<wA.walkOn&&(Z={to:CA,w:260/oA})}const k=pA,f=ZA[k.name],v=kA&&Rq(k.name)?1.5:f.duration;if(k.name==="spinFall")k.t+=i/v,XA=0,Sq.x=RA.x,Sq.y=RA.y,k.t>=1&&(VV("idle",.12),nA="idle",WA=0,DA=lV+wA.cooldown*1e3,hA=!1,OA(wq(RA.x)-t.x,Bq(RA.y)-t.z)>oA+30&&kq());else if(k.name==="purr360"){k.t+=i/v,XA=0,Sq.x=RA.x,Sq.y=RA.y,k.far=OA(wq(RA.x)-k.hx,Bq(RA.y)-k.hz)>lA(80,k.len*1.2)?k.far+i:0;const CA=k.far>.14;(k.t>=1||CA)&&(VV("idle",CA?.14:.1),nA="idle",WA=0,n=lV+wA.cooldown*1e3)}
else if(k.name==="bellyPant"){k.t+=i/f.duration;XA=0}
else if(k.name==="lieDown"&&k.hold){k.t=QA(.90,k.t+i/f.duration);XA=0}
else if(k.rising){
    k.t+=i/.35;
    if(k.t>=1){
        VV("idle",.05);
        if(OA(wq(RA.x)-t.x,Bq(RA.y)-t.z)>oA+30)kq();
    }
}
else if(k.name==="wake"){const CA=!k.full;k.t+=i/(CA?wA.fastWake/SA.riseAt:f.duration),k.full&&(U>lA(wA.runWakePx,FA)||S>260&&U>FA+8)&&y(!0),(CA?k.t>=SA.riseAt:k.t>=1)&&(VV("idle",CA?.18:.05),nA="idle",WA=0,XA=0,Sq.x=RA.x,Sq.y=RA.y,FA=0)}else if(BV(k.name))k.t+=i/f.duration,D||mq&&!j?y(U>wA.runWakePx||S>260||mq):k.name==="lieDown"&&k.t>=1?VV("sleep",.05):k.name==="sit"&&XA>wA.sleepAfter&&VV("lieDown",.12,SA.sitAt);else if(k.name==="loading")k.t+=i/f.duration;else if(k.name==="roll"){const CA=wA.roll;XA=0;const sq=u?bA.dir*fA(CA.rate[0],CA.rate[1],Eq(CA.px[0],CA.px[1],bA.rate)):(Gq(k.v)||1)*lA(qq(k.v),CA.finish);k.v+=(sq-k.v)*(1-$A(-i/.07));const Vq=k.t-CA.up;k.t+=k.v*i,k.sum+=qq(k.v)*i;const Mq=k.t-CA.up,Jq=Iq(Vq)!==Iq(Mq)||kA;!u&&Jq&&(k.sum>.6||kA)&&(k.t=kA?k.t:CA.up,VV("idle",.26),nA="idle",WA=0,Sq.x=RA.x,Sq.y=RA.y,FA=0)}const BA=XA;D&&pA.name!=="wake"&&(XA=0,Sq.x=RA.x,Sq.y=RA.y,FA=0,Z&&U>0&&(Z=null)),(j||w||IA)&&(XA=QA(XA,.05));const uA=mq||lV<qV,AA=!mA&&_.n>=2&&!Rq(pA.name)&&!IA;mA&&(mA.off+=((mA.on?mA.dy:0)-mA.off)*(1-$A(-i/.06)));const N=wq(RA.x),O=Bq(RA.y+(mA?mA.off:0));let H={x:E.x/GA,z:E.y/(GA*DV)},aA={x:N,z:O};if(AA){const CA=wq(_.x),sq=Bq(_.y);eV<.02&&(MV=CA,M=sq),MV+=(CA-MV)*(1-$A(-i/.1)),M+=(sq-M)*(1-$A(-i/.1)),OA(N-MV,O-M)>wq(_.len)*1.25+40&&(_={n:0,kind:null})}if(eV+=((AA?1:0)-eV)*(1-$A(-i/.05)),eV<.003&&(eV=0),eV&&(aA.x=fA(aA.x,MV,eV),aA.z=fA(aA.z,M,eV),H.x*=1-eV,H.z*=1-eV),pA.name==="purr360"&&(aA.x=pA.hx,aA.z=pA.hz,H.x=H.z=0),IA){IA.t+=i;const CA=QA(1,IA.t/IA.dur),sq=(CA-z(yq*CA)/yq*.35)*yq,Vq=IA,Mq=Vq.x+Vq.s*Vq.r*rA(Vq.yaw),Jq=Vq.z-Vq.s*Vq.r*z(Vq.yaw),sV=Vq.yaw-Vq.s*JA/2,CV=sV+Vq.s*sq,cV={x:Mq+Vq.r*z(CV),z:Jq+Vq.r*rA(CV)};H={x:(cV.x-C.x)/i,z:(cV.z-C.z)/i},aA=cV,CA>=1&&(IA=null)}if(zA&&(D||pA.name!=="idle")&&(zA=null),zA&&!Z&&OA(N-t.x-oA*z(q),O-t.z-oA*rA(q))<6){const CA=c();qq(iq(CA-q))>.05?Z={to:CA,w:150/oA}:e(zA)}const MA=pA.name==="idle"&&!mA&&!j&&!w&&!eV&&nA==="idle"&&!zA;if(MA&&!Z&&!Rq(pA.name)&&XA>(uA?.2:wA.faceAfter)){const CA=c();qq(iq(CA-q))>.25&&(Z={to:CA,w:95/oA})}if(MA&&!Z&&tq&&tq.t<.5&&rA(q)<.45&&(Z={to:c(),w:330/oA}),Z&&(qq(iq(Z.to-q))<.03||j)&&(Z=null),pA.name==="spinFall"&&pA.t>.05&&pA.t<.4&&(q=iq(q+iq(HA-q)*QA(1,i/(.4-pA.t)/ZA.spinFall.duration)),g=q),pA.name!=="spinFall"&&!BV(pA.name)&&!pA.rising&&!(pA.name==="wake"&&pA.full)){const CA=lA(1,Math.ceil(i/.006)),sq=i/CA;let Vq=0,Mq=0;for(let Jq=1;Jq<=CA;Jq++)h(sq,{x:fA(C.x,aA.x,Jq/CA),z:fA(C.z,aA.z,Jq/CA)},H),Vq+=l.x/CA,Mq+=l.z/CA;l.x=Vq,l.z=Mq}else l.x=l.z=0,V*=$A(-i/.05);C=aA;const x=rA(q),gA=z(q),TA=OA(gA,x*.72),NA=l.x*gA+l.z*x,Cq=OA(l.x,l.z);if(rq+=(OA(NA,.45*(l.x*x-l.z*gA))-rq)*(1-$A(-i/.045)),eA){const CA=OA(N-t.x,O-t.z)-oA,sq=w?CA/lA(w.v,1):0;if(!w||sq<.07){const Vq=eA;eA=null;for(const Mq of Vq)F(Mq)}}const K=rq*TA;if(pA.name==="idle"){const CA=nA;mA&&nA==="run"&&(nA="walk"),jq=K<wA.walkOff?jq+i:0,kA?nA=K>wA.walkOn?"walk":jq>.05?"idle":nA:nA==="run"?K<wA.runOff&&(nA=K<wA.walkOn?"idle":"walk"):K>wA.runOn&&!mA&&(YA+=i)>.07*(1-Eq(190,290,K))?nA="run":nA==="walk"?jq>.05&&(nA="idle"):K>wA.walkOn&&!Z&&(nA="walk"),K<=wA.runOn&&(YA=0),nA!==CA&&(nA==="idle"?(WA=0,kV(.17)):(vA=p(nA),kV(CA==="idle"?.13:.11))),nA==="idle"&&(WA+=i/ZA.idle.duration)}let sA=1;vq=0;let dA=0;if(pA.name==="idle"&&nA!=="idle"){const CA=SA.gait[nA],sq=nA==="walk"?wA.walkRate:wA.runRate,Vq=fA(wA.stretch[0],wA.stretch[1],x**4);sA=gq(rq/(CA.stride*wA.ease[nA]),1,Vq);let Mq=(qq(NA)>.4*Cq?NA:0)/(CA.stride*sA);const Jq=sq*1.02;if(vq=nA==="run"||kA?Eq(1,1.25,qq(Mq)/Jq):0,nA==="run"&&vq>0){const sV=gq(qq(Mq)/Jq,1,4),CV=CA.airAt(vA);Mq=Gq(Mq)*(CV>=0?fA(Jq,2.7,Eq(1,2,sV)):Jq*fA(1,1.45,Eq(1,2,sV))),dA=CV>=0?z(JA*CV)*9*Eq(1,2.4,sV):0}else Mq=gq(Mq,-Jq,Jq);nA==="run"&&qq(Mq)<1.6&&(Mq=Mq<-.3?Mq:1.6),vA=eq(vA+Mq*i)}if(oq+=(dA-oq)*(1-$A(-i/.03)),pA.name==="idle"&&!j&&!eA&&!w&&!IA&&!Z&&!eV&&nA==="idle"&&!zA&&(MA||kA)&&(uA?XA>.22&&VV("loading",.3):XA>wA.sitAfter&&VV("sit",.34)),pA.name==="loading"){if(D)VV("idle",.16),nA="idle",WA=0;else if(!uA){const CA=pA.t;VV("sit",.2,CA%1),XA=lA(XA,wA.sitAfter)}}let $;const KA=pA.name;if(pA.rising)$=ZA.idle.pose(0);else if(KA==="idle"){if(nA==="idle")$=ZA.idle.pose(kA?0:eq(WA));else if(kA&&vq>0)$=ZA.idle.pose(0);else if($=ZA[nA].pose(vA),sA>1)for(const CA of Qq)$[CA].z=SA.gait[nA].mid[CA]+($[CA].z-SA.gait[nA].mid[CA])*sA}else kA&&KA==="roll"?$=ZA.roll.pose(.86):kA&&Rq(KA)?($=ZA[KA].pose(KA==="spinFall"?.74:.5),KA==="purr360"&&($.root.yaw=0)):$=ZA[KA].pose(ZA[KA].loop?eq(pA.t):QA(1,pA.t),q);if(j&&R($,i),mA){const CA=!w&&OA(N-t.x,O-t.z)<oA+34;if(mA.t+=i,mA.g+=((mA.on&&CA&&KA==="idle"?1:0)-mA.g)*(1-$A(-i/.075)),KA==="spinFall"||!mA.on&&mA.g<.01)mA=null;else{const sq=B().stretchAt(kA?0:eq(mA.t/ZA.stretch.duration),mA.h),Vq=mA.g;for(const[Mq,Jq]of[["pelvis",.85],["chest",.9],["head",.9],["earL",1],["earR",1],["tail",.9]])for(const sV in $[Mq])$[Mq][sV]=fA($[Mq][sV],sq[Mq][sV],Vq*Jq);for(const Mq of["legBL","legBR"])$[Mq].z+=-5*Vq;for(const Mq of["legFL","legFR"])for(const Jq in $[Mq])$[Mq][Jq]=fA($[Mq][Jq],sq[Mq][Jq],Vq)}}tq&&(tq.t+=i/ZA.meow.duration,tq.clock+=i,tq.loud+=(tq.to-tq.loud)*(1-$A(-i/.05)),XA=QA(XA,.1),tq.t>=1||KA==="spinFall"?tq=null:B().scream($,B().meowAt(tq.t),tq.loud,kA?0:tq.clock));const Dq=j?tA[j.side]:mA&&mA.g>.02?tA.both:[];if(_q($,Nq),dq){if(dq.fresh){dq.fresh=!1;for(let Vq=0;Vq<wV;Vq++){let Mq=Xq[Vq]-Nq[Vq],Jq=Xq[Vq]-zq[Vq];Oq[Vq][2]&&(Mq=iq(Mq),Jq=iq(Jq)),Jq/=Lq;const sV=3*qq(Mq)/dq.dur;Zq[Vq]=Mq,Aq[Vq]=Jq*Mq>0?Gq(Jq)*QA(qq(Jq),sV*.5):Gq(Jq)*QA(qq(Jq),sV)}}dq.t+=i;const CA=iV(dq.dur,dq.t),sq=iV(dq.dur*1.6,dq.t);for(let Vq=0;Vq<wV;Vq++){const Mq=Oq[Vq][0]==="tail"?sq:CA;Nq[Vq]+=Zq[Vq]*Mq[0]+Aq[Vq]*Mq[1]}for(let Vq=0;Vq<wV;Vq++)$[Oq[Vq][0]][Oq[Vq][1]]=Nq[Vq];Tq($.fx,["zzz","hearts","stars","impactL","impactR","purr","meow","loud","sweat","steam","question"]),Tq($.eyes,["open","happy","dizzy","squint"]),Tq($.mouth,["tongue"]);for(const Vq of Qq)$[Vq].curl=gq($[Vq].curl,0,1),$.root.roll||($[Vq].y=lA($[Vq].y,0));dq.t>=dq.dur*1.6&&(dq=null)}if(KA==="bellyPant"||KA==="lieDown"&&k.hold)$.fx.zzz=$.fx.meow=0;zq.set(Xq),Xq.set(Nq),Lq=i,nV={sleep:1,spinFall:1,purr360:1,bellyPant:1}[KA]?$.fx.phase:eq(nV+i*.35),$.fx.phase=nV,KA==="spinFall"?SV=$.eyes.phase:$.eyes.phase=SV,yV+=((uA?1:0)-yV)*(1-$A(-i/.06)),yV<.004?(yV=0,uq=0):uq+=i*SA.spin,$.spinner.alpha=QA(1,yV*1.02),$.spinner.phase=eq(SA.spin0+uq),iA($,i,H,N,O,S),hq=lA(0,hq-i/.3);const QV=kA?0:4.5*Eq(9,15,qq(V))*(KA==="idle"?1:0),hV=kA?0:oq+11*z(JA*hq)+QV;hV>0&&($.root.y+=hV,$.shadow.scale*=1-.012*hV,$.shadow.alpha*=1-.015*hV),W($,i,KA,Dq,hV),$.root.yaw+=q;const Yq=KA==="spinFall"?KA:j?LA[j.side]:mA&&mA.on?"stretch":tq?"meow":KA==="purr360"||KA==="roll"||KA==="bellyPant"?KA:uA?"loading":KA==="idle"?Z?"walk":nA:KA;if(pV={pose:$,x:$q(t.x),y:xq(t.z),scale:GA,state:Yq,hotspot:{x:RA.x,y:RA.y},grip:mA&&mA.g>.02?{x:$q(mA.x),y:xq(mA.z),g:mA.g,on:mA.on}:null,away:OA($q(t.x+oA*z(q))-RA.x,xq(t.z+oA*rA(q))-RA.y)},Yq!==yA){const CA=yA;yA=Yq,Pq("state",{state:Yq,prev:CA})}return j&&j.now&&(j.now=!1,Pq("hit",{side:j.side,x:RA.x,y:RA.y})),pV}function R(i,I){const E=()=>LA[j.side],S=xA.length?1.7:1;if(j.t+=I/ZA[E()].duration*(j.t<SA.hit?S:S*1.25),j.t>=SA.hit&&!j.hit&&(j.hit=!0,j.now=!0,j.hx=C.x,j.hz=C.z),xA.length&&j.hit&&!j.now&&j.t>SA.hit+.08&&(j={side:xA.shift(),t:.1,hit:!1,chained:!0},kV(.07)),j.t>=1){j=null,XA=0;return}const U=ZA[E()],m=U.pose(j.t,q),D=U.pose(0,q),u=tA[j.side],k=nA==="idle"?0:1;j.mv=j.mv==null?k:j.mv+(k-j.mv)*(1-$A(-I/.05));const f=(j.chained?1:Eq(0,.1,j.t))*(1-Eq(.76,1,j.t)),v=j.mv;for(const BA in m){if(BA==="spinner"||BA==="shadow")continue;if(u.includes(BA)){for(const AA in m[BA])i[BA][AA]=fA(i[BA][AA],m[BA][AA],f);continue}const uA=BA==="fx"?1:Qq.includes(BA)?1-v:BA==="pelvis"?1-.55*v:BA==="root"?1-.6*v:BA==="chest"?1-.3*v:1-.15*v;for(const AA in m[BA])BA==="fx"&&AA==="phase"||(i[BA][AA]+=(m[BA][AA]-D[BA][AA])*uA)}}function iA(i,I,E,S,U,m){const D=pA.name,u=D==="idle"&&!kA,k=EV;AV.w+=((u?1:D==="sit"||D==="loading"?.25:0)-AV.w)*(1-$A(-I/.09));const f=I/4;for(let sA=0;sA<4;sA++)k.vx+=(l.x-k.vx)*(1-$A(-f/.03)),k.vz+=(l.z-k.vz)*(1-$A(-f/.03)),k.ax+=((k.vx-k.tx)*300-k.ax*17)*f,k.az+=((k.vz-k.tz)*300-k.az*17)*f,k.tx+=k.ax*f,k.tz+=k.az*f,mV.v+=((gq(V,-9,9)*.075-mV.x)*210-mV.v*13)*f,mV.x+=mV.v*f;if(kA)return;const v=rA(q),BA=z(q),uA=k.tx-k.vx,AA=k.tz-k.vz,N=AV.w,O=cq((uA*BA+AA*v)*.02,6)*N,H=cq((uA*v-AA*BA)*.016,4)*N;i.pelvis.z+=O*.4,i.chest.z+=O*.8,i.head.z+=O*1.35,i.head.y-=qq(O)*.3,i.chest.y-=qq(O)*.15,i.head.pitch+=O*.022,i.pelvis.x+=H*.3,i.chest.x+=H*.6,i.head.x+=H*1.1,i.head.roll-=H*.02,i.earL.pitch+=lA(0,-O)*.02,i.earR.pitch+=lA(0,-O)*.02;const aA=cq(mV.x,.75)*N;i.tail.side-=aA*.6,i.tail.curlSide-=aA*1.5,i.tail.curlUp+=cq(O*.05,.3);const MA=S+E.x*wA.look-t.x,x=U+E.z*wA.look-t.z,gA=OA(MA,x);let TA=0,NA=0,Cq=0;if(u&&gA>.5*oA){const sA=iq(jA(MA,x)-q);TA=gq(sA,-.85,.85)*(qq(sA)>2.6?.3:1),NA=gq(sA*1.4,-1,1),Cq=-gq((oA-gA)/oA,0,.6)+.35*(j?1:0)*-1}const K=1-$A(-I/.055);AV.yaw+=(TA*.8-AV.yaw)*K,AV.ex+=(NA-AV.ex)*K,AV.ey+=(Cq-AV.ey)*K,i.head.yaw+=AV.yaw*N,i.head.roll-=AV.yaw*.12*N,i.eyes.lookX=gq(i.eyes.lookX+AV.ex*N,-1,1),i.eyes.lookY=gq(i.eyes.lookY+AV.ey*N,-1,1)}function W(i,I,E,S,U){const m=q+i.root.yaw,D=rA(m),u=z(m),k=t.x+i.root.x,f=t.z+i.root.z,v=E==="idle"||E==="sit"||E==="loading",BA=U>1.2||!v,uA=Qq.filter(TA=>oV[TA]&&oV[TA].step),AA=rq<14&&qq(V)<.6,N=OA(l.x,l.z*Fq)+qq(V)*20,O=gq(.17-N*2e-4,.09,.17),H=[];for(const TA of Qq){const NA=i[TA],Cq=k+NA.x*D+NA.z*u,K=f-NA.x*u+NA.z*D,sA=oV[TA]||(oV[TA]={x:Cq,z:K,y:NA.y,rx:0,rz:0,h:0,step:null,down:!0});if(sA.bx=Cq,sA.bz=K,sA.curl=NA.curl,sA.by=NA.y,BA||NA.y>.9||S.includes(TA)){sA.step=null,sA.down=!1;const $=$A(-I/(S.includes(TA)?.03:BA?.05:.04));sA.rx*=$,sA.rz*=$,sA.h*=$}else if(sA.step){const $=sA.step;$.u=QA(1,$.u+I/$.dur);const KA=Eq(0,1,$.u),Dq=$.tx==null?1:1-Eq(.35,.7,$.u),bq=Cq+gq(l.x*$.dur*.6,-14,14),QV=K+gq(l.z*$.dur*.6,-14,14);$.tx=Dq===1?bq:fA($.tx,bq,Dq),$.tz=Dq===1?QV:fA($.tz,QV,Dq),sA.rx=fA($.x,$.tx,KA)-Cq,sA.rz=fA($.z,$.tz,KA)-K,sA.h=$.h*z(JA*$.u),sA.curl=lA(sA.curl,.5*z(JA*$.u)),$.u>=1&&(sA.step=null,sA.down=!0,sA.h=0)}else{if(sA.down?(sA.rx=sA.x-Cq,sA.rz=sA.z-K):sA.down=!0,sA.h*=$A(-I/.03),vq>0&&nA!=="idle"){const $=$A(-I/.05*vq);sA.rx*=$,sA.rz*=$}H.push([OA(sA.rx,sA.rz*Fq),TA,sA])}}H.sort((TA,NA)=>NA[0]-TA[0]);const aA={legFL:"legFR",legFR:"legFL",legBL:"legBR",legBR:"legBL"},MA=AA&&nA==="idle"?wA.settleAt:wA.stepAt,x=wA.stepMax*(nA==="run"?1.4:1);let gA=uA.length;for(const[TA,NA,Cq]of H)(TA>x||TA>MA&&gA<2&&!oV[aA[NA]].step)&&(Cq.step={u:0,dur:TA>x?O*.75:O,x:Cq.x,z:Cq.z,h:gq(3+TA*.35,3,9)},gA++);for(const TA of Qq){const NA=oV[TA],Cq=i[TA];let K=NA.bx+NA.rx,sA=NA.bz+NA.rz,dA=0;if(mA&&!j&&S.includes(TA)){const Dq=rA(q),bq=z(q),QV=mA.g;let hV=C.x-(t.x+oA*bq),Yq=C.z-(t.z+oA*Dq);const CA=OA(hV,Yq),sq=26;CA>sq&&(hV*=sq/CA,Yq*=sq/CA),mA.x=t.x+oA*bq+hV,mA.z=t.z+oA*Dq+Yq,K+=hV*QV,sA+=Yq*QV,i.chest.x+=(hV*Dq-Yq*bq)*.15*QV,i.chest.z+=(hV*bq+Yq*Dq)*.15*QV}else if(S.includes(TA)){const Dq=ZA[LA[j.side]],bq=Dq.pose(SA.hit,q)[TA],QV={x:S.length>1?0:bq.x,z:bq.z},hV=.25/S.length,Yq=Eq(.12,SA.hit,j.t)*(1-Eq(.56,.86,j.t)),CA=rA(q),sq=z(q),Vq=QV.z+1.8,Mq=j.hit?j.hx:C.x,Jq=j.hit?j.hz:C.z;let sV=Mq-(t.x+QV.x*CA+Vq*sq),CV=Jq-(t.z-QV.x*sq+Vq*CA);const cV=OA(sV,CV),UV=26;cV>UV&&(sV*=UV/cV,CV*=UV/cV),j.cx=sV*Yq,j.cz=CV*Yq,K+=j.cx,sA+=j.cz,dA=0,i.chest.x+=(j.cx*CA-j.cz*sq)*hV,i.chest.z+=(j.cx*sq+j.cz*CA)*hV,NA.lx=K,NA.lz=sA,NA.wasHit=!0}else NA.wasHit&&(NA.wasHit=!1);NA.x=K,NA.z=sA,NA.y=Cq.y+NA.h+dA;const $=K-k,KA=sA-f;Cq.x=$*D-KA*u,Cq.z=$*u+KA*D,Cq.y=NA.y,Cq.curl=NA.curl}}const b={pointerMove:YV,press:Q,scroll:Hq,meow:J,grab:G,drop:X,trigger:A,update:T,pointerLeave:o,cancelRest(){if(pA.name==="bellyPant"||pA.hold||pA.rising){VV("idle",.16);pA.hold=!1;pA.rising=!1;WA=0;nA="idle"}},isHoldingRest(){return isHoldRest()},setLoading(i){mq=!!i,i||(qV=0)},setBounds(i,I){PA=i>0?i:1/0,Uq=I>0?I:1/0;const E=gq(RA.x,0,PA),S=gq(RA.y,0,Uq);(E!==RA.x||S!==RA.y)&&(RA.x=E,RA.y=S,RA.hist.length=0,rV.reset(),kq())},setScale(i){if(!(i>0)||i===GA)return;const I=wq(RA.x),E=Bq(RA.y);GA=i;const S=wq(RA.x)-I,U=Bq(RA.y)-E;t.x+=S,t.z+=U,C.x+=S,C.z+=U,MV+=S,M+=U,pA.hx!=null&&(pA.hx+=S,pA.hz+=U),mA&&(mA.x+=S,mA.z+=U),IA&&(IA.x+=S,IA.z+=U),j&&j.hx!=null&&(j.hx+=S,j.hz+=U);for(const m in oV){const D=oV[m];D.x+=S,D.z+=U,D.step&&(D.step.x+=S,D.step.z+=U,D.step.tx!=null&&(D.step.tx+=S,D.step.tz+=U))}},setReducedMotion(i){kA!==!!i&&(kA=!!i,kV(.15))},on(i,I){return pq[i]?(pq[i].add(I),()=>pq[i].delete(I)):()=>{}},attach:qA,get state(){return yA},_:{TUNE:wA,facts:SA,get feet(){return oV},get root(){return t},get yaw(){return q},get gait(){return nA},get hold(){return eV},get speed(){return rq}}};return _q(ZA.idle.pose(0),Xq),zq.set(Xq),b;function qA(i,I){const E=i||window,S=E.document||E.ownerDocument||E,U=[],m=Object.assign({touchLift:wA.touchLift},I),D=(x,gA,TA,NA)=>{x.addEventListener(gA,TA,NA),U.push(()=>x.removeEventListener(gA,TA,NA))},u=x=>x.timeStamp>0?x.timeStamp:performance.now(),k=new Map;let f=null,v=null,BA=0,uA=-1e9;const AA=(x,gA,TA)=>{TA-uA<60||(uA=TA,Q("right",x,gA,TA))},N=(x,gA)=>{const TA=x.getCoalescedEvents?x.getCoalescedEvents():null;if(TA&&TA.length)for(const NA of TA)gA(NA);else gA(x)};D(E,"pointermove",x=>{if(x.pointerType!=="touch"){N(x,TA=>YV(TA.clientX,TA.clientY,u(TA)));return}const gA=k.get(x.pointerId);if(gA){if(v){const TA=gA.x-x.clientX,NA=gA.y-x.clientY;gA.x=x.clientX,gA.y=x.clientY,!v.moved&&OA(gA.x-gA.x0,gA.y-gA.y0)>wA.slop&&(v.moved=!0),v.moved&&Hq(TA,NA,u(x));return}gA===f&&(gA.x=x.clientX,gA.y=x.clientY,!gA.drag&&OA(gA.x-gA.x0,gA.y-gA.y0)>wA.slop&&(gA.drag=!0,clearTimeout(BA)),gA.drag&&N(x,TA=>YV(TA.clientX,TA.clientY-m.touchLift,u(TA))))}},{passive:!0}),D(E,"pointerdown",x=>{if(x.pointerType!=="touch"){x.button===2||x.button===0&&x.ctrlKey?AA(x.clientX,x.clientY,u(x)):x.button===1?Q("both",x.clientX,x.clientY,u(x)):x.button===0&&Q("left",x.clientX,x.clientY,u(x));return}const gA={x0:x.clientX,y0:x.clientY,x:x.clientX,y:x.clientY,t:u(x),drag:!1,done:!1};k.set(x.pointerId,gA),clearTimeout(BA),k.size===1?(f=gA,BA=setTimeout(()=>{f!==gA||gA.drag||(YV(gA.x,gA.y-m.touchLift,performance.now()),BA=setTimeout(()=>{f===gA&&!gA.drag&&!gA.done&&(gA.done=!0,AA(gA.x,gA.y-m.touchLift,performance.now()))},wA.longPressMs-160))},160)):k.size===2&&f&&!f.drag&&!f.done&&gA.t-f.t<300?(f.done=gA.done=!0,v={x:f.x,y:f.y,moved:!1}):k.size===3&&v&&!v.moved&&(v.three=!0)}),D(S,"keydown",x=>{const gA=/Volume(Up|Down|Mute)$/.exec(x.key||"")||/Volume(Up|Down|Mute)$/.exec(x.code||"");gA&&J(gA[1]==="Up"?1:0)}),D(E,"mousedown",x=>{x.button===1&&x.preventDefault()}),D(E,"pointerup",x=>{const gA=k.get(x.pointerId);if(gA){if(k.delete(x.pointerId),v){v.moved||(v.moved=!0,v.three?Q("both",v.x,v.y,u(x)):AA(v.x,v.y,u(x))),k.size||(v=f=null);return}gA===f&&(clearTimeout(BA),f=null,!gA.drag&&!gA.done&&u(x)-gA.t<wA.longPressMs&&Q("left",gA.x,gA.y,u(x)))}}),D(E,"pointercancel",x=>{k.delete(x.pointerId)&&(clearTimeout(BA),f=v=null),o()}),D(E,"wheel",x=>{if(x.ctrlKey)return;const gA=x.deltaMode===1?16:x.deltaMode===2?800:1;Hq(x.deltaX*gA,x.deltaY*gA,u(x))},{passive:!0});const O=()=>(S.defaultView||window).scrollY||0;let H=O(),aA=-1e9;D(S,"scroll",x=>{const gA=O(),TA=u(x),NA=gA-H,Cq=TA-aA<150;H=gA,aA=TA,Cq&&Hq(0,NA,TA)},{passive:!0}),D(E,"contextmenu",x=>{x.preventDefault()}),D(S.documentElement||S,"pointerleave",x=>{x.pointerType!=="touch"&&o()});const MA=S.defaultView||window;return D(MA,"blur",()=>{k.clear(),f=v=null,clearTimeout(BA),o()}),D(S,"visibilitychange",()=>{S.hidden&&(k.clear(),f=v=null,clearTimeout(BA),o())}),()=>{clearTimeout(BA),U.forEach(x=>x())}}}const cA={create:uV,Shake:Wq,TUNE:wA};UA.CatController=cA,typeof module<"u"&&(module.exports=cA)}(typeof globalThis<"u"?globalThis:window);})();
(function(G){
"use strict";
const CatPose = G.CatPose;
const CatRig = G.CatRig;
const CatClips = G.CatClips;
if (!CatPose || !CatRig || !CatClips) return;
const {DEG, TAU} = CatClips.tools;
const COAT_LIST = Object.freeze(["black", "orange", "dog", "pug", "dachshund", "hamster", "rabbit", "cola", "yuanbao", "wubai"]);

// The cat portraits share the cat clips. Skin coordinates are in bone space,
// so markings follow the spine, head and limbs through turns and squash.
const sides = [-1, 1];
const legs = ["legFL", "legFR", "legBL", "legBR"];
const { sin, cos, PI, hypot } = Math;

// Ear angles are mirrored offsets so a clip's own ear flicks still show.
function earOffsets(pitch, roll, yaw) {
    return {
        earL: { pitch, roll: -roll, yaw },
        earR: { pitch, roll, yaw: -yaw }
    };
}
const presets = {
    squint: {
        eyes: { squint: 0.71, open: 0.85, brow: 0.14, pupil: -0.22, lookX: 0.54 },
        ...earOffsets(0.15, 0.42, 0.12)
    },
    grumpy: {
        eyes: { brow: 0.68, squint: 0.32, open: 0.91, lookY: -0.15 },
        ...earOffsets(0.07, 0.96, 0.17)
    },
    wide: {
        eyes: { open: 1.18, pupil: 0.35, brow: 0 }, fx: { question: 1 },
        ...earOffsets(-0.22, -0.16, -0.14)
    },
    happy: { eyes: { happy: 0.95 }, fx: { hearts: 0.8 }, ...earOffsets(-0.04, 0.11, 0.05) },
    pant: {
        eyes: { open: 0.57, squint: 0.45, brow: -0.18, lookX: 0.08, lookY: -0.25, pupil: -0.1 },
        mouth: { open: 0.32, tongue: 0.47 },
        fx: { steam: 0, sweat: 0 },
        ...earOffsets(0.11, 1.14, 0.18)
    },
    blank: {
        eyes: { squint: 0.42, open: 0.78, pupil: -0.1, lookX: -0.14, lookY: -0.18 },
        ...earOffsets(0.19, 0.29, 0.12)
    }
};
function applyExpression(pose, name, weight = 1) {
    const result = CatClips.tools.clone(pose);
    const preset = presets[name];
    if (!preset) return result;
    const amount = CatClips.tools.clamp(weight);
    for (const group of Object.keys(preset)) {
        const offset = group === "earL" || group === "earR";
        for (const [key, value] of Object.entries(preset[group])) {
            const base = result[group][key] ?? 0;
            result[group][key] = offset ? base + value * amount : CatClips.tools.mix(base, value, amount);
        }
    }
    return result;
}
G.CatExpressions = CatRig.expressions = { presets, apply: applyExpression, drawFx: drawExpressionFx };

// Front layer of CatRig.draw / drawFx. Use vector paths even in hosts without fonts.
function drawExpressionFx(ctx, s, fx, rig, phase) {
    if (!(fx.sweat || fx.steam || fx.question)) return;
    const p = rig.project(s.head);
    const side = p.x > rig.project(s.chest).x + 2 ? 1 : -1;
    const wobble = sin(TAU * phase);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineJoin = ctx.lineCap = "round";
    const alpha = ctx.globalAlpha;
    if (fx.steam > 0.01) {
        const mouth = rig.project(rig.hp(s, 0, -11, 24));
        const y = mouth.y - p.y;
        for (let i = 0; i < 2; i++) {
            const t = (phase + 0.5 * i + 0.12) % 1;
            ctx.globalAlpha = alpha * fx.steam * sin(PI * t);
            const reclined = s.headAxes.y.x < -0.5;
            const x = reclined ? 11 + t * 12 : side * (15 + 19 * t);
            const h = reclined ? y + 5 + 22 * t : y + 4 - 12 * t * t + 1.8 * sin(PI * t);
            ctx.save();
            ctx.translate(x, h);
            if (reclined) ctx.rotate(1.09);
            const size = (0.48 + 0.86 * t) * (i ? 0.75 : 1);
            ctx.scale((reclined ? 1 : side) * size, size);
            ctx.fillStyle = "#FBFFFF";
            ctx.strokeStyle = "#8BA8BF96";
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(-7, 1);
            ctx.quadraticCurveTo(-4, 0, -3, -2);
            ctx.bezierCurveTo(-2, -6, 4, -6, 4, -2);
            ctx.bezierCurveTo(10, -1, 6, 6, 1, 4);
            ctx.quadraticCurveTo(-2, 5, -7, 1);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }
    if (fx.sweat > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha * fx.sweat;
        const reclined = s.headAxes.y.x < -0.5;
        ctx.translate(reclined ? -12 : -side * 23, (reclined ? -21 : -15) + 1.6 * wobble);
        ctx.rotate(side * (0.31 + 0.13 * wobble));
        ctx.beginPath();
        ctx.moveTo(0, -6.4);
        ctx.bezierCurveTo(1, -4, 4.2, -1.2, 4.2, 1.6);
        ctx.bezierCurveTo(4.2, 7.4, -4.2, 7.4, -4.2, 1.6);
        ctx.quadraticCurveTo(-4.2, -0.5, 0, -6.4);
        ctx.fillStyle = "#48B7F6";
        ctx.strokeStyle = "#FAFFFF";
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();
        ellipse(ctx, { x: -1.5, y: 1.3 }, 0.85, 1.55, "#F2FEFF", 0.27);
        ctx.restore();
    }
    if (fx.question > 0.01) {
        ctx.globalAlpha = alpha * fx.question;
        ctx.translate(31, -26 + 1.2 * wobble);
        ellipse(ctx, { x: -7, y: 9 }, 2.1, 2.1, "#FFFFFF");
        ellipse(ctx, { x: 0, y: 0 }, 9, 9, "#FFFFFF");
        ctx.rotate(0.17);
        ctx.strokeStyle = "#475773";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-3, -2.6);
        ctx.bezierCurveTo(-2.8, -6.8, 3.3, -6.3, 3.3, -2.8);
        ctx.bezierCurveTo(3.3, -0.2, 0, -0.8, 0, 1.7);
        ctx.stroke();
        ellipse(ctx, { x: 0, y: 5 }, 1.23, 1.23, "#475773");
    }
    ctx.restore();
}

function ellipse(ctx, p, rx, ry, color, angle = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, angle, 0, TAU);
    ctx.fill();
}

function glow(ctx, p, rx, ry, color, angle = 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
}

// Trace the visible portion of a bone group against the rig's depth field.
// Only refine edges. The contour clips vector paint, independent of the DPR.
function onSkin(ctx, rig, mask, points, pad, hi, paint) {
    const projected = points.map(rig.project);
    const inside = (x, y) => {
        const surface = rig.depthAt(x, y, ~mask);
        if (surface > -1e8) return surface >= rig.depthAt(x, y, mask);
        // The rig softens the outer contour beyond the ellipsoid hull.
        // Extend only toward the head, never across gaps between legs.
        if (!(mask & (1 << rig.SKULL))) return false;
        const u = x + (projected[0].x - x) * 0.1,
            v = y + (projected[0].y - y) * 0.1;
        return rig.depthAt(u, v, ~mask) > -1e8 && rig.depthAt(x, y, mask) < -1e8;
    };
    clipContour(ctx, projected, pad, hi, inside, paint);
}

function clipContour(ctx, projected, pad, hi, inside, paint) {
    const xs = projected.map(p => p.x),
        ys = projected.map(p => p.y);
    const step = hi ? 0.74 : 1.65;
    const left = Math.min(...xs) - pad,
        top = Math.min(...ys) - pad;
    const cols = Math.ceil((Math.max(...xs) + pad - left) / step);
    const rows = Math.ceil((Math.max(...ys) + pad - top) / step);
    const prev = new Uint8Array(cols + 1);
    const edges = new Map();
    for (let j = 0; j <= rows; ++j) {
        let west = 0,
            nw = 0;
        for (let i = 0; i <= cols; ++i) {
            const x = left + i * step,
                y = top + j * step;
            const ne = prev[i],
                se = +(i > 0 && j > 0 && i < cols && j < rows && inside(x, y));
            if (i && j && (west !== se || ne !== se || nw !== se)) {
                // Edges are keyed by their half-grid coordinates.
                const key = 2 * (j * (cols + 1) + i);
                const topEdge = key - 2 * (cols + 1),
                    bottom = key;
                const right = key + 1,
                    leftEdge = key - 1;
                const enter = [],
                    exit = [];
                function edge(a, b, k) {
                    if (a !== b) (a ? enter : exit).push(k);
                }
                edge(nw, ne, topEdge);
                edge(ne, se, right);
                edge(se, west, bottom);
                edge(west, nw, leftEdge);
                for (let k = 0; k < enter.length; k++) edges.set(enter[k], exit[k]);
            }
            nw = ne;
            prev[i] = west = se;
        }
    }
    if (!edges.size) return;
    ctx.save();
    ctx.beginPath();
    for (const [start] of edges) {
        let k = start;
        do {
            const vertical = k % 2,
                idx = k >> 1;
            const x = left + (idx % (cols + 1)) * step,
                y = top + Math.floor(idx / (cols + 1)) * step;
            let lo = 0,
                high = step;
            const end = inside(x, y);
            for (let b = 0; b < 4; b++) {
                const d = (lo + high) / 2;
                if (inside(x - (vertical ? 0 : d), y - (vertical ? d : 0)) === end) lo = d;
                else high = d;
            }
            const u = x - (vertical ? 0 : high),
                v = y - (vertical ? high : 0);
            if (k === start) ctx.moveTo(u, v);
            else ctx.lineTo(u, v);
            const next = edges.get(k);
            edges.delete(k);
            k = next;
        } while (k !== start);
        ctx.closePath();
    }
    ctx.clip();
    paint();
    ctx.restore();
}

// A tapered ribbon on a curved surface. Clip at the silhouette normal,
// never connecting two visible runs across the hidden side.
function ribbon(ctx, sample, color, count = 30) {
    const edge = [];
    ctx.fillStyle = color;
    for (let i = 0; i <= count; ++i) {
        const pair = sample(i / count);
        if (pair) {
            if (!edge.length) {
                ctx.beginPath();
                ctx.moveTo(pair[0].x, pair[0].y);
            } else ctx.lineTo(pair[0].x, pair[0].y);
            edge.push(pair[1]);
        }
        if ((!pair || i === count) && edge.length) {
            for (const p of edge.reverse()) ctx.lineTo(p.x, p.y);
            ctx.fill();
            edge.length = 0;
        }
    }
}

function catEars(blue) {
    return (side, ear, hi) => {
        const n = hi ? 12 : 7;
        const a = -ear.pitch,
            b = -side * ear.splay + (ear.roll || 0),
            yaw = ear.yaw || 0;
        return Array.from({ length: n }, (_, j) => {
            const t = j / (n - 1);
            const h = (blue ? 12.8 : 19.6) * (1 - t);
            const w = (blue ? 4.2 : 1.7) + (blue ? 5.85 : 8.6) * t ** 0.82;
            const base = side * (blue ? 17.9 : 13.7);
            const dx = h * (side * (blue ? 0.22 : 0.205) - cos(a) * sin(b));
            const dz = h * sin(a);
            return {
                x: base + dx * cos(yaw) + dz * sin(yaw),
                y: 11.2 + h * cos(a) * cos(b),
                z: -1 + dz * cos(yaw) - dx * sin(yaw),
                a,
                b,
                hw: w,
                hh: blue ? 3.55 : 1.9,
                th: 0.56 * w
            };
        });
    };
}

function drawEars(ctx, s, pose, rig, blue, silver) {
    for (const sign of sides) {
        const ear = sign > 0 ? pose.earL : pose.earR;
        const rows = catEars(blue || silver)(sign, ear, true);
        const front = rig.project(s.headAxes.z).depth;
        const tilt = front * cos(ear.pitch) + rig.project(s.headAxes.y).depth * sin(ear.pitch);
        if (tilt < 0.28) continue;
        const point = (i, u) => {
            const r = rows[i],
                z = r.th * 0.84;
            const roll = ear.roll || 0, yaw = ear.yaw || 0;
            const w = u * sign * r.hw;
            const x = w * cos(roll) - z * sin(ear.pitch) * sin(roll);
            const y = w * sin(roll) + z * sin(ear.pitch) * cos(roll);
            const depth = z * cos(ear.pitch);
            return rig.project(rig.hp(s, r.x + x * cos(yaw) + depth * sin(yaw),
                r.y + y, r.z + depth * cos(yaw) - x * sin(yaw)));
        };
        const tip = point(1, 0),
            a = point(9, -0.7),
            b = point(9, 0.64);
        const m = point(5, 0);
        if (rig.depthAt(m.x, m.y, (1 << rig.EARL) | (1 << rig.EARR)) > m.depth + 1) continue;
        ctx.save();
        ctx.globalAlpha *= rig.smooth(tilt, 0.28, 0.55);
        const grad = ctx.createLinearGradient(tip.x, tip.y, b.x, b.y);
        grad.addColorStop(0, silver ? "#C98E91" : blue ? "#4A4C5B" : "#424241");
        grad.addColorStop(1, silver ? "#FFE3D9" : blue ? "#AA909C" : "#C7BBB1");
        ctx.fillStyle = grad;
        ctx.beginPath();
        const q = (p, t) => ctx.quadraticCurveTo(p.x, p.y, t.x, t.y);
        ctx.moveTo(a.x, a.y);
        q(point(0, -0.45), tip);
        q(point(0, 0.66), b);
        q(point(5, 0), a);
        ctx.fill();
        if (silver) {
            for (let j = 0; j < 6; j++) {
                const start = point(8, -0.52 + j * 0.17);
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                q(point(5, -0.4 + j * 0.16), point(3 + (j >> 1), 0.06 + j * 0.11));
                q(point(6, -0.16 + j * 0.16), point(9, -0.26 + j * 0.17));
                ctx.fillStyle = "#FFFFFACC";
                ctx.fill();
            }
        } else if (!blue) {
            ctx.strokeStyle = "#F7F5EA9E";
            ctx.lineWidth = 0.53;
            for (const j of [0, 1, 2]) {
                ctx.beginPath();
                const root = point(8 - j, -0.42);
                ctx.moveTo(root.x, root.y);
                q(point(5 - j, -0.32), point(5 - j, 0.35 - j * 0.09));
                ctx.stroke();
            }
        }
        ctx.restore();
    }
}

// A fixed scatter in surface coordinates keeps the silver guard hairs
// attached to the coat as the bones turn. Batch the two values separately.
function ticking(ctx, sample, count = 2300) {
    ctx.save();
    ctx.lineWidth = 0.255;
    for (const [offset, tone] of [
        [1, "#272A2A1C"],
        [2, "#FFFFEF2B"]
    ]) {
        ctx.strokeStyle = tone;
        ctx.beginPath();
        for (let i = offset; i < count; i += 2) {
            const u = (1 + i * 0.754877666 + 0.024 * sin(i * 247)) % 1,
                v = (1 + i * 0.569840291 + 0.036 * cos(i * 55)) % 1;
            const pair = sample(u, v, 0.48 + 0.34 * sin(i * 73));
            if (!pair) continue;
            ctx.moveTo(pair[0].x, pair[0].y);
            ctx.lineTo(pair[1].x, pair[1].y);
        }
        ctx.stroke();
    }
    ctx.restore();
}

function paintTorso(ctx, s, rig, coat, blue, hi, pose) {
    const { add, nrm, sub, cross, project, spine, back, up } = rig;
    const axis = nrm(sub(s.chest, s.pelvis));
    const dorsal = back(s),
        side = nrm(cross(dorsal, axis));
    const r = (blue || coat.silverShaded ? 18.6 : 13.6) * (1 + 0.27 * up(s)) * rig.clamp((28 / s._.sl) ** 0.25, 0.93, 1.13);
    const normal = a => add(add(rig.V(0, 0, 0), dorsal, cos(a)), side, sin(a));
    const at = (t, a) => project(add(spine(s, t), normal(a), r));
    const belly = at(0.46, PI);
    const direction = project(axis);
    const angle = Math.atan2(direction.y, direction.x);

    if (coat.silverShaded) {
        const facing = project(dorsal).depth;
        const back = at(0.45, 0);
        const forward = nrm(cross(side, sub(s.head, s.chest)));
        const bib = project(add(s.chest, forward, r * 0.81));
        const silver = rig.smooth(facing, -0.85, 0.3);
        ctx.save();
        ctx.globalAlpha *= silver;
        for (const t of [0.06, 0.6, 0.94]) {
            glow(ctx, at(t, 0), 37, 45, coat.silver, angle);
        }
        glow(ctx, back, 40, 8, "#575D68EB", angle);
        glow(ctx, project(s.pelvis), 30, 31, "#7F838FBC");
        ctx.globalAlpha *= rig.smooth(facing, 0.32, 0.64);
        if (ctx.globalAlpha > 0) {
            for (const t of [0.04, 0.31, 0.58, 0.84]) {
                glow(ctx, at(t, 0), 15, 5, "#515560A9", angle);
            }
        }
        ctx.restore();
        // Blend into the soft contact area under a flattened torso. The
        // renderer extends that silhouette past the depth-tested body.
        const prone = 1 - rig.smooth(s.spine.y - pose.root.y, 12, 21);
        if (prone > 0) {
            ctx.save();
            ctx.globalAlpha *= prone * silver;
            glow(ctx, belly, 31, 17, "#989FAAAD", angle);
            ctx.restore();
        }
        onSkin(ctx, rig, 1 << rig.BODY, [s.pelvis, s.chest, s.neck], 35, hi, () => {
            // Silver continues around the ribs. Keep the darker turn of the
            // flank even when the back is completely hidden by the belly.
            const ventral = rig.smooth(-facing, -0.5, 0.72);
            const [[bulge]] = britishShorthair.lumps(s, pose, rig);
            // Extend the coat to the belly sphere as it drops or inflates.
            // Use its intersection with each spine ray for markings and hairs.
            const surface = (t, a) => {
                const origin = spine(s, t), n = normal(a);
                const offset = sub(bulge.p, origin);
                const along = rig.dot(offset, n);
                const span = bulge.r ** 2 - rig.dot(offset, offset) + along ** 2;
                const radius = Math.max(r, along + Math.sqrt(Math.max(0, span)));
                return project(add(origin, n, radius));
            };
            const center = project(rig.lerpV(spine(s, 0.48), bulge.p, 0.65));
            ctx.save();
            ctx.globalAlpha *= (0.19 + 0.81 * ventral) * (1 - 0.85 * prone * silver);
            ctx.translate(center.x, center.y);
            ctx.rotate(angle);
            ctx.scale(r + 2 + 0.55 * hypot(direction.x, direction.y) * s._.sl, Math.max(r, bulge.r) + 3);
            const fur = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            fur.addColorStop(0, "#C7C9CC");
            fur.addColorStop(0.55, "#B7BBC1");
            fur.addColorStop(1, "#9197A1");
            ctx.fillStyle = fur;
            ctx.fillRect(-3, -3, 6, 6);
            ctx.restore();

            // Follow the curve of the ribs from each flank toward the midline.
            // Feather the bands by layering broad and narrow tapered strokes.
            for (const sign of sides) {
                for (const t of [0.22, 0.43, 0.64, 0.84]) {
                    for (const width of [0.09, 0.053, 0.026]) {
                        ribbon(ctx, u => {
                            const a = sign * (1.04 + u * 1.98);
                            if (project(normal(a)).depth < 0.06) return;
                            const arc = t - 0.09 * sin(PI * u) + 0.018 * sin(11 * u + 17 * t);
                            const w = width * sin(PI * u) ** 0.7;
                            return sides.map(k => surface(arc + k * w, a));
                        }, "#646A750A", 18);
                    }
                }
            }
            // Two small warm highlights, separated by a silver midriff.
            ctx.save();
            ctx.globalAlpha *= rig.smooth(project(forward).depth, -0.12, 0.54);
            glow(ctx, bib, 17, 15, "#F0EEE7");
            ctx.restore();
            ctx.save();
            ctx.globalAlpha *= ventral;
            glow(ctx, belly, 21, 13, "#D6D7D8AD", angle);
            glow(ctx, at(0.90, PI), 12, 15, "#EEEDE7", angle);
            glow(ctx, at(0.01, PI), 13, 14, "#EEECE5", angle);
            ctx.restore();
            if (hi) ticking(ctx, (u, v, length) => {
                const a = (v - 0.5) * TAU, t = u * 1.76 - 0.38;
                const visible = project(normal(a)).depth;
                if (visible <= 0) return;
                length *= rig.smooth(visible, 0, 0.42);
                return [surface(t, a), surface(t - 0.062 * length, a + 0.1 * sin(a) * length)];
            }, 3900);
        });
        return;
    }
    glow(ctx, at(0.42, 0), 36, 23, "#F9FBFF55", angle);
    if (project(dorsal).depth < 0.79) {
        glow(ctx, belly, 36, 22, blue ? coat.velvetLight : coat.cream, angle);
        glow(ctx, belly, 28, 15, blue ? "#D1DAE582" : "#FFF8EBDD", angle);
    }

    if (blue) return;

    glow(ctx, at(0.45, 0), 42, 24, "#454844B2", angle);
    glow(ctx, project(s.chest), 27, 26, "#6F716E87", angle);
    glow(ctx, at(0.52, PI), 37, 28, "#F1F1E7C5", angle);
    const throat = nrm(sub(s.head, s.chest));
    const forward = nrm(cross(side, throat));
    const bib = project(add(s.chest, forward, r));
    if (project(forward).depth > -0.2) glow(ctx, bib, 16, 18, coat.cream);

    // The silver undercoat spans the joints. Fade the turn of each
    // shoulder and haunch into the flank before clipping the ink.
    for (const name of legs) {
        const leg = s[name];
        const center = project(leg._front ? s.chest : s.pelvis);
        const hip = project(leg.hip);
        const near = rig.smooth(hip.depth - center.depth, -6, 4);
        if (!near) continue;
        const joint = project(rig.lerpV(leg.hip, leg.knee, 0.28));
        ctx.save();
        ctx.globalAlpha *= near;
        glow(ctx, joint, leg._front ? 13 : 16, 15, "#797D78A9");
        ctx.restore();
    }

    onSkin(ctx, rig, 1 << rig.BODY, [s.pelvis, s.chest, s.neck], 28, hi, () =>
        paintTabbyMarkings(ctx, s, rig, coat, hi, { at, normal, side, throat, forward, r })
    );
}

function paintTabbyMarkings(ctx, s, rig, coat, hi, { at, normal, side, throat, forward, r }) {
    const { project, add } = rig;
    const ink = coat.blotch;
    const visible = a => project(normal(a)).depth > -0.05;
    // Unwrap the coat onto spine distance and angle from the dorsal line.
    for (const sign of sides) {
        ribbon(
            ctx,
            t => {
                const a = sign * (0.42 + 0.038 * sin(PI * t));
                const w = 0.083 + 0.065 * sin(PI * t);
                return visible(a) && sides.map(k => at(1.31 * t - 0.18, a + k * w * sin(PI * t) ** 0.62));
            },
            coat.blotchSoft
        );
        ribbon(
            ctx,
            t => {
                const a = sign * (0.06 + 1.68 * t);
                const w = sin(PI * t) ** 0.52 * (0.153 - 0.071 * cos(4 * PI * t));
                return (
                    visible(a) && sides.map(k => at(0.966 - 0.09 * sin(PI * t) + 0.054 * sin(TAU * t) + k * w, a))
                );
            },
            ink
        );
        // The open end curls toward the shoulder. Keep silver between flank and thigh.
        ribbon(
            ctx,
            t => {
                const phi = 0.27 + 5.06 * t;
                const w = sin(PI * t) ** 0.47;
                const a = sign * (1.424 + 0.65 * sin(phi) + 0.05 * sin(3 * phi));
                return (
                    visible(a) &&
                    sides.map(k =>
                        at(
                            0.459 + (0.169 + k * (0.079 + 0.015 * sin(5 * phi)) * w) * cos(phi),
                            a + sign * k * 0.22 * w * sin(phi)
                        )
                    )
                );
            },
            ink,
            48
        );
        ribbon(
            ctx,
            t => {
                const a = sign * (1.21 + 0.45 * t);
                const w = 0.05 * sin(PI * t) ** 0.55;
                return visible(a) && sides.map(k => at(0.464 + 0.026 * cos(PI * t) + k * w, a));
            },
            ink
        );
        ribbon(
            ctx,
            t => {
                const a = sign * (0.34 + 1.88 * t);
                return visible(a) && sides.map(k => at(-0.06 + 0.1 * cos(PI * t) + k * 0.074 * sin(PI * t), a));
            },
            ink
        );
    }
    ribbon(
        ctx,
        t =>
            visible(0) &&
            sides.map(k => at(-0.27 + 1.62 * t, k * (0.16 + 0.05 * cos(4 * PI * t)) * sin(PI * t) ** 0.45)),
        ink
    );
    if (hi)
        ticking(ctx, (u, v, length) => {
            const a = 5 * (v - 0.5),
                t = u * 1.29 - 0.14;
            return visible(a) && [at(t, a), at(t - 0.063 * length, a + 0.08 * length * sin(a))];
        });
    // The chest rounds off the end of the spine. Its two arcs dip at the sternum.
    if (hi && project(forward).depth > -0.2) {
        ticking(
            ctx,
            (u, v, length) => {
                const a = 3.36 * (u - 0.5);
                const n = add(add(rig.V(0, 0, 0), forward, cos(a)), side, sin(a));
                if (project(n).depth < 0) return;
                const tuft = add(add(s.chest, n, r - 1.3), throat, v * 23 - 9);
                return [project(tuft), project(add(tuft, throat, -2.1 * length))];
            },
            480
        );
    }
    for (const d of [-1, 4.5]) {
        ribbon(
            ctx,
            t => {
                const a = 3.43 * (t - 0.5);
                const n = add(add(rig.V(0, 0, 0), forward, cos(a)), side, sin(a));
                const h = d + 5 * (1 - cos(a));
                return (
                    project(n).depth > -0.05 &&
                    sides.map(k =>
                        project(
                            add(
                                add(s.chest, n, r - 1.3),
                                throat,
                                h + k * (1.26 + 0.24 * cos(a * 7)) * sin(PI * t) ** 0.45
                            )
                        )
                    )
                );
            },
            d < 0 ? "#323330D9" : "#52524ECC"
        );
    }
}

function paintLeg(ctx, s, leg, rig, coat, blue, hi, reclining = false) {
    const { project, sub, add, lerpV, bez, nrm, cross } = rig;
    const end = project(leg.foot);

    if (blue) {
        glow(ctx, end, 13, 13, "#44526379");
        glow(ctx, end, 8, 8, "#A8B5C391");
    }
    const u = project(rig.dir(s, leg.dir));
    const pads = u.depth > 0.46 && leg.dir.y < -0.52;
    if (!blue) {
        const base = lerpV(leg.hip, leg._front ? s.chest : s.pelvis, 0.22);
        const ctrl = lerpV(lerpV(leg.hip, leg.paw, 0.5), leg.knee, 1.7);
        const knee = project(leg.knee);
        const tilt = Math.atan2(end.y - knee.y, end.x - knee.x);
        const silver = coat.silverShaded;
        glow(ctx, knee, 12, 9, silver ? "#999DA593" : "#73756F75", tilt);
        glow(ctx, end, 16, 11, silver ? "#828791B8" : coat.pawShade, tilt);
        glow(ctx, { x: end.x - 1.1, y: end.y - 1.6 }, 7.6, 6.8, silver ? "#FBFAF5E8" : "#D0D0C9C0", tilt);
        const bands = silver ? [0.3, 0.48, 0.66, 0.85] : leg._front ? [0.35, 0.57, 0.81] : [0.4, 0.65];
        for (const t of bands) {
            const center = bez(base, ctrl, leg.paw, t);
            const dir = nrm(sub(bez(base, ctrl, leg.paw, t + 0.03), bez(base, ctrl, leg.paw, t - 0.03)));
            const right = nrm(cross(dir, rig.V(0, rig.SE, rig.CE)), rig.V(1, 0, 0));
            const front = cross(right, dir);
            const radius = silver ? (leg._front ? 8.3 : 9.7) - 3 * t : leg._front ? 5.6 : 7.6 - 2.4 * t;
            ribbon(
                ctx,
                f => {
                    const a = (f - 0.5) * PI;
                    const p = add(add(center, right, (radius + 1.4) * sin(a)), front, radius * cos(a));
                    const w = silver ? 1.28 - 0.48 * t : t > 0.8 ? 0.52 : 1.58;
                    const fringe = 0.14 * cos(13 * a + 5 * t) + 0.36 * sin(4 * a);
                    return sides.map(k => project(add(p, dir, k * w * (1 + 0.17 * cos(5 * a)) + fringe)));
                },
                silver ? "#73788188" : t > 0.8 ? "#4648438A" : "#2B2C2BDB",
                36
            );
        }

        if (hi) {
            const hip = project(leg.hip);
            const axis = Math.atan2(hip.y - end.y, hip.x - end.x);
            ticking(
                ctx,
                (u, v, length) => {
                    const mid = project(bez(base, ctrl, leg.paw, u));
                    const x = mid.x + (v - 0.5) * 12.5 * sin(axis),
                        y = mid.y - (v - 0.5) * 12.5 * cos(axis);
                    return [
                        { x, y },
                        { x: x - 2 * length * cos(axis), y: y - 2 * length * sin(axis) }
                    ];
                },
                180
            );
        }
        if (!pads && !silver) {
            const wrist = project(bez(base, ctrl, leg.paw, 0.86));
            for (const k of sides) {
                ellipse(ctx, { x: wrist.x + 2.5 * k, y: wrist.y + 0.9 * k }, 1.1, 0.42, coat.smoke, 0.37 * k);
            }
        }
    }
    if (pads) {
        const pad = coat.silverShaded ? "#BC8287" : blue ? "#494555" : "#79545A";
        // The toes point away from the wrist. Include the paw tip so a
        // curled forefoot still has an axis when the forearm is foreshortened.
        let center = end;
        if (reclining) {
            const wrist = project(leg.knee);
            const tip = project(lerpV(leg.foot, leg.toe, 0.25));
            const base = hypot(tip.x - wrist.x, tip.y - wrist.y) < 1 ? project(leg.hip) : wrist;
            ctx.save();
            ctx.translate(end.x, end.y);
            ctx.rotate(Math.atan2(tip.x - base.x, base.y - tip.y));
            center = { x: 0, y: 0.45 };
        }
        ellipse(ctx, center, 2.15, 1.65, pad);
        for (const k of [-1, 0, 1])
            ellipse(ctx, { x: center.x + k * 2.22, y: center.y - 2.8 + 0.6 * k * k }, 0.86, 1, pad);
        if (reclining) ctx.restore();
    } else if ((blue ? u.depth > 0.53 : u.depth > -0.08) && Math.abs(leg.dir.y) < 0.5) {
        ctx.strokeStyle = blue ? "#3F45599E" : "#454740D9";
        ctx.lineWidth = blue ? 0.54 : 0.61;
        ctx.beginPath();
        for (const k of sides) {
            const x = end.x + u.x * (blue ? 3 : 4.5) + (blue ? 1.43 : 1.52 - 0.58 * Math.abs(u.x)) * k,
                y = end.y + u.y * (blue ? 3 : 2.6);
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x - 0.24 * k, y + 1.1, x + 0.16 * k, y + 2.2);
        }
        ctx.stroke();
    }
}

function paintTail(ctx, s, rig, coat, blue) {
    const p = s.tail.map(rig.project);
    ctx.lineCap = "round";
    if (coat.silverShaded) {
        ctx.fillStyle = "#B2B5BC";
        ctx.fillRect(p[0].x - 60, p[0].y - 60, 120, 120);
        for (let i = 1; i <= 11; i += 2) {
            const a = p[i], b = p[i + 1];
            const angle = Math.atan2(b.y - a.y, b.x - a.x);
            const w = hypot(b.x - a.x, b.y - a.y);
            const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            const shade = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            shade.addColorStop(0, "#797D87A9");
            shade.addColorStop(0.5, i < 7 ? coat.smoke : "#5C606A");
            shade.addColorStop(1, "#777983C5");
            ellipse(ctx, center, 0.65 * w + 0.22, s._.tr(i) + 2.4, shade, angle);
        }
        ellipse(ctx, p[12], 5.8, 5.8, "#555964");
        glow(ctx, p[12], 5.6, 5.6, "#36394297");
        return;
    }
    if (!blue) {
        for (const i of [1, 3, 5, 7, 9]) {
            const a = p[i],
                b = p[i + 1];
            const angle = Math.atan2(b.y - a.y, b.x - a.x);
            const d = hypot(b.x - a.x, b.y - a.y);
            ellipse(
                ctx,
                { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
                d * (i === 9 ? 0.43 : 0.58) + 0.46,
                s._.tr(i) + 3.2,
                coat.blotch,
                angle
            );
        }
        ctx.strokeStyle = coat.blotch;
        ctx.lineWidth = 6.6;
        ctx.beginPath();
        ctx.moveTo(p[11].x, p[11].y);
        ctx.lineTo(p[12].x, p[12].y);
        ctx.stroke();
    }

    if (blue) glow(ctx, p[10], 16, 14, "#DCE6F939");
}

function portrait(ctx, s, pose, rig, { coat, hi }) {
    const blue = coat === CatRig.COATS.yuanbao;
    const { project } = rig;
    ctx.lineCap = ctx.lineJoin = "round";
    paintTorso(ctx, s, rig, coat, blue, hi, pose);
    const inflated = pose.chest.inflate > 0;
    if (inflated) {
        if (!coat.silverShaded) {
            const belly = project(rig.add(rig.spine(s, 0.42), rig.back(s), -17));
            const radius = 17 + pose.chest.inflate;
            glow(ctx, { x: belly.x, y: belly.y + 4 }, radius * 1.35, radius, blue ? "#515C78DE" : "#A7B0C9B5");
            glow(ctx, { x: belly.x - 1, y: belly.y - 5 }, radius * 1.3, radius * 1.12, blue ? "#C3D0DB" : "#FFFFFF");
        }
        for (const key of legs) {
            const p = project(s[key].foot);
            glow(ctx, { x: p.x + 0.5, y: p.y + 3 }, 11, 10, blue ? "#3A425DAD" : "#757A9177");
        }
    }
    legs.forEach((name, i) => {
        const l = s[name];
        if (blue && !inflated) {
            const p = project(l.foot);
            if (rig.depthAt(p.x, p.y, 1 << (i + 1)) < p.depth + 3) paintLeg(ctx, s, l, rig, coat, blue, hi);
        } else
            onSkin(ctx, rig, 1 << (i + 1), [l.hip, l.knee, l.foot], 13, hi, () =>
                paintLeg(ctx, s, l, rig, coat, blue, hi, inflated)
            );
    });
    onSkin(ctx, rig, 1 << rig.TAIL, s.tail, 8, hi, () => paintTail(ctx, s, rig, coat, blue));

    const head = (1 << rig.SKULL) | (1 << rig.EARL) | (1 << rig.EARR);
    onSkin(ctx, rig, head, [s.head], 34, hi, () => paintHead(ctx, s, pose, rig, coat, blue, hi));
}

function paintHead(ctx, s, pose, rig, coat, blue, hi) {
    const { project, decal, smooth, DIM } = rig;
    const eyes = pose.eyes;
    const silver = coat.silverShaded;
    const p = project(s.head);
    const shade = ctx.createRadialGradient(p.x - 4, p.y - 8, 1, p.x, p.y, blue || silver ? 28 : 22);
    shade.addColorStop(0, silver ? "#E1E2E3" : blue ? "#929BA7" : "#E6E5DC");
    shade.addColorStop(0.56, silver ? "#CACCD1" : blue ? coat.fur : "#C4C6BF");
    shade.addColorStop(1, silver ? "#A2A5AE" : blue ? "#6F7783" : "#90938F");
    ctx.fillStyle = shade;
    ctx.fillRect(p.x - 35, p.y - 35, 70, 70);

    const front = decal(s, 0, 0);
    function pt(d, x, y) {
        const q = d(x, y);
        return { x: q.u, y: q.v };
    }
    if (silver) {
        const top = project(rig.hp(s, 0, 20, -5));
        const axis = project(s.headAxes.x);
        const tilt = Math.atan2(axis.y, axis.x);
        glow(ctx, top, 32, 19, coat.silver, tilt);
        if (project(s.headAxes.z).depth < 0) glow(ctx, project(rig.hp(s, 0, 4, -21)), 25, 25, coat.silver);
        if (front(0, 0).f > 0) {
            glow(ctx, pt(front, 0, 2), 9, 17, "#767982C5", tilt);
            glow(ctx, pt(front, 0, -14), 26, 12, coat.cream, tilt);
        }
        for (const k of sides) {
            const temple = decal(s, k * 0.76, -0.1);
            if (temple(0, 0).f > 0) {
                glow(ctx, pt(temple, 0, -2), 14, 9, "#848792B9", tilt);
                glow(ctx, pt(temple, 0, -10), 14, 8, "#FCFBF7EA", tilt);
            }
            const eye = decal(s, k * DIM.eyeAz, DIM.eyeEl);
            if (eye(0, 0).f > 0) {
                glow(ctx, pt(eye, -k * 4, 3), 10, 11, "#FFFDEFFF", tilt);
                glow(ctx, pt(eye, k * 2, -5), 11, 5, "#FDFBF9E0", tilt);
            }
            // The two peaks terminate just inside the inner eye corners.
            for (const outer of [false, true]) {
                ribbon(ctx, t => {
                    const a = k * (outer ? 0.28 + 0.17 * t : 0.035 + 0.245 * t);
                    const el = outer ? 1.05 - 0.83 * t : 0.29 + 0.76 * t;
                    const d = decal(s, a, el);
                    const w = (1.12 + 0.24 * cos(TAU * t * 2)) * sin(PI * t) ** 0.42;
                    return d(0, 0).f > 0 && sides.map(j => pt(d, j * w + 0.31 * sin(8 * t), 0));
                }, "#60646E72");
            }
            for (const lower of [false, true]) {
                ribbon(ctx, t => {
                    const d = decal(s, k * (0.72 + 0.71 * t), (lower ? -0.13 : 0.12) - 0.16 * sin(PI * t));
                    return d(0, 0).f > 0 && sides.map(j => pt(d, 0, j * 1.16 * sin(PI * t) ** 0.6));
                }, lower ? "#75798445" : "#5459667C");
            }
        }
        if (hi) ticking(ctx, (u, v, length) => {
            const az = TAU * (u - 0.5), el = 2.44 * v - 1;
            const d = decal(s, az, el);
            if (d(0, 0).f < 0) return;
            return [pt(d, 0, 0), pt(d, 1.9 * length * sin(2 * az), 1.8 * length * sin(2 * el))];
        }, 5600);
    } else if (!blue) {
        const [rx, ry, rz] = DIM.skull;
        // Parametrize both the M and crown on the same ellipsoid so the
        // outer stripes meet the two peaks at every viewing angle.
        const view = [s.headAxes.x, s.headAxes.y, s.headAxes.z].map(axis => project(axis).depth);
        const crown = (x, a) => project(rig.hp(s, rx * sin(x), ry * cos(x) * sin(a), rz * cos(x) * cos(a)));
        const visible = (x, a) => view[0] * sin(x) + cos(x) * (view[1] * sin(a) + view[2] * cos(a)) > -0.02;
        const peakX = 0.19,
            peakA = 0.91;
        if (front(0, 5).f > 0) {
            glow(ctx, pt(front, 0, 5), 10, 17, coat.silver);
            glow(ctx, pt(front, 0, -4), 4, 8, "#9B989290");
        }
        // Pale spectacles, a smoky mask and an ivory muzzle around the nose.
        for (const k of sides) {
            const side = decal(s, k * 0.66, 0.04);
            if (side(0, 0).f <= 0) continue;
            glow(ctx, pt(side, 0, -2), 17, 14, "#454645D5");
            glow(ctx, pt(side, k * 5, 6), 11, 9, "#6A6E6B7B");
            glow(ctx, pt(side, -k * 3, 5), 11, 6, coat.silver);
            glow(ctx, pt(side, -k * 2, -4), 10, 4.5, coat.silver);
            const eye = decal(s, k * DIM.eyeAz, DIM.eyeEl);
            if (eye(0, 0).f < 0.15) continue;
            ribbon(
                ctx,
                t => {
                    const x = k * (2 * t - 1) * 7.8;
                    return sides.map(j => pt(eye, x, k * x * 0.14 - (6.85 + j * 1.4) * sin(PI * t) ** 0.62));
                },
                "#FCFBF1DD",
                20
            );
            ribbon(
                ctx,
                t => {
                    const x = k * (2 * t - 1) * 8.2;
                    return sides.map(j => pt(eye, x, k * x * 0.12 + (6.9 + j * 1.3) * sin(PI * t) ** 0.64));
                },
                "#FAF9F0C9",
                20
            );
        }
        for (const k of [-1, 0, 1]) {
            ribbon(
                ctx,
                t => {
                    const start = k ? peakA - 0.07 : 0.87;
                    const a = start + t * (2.96 - start);
                    const x = k * (peakX + 0.09 * sin(PI * t) - 0.023 * sin(7 * PI * t));
                    const taper = (1 - t ** 8) * (k ? 1 : Math.min(1, 12 * t));
                    const w = (0.031 + 0.036 * sin(PI * t) ** 0.68 + 0.008 * cos(12 * PI * t)) * taper;
                    return visible(x, a) && sides.map(j => crown(x + j * w, a));
                },
                coat.blotch,
                46
            );
        }
        for (const k of sides) {
            ribbon(
                ctx,
                t => {
                    const x = k * peakX * t;
                    const a = 0.465 + (peakA - 0.465) * t + 0.023 * sin(TAU * t);
                    return visible(x, a) && sides.map(j => crown(x, a + j * (0.066 + 0.014 * cos(4 * PI * t))));
                },
                coat.blotch
            );
            ribbon(
                ctx,
                t => {
                    const x = k * (peakX + 0.075 * t + 0.013 * sin(3 * PI * t));
                    const a = peakA - 0.71 * t;
                    return (
                        visible(x, a) &&
                        sides.map(j => crown(x + j * (0.038 - 0.021 * t + 0.007 * cos(4 * PI * t)), a))
                    );
                },
                coat.blotch
            );
            // Narrow broken stripes either side of the bridge, flaring to the temples.
            for (const outer of [false, true]) {
                ribbon(
                    ctx,
                    t => {
                        const x =
                            k *
                            (outer
                                ? 0.34 + 0.14 * t + 0.037 * sin(TAU * t)
                                : 0.09 + 0.048 * t + 0.008 * sin(TAU * t));
                        const a = outer ? 0.48 + 1.52 * t : 0.007 + 0.46 * t;
                        const w = (outer ? 0.043 : 0.023) * sin(PI * t) ** 0.57 * (1 + 0.23 * sin(5 * PI * t));
                        return visible(x, a) && sides.map(j => crown(x + j * w, a));
                    },
                    outer ? coat.blotchSoft : "#2D2D2C"
                );
            }
            for (const lower of [false, true]) {
                ribbon(
                    ctx,
                    t => {
                        const a = k * ((lower ? 0.54 : 0.68) + (lower ? 0.85 : 0.68) * t);
                        const el = lower
                            ? -0.12 - 0.15 * sin(PI * t) - 0.1 * t
                            : 0.17 - 0.11 * sin(PI * t) + 0.17 * t;
                        const d = decal(s, a, el);
                        return (
                            d(0, 0).f > -0.02 &&
                            sides.map(j =>
                                pt(
                                    d,
                                    0,
                                    j *
                                        ((lower ? 0.35 : 0.65) + 0.73 * sin(PI * t) + 0.11 * sin(8 * PI * t)) *
                                        (1 - t ** 2.2)
                                )
                            )
                        );
                    },
                    lower ? "#42433DB3" : "#2B2C28BE"
                );
            }
        }
        if (hi)
            ticking(ctx, (u, v, length) => {
                const x = (u - 0.5) * 2.76,
                    a = 4.3 * v - 1.18;
                return (
                    visible(x, a) && [
                        crown(x, a),
                        crown(x + 0.088 * sin(2 * x) * length, a + 0.088 * length * sin(2 * a))
                    ]
                );
            });
    }

    for (const k of sides) {
        const cheek = decal(s, k * 0.41, -0.31);
        if (cheek(0, 0).f > 0) {
            glow(ctx, pt(cheek, k * 4, -1), blue ? 12 : 8, blue ? 9 : 7, blue ? coat.velvetLight : "#ECEAE4E0");
            glow(ctx, pt(cheek, -k * 3, -0.6), 7, 6, blue ? "#DFE8F4BF" : "#FFFFF4EC");
        }
    }
    drawEars(ctx, s, pose, rig, blue, silver);
    if (silver && front(0, -9).f > 0) {
        for (const k of sides) glow(ctx, pt(front, k * 5, -9), 10, 7, "#FFFFFF");
    }
    if (front(0, -14).f > 0) glow(ctx, pt(front, 0, -14), 8, 5, blue ? "#C7D1DD75" : "#FFF9F0D0");
    const alpha = ctx.globalAlpha;
    paintEyes(ctx, s, rig, eyes, coat, blue, pt);
    const facing = front(0, -5).f;
    ctx.globalAlpha = alpha * smooth(facing, -0.2, 0.06);
    if (ctx.globalAlpha < 0.01) return;
    const nose = (x, y) => {
        const d = pt(front, x, -5.7 + y);
        const v = project(s.headAxes.z);
        const reach = 3.8 * Math.max(0, 1 - Math.abs(x) / 11);
        return { x: d.x + reach * v.x, y: d.y + reach * v.y };
    };
    if (facing < 0.15) {
        // At grazing angles only the projecting nose is still visible.
        ellipse(ctx, nose(0, 0), 1.31, 1.4, blue ? "#23252A" : "#4D3335");
        return;
    }
    const move = p => ctx.moveTo(p.x, p.y);
    const curve = (p, t) => ctx.quadraticCurveTo(p.x, p.y, t.x, t.y);
    ctx.strokeStyle = blue ? "#303641" : "#353134";
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    move(nose(0, -1));
    curve(nose(0, -2), nose(0, -2.6));
    if (pose.mouth.open < 0.1 && !(pose.mouth.tongue > 0.1))
        for (const k of sides) {
            move(nose(0, -2.6));
            curve(nose(k * 2.7, -5.8), nose(k * 5.4, -3));
        }
    ctx.stroke();
    if (pose.mouth.tongue > 0.1) {
        // Project both lips and the tongue onto the muzzle. The lower lip
        // follows the jaw, leaving a small crescent of pink inside the mouth.
        const gape = pose.mouth.open;
        const w = 3 + 2.5 * gape, bottom = -3.45 - 14.2 * gape;
        ctx.fillStyle = blue ? "#302333" : "#432733";
        ctx.beginPath();
        move(nose(0, -2.55));
        curve(nose(-1.35, -3.12), nose(-0.8 * w, -3.28));
        curve(nose(-1.1 * w, -3.45), nose(-w, -4.3));
        curve(nose(-0.92 * w, bottom), nose(0, bottom));
        curve(nose(0.92 * w, bottom), nose(w, -4.3));
        curve(nose(1.1 * w, -3.45), nose(0.8 * w, -3.28));
        curve(nose(1.35, -3.12), nose(0, -2.55));
        ctx.fill();
        const tip = nose(0, bottom - 0.46), top = nose(0, bottom + 0.96 + 2.8 * pose.mouth.tongue);
        const pink = ctx.createLinearGradient(top.x, top.y, tip.x, tip.y);
        pink.addColorStop(0, "#C27581");
        pink.addColorStop(1, "#FFA6AF");
        ctx.fillStyle = pink;
        const half = w * 0.61;
        ctx.beginPath();
        move(nose(-half, bottom + 1.07));
        curve(nose(0, bottom + 0.85 + 5.6 * pose.mouth.tongue), nose(half, bottom + 1.07));
        curve(nose(half * 0.9, bottom - 0.58), nose(0, bottom - 0.58));
        curve(nose(-half * 0.9, bottom - 0.58), nose(-half, bottom + 1.07));
        ctx.fill();
    }
    ctx.fillStyle = coat.nose || (blue ? "#23252A" : "#A85D5D");
    ctx.strokeStyle = silver ? coat.lid : "#1E1B1A";
    ctx.lineWidth = silver ? 0.86 : blue ? 0.42 : 0.86;
    ctx.beginPath();
    move(nose(0, -1.9));
    const width = silver ? 7.3 : 5.7;
    curve(nose(-width, 1.95), nose(0, 1.4));
    curve(nose(width, 1.95), nose(0, -1.9));
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, nose(-0.52, 0.56), 0.58, 0.22, "#FFFFFF55");
    for (const k of sides) {
        if (decal(s, k * 0.56, -0.3)(0, 0).f < 0.28) continue;
        for (const [x, y] of [
            [4, 0],
            [6, -0.85],
            [4, -1.7]
        ])
            ellipse(ctx, nose(k * x, y), 0.37, 0.37, "#303039AA");

        for (const j of blue ? [0, 1] : [0, 1, 2]) {
            ctx.strokeStyle = blue ? "#E7ECF489" : "#FFFEF7E0";
            ctx.lineWidth = 0.41;
            ctx.beginPath();
            move(nose(k * 7, (silver ? -2.5 : -1) - j * 1.85));
            curve(nose(k * 17, (silver ? -1.2 : 1) - 3 * j), nose(k * (blue ? 33 : 31 - j * 3), (silver ? -3 : -1) - j * 5.7));
            ctx.stroke();
        }
    }
}

function paintEyes(ctx, s, rig, eyes, coat, blue, pt) {
    const { decal, smooth, DIM } = rig;
    const silver = coat.silverShaded;
    const round = blue || silver;
    const squint = eyes.squint || 0, brow = eyes.brow || 0, pupil = eyes.pupil || 0;
    const alpha = ctx.globalAlpha;
    for (const k of sides) {
        const eye = decal(s, k * DIM.eyeAz, DIM.eyeEl);
        const f = eye(0, 0).f;
        if (f <= 0.04) continue;
        ctx.globalAlpha = alpha * smooth(f, 0.04, 0.24);
        // Keep pawBoth and dangling (up to 1.12) pixel-identical on older coats.
        const legacy = !silver && !pupil && !squint && !brow;
        const r = DIM.eyeR * (1 + 0.27 * Math.max(0, pupil)),
            open = Math.min(legacy ? 1.06 : 1.22, eyes.open) * (1 - eyes.happy);
        const edge = (a, b) => {
            const x = r * cos(a);
            let y = r * sin(a) * b;
            // Brow is the cant of the lid itself. Both arcs meet at the
            // corners of the eye and form a single mask for iris and pupil.
            if (squint || brow) {
                const arc = Math.abs(sin(a)) ** (1 - 0.32 * squint);
                const corner = -0.52 * squint * squint;
                const mid = y >= 0 ? 1 - 1.55 * squint : -1;
                y = r * b * (corner + (mid - corner) * arc)
                    + k * x * brow * (y >= 0 ? 0.49 : 0.49 - 0.38 * arc);
            }
            return pt(eye, x, y + (round ? 0 : k * x * 0.18));
        };
        const line = (points, color, width) => {
            ctx.strokeStyle = color;
            rig.strokeDecal(ctx, points, false, width, 0.65);
        };
        if (eyes.dizzy > 0.5) {
            line(
                Array.from({ length: 44 }, (_, j) => {
                    const a = j * 0.3 + eyes.phase;
                    return eye(((k * r * j) / 43) * cos(a), ((r * j) / 43) * sin(a));
                }),
                coat.lid,
                1.65
            );
            continue;
        }
        if (open < 0.23) {
            line(
                Array.from({ length: 18 }, (_, j) => {
                    const t = j / 8.5 - 1;
                    return eye(r * t, (eyes.happy > 0.45 ? 1 : -1) * (1 - t * t) * 2.75);
                }),
                coat.lid,
                1.65
            );
            continue;
        }
        const top = edge(PI / 2, open),
            bottom = edge(-PI / 2, open);
        const iris = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
        iris.addColorStop(0, silver ? "#869660" : blue ? "#965225" : "#677A56");
        iris.addColorStop(0.55, coat.eye);
        iris.addColorStop(1, silver ? "#DFEAAD" : blue ? "#FFE38A" : "#E4EBCF");
        const cen = pt(eye, 0, 0);
        glow(ctx, cen, r * 1.2, r * 1.24, "#17192475");
        if (silver && !(squint || brow)) {
            line(Array.from({ length: 12 }, (_, i) => eye(k * (r - 1 + i * 0.39), i * 0.19)), coat.lid, 1.1);
        }
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 48; i++) {
            const q = edge((TAU * i) / 48, open * (round ? 1 : 0.77));
            if (i) ctx.lineTo(q.x, q.y);
            else ctx.moveTo(q.x, q.y);
        }
        ctx.closePath();
        ctx.fillStyle = iris;
        ctx.fill();
        ctx.strokeStyle = coat.lid;
        ctx.lineWidth = silver ? 1.48 : blue ? 0.97 : 0.94;
        ctx.stroke();
        ctx.clip();
        const x = eyes.lookX * (squint ? 3.4 : 3.0) - k * 0.32,
            y = eyes.lookY * 2.4 + 0.42 - r * squint * 0.58;
        ctx.fillStyle = coat.pupil;
        ctx.beginPath();
        for (let i = 0; i < 36; i++) {
            const a = (TAU * i) / 36;
            const q = pt(eye, x + r * ((blue ? 0.51 : 0.46) + pupil * (pupil > 0 ? 0.55 : 0.75)) * cos(a),
                y + r * ((silver ? 0.69 : 0.82) + pupil * 0.21) * sin(a));
            if (i) ctx.lineTo(q.x, q.y);
            else ctx.moveTo(q.x, q.y);
        }
        ctx.fill();
        const light = (round ? 1.27 : 0.91) * (1 - 0.49 * squint) * (squint ? Math.min(1, open) : 1);
        ellipse(ctx, pt(eye, x - 1.6, y + 2.4 - squint * 1.9), light, light, "#FFF");
        ellipse(ctx, pt(eye, x + 1.85, y - 2.55), 0.52, 0.52, "#FFFFFFD9");
        ctx.restore();
    }
}

function buildPose(pose, blue) {
    const p = CatClips.tools.clone(pose);
    const standing = CatClips.tools.ss(16, 25, p.pelvis.y);
    p.head.pitch -= 0.235 * (1 - p.eyes.dizzy);
    p.head.z += blue ? 3.5 : 5.2;
    p.pelvis.z -= standing * (blue ? 3.6 : 7.2);
    // Lift the withers and head together only when weight is on the feet.
    const grounded = standing * (p.tail.ground ?? 1);
    const upright = grounded * CatClips.tools.ss(14, 28, p.chest.y);
    p.chest.y += upright * (blue ? 7.2 : 3.8);
    p.head.y += upright * (blue ? 13.8 : 6.8);
    if (!blue) {
        p.legBR.z -= 5 * standing;
        p.legBL.z -= 5 * standing;
    } else {
        p.legBL.x += 2.3 * upright;
        p.legBR.x -= 2.3 * upright;
        p.legBL.z -= 5 * upright;
        p.legBR.z -= 5 * upright;
        p.pelvis.y += 3 * upright - standing * 2.95;
        p.chest.y -= standing * 2.35;
        p.head.y -= standing * 4.3;
    }
    // During a side roll the weight transfers to the rib cage. Interpolating
    // the pivot from the feet would drive the low elbow through the floor.
    if (p.chest.inflate > 0 && p.root.roll > 0) {
        const transfer = sin(PI * Math.min(1, p.root.roll / 2.65));
        p.root.pivotY = 22 + 2 * transfer;
        p.legFR.y += 12 * transfer;
        p.legBR.y += 12 * transfer;
    }
    if (p.tail.ground) {
        p.tail.lift -= grounded * (blue ? 1.55 : 1.43);
        p.tail.side += grounded * 0.47;
        p.tail.curlUp += grounded * 0.36;
    }
    return p;
}

CatRig.addAnimal("cat_cola", {
    coats: {
        cola: {
            label: "Silver Tabby (Cola)",
            fur: "#C8CCD0",
            rim: "#595E66",
            cream: "#ECEAE4",
            blotch: "#1C1D20",
            blotchSoft: "#555654",
            smoke: "#454843AF",
            pawShade: "#858987",
            silver: "#F2F1E9",
            eye: "#B4C692",
            lid: "#181A1C",
            pupil: "#101214",
            spin: [
                [255, 255, 255],
                [89, 94, 102]
            ],
            mouth: "#71363C"
        }
    },
    head: 0.85,
    dim: { skull: [24.4, 19.6, 21.8], eyeAz: 0.498, eyeEl: 0.12, eyeR: 6.35, tailLen: 47, tailR1: 2.65 },
    body: {
        pelvis: [14, 18.2],
        mid: [13.5, 18],
        chest: [14, 16],
        front: [6.2, 5.4],
        back: [
            [7.6, 10],
            [6, 8.2]
        ],
        paw: 4.45,
        foot: [4.35, 6.7, 4.85]
    },
    skull: () => [[{ x: 0, y: -12, z: 7, r: [12.4, 10.4, 13.2] }], [{ x: 0, y: -7, z: 17.5, r: [9.3, 7, 8] }]],
    pose: p => buildPose(p, false),
    ears: catEars(false),
    eyes: false,
    paint: portrait
});

const britishShorthair = {
    head: 0.88,
    earMelt: 2.3,
    dim: {
        skull: [30.4, 20.8, 22.2],
        eyeAz: 0.53,
        eyeEl: 0.122,
        eyeR: 6.95,
        thigh: 10.4,
        shin: 9.8,
        upper: 9.5,
        fore: 9.5,
        tailLen: 47,
        tailR0: 5.9,
        tailR1: 4.4
    },
    body: {
        pelvis: [19.7, 23],
        mid: [22.4, 24.2],
        chest: [19.25, 19.6],
        neck: [14.4, 14.2],
        front: [8.4, 7.3],
        back: [
            [10.2, 13.6],
            [8.4, 10.6]
        ],
        paw: 5.6,
        foot: [4.85, 7.4, 6.15]
    },
    skull: pose => [
        [{ x: 0, y: -10, z: 4, r: [24, 13, 18] }],
        [{ x: 0, y: -7, z: 17, r: [10, 7.6, 8] }],
        ...sides.map(k => [{ x: k * 16.8, y: -6.9, z: 4, r: [15.8, 15.3, 15.4] }]),
        // Carry the skull outline through the root of each ear.
        ...sides.map(k => {
            const rows = catEars(true)(k, k > 0 ? pose.earL : pose.earR, false);
            return [rows[0], rows[3], rows[6]].map(({ x, y, z, hw, hh, th }) => ({ x, y, z, r: [hw, hh, th] }));
        })
    ],
    lumps(s, p, rig) {
        const drop = CatClips.tools.ss(15, 24, p.pelvis.y) * (p.tail.ground ?? 1);
        return [
            [
                {
                    p: rig.add(rig.spine(s, 0.5 - 0.05 * drop), rig.back(s), -3.5 - 4.8 * drop),
                    r: 18 + 4 * rig.up(s) + 6.0 * drop + (p.chest.inflate || 0)
                }
            ]
        ];
    },
    pose: p => buildPose(p, true),
    ears: catEars(true),
    eyes: false,
    paint: portrait
};

CatRig.addAnimal("cat_yuanbao", {
    ...britishShorthair,
    coats: {
        yuanbao: {
            label: "British Blue (Yuanbao)",
            fur: "#7B828C",
            rim: "#4A505A",
            velvetLight: "#9AA1AB",
            eye: "#DFA53D",
            lid: "#353942",
            pupil: "#151619",
            spin: [
                [255, 255, 255],
                [74, 80, 90]
            ],
            mouth: "#582B38",
            behavior: {
                roam: {
                    runChance: 0.05,
                    walkSpeed: 72,
                    runSpeed: 215,
                    maxStepDist: 145,
                    pauseMinSec: 14,
                    pauseMaxSec: 28,
                    pauseActions: ["lieDown", "lieDown", "roll", "roll", "sit", "look"],
                    sleepAfterSec: 16,
                    sleepMinSec: 150,
                    sleepMaxSec: 260
                },
                play: {
                    walkOnly: true,
                    maxChaseSpeed: 95,
                    restClip: "bellyPant"
                },
                stamina: {
                    drainScale: 4.5,
                    recoverScale: 0.85,
                    restClip: "bellyPant"
                }
            }
        }
    }
});

CatRig.addAnimal("cat_wubai", {
    ...britishShorthair,
    coats: {
        wubai: {
            label: "Silver Shaded (Wubai)",
            silverShaded: true,
            fur: "#E6E8EC",
            rim: "#757A84",
            cream: "#FDFCF9",
            smoke: "#727882",
            silver: "#959BA3",
            eye: "#B9C88B",
            lid: "#171920",
            pupil: "#12151A",
            nose: "#9D5E5C",
            mouth: "#682F40",
            spin: [[255, 255, 255], [92, 101, 114]],
            behavior: {
                roam: {
                    runChance: 0.35, walkSpeed: 98, runSpeed: 245, maxStepDist: 230,
                    pauseMinSec: 8, pauseMaxSec: 16,
                    pauseActions: ["roll", "stretch", "look", "sit", "lieDown"],
                    sleepAfterSec: 36, sleepMinSec: 90, sleepMaxSec: 160
                },
                play: {
                    walkOnly: false, maxChaseSpeed: 240,
                    restClip: "bellyPant"
                },
                stamina: {
                    drainScale: 2.6,
                    recoverScale: 1.0,
                    restClip: "bellyPant"
                }
            }
        }
    }
});

// Clear the hanging belly with the hind paws and keep the tail behind the hips.
function suspended(base, t, yaw, blue) {
    const p = base(t, yaw);
    // Both paws face forward at the neutral crossing of the swing.
    const { mix } = CatClips.tools;
    const swing = sin(TAU * t);
    const kick = swing * swing;
    p.pelvis.x = 3.2 * swing;
    p.pelvis.roll = 6 * DEG * swing;
    for (const name of legs) {
        const l = p[name],
            front = name.startsWith("legF");
        const sign = name.endsWith("L") ? 1 : -1;
        l.x = mix(sign * (front ? 11 : 10.5), l.x, kick);
        l.y = mix(front ? 18 : 4, l.y, kick);
        l.z = mix(front ? 19 : -10, l.z, kick);
        l.curl = mix(front ? 0.37 : 0.51, l.curl, kick);
    }
    p.head.y += 6;
    p.chest.y += 4;
    p.pelvis.z += blue ? 5 : 4;
    p.root.pitch -= 0.14;
    for (const l of [p.legBL, p.legBR]) {
        l.z += blue ? 15 : 12;
        l.y -= blue ? 6 : 4;
    }
    if (blue) {
        p.legBL.x += 2;
        p.legBR.x -= 2;
        p.legFL.z += 6;
        p.legFR.z += 6;
        p.tail.side = 0.95 + 0.065 * sin(TAU * t);
        p.tail.lift = -0.69;
        p.tail.curlUp = 0.92;
        p.tail.curlSide = -0.17;
    } else {
        p.tail.side -= 0.35;
    }
    return p;
}
CatClips.own.cat_cola = {
    dangling: (t, yaw, base) => suspended(base, t, yaw, false)
};
CatClips.own.cat_wubai = CatClips.own.cat_yuanbao = {
    dangling: (t, yaw, base) => suspended(base, t, yaw, true),
    bellyPant: (t, yaw) => bellyPant(t, yaw, true),
    roll(t, yaw, base) {
        const p = base(t, yaw);
        const spread = (1 - cos(TAU * t)) * 0.5;
        p.head.z += 25 * spread;
        p.head.pitch += 0.37 * spread;
        p.earL.pitch *= 1 - 0.89 * spread;
        p.earR.pitch *= 1 - 0.89 * spread;
        p.head.roll += 0.18 * spread;
        p.pelvis.z -= 15 * spread;
        p.tail.side -= 0.5 * spread;
        p.tail.lift += 2 * spread;
        p.tail.curlUp += 1.4 * spread;
        p.tail.curlSide += 1.52 * spread;
        for (const name of legs) {
            const l = p[name];
            l.x *= 1 + spread * 1.45;
            l.z += (name.startsWith("legF") ? 2 : -20) * spread;
            l.y -= 6 * spread;
        }
        return p;
    }
};

// Roll about the spine, toward the camera. Compensate for the heading
// subsequently applied by both the live controller and sprite renderer.
function bellyPant(t, yaw = 0, chunky = false) {
    const phase = TAU * t;
    const breath = sin(phase);
    const exhale = -cos(phase);
    const p = applyExpression(CatPose.make({
        root: { yaw: CatPose.wrap(-1.28 - yaw), roll: 2.65, pivotY: 22, squash: 1 - 0.018 * breath },
        pelvis: { y: 25 - 0.25 * breath, z: chunky ? -23 : -16 },
        chest: { y: 24 - 0.75 * breath, z: 13, inflate: chunky ? 1.6 + 1.35 * breath : 0 },
        head: { x: -3, y: 23, z: chunky ? 48 : 40, yaw: -0.90, pitch: 1.18 + 0.008 * breath, roll: -1.65 },
        earL: { splay: 0.02 }, earR: { splay: 0.06 },
        // Compensate for the rise of the pelvis to keep the tip resting on the floor.
        tail: { lift: 0.93 + 0.018 * breath, side: 0.18, curlSide: -0.46 + 0.025 * exhale, curlUp: -1.05, ground: 0 },
        fx: { phase: t }
    }), "pant");
    for (const k of sides) {
        const suffix = k > 0 ? "L" : "R";
        p["legF" + suffix] = {
            x: k * (chunky ? 15 : 10), y: -5.5 - breath * 0.65, z: 16 + k * 3.5, curl: 0.88
        };
        p["legB" + suffix] = {
            x: k * (chunky ? 24 : 18), y: 10 - k, z: (chunky ? -41 : -31) - k * 4, curl: 0.87
        };
    }
    p.eyes.open = 0.57 + 0.04 * breath;
    // The jaw trails the airflow slightly, then eases shut on the next inhale.
    const jaw = -cos(phase - 0.32);
    p.mouth.open = 0.20 + 0.05 * jaw;
    p.mouth.tongue = 0.30 + 0.06 * jaw;
    return p;
}
CatClips.clips.bellyPant = {
    label: "Belly pant", duration: 1 / 1.15, loop: true, frames: 12,
    pose(t, yaw) {
        const own = CatClips.own[CatClips.animal];
        return (own?.bellyPant || bellyPant)(t, yaw);
    }
};

function baseDangling(t) {
    const s1 = Math.sin(TAU * t);
    const s1b = Math.sin(TAU * t - 0.7);
    const s2a = Math.sin(2 * TAU * t);
    const s2b = Math.sin(2 * TAU * t + Math.PI);
    const c2a = Math.cos(2 * TAU * t);
    const c2b = Math.cos(2 * TAU * t + Math.PI);
    const s2l = Math.sin(2 * TAU * t + 1.2);
    const s2r = Math.sin(2 * TAU * t + 1.2 + Math.PI);
    const c2l = Math.cos(2 * TAU * t + 1.2);
    const c2r = Math.cos(2 * TAU * t + 1.2 + Math.PI);
    return CatPose.make({
        root: {x: 0, y: 14 + 1.8 * s1, z: 0, yaw: 4 * DEG * s1, pitch: -8 * DEG, roll: 5 * DEG * s1, pivotY: 0, squash: 1},
        pelvis: {x: 3.2 * s1b, y: 20, z: -10, roll: 6 * DEG * s1b},
        chest: {x: 1.2 * s1, y: 42, z: 6, roll: 4 * DEG * s1},
        head: {x: 0.8 * s1, y: 63, z: 16, yaw: 6 * DEG * Math.sin(TAU * t + 0.5), pitch: 12 * DEG, roll: 7 * DEG * s1},
        earL: {pitch: 18 * DEG, splay: 14 * DEG},
        earR: {pitch: 18 * DEG, splay: 14 * DEG},
        legFL: {x: 11 + 2 * s2a, y: 18 + 3.5 * s2a, z: 16 + 4 * c2a, curl: 0.45 + 0.2 * s2a},
        legFR: {x: -11 - 2 * s2b, y: 18 + 3.5 * s2b, z: 16 + 4 * c2b, curl: 0.45 + 0.2 * s2b},
        legBL: {x: 10.5 + 1.5 * s2l, y: 2.5 + 3 * (0.5 + 0.5 * s2l), z: -12 + 5 * c2l, curl: 0.5 + 0.25 * s2l},
        legBR: {x: -10.5 - 1.5 * s2r, y: 2.5 + 3 * (0.5 + 0.5 * s2r), z: -12 + 5 * c2r, curl: 0.5 + 0.25 * s2r},
        tail: {lift: -50 * DEG, side: 18 * DEG * Math.sin(TAU * t - 0.8), curlUp: 25 * DEG, curlSide: 28 * DEG * Math.sin(TAU * t - 1.2), wave: 0.14, phase: -TAU * t, ground: 0},
        eyes: {open: 1.12, lookX: 0.2 * s1, lookY: -0.25, happy: 0, dizzy: 0, phase: 0},
        shadow: {alpha: 0.45, scale: 0.72}
    });
}

function dogDangling(t, yaw, base) {
    const p = base(t, yaw);
    p.tail.lift = -20 * DEG;
    p.tail.side = 35 * DEG * Math.sin(4 * TAU * t);
    p.tail.curlSide = 30 * DEG * Math.sin(4 * TAU * t - 0.4);
    p.tail.ground = 0;
    p.mouth.open = 0.25 + 0.1 * Math.sin(4 * TAU * t);
    p.earL.pitch = 0.12;
    p.earR.pitch = 0.12;
    p.earL.splay = 0.18 + 0.1 * Math.sin(2 * TAU * t);
    p.earR.splay = 0.18 - 0.1 * Math.sin(2 * TAU * t);
    return p;
}

if (CatClips.own.dog) CatClips.own.dog.dangling = dogDangling;
if (CatClips.own.pug) CatClips.own.pug.dangling = function(t, yaw, base) {
    const p = dogDangling(t, yaw, base);
    p.tail = {lift: 0.05, curlUp: 5.5, side: 0.25 * Math.sin(4 * TAU * t), curlSide: 0.12, wave: 0, phase: 0, ground: 0};
    return p;
};
if (CatClips.own.dachshund) CatClips.own.dachshund.dangling = function(t, yaw, base) {
    const p = dogDangling(t, yaw, base);
    p.pelvis.y -= 2;
    return p;
};
if (CatClips.own.hamster) CatClips.own.hamster.dangling = function(t, yaw, base) {
    const p = base(t, yaw);
    const s3a = Math.sin(3 * TAU * t);
    const s3b = Math.sin(3 * TAU * t + Math.PI);
    p.legFL.y = 17 + 4.5 * s3a;
    p.legFR.y = 17 + 4.5 * s3b;
    p.legBL.y = 3 + 3.5 * (0.5 + 0.5 * s3b);
    p.legBR.y = 3 + 3.5 * (0.5 + 0.5 * s3a);
    p.tail.wave = 0.65;
    p.tail.phase = TAU * 5 * t;
    p.tail.ground = 0;
    return p;
};
if (CatClips.own.rabbit) CatClips.own.rabbit.dangling = function(t, yaw, base) {
    const p = base(t, yaw);
    const s1 = Math.sin(TAU * t);
    const kickL = Math.sin(2.5 * TAU * t);
    const kickR = Math.sin(2.5 * TAU * t + Math.PI);
    p.earL.pitch = 0.45 + 0.12 * s1;
    p.earR.pitch = 0.45 - 0.12 * s1;
    p.earL.splay = 0.25;
    p.earR.splay = 0.25;
    p.legBL.y = 4 + 4.5 * (0.5 + 0.5 * kickL);
    p.legBR.y = 4 + 4.5 * (0.5 + 0.5 * kickR);
    p.legBL.z = -12 + 7 * kickL;
    p.legBR.z = -12 + 7 * kickR;
    p.tail.phase = TAU * 5 * t;
    p.tail.wave = 0.25 + 0.15 * s1;
    p.tail.ground = 0;
    return p;
};

CatClips.clips.dangling = {
    label: "Dangling",
    duration: 0.9,
    loop: true,
    frames: 24,
    pose: function(t, yaw) {
        const own = CatClips.own[CatClips.animal];
        return own && own.dangling ? own.dangling(t, yaw, baseDangling) : baseDangling(t, yaw);
    }
};
for (const name of ["dangling", "bellyPant"]) {
    if (!CatClips.names.includes(name)) CatClips.names.push(name);
}

const STAMINA_DEFAULTS = Object.freeze({
    max: 100,
    runDrain: 12.0,
    walkDrain: 2.8,
    actionDrain: 3.5,
    idleRecover: 16.0,
    sleepRecover: 22.0,
    restRecover: 22.0,
    recoverThreshold: 92,
    minRestSec: 2.5,
    drainScale: 1.0,
    recoverScale: 1.2
});
const CAT_COATS = new Set(["black", "orange", "cola", "yuanbao", "wubai"]);

CatRig.COAT_LIST = COAT_LIST;
CatRig.STAMINA_DEFAULTS = STAMINA_DEFAULTS;
for (const name of COAT_LIST) {
    if (CatRig.COATS[name] && !Object.prototype.hasOwnProperty.call(CatRig.COATS[name], "behavior")) {
        CatRig.COATS[name].behavior = {
            roam: null,
            play: null,
            stamina: {
                drainScale: 1.0,
                recoverScale: 1.2,
                restClip: CAT_COATS.has(name) ? "bellyPant" : "lieDown"
            }
        };
    }
}
CatRig.getStaminaConfig = function(coat) {
    const entry = CatRig.COATS[coat] || CatRig.COATS[CatRig.coat];
    const st = entry && entry.behavior && entry.behavior.stamina;
    const isCat = CAT_COATS.has(coat || CatRig.coat);
    return Object.assign({}, STAMINA_DEFAULTS, { restClip: isCat ? "bellyPant" : "lieDown" }, st || {});
};
CatRig.getBehavior = function(coat) {
    const entry = CatRig.COATS[coat] || CatRig.COATS[CatRig.coat];
    return (entry && entry.behavior) || null;
};
CatRig.getBubbleWord = function(coat, loud) {
    const entry = CatRig.COATS[coat] || CatRig.COATS[CatRig.coat];
    const animal = (entry && entry.animal) || "cat";
    const word = (CatRig.ANIMALS[animal] && CatRig.ANIMALS[animal].word) || "MEOW";
    return loud === false ? word : word + "!";
};
CatRig.syncCoat = function(coat) {
    if (!CatRig.COATS[coat]) return false;
    CatRig.coat = coat;
    CatClips.animal = CatRig.animal;
    return true;
};

// Socket offsets are in the same head-local units as the skull and eye decals.
// head: height, forward offset, size, cant. eyes: half span, elevation, depth.
// neck: lateral and sagittal radii, knit width, neck-to-chest fraction, bow size, seated chin clearance.
const COAT_ACCESSORY_FIT = {
    black:     { head: [20, 6, .81, -.07], eyes: [10.3, 2.9, 19.6], neck: [14.5, 14.9, 7.6, .51, .95] },
    orange:    { head: [20, 6, .81, -.07], eyes: [10.3, 2.9, 19.6], neck: [14.5, 14.9, 7.6, .51, .95] },
    dog:       { head: [21, 2, 1, -.09], eyes: [8.93, 5.6, 19], neck: [15.4, 16, 8.1, .69, .96, 4] },
    pug:       { head: [20, 3, .97, -.08], eyes: [10.82, 5.1, 17.7], neck: [17.2, 17.1, 8.4, .7, .94, 3.5] },
    dachshund: { head: [19, 2, .89, -.06], eyes: [8.86, 6, 18.9], neck: [13.7, 14.3, 6.6, .7, .9, 8] },
    hamster:   { head: [20, 3, .78, -.1], eyes: [9.24, 3.7, 19.2], neck: [18.6, 18.5, 6.5, .78, .74] },
    rabbit:    { head: [21, 8, .56, -.09], eyes: [10.71, 3, 18.8], neck: [14.4, 14.8, 7.3, .52, .94] },
    cola:      { head: [19.4, 4, .82, -.08], eyes: [10.56, 2.9, 19.5], neck: [14.9, 15.5, 7.8, .51, 1] },
    yuanbao:   { head: [20.8, 3, 1.02, -.08], eyes: [11.84, 3.1, 20.3], neck: [18.9, 18.4, 9, .53, .94] },
    wubai:     { head: [20.8, 3, 1.02, -.08], eyes: [11.84, 3.1, 20.3], neck: [18.9, 18.4, 9, .53, .94] }
};

// Build a frame on the chest-to-head curve, not on the plane of the face.
// The skull can turn independently or roll almost a quarter turn on the back.
function neckFrame(s, coat) {
    const fit = COAT_ACCESSORY_FIT[coat] || COAT_ACCESSORY_FIT.black;
    const [rx, rz, width, inset, tie, chin = 0] = fit.neck;
    const { sub, nrm, cross, dot, lerpV } = CatRig.vectors;
    const chest = s.chest, head = s.head;
    const neckAxis = nrm(sub(head, lerpV(chest, s.neck, .32)));
    const up = nrm(lerpV(neckAxis, nrm(s.headAxes.y), .18));
    const bodyFront = s._.F.dir({ x: 0, y: 0, z: 1 });
    const aim = lerpV(nrm(s.headAxes.z), bodyFront, .42);
    const right = nrm(cross(up, aim), nrm(s.headAxes.x));
    const forward = nrm(cross(right, up));
    const center = lerpV(s.neck, chest, inset);
    const bodyUp = s._.F.dir({ x: 0, y: 1, z: 0 });
    const { kx, sq } = s._.F;
    const axisScale = v => Math.sqrt(kx * kx + (sq * sq - kx * kx) * dot(v, bodyUp) ** 2);
    return makeRing(center, right, forward, up, rx * axisScale(right), rz * axisScale(forward),
        width * axisScale(up), tie, chin * s._.up);
}

function makeRing(center, right, forward, up, rx, rz, width, tie, chin = 0) {
    const { project } = CatRig;
    const r = project(right), f = project(forward), u = project(up), origin = project(center);
    // Normal of an ellipse at a is (sin(a)/rx, cos(a)/rz). Its dot
    // product with the view vanishes at the two silhouette generators.
    const near = Math.atan2(r.depth / rx, f.depth / rz);
    const socket = { x: origin.x, y: origin.y, angle: Math.atan2(u.x, -u.y),
        scale: rx / 16, visible: true, inFront: f.depth > -.28, yaw: Math.atan2(-r.depth, f.depth) };
    function point(a, h, lift = 0) {
        const puff = .85 * (1 - h * h) + lift;
        const x = (rx + puff) * sin(a), z = (rz + puff) * cos(a);
        // The knit settles into a shallow fold below the throat.
        const y = width * (.5 * h - .19 * cos(a) - .055 * sin(2 * a + .4) - .075 * cos(2 * a));
        return project({
            x: center.x + right.x * x + forward.x * z + up.x * y,
            y: center.y + right.y * x + forward.y * z + up.y * y,
            z: center.z + right.z * x + forward.z * z + up.z * y
        });
    }
    // Intersect the camera ray with the outer ellipse to depth-test the
    // fabric against the muzzle, cheeks, ears and raised paws.
    const dr = r.depth / rx, df = f.depth / rz, aa = dr * dr + df * df;
    function depth(x, y) {
        x -= origin.x;
        y -= origin.y;
        const a = (r.x * x + r.y * y) / rx, b = (f.x * x + f.y * y) / rz;
        const m = a * dr + b * df;
        const d = (Math.sqrt(Math.max(0, m * m - aa * (a * a + b * b - 1))) - m) / Math.max(.0001, aa);
        return origin.depth + Math.min(d, Math.max(rx, rz) + width * .4);
    }
    return { socket, point, near, width, tie, chin, depth, origin, u, f, r, rx };
}

function resolveSockets(s, coat = CatRig.coat, ring = neckFrame(s, coat)) {
    const fit = COAT_ACCESSORY_FIT[coat] || COAT_ACCESSORY_FIT.black;
    const { project } = CatRig;
    const right = project(s.headAxes.x), up = project(s.headAxes.y), face = project(s.headAxes.z);
    const length = v => hypot(v.x, v.y, v.depth);
    const facing = face.depth / length(face);
    const yaw = Math.atan2(-right.depth / length(right), facing);
    const visible = facing > -.15;
    // Use projected up for the cap. The eye line alone goes
    // vertical at profile even with no roll.
    const tilt = Math.atan2(up.x, -up.y);
    const skull = project(s.head), neck = project(s.neck);
    const reclined = CatClips.tools.ss(.65, 1.05, Math.abs(tilt))
        * CatClips.tools.ss(5, 8, Math.abs(neck.x - skull.x));
    const [height, forward, size, cant] = fit.head;
    const [span, elevation, depth] = fit.eyes;
    const cap = project(s._.hp(0, height, forward));
    const bridge = project(s._.hp(0, elevation + 2 * reclined, depth));
    const unit = length(right);
    const scale = unit / .86;
    return {
        head: { x: cap.x, y: cap.y, angle: tilt + cant, scale: size * scale * (1 - .14 * reclined),
            visible: true, inFront: up.depth > -unit * .35, yaw },
        eyes: { x: bridge.x, y: bridge.y, angle: Math.atan2(right.y, right.x),
            scale: unit * span / 9, visible, inFront: visible, yaw },
        neck: ring.socket
    };
}

// Vector artwork shares one origin and one unit system with the sprite baker.
function gradient(ctx, x, y, u, v, ...colors) {
    const g = ctx.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
}

// Plain Canvas commands also work in the Node baker without a DOM Path2D.
// A segment contains an endpoint and optionally one or two control points.
// An empty segment closes the contour, null starts a separate stroke.
function shape(ctx, segments, fill, edge, weight) {
    ctx.beginPath();
    let move = true;
    for (const p of segments) {
        if (!p) { move = true; continue; }
        if (!p.length) { ctx.closePath(); move = true; continue; }
        if (move) ctx.moveTo(...p);
        else if (p.length === 2) ctx.lineTo(...p);
        else if (p.length === 4) ctx.quadraticCurveTo(...p);
        else ctx.bezierCurveTo(...p);
        move = false;
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.stroke(); }
}

function bead(ctx, x, y, radius, ...colors) {
    const g = ctx.createRadialGradient(x - radius * .32, y - radius * .42, 0, x, y, radius);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    ellipse(ctx, { x, y }, radius, radius, g);
}

function santaHat(ctx, yaw, swing) {
    const shear = sin(yaw) * .16;
    glow(ctx, { x: 0, y: 2 }, 16, 5, "#431D2C88");
    ctx.save();
    ctx.transform(1, 0, shear - swing * .1, 1, 0, 0);
    shape(ctx, [[-12, 0], [-9, -18, 1, -20], [9, -22, 13, -17, 16, -9], [11, -13, 8, -11], [12, 0], []],
        gradient(ctx, -10, -15, 11, -8, "#a10c2b", "#ff5154", "#e41937", "#910f2e"));
    shape(ctx, [[8, -11], [6, -15, 1, -14], [9, -17, 14, -11], []], "#7b072b96");
    shape(ctx, [[-9, -5], [-1, -8, 4, -15], [1, -7, -9, -4], []], "#ff949056");
    shape(ctx, [[-7, -12], [-1, -22, 7, -19]], null, "#ffaca174", .7);
    const fur = (x, y, r) => {
        bead(ctx, x, y, r, "#fff", "#fffaf1", "#c6c1c2");
        for (let i = 0; i < 11; i++) {
            const a = TAU * i / 11;
            ellipse(ctx, { x: x + cos(a) * r * .87, y: y + sin(a) * r * .85 },
                r * .23, r * .23, sin(a) > .1 ? "#dfd9d9b5" : "#fffdf4de");
        }
    };
    fur(15.4, -9.6 + swing, 4.25);
    ctx.restore();
    shape(ctx, [[-14, -2], [-13, -9, 11, -9, 14, -3], [14, 1], [10, 6, -9, 6, -14, 1], []],
        gradient(ctx, 0, -6, 0, 5, "#ded6d3", "#fffef6", "#c4babe"));
    for (let i = -6; i <= 6; i++) {
        const x = i * 2;
        const y = .5 - .012 * x * x;
        ellipse(ctx, { x, y }, 2.47, 3.58 + .42 * cos(i * 3),
            gradient(ctx, x, y - 3, x, y + 3.6, "#fff", "#fffdf5", "#ded8da"));
        ellipse(ctx, { x, y: y - 3.24 }, 1.07, 1.07, "#fffdf9");
    }
}

function crown(ctx, yaw) {
    const turn = sin(yaw) * 3;
    glow(ctx, { x: 0, y: 1 }, 13, 4, "#5b2c1980");
    ellipse(ctx, { x: 0, y: -6 }, 10.5, 3.3, "#aa5b16");
    const outline = [[-9, 1], [-11, -12], [-5, -5, turn, -16], [6, -5, 11, -12], [9, 1], [0, 5, -9, 1], []];
    shape(ctx, outline, gradient(ctx, -11, 0, 11, 1, "#a95814", "#ffbd35", "#ffef99", "#eda427", "#a65812"),
        "#b96b1a", .48);
    shape(ctx, [[-9, 0], [-11, -12], [-5, -7], [turn, -16], [5, -7], [11, -12]], null, "#ffe89e", .85);
    shape(ctx, [[-5, -7], [turn, -16], [-1, -3], [], [5, -7], [11, -12], [8, -3], []], "#fff5ad85");
    shape(ctx, [[-9, -2], [0, 1, 9, -2], [9, 1], [0, 5, -9, 1], []],
        gradient(ctx, 0, -2, 0, 3, "#ffe185", "#cf7714", "#fff091"), "#ffe79a", .45);
    for (const [x, y] of [[-11,-12],[turn,-16],[11,-12]])
        bead(ctx, x, y, 1.53, "#fff9c1", "#ffcf4f", "#bc6f10");
    for (const sign of sides)
        bead(ctx, sign * 6.65 + turn * .4, -4.2, 1.58, "#ffffff", "#fff7dc", "#c39153");
    bead(ctx, turn, -4.9, 3.46, "#fff9ce", "#ffe681", "#b45a11");
    bead(ctx, turn, -4.9, 2.58, "#ffb29e", "#ee1842", "#80042d");
    ellipse(ctx, { x: turn - .77, y: -6 }, .75, .5, "#fff4dd", -.6);
}

function sunglasses(ctx, yaw, optics) {
    const side = sin(yaw), view = Math.abs(cos(yaw));
    const spacing = 9 * (optics?.span ?? view);
    const tilt = optics?.tilt || 0;
    const half = sign => 7.65 * Math.max(.18, .33 + .67 * view - sign * side * .27);
    const lens = [[-7.4, -2.8], [-7.4, -6.8, 6.9, -7, 7.4, -3.1], [8, 1.8, 5.6, 6.4, 0, 6.4], [-5.2, 6.4, -7.8, 2, -7.4, -2.8], []];
    shape(ctx, [[-spacing, 0], [0, -5, spacing, 0]], null, "#24202a", 1.55);
    for (const sign of sides) {
        const near = -side * sign;
        if (view < .4 && near < 0) continue;
        ctx.save();
        ctx.translate(sign * spacing, 0);
        ctx.rotate(tilt);
        const arm = sign * (half(sign) + 3 + 8 * Math.max(0, near));
        if (near > -.22) shape(ctx, [[0, -2], [arm, -3 - Math.max(0, near) * 1.6]], null, "#2d2b32", 1.55);
        ctx.scale(half(sign) / 7.65, 1);
        shape(ctx, lens, gradient(ctx, 0, -6, 0, 6, "#151725", "#303544", "#53596a"),
            gradient(ctx, 0, -6, 0, 6, "#464656", "#11121c", "#191721"), 1.38);
        ctx.save();
        ctx.clip();
        shape(ctx, [[-2, -7], [1, -7], [-5, 7], [-8, 7], [], [2, -7], [3, -7], [-3, 7], [-4, 7], []],
            gradient(ctx, 0, -6, 0, 6, "#f1faff85", "#a5c2eb05"));
        shape(ctx, [[-7, -3], [-2, -6, 6, -3]], null, "#e2f4ff63", .55);
        ctx.restore();
        bead(ctx, 6.83 * sign, -2.7, .65, "#fffbd9", "#cbab6f");
        ctx.restore();
    }
}

function bowtie(ctx) {
    glow(ctx, { x: 0, y: 2 }, 15, 7, "#4f09258a");
    for (const k of sides) {
        ctx.save();
        ctx.scale(k, 1);
        shape(ctx, [[1, -2], [5, -4, 11, -9, 12, -5], [14, 1, 11.5, 5.6], [10, 8, 1, 2], []],
            gradient(ctx, 5, -6, 7, 6, "#ff6e6a", "#d71738", "#92102d", "#ff4053", "#9a0c26"));
        shape(ctx, [[2, -.7], [6, -3, 10, -2], [5, -1, 3, 1], [7, 1, 8, 4], [1, 1], []], "#670a299e");
        shape(ctx, [[3, -1], [8, -5, 10, -4]], null, "#ff867b90", .6);
        ctx.restore();
    }
    shape(ctx, [[-3, -2], [-3, -4, 0, -3.7], [3, -4, 3, -2], [3, 2], [3, 4, 0, 3.8], [-3, 4, -3, 2], []],
        gradient(ctx, -3, -1, 3, 1, "#9c0c2b", "#ff6864", "#df1234", "#850822"));
}

// Sample one continuous half of the scarf. The weave is specified in
// angular coordinates so the checks compress as the cloth turns away.
function scarfBand(ctx, ring, back) {
    const { point, near } = ring;
    const start = near - PI / 2 + (back ? PI : 0), end = start + PI;
    function strip(lo, hi, color, a = start, b = end) {
        a = Math.max(start, a);
        b = Math.min(end, b);
        if (b <= a) return;
        const n = Math.max(2, Math.ceil(32 * (b - a) / PI));
        ctx.beginPath();
        for (let i = 0; i <= n; ++i) {
            const p = point(a + (b - a) * i / n, lo);
            if (!i) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        // Carry the cross-section over both rounded selvages at grazing angles.
        const turn = (at, from, to) => {
            const p = point(at, (from + to) / 2, .21 * (to - from) ** 2);
            const q = point(at, to);
            ctx.quadraticCurveTo(p.x, p.y, q.x, q.y);
        };
        turn(b, lo, hi);
        for (let i = n - 1; i >= 0; --i) {
            const p = point(a + (b - a) * i / n, hi);
            ctx.lineTo(p.x, p.y);
        }
        turn(a, hi, lo);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }
    const left = point(start, 0), right = point(end, 0);
    strip(-1, 1, back ? "#8c2333" : "#ce293b");
    ctx.save();
    ctx.clip();
    strip(-.64, .88, "#f44a45a0");
    strip(.32, .92, "#ff817251");
    const step = TAU / 16;
    for (let i = Math.floor(start / step); i <= Math.ceil(end / step); ++i) {
        const a = i * step;
        strip(-1, 1, "#8c0e2855", a - .12, a - .05);
        strip(-1, 1, "#ffe9bfaa", a - .05, a + .05);
        strip(-1, 1, "#fff2d5ae", a + .085, a + .105);
    }
    strip(-.31, .05, "#fff1cdb7");
    strip(.23, .35, "#fff3cebd");
    strip(.77, 1, "#ffb99770");
    strip(-1, -.78, "#6a0f2a70");
    // Continuous contact shadow on the rolled edges, deepest at the turn.
    const shade = gradient(ctx, left.x, left.y, right.x, right.y,
        "#490e28bc", "#6e172b42", "#fc766300", "#770c232b", "#480c25b5");
    strip(-1, 1, shade);
    if (back) strip(-1, 1, "#4f091f75");
    ctx.restore();
}

function scarfTail(ctx, ring, swing, motion) {
    const { point, width, f, u, near } = ring;
    // Pin the folded end to the near quarter. Keep it along the flank
    // as the throat turns away, with gravity independent of head roll.
    const angle = -.58 + .18 * sin(near);
    const facing = CatClips.tools.ss(-.03, .56, cos(near - angle));
    if (!facing) return;
    const pin = point(angle, -.12, .2);
    const lying = CatClips.tools.ss(.6, .96, Math.abs(u.x));
    const length = width * (1.18 - .23 * lying);
    const wind = motion * (.59 + swing * .1);
    const curve = t => ({
        x: pin.x + length * t * (-.08 - wind * f.x * t - .32 * u.x + .08 * swing * t),
        y: pin.y + length * t * (.98 - wind * f.y - .22 * lying + .11 * sin(t * PI))
    });
    const end = curve(1);
    const edge = (t, k) => {
        const p = curve(t), next = curve(t + .01);
        const dx = next.x - p.x, dy = next.y - p.y;
        const size = width * (.31 + .14 * sin(PI * t) + .08 * t) * facing * k / (hypot(dx, dy) || 1);
        return [p.x + size * dy, p.y - size * dx];
    };
    function panel(a, b, color, lo = -1, hi = 1) {
        const path = [];
        for (let i = 0; i <= 8; ++i) path.push(edge(a + (b - a) * i / 8, lo));
        for (let i = 8; i >= 0; --i) path.push(edge(a + (b - a) * i / 8, hi));
        shape(ctx, [...path, []], color);
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalAlpha *= facing;
    for (let i = -3; i <= 3; ++i) {
        const k = i / 3.5;
        shape(ctx, [edge(.95, k), edge(1.23 + .055 * cos(i * 3), k * 1.06)],
            null, i % 2 ? "#bb223a" : "#f4d6b0", width * .09);
    }
    panel(0, 1, gradient(ctx, pin.x, pin.y, end.x, end.y, "#6e1029", "#e3373e", "#b30e2a"));
    panel(0, 1, "#ffc9978f", -.6, -.21);
    panel(.54, .72, "#ffe8bec9");
    panel(.82, .88, "#ffefcbcd");
    ctx.restore();
}

function drawNeck(ctx, ring, id, swing, motion, rig, s) {
    const { point, socket, depth, width, origin, rx, near } = ring;
    if (rig && id === "bowtie" && !socket.inFront) return;
    const draw = () => {
        if (id === "scarf") {
            scarfTail(ctx, ring, swing, motion);
            scarfBand(ctx, ring, false);
        } else {
            const a = .39 * sin(near);
            const lying = CatClips.tools.ss(.65, .94, Math.abs(ring.u.x));
            const knot = point(a, -.68 + .74 * lying, -2 * sin(near) ** 2);
            const drop = ring.chin * Math.max(0, ring.f.depth);
            const tangent = point(a + .05, -.68);
            const anchor = point(a, -.68);
            const skew = CatPose.wrap(Math.atan2(tangent.y - anchor.y, tangent.x - anchor.x) - socket.angle);
            ctx.save();
            ctx.translate(knot.x - drop * ring.u.x, knot.y - drop * ring.u.y);
            ctx.rotate(socket.angle + .38 * skew * Math.max(0, ring.f.depth));
            const size = socket.scale * ring.tie * (1 - .11 * lying);
            ctx.scale(size * (.4 + .6 * Math.abs(cos(socket.yaw))), size);
            bowtie(ctx);
            ctx.restore();
        }
    };
    if (!rig) return draw();
    // The upper legs blend into the thorax. Let the cloth rest on them
    // when grounded, but keep lifted paws in the foreground.
    let ignore = 1 << rig.BODY;
    legs.forEach((name, i) => {
        if (s[name].paw.y - s.root.y < 8) ignore |= 1 << (i + 1);
    });
    const front = (x, y) => rig.depthAt(x, y, ignore)
        < Math.max(origin.depth + rx * .69, depth(x, y)) + 1;
    const bounds = [point(ring.near - PI / 2, 0), point(ring.near, 0), point(ring.near + PI / 2, 0)];
    clipContour(ctx, bounds, width * 2.5, Math.abs(ctx.getTransform?.().a) > 3, front, draw);
}

function drawItem(ctx, id, socket, swing = 0, optics) {
    if (!socket.visible) return;
    const { x, y, angle, scale, yaw } = socket;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.lineCap = ctx.lineJoin = "round";
    if (id === "santaHat") santaHat(ctx, yaw, swing);
    if (id === "crown") crown(ctx, yaw);
    if (id === "sunglasses") sunglasses(ctx, yaw, optics);
    ctx.restore();
}

// Bake all eight yaw buckets (radians), including hidden views. Visibility
// belongs to the frame sockets, so the sprite itself is never empty.
function drawStandalone(ctx, id, yaw = 0, scale = 1, layer = "both") {
    const socket = { x: 0, y: 0, angle: 0, scale, yaw, visible: true };
    if (id !== "scarf" && id !== "bowtie") return drawItem(ctx, id, socket);
    const ring = makeRing({ x: 0, y: 0, z: 0 }, { x: cos(yaw), y: 0, z: -sin(yaw) },
        { x: sin(yaw), y: 0, z: cos(yaw) }, { x: 0, y: 1, z: 0 }, 16, 16, 8, 1);
    ctx.save();
    ctx.scale(scale, scale);
    if (id === "scarf" && layer !== "front") scarfBand(ctx, ring, true);
    if (layer !== "back") drawNeck(ctx, ring, id, 0, 0);
    ctx.restore();
}

function drawFeed(ctx, s, feed) {
    const gourmet = feed.itemId === "cannedFood";
    const rich = feed.itemId === "freezeDried" || gourmet;
    const t = feed.progress;
    const p = CatRig.project(s.head);
    const top = Math.min(CatRig.project(s.earL.tip).y, CatRig.project(s.earR.tip).y, p.y - 24);
    const wave = sin(t * PI);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, t * 10, (1 - t) * 6);
    ctx.translate(p.x, p.y);
    ctx.lineCap = ctx.lineJoin = "round";
    if (gourmet) {
        // Soft golden halo ring above the ears, clear of the face.
        const hy = top - p.y - 10 - wave * 3;
        glow(ctx, { x: 0, y: hy }, 26, 9, "#ffd1664d");
        ctx.save();
        ctx.strokeStyle = "#ffd66be8";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.ellipse(0, hy, 18 + wave * 2.4, 4.4 + wave * .8, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = "#fff8dc99";
        ctx.lineWidth = .9;
        ctx.beginPath();
        ctx.ellipse(0, hy, 16.2 + wave * 2, 3.2 + wave * .5, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
    }
    const heartCount = gourmet ? 6 : (rich ? 4 : 2);
    for (let i = 0; i < heartCount; i++) {
        const k = i % 2 ? 1 : -1;
        const tier = Math.floor(i / 2);
        const phase = t * TAU + i * (gourmet ? 1.05 : 1.9);
        const bounce = gourmet ? Math.abs(sin(t * PI * 3 + tier * .7)) * 4.5 : 0;
        const r = (tier === 2 ? 3.4 : (tier === 1 ? 3.9 : 5.1)) * (.72 + wave * .3 + sin(phase * 2) * .12);
        const hx = k * ((tier === 1 ? 17 : (tier === 2 ? 26 : 34)) + sin(phase) * 3);
        const hy = (tier === 0 ? -7 : (tier === 1 ? top - p.y - 4 : top - p.y - 18)) - t * 28 - 5 * sin(phase) - bounce;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(k * (.19 + .2 * sin(phase)));
        ctx.scale(r, r);
        glow(ctx, { x: 0, y: 0 }, 1.8, 1.8, gourmet ? "#ff88646e" : "#ff916d58");
        shape(ctx, [[0, 1], [-.3, .74, -1.22, .1, -1, -.56], [-.69, -1.32, 0, -.63], [.69, -1.32, 1, -.56], [1.22, .1, .3, .74, 0, 1], []],
            gradient(ctx, -.6, -.9, .4, 1, "#ff9691", "#ff4459", "#d31a43"), "#ffede8", .085);
        ellipse(ctx, { x: -.6, y: -.46 }, .12, .22, "#fff6e8c9", .73);
        ctx.restore();
    }
    const sparkCount = gourmet ? 16 : (rich ? 12 : 8);
    for (let i = 0; i < sparkCount; i++) {
        const k = i % 2 ? 1 : -1;
        const a = TAU * t + i * (gourmet ? 1.97 : 2.38);
        const r = (gourmet ? 1.85 : (rich ? 1.7 : .9)) * (1 + .5 * cos(2 * a));
        ctx.save();
        ctx.translate(k * ((gourmet ? 41 : 37) + 7 * sin(a) + wave * 4), 7 - i * (gourmet ? 3.2 : 3.9) - 12 * t + 5 * cos(a));
        ctx.rotate(a * .6);
        ctx.scale(r, r);
        if (gourmet && i % 3 === 0) {
            glow(ctx, { x: 0, y: 0 }, 2.1, 2.1, "#ffe08280");
            bead(ctx, 0, 0, .95, "#fffef0", "#ffd966", "#d98a1c");
        } else if (rich) {
            glow(ctx, { x: 0, y: 0 }, 2, 2, "#ffbb327a");
            shape(ctx, [[0, -1.6], [.16, -.12, 1.1, 0], [.16, .12, 0, 1.6], [-.16, .12, -1.1, 0], [-.16, -.12, 0, -1.6], []],
                "#ffcb4b", "#ed9d26", .15);
        } else bead(ctx, 0, 0, 1, "#fff7b3", "#ffd04d", "#dc7b19");
        ctx.restore();
    }
    if (gourmet) {
        // Miniature open golden gourmet can floating off to the right, clear of the face.
        ctx.save();
        ctx.translate(41 + 3 * cos(TAU * t), 9 - 10 * wave);
        ctx.rotate(-.16 + .14 * sin(TAU * t));
        glow(ctx, { x: 0, y: 0 }, 11, 9, "#ffd36a66");
        // Can cylinder body
        shape(ctx, [[-7, -2], [-7, 5.2], [0, 8.2, 7, 5.2], [7, -2], []],
            gradient(ctx, -7, -2, 7, 5, "#b77a19", "#ffd15c", "#fff0ad", "#c9851e"), "#8b5612", .55);
        // Label band
        shape(ctx, [[-7, 1], [0, 3.6, 7, 1], [7, 4], [0, 6.6, -7, 4], []],
            gradient(ctx, -7, 1, 7, 4, "#c9382e", "#ff705c", "#ffd166", "#b82e29"));
        // Top rim & rich tuna pate fill
        ellipse(ctx, { x: 0, y: -2 }, 7, 2.5, "#ffe49a");
        ellipse(ctx, { x: 0, y: -2 }, 5.6, 1.8, gradient(ctx, -5, -3, 5, -1, "#d97a4f", "#f6a979", "#c7643e"));
        // Tilted pulled-back metallic lid
        ctx.save();
        ctx.translate(-5.8, -3.2);
        ctx.rotate(-1.05 + .1 * sin(TAU * t));
        ellipse(ctx, { x: 4.5, y: 0 }, 4.6, 1.8, gradient(ctx, 0, -2, 9, 2, "#fff5cc", "#e0a938", "#9e6a14"));
        ctx.restore();
        // Tiny warm rising aroma curls
        for (let c = 0; c < 2; c++) {
            const ox = c ? 2.4 : -2.2;
            const sy = -5.5 - ((t * 14 + c * 4) % 9);
            shape(ctx, [[ox, sy], [ox + 1.6, sy - 2.4, ox - .8, sy - 5.2]], null, "#fff5d6b8", .8);
        }
        ctx.restore();
    } else if (!rich) {
        ctx.translate(38 + 3 * cos(TAU * t), 7 - 10 * wave);
        ctx.rotate(-.48 + .32 * sin(TAU * t));
        shape(ctx, [[-6, 0], [-2, -6, 4, -1], [8, -3], [7, 0, 8, 3], [4, 1], [-2, 6, -6, 0], []],
            gradient(ctx, 0, -3, 0, 3, "#dc771c", "#ffbf4d", "#ffe9a4"), "#cc7123", .54);
        ellipse(ctx, { x: -3.25, y: -.4 }, .63, .63, "#864525");
        shape(ctx, [[-1, -1.7], [.3, 0, -1, 1.7], null, [1, -1], [2, 0, 1, 1]], null, "#fff2bb", .62);
    }
    ctx.restore();
}

function drawCare(ctx, s, care) {
    const bath = care.itemId === "bubbleBath";
    const t = care.progress;
    const p = CatRig.project(s.head);
    const earTop = Math.min(CatRig.project(s.earL.tip).y, CatRig.project(s.earR.tip).y, p.y - 24);
    const fade = Math.min(1, t * 8, (1 - t) * 5);
    const wave = sin(t * PI);
    ctx.save();
    ctx.globalAlpha *= fade;
    ctx.translate(p.x, p.y);
    ctx.lineCap = ctx.lineJoin = "round";

    if (bath) {
        // Crystal-clear iridescent rainbow soap bubbles orbiting perimeter (face stays completely open).
        const bubbles = [
            [-36, 6, 6.2, 0.0, "#ff99cc", "#8be9fd"],
            [38, 4, 7.2, 0.14, "#8be9fd", "#b8ffcb"],
            [-28, earTop - p.y - 4, 5.4, 0.28, "#c79bff", "#ffdf8c"],
            [27, earTop - p.y - 6, 6.8, 0.42, "#ffd1dc", "#9bf6ff"],
            [-43, -12, 4.6, 0.56, "#a0ffe6", "#e0b3ff"],
            [45, -14, 5.2, 0.70, "#ffebb3", "#9cebff"],
            [-14, earTop - p.y - 16, 4.8, 0.84, "#ffb3de", "#b3e5ff"],
            [14, earTop - p.y - 19, 4.2, 0.19, "#b8f2e6", "#ffd6a5"],
        ];
        for (let i = 0; i < bubbles.length; i++) {
            const [bx0, by0, br0, delay, rimA, rimB] = bubbles[i];
            const cycle = (t * 1.15 + delay) % 1;
            const bx = bx0 + sin(cycle * TAU + i) * 3.8;
            const by = by0 - cycle * 18 + cos(cycle * TAU * 0.5 + i) * 2.2;
            const br = br0 * (0.86 + 0.18 * sin(cycle * PI));
            const bAlpha = fade * (0.7 + 0.3 * sin(cycle * PI));
            ctx.save();
            ctx.globalAlpha = bAlpha;
            ctx.translate(bx, by);
            // Soft pearlescent interior gradient
            const g = ctx.createRadialGradient(-br * 0.3, -br * 0.3, br * 0.1, 0, 0, br);
            g.addColorStop(0, "rgba(255,255,255,0.52)");
            g.addColorStop(0.58, "rgba(210,242,255,0.18)");
            g.addColorStop(0.84, rimA + "48");
            g.addColorStop(1, rimB + "88");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, br, 0, TAU);
            ctx.fill();
            // Thin iridescent rainbow rim
            const rg = ctx.createLinearGradient(-br, -br, br, br);
            rg.addColorStop(0, rimA + "cc");
            rg.addColorStop(0.5, "#fff7c2cc");
            rg.addColorStop(1, rimB + "cc");
            ctx.strokeStyle = rg;
            ctx.lineWidth = Math.max(0.75, br * 0.14);
            ctx.beginPath();
            ctx.arc(0, 0, br, 0, TAU);
            ctx.stroke();
            // White curved specular highlight + bead
            ctx.strokeStyle = "rgba(255,255,255,0.92)";
            ctx.lineWidth = Math.max(0.65, br * 0.16);
            ctx.beginPath();
            ctx.arc(0, 0, br * 0.66, -PI * 0.85, -PI * 0.48);
            ctx.stroke();
            ellipse(ctx, { x: br * 0.34, y: br * 0.36 }, br * 0.12, br * 0.12, "rgba(255,255,255,0.72)");
            ctx.restore();
        }
        // Clean refreshing 4-point star twinkles
        for (let i = 0; i < 6; i++) {
            const k = i % 2 ? 1 : -1;
            const a = TAU * t * 1.1 + i * 1.05;
            const sx = k * (34 + (i % 3) * 8) + sin(a) * 3;
            const sy = earTop - p.y - 2 + (i % 3) * 11 - t * 10;
            const sr = 2.0 + 1.2 * Math.abs(sin(a * 1.3));
            ctx.save();
            ctx.translate(sx, sy);
            ctx.scale(sr, sr);
            glow(ctx, { x: 0, y: 0 }, 1.8, 1.8, "#b8f4ff70");
            shape(ctx, [[0, -1.6], [0.22, -0.22, 1.3, 0], [0.22, 0.22, 0, 1.6], [-0.22, 0.22, -1.3, 0], [-0.22, -0.22, 0, -1.6], []],
                "#ffffff", "#7ce8ffcc", 0.14);
            ctx.restore();
        }
    } else {
        // groomBrush: warm champagne-gold light ribbons arching over the crown + gliding soft brush + fine sparkles.
        const hy = earTop - p.y - 6;
        const sweep = 0.5 - 0.5 * cos(t * TAU * 1.5);
        for (let rIdx = 0; rIdx < 3; rIdx++) {
            const oy = hy - rIdx * 4.2 + 2;
            const alphaScale = rIdx === 0 ? 0.85 : (rIdx === 1 ? 0.55 : 0.34);
            ctx.save();
            ctx.globalAlpha = fade * alphaScale;
            const rg = ctx.createLinearGradient(-34, oy, 38, oy);
            rg.addColorStop(0, "rgba(255,226,148,0)");
            rg.addColorStop(0.28, "rgba(255,214,112,0.85)");
            rg.addColorStop(0.65, "rgba(255,246,204,0.92)");
            rg.addColorStop(1, "rgba(255,204,96,0)");
            ctx.strokeStyle = rg;
            ctx.lineWidth = rIdx === 0 ? 3.2 : (rIdx === 1 ? 1.8 : 1.1);
            ctx.beginPath();
            ctx.moveTo(-30 + sweep * 8, oy + 6);
            ctx.quadraticCurveTo(2 + sweep * 6, oy - 12 - rIdx * 1.5, 34 + sweep * 4, oy + 5);
            ctx.stroke();
            ctx.restore();
        }
        // Gliding miniature soft wooden brush along upper-right contour (clear of face/eyes).
        const bx = 18 + (sweep - 0.5) * 28;
        const by = hy - 1 + sin(sweep * PI) * -5;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-0.42 + sweep * 0.62);
        glow(ctx, { x: 0, y: 0 }, 11, 8, "#ffd97d4d");
        // Handle
        shape(ctx, [[3, -1.6], [13.5, -2.1], [14.8, 0, 13.5, 2.1], [3, 1.6], []],
            gradient(ctx, 3, -2, 15, 2, "#8f5b28", "#d79f62", "#f0c891", "#8d5724"), "#5e3a18", 0.45);
        // Brush head
        shape(ctx, [[-8.5, -4], [3.5, -4], [4.5, 0, 3.5, 4], [-8.5, 4], [-9.5, 0, -8.5, -4], []],
            gradient(ctx, -9, -4, 4, 4, "#a66c34", "#e3af72", "#ffe0b2"), "#633e1a", 0.5);
        // Soft bristles
        for (let b = -6.5; b <= 2; b += 2.1) {
            shape(ctx, [[b, 3.6], [b + 0.5, 7.6]], null, "#fff5dbcc", 0.85);
        }
        ctx.restore();
        // Fine warm-gold & pearl sparkles drifting smoothly upward along the stroke trail
        for (let i = 0; i < 11; i++) {
            const k = i % 2 ? 1 : -1;
            const a = TAU * t * 1.2 + i * 1.7;
            const sx = k * (20 + (i % 4) * 7) + sin(a) * 4;
            const sy = hy + 6 - ((i * 3.1 + t * 22) % 24) + wave * -2;
            const sr = 1.0 + 0.85 * (0.5 + 0.5 * cos(a * 2));
            ctx.save();
            ctx.translate(sx, sy);
            ctx.scale(sr, sr);
            if (i % 3 === 0) {
                glow(ctx, { x: 0, y: 0 }, 2.1, 2.1, "#ffe49480");
                shape(ctx, [[0, -1.7], [0.22, -0.22, 1.35, 0], [0.22, 0.22, 0, 1.7], [-0.22, 0.22, -1.35, 0], [-0.22, -0.22, 0, -1.7], []],
                    "#fff9dc", "#f0b429", 0.14);
            } else {
                bead(ctx, 0, 0, 0.95, "#fffef0", "#ffd966", "#d99220");
            }
            ctx.restore();
        }
    }
    ctx.restore();
}

function drawCareHint(ctx, s, careHint) {
    const phase = ((careHint.phase || 0) % 1 + 1) % 1;
    const p = CatRig.project(s.head);
    const earTop = Math.min(CatRig.project(s.earL.tip).y, CatRig.project(s.earR.tip).y, p.y - 24);
    const bob = sin(phase * TAU);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineCap = ctx.lineJoin = "round";
    const baseAlpha = ctx.globalAlpha;

    if (careHint.hungry) {
        const vis = careHint.weight != null
            ? CatClips.tools.clamp(careHint.weight)
            : CatClips.tools.ss(0.05, 0.2, phase) * (1 - CatClips.tools.ss(0.72, 0.92, phase));
        if (vis > 0.02) {
            ctx.save();
            ctx.globalAlpha = baseAlpha * 0.86 * vis;
            const bx = 37;
            const by = earTop - p.y - 10 + bob * 1.8;
            // Trailing soft thought dots
            ellipse(ctx, { x: bx - 15, y: by + 15 }, 2.1, 1.9, "rgba(255,252,244,0.88)");
            ctx.strokeStyle = "rgba(182,158,128,0.55)";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.ellipse(bx - 15, by + 15, 2.1, 1.9, 0, 0, TAU);
            ctx.stroke();
            ellipse(ctx, { x: bx - 11, y: by + 10 }, 3.1, 2.7, "rgba(255,252,244,0.9)");
            ctx.beginPath();
            ctx.ellipse(bx - 11, by + 10, 3.1, 2.7, 0, 0, TAU);
            ctx.stroke();
            // Soft cream cloud bubble
            glow(ctx, { x: bx, y: by }, 17, 14, "#fff2cc40");
            ctx.fillStyle = "rgba(255,252,245,0.92)";
            ctx.strokeStyle = "rgba(176,150,118,0.7)";
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.ellipse(bx, by, 13.5, 11, 0, 0, TAU);
            ctx.fill();
            ctx.stroke();
            // Tiny empty pet bowl inside
            shape(ctx, [[bx - 7, by + 0.8], [bx + 7, by + 0.8], [bx + 5.6, by + 5.8], [bx - 5.6, by + 5.8], []],
                gradient(ctx, bx - 7, by + 1, bx + 7, by + 6, "#f2b8a2", "#e29379", "#c9755d"), "#8e513f", 0.65);
            ellipse(ctx, { x: bx, y: by + 0.8 }, 7, 2.1, "#f7e7dc");
            ctx.strokeStyle = "#8e513f";
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.ellipse(bx, by + 0.8, 6.2, 1.6, 0, 0, TAU);
            ctx.stroke();
            // Tiny warm-amber dried fish longing silhouette above the empty bowl
            ctx.save();
            ctx.translate(bx, by - 4.2);
            ctx.rotate(-0.1);
            shape(ctx, [[-4.8, 0], [-1.5, -3.2, 3.1, -0.8], [5.8, -2.4], [5.0, 0, 5.8, 2.4], [3.1, 0.8], [-1.5, 3.2, -4.8, 0], []],
                gradient(ctx, 0, -2.5, 0, 2.5, "#e8922d", "#ffd066", "#fff1b8"), "#b86b1a", 0.45);
            ellipse(ctx, { x: -2.5, y: -0.3 }, 0.48, 0.48, "#6b3e17");
            ctx.restore();
            ctx.restore();
        }
    }

    if (careHint.dirty) {
        const puffs = [
            [-36, 4, 5.4, 0.0],
            [35, 10, 4.6, 0.35],
            [-28, earTop - p.y - 3, 4.1, 0.68],
        ];
        for (let i = 0; i < puffs.length; i++) {
            const [dx0, dy0, dr, offset] = puffs[i];
            const lp = (phase + offset) % 1;
            const dx = dx0 + sin(lp * TAU + i) * 3.0;
            const dy = dy0 - 3 * Math.abs(sin(lp * PI)) + cos(lp * TAU) * 1.4;
            ctx.save();
            ctx.globalAlpha = baseAlpha * (0.72 + 0.18 * sin(lp * TAU));
            ctx.translate(dx, dy);
            glow(ctx, { x: 0, y: 0 }, dr * 1.75, dr * 1.55, "#b7aca04a");
            // Fluffy soft gray-taupe dust bunny silhouette (closed bezier contour)
            const r = dr;
            ctx.fillStyle = gradient(ctx, -r, -r, r, r, "#d1c9bf", "#a79d93", "#887e74");
            ctx.strokeStyle = "#6e645b6e";
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(-r * 0.78, r * 0.1);
            ctx.quadraticCurveTo(-r * 0.92, -r * 0.65, -r * 0.15, -r * 0.78);
            ctx.quadraticCurveTo(r * 0.22, -r * 1.05, r * 0.65, -r * 0.56);
            ctx.quadraticCurveTo(r * 1.04, -r * 0.16, r * 0.72, r * 0.45);
            ctx.quadraticCurveTo(r * 0.42, r * 0.96, -r * 0.12, r * 0.76);
            ctx.quadraticCurveTo(-r * 0.68, r * 0.86, -r * 0.78, r * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Tiny wispy lint curls
            ctx.strokeStyle = "rgba(130,120,110,0.46)";
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(-r * 0.8, -r * 0.3);
            ctx.quadraticCurveTo(-r * 1.25, -r * 0.6, -r * 1.05, -r * 0.95);
            ctx.moveTo(r * 0.75, -r * 0.1);
            ctx.quadraticCurveTo(r * 1.18, -r * 0.3, r * 1.08, r * 0.15);
            ctx.stroke();
            ellipse(ctx, { x: -r * 0.24, y: -r * 0.22 }, r * 0.18, r * 0.15, "rgba(248,244,238,0.45)");
            ctx.restore();
        }
    }
    ctx.restore();
}

const CatAccessories = G.CatAccessories = { resolveSockets, drawStandalone };
if (typeof window !== "undefined") window.CatAccessories = CatAccessories;
if (typeof module !== "undefined" && module.exports) module.exports.CatAccessories = CatAccessories;

const drawBare = CatRig.draw;
CatRig.draw = function(ctx, pose, opts) {
    const items = opts?.accessories ?? pose.accessories;
    const feed = opts?.feedFx ?? pose.feedFx;
    const feeding = feed && (feed.itemId === "driedFish" || feed.itemId === "freezeDried" || feed.itemId === "cannedFood")
        && feed.progress > 0 && feed.progress < 1 && opts?.fx !== false;
    const care = opts?.careFx ?? pose.careFx;
    const caring = care && (care.itemId === "groomBrush" || care.itemId === "bubbleBath")
        && care.progress > 0 && care.progress < 1 && opts?.fx !== false;
    const careHint = opts?.careHint ?? pose.careHint;
    const hasCareHint = !feeding && !caring && careHint && (careHint.hungry || careHint.dirty) && opts?.fx !== false;
    if (!feeding && !caring && !hasCareHint && !items?.head && !items?.eyes && !items?.neck) return drawBare(ctx, pose, opts);

    const coat = opts?.coat || CatRig.coat;
    const swing = sin(Number.isFinite(pose.t) ? TAU * pose.t : pose.tail.phase || pose.head.roll * 22);
    if (feeding) {
        pose = applyExpression(pose, "happy", Math.min(1, feed.progress * 9, (1 - feed.progress) * 7));
        pose.fx.hearts = 0;
    } else if (caring) {
        const w = Math.min(1, care.progress * 9, (1 - care.progress) * 7);
        if (care.itemId === "groomBrush") {
            pose = applyExpression(pose, "happy", w * 0.92);
            pose.earL.pitch = (pose.earL.pitch || 0) + 0.08 * w;
            pose.earR.pitch = (pose.earR.pitch || 0) + 0.08 * w;
            pose.earL.roll = (pose.earL.roll || 0) - 0.14 * w;
            pose.earR.roll = (pose.earR.roll || 0) + 0.14 * w;
        } else {
            pose = applyExpression(pose, "happy", w);
        }
        pose.fx.hearts = 0;
    } else if (hasCareHint) {
        if (careHint.hungry) {
            pose = CatClips.tools.clone(pose);
            pose.earL.roll = (pose.earL.roll || 0) - 0.28;
            pose.earR.roll = (pose.earR.roll || 0) + 0.28;
            pose.earL.pitch = (pose.earL.pitch || 0) + 0.14;
            pose.earR.pitch = (pose.earR.pitch || 0) + 0.14;
            pose.eyes.open = CatClips.tools.mix(pose.eyes.open ?? 1, 1.12, 0.75);
            pose.eyes.pupil = CatClips.tools.mix(pose.eyes.pupil ?? 0, 0.26, 0.75);
            pose.eyes.lookY = CatClips.tools.clamp((pose.eyes.lookY ?? 0) + 0.16, -1, 1);
        } else if (careHint.dirty) {
            pose = applyExpression(pose, "grumpy", 0.38);
        }
    }
    const scarfOn = items?.neck === "scarf";
    const neckOn = scarfOn || items?.neck === "bowtie";
    const capOn = items?.head === "santaHat" || items?.head === "crown";
    // The fourth argument is private to the original renderer. Draw between
    // its ground shadow and fur using the exact same transformed skeleton.
    let sockets, ring, rig, animal, solvedPose;
    const behind = (ctx, s, tools, transformed, species) => {
        animal = species;
        solvedPose = transformed;
        rig = tools;
        ring = neckFrame(s, coat);
        sockets = resolveSockets(s, coat, ring);
        if (scarfOn) scarfBand(ctx, ring, true);
        if (capOn && !sockets.head.inFront) drawItem(ctx, items.head, sockets.head, swing);
    };
    const s = drawBare(ctx, pose, opts, neckOn || capOn ? behind : null);
    ctx.save();
    ctx.translate(opts?.x || 0, opts?.y || 0);
    ctx.scale(opts?.scale || 1, opts?.scale || 1);
    const { head, eyes } = sockets || resolveSockets(s, coat);
    if (neckOn) {
        const stride = Math.abs(pose.legFL.z - pose.legFR.z) + Math.abs(pose.legFL.y - pose.legFR.y);
        const reach = Math.max(0, (pose.legFL.z + pose.legFR.z) / 2 - 21);
        const motion = Math.min(1, stride / 32 + reach / 17);
        ctx.save();
        // The tongue spans two separate depth ellipsoids. Preserve its
        // connecting outline as well, using the dog's original paint path.
        if (animal.tonguePath && ring.socket.inFront) {
            ctx.beginPath();
            ctx.rect(ring.origin.x - 70, ring.origin.y - 70, 140, 140);
            animal.tonguePath(ctx, s, solvedPose, rig);
            ctx.clip("evenodd");
        }
        drawNeck(ctx, ring, items.neck, swing, motion, rig, s);
        ctx.restore();
    }
    if (capOn && head.inFront) drawItem(ctx, items.head, head, swing);
    if (items?.eyes === "sunglasses" && eyes.visible) {
        const axis = CatRig.project(s.headAxes.x);
        const span = hypot(axis.x, axis.y) / hypot(axis.x, axis.y, axis.depth);
        const up = CatRig.project(s.headAxes.y);
        const tilt = Math.atan2(up.x, -up.y) - eyes.angle;
        ctx.save();
        ctx.globalAlpha *= 1 - .53 * CatClips.tools.ss(.8, 1.1, Math.abs(head.angle));
        drawItem(ctx, "sunglasses", eyes, 0, { span, tilt });
        ctx.restore();
    }
    if (feeding) drawFeed(ctx, s, feed);
    else if (caring) drawCare(ctx, s, care);
    else if (hasCareHint) drawCareHint(ctx, s, careHint);
    ctx.restore();
    return s;
};

// Pre-warm glyph table for dog/hamster/rabbit speech bubbles before first draw.
const prevCoat = CatRig.coat;
const prevAnimal = CatClips.animal;
for (const warmCoat of ["dog", "hamster", "rabbit"]) {
    if (CatRig.COATS[warmCoat]) {
        CatRig.coat = warmCoat;
        CatClips.animal = CatRig.animal;
        CatRig.solve(CatPose.rest());
    }
}
CatRig.coat = prevCoat;
CatClips.animal = prevAnimal;
})(typeof globalThis !== "undefined" ? globalThis : window);
