import{a as e,i,n,r,s,t}from"./index-D6WxXRnE.js";var o=72/25.4,a=new TextEncoder;async function c(c,l,u,d,f){u===`print`&&(l=t(l)),await n();let p=u===`print`?3:0,m=u===`print`?Math.round((210+p*2)/25.4*300):1100,h=p/210*1e3,g=m/(1e3+h*2),_=[],v=e(c),y=document.createElement(`canvas`);y.width=y.height=m;let b=y.getContext(`2d`);for(let[e,n]of l.entries()){if(f())return null;d(e);let t=new Map;for(let e of n.photos)t.set(e.id,await(u===`print`?i(e.id):r(e.id)));b.setTransform(g,0,0,g,h*g,h*g),b.imageSmoothingQuality=`high`,s(b,n,e=>t.get(e),h+1,v),t.clear(),_.push({jpg:await new Promise((e,i)=>y.toBlob(n=>n?e(n):i(Error(`encode`)),`image/jpeg`,u===`print`?.92:.8)),px:m}),await new Promise(e=>setTimeout(e))}return y.width=y.height=1,d(l.length),function(e,i,n){let r=[],s=[],t=0,c=e=>{let i=typeof e==`string`?a.encode(e):e;r.push(i),t+=i instanceof Blob?i.size:i.length},l=(e,i)=>{s[e]=t,c(`${e} 0 obj
`),i(),c(`
endobj
`)},u=(210+i*2)*o,d=i*o,f=e=>e.toFixed(3),p=[...n].map(e=>e.charCodeAt(0).toString(16).padStart(4,`0`)).join(``);c(`%PDF-1.4
%âã
`),l(1,()=>c(`<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>`)),l(2,()=>c(`<< /Type /Pages /Count ${e.length} /Kids [${e.map((e,i)=>`${4+i*3} 0 R`).join(` `)}] >>`)),l(3,()=>c(`<< /Title <feff${p}> /Creator (Detour) >>`)),e.forEach((e,i)=>{let n=4+i*3,r=`q ${f(u)} 0 0 ${f(u)} 0 0 cm /I Do Q`;l(n,()=>c(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(u)} ${f(u)}] /BleedBox [0 0 ${f(u)} ${f(u)}] /TrimBox [${f(d)} ${f(d)} ${f(u-d)} ${f(u-d)}] /Resources << /XObject << /I ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`)),l(n+1,()=>{c(`<< /Type /XObject /Subtype /Image /Width ${e.px} /Height ${e.px} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${e.jpg.size} >>
stream
`),c(e.jpg),c(`
endstream`)}),l(n+2,()=>c(`<< /Length ${r.length} >>
stream
${r}
endstream`))});let m=t,h=4+e.length*3;c(`xref
0 ${h}
0000000000 65535 f 
`);for(let e=1;e<h;e++)c(`${String(s[e]).padStart(10,`0`)} 00000 n 
`);return c(`trailer
<< /Size ${h} /Root 1 0 R /Info 3 0 R >>
startxref
${m}
%%EOF
`),new Blob(r,{type:`application/pdf`})}(_,p,l[0]?.title??`Detour`)}export{c as make};