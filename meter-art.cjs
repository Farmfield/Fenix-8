const heartScale={min:50,max:130,count:60};
const polar=(cx,cy,r,a)=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];
function tick(index,inner=43,outer=53,inset=.7){
 const slot=(index+30)%60,a=slot*6+inset,b=(slot+1)*6-inset;
 return `M${polar(240,393,outer,a)} A${outer} ${outer} 0 0 1 ${polar(240,393,outer,b)} L${polar(240,393,inner,b)} A${inner} ${inner} 0 0 0 ${polar(240,393,inner,a)} Z`;
}
const heartBase=main=>`<g font-family="Bahnschrift"><circle cx="240" cy="394" r="57" fill="#050b0e" opacity=".45"/><circle cx="240" cy="393" r="55" fill="#050a0c" stroke="#122328"/>${Array.from({length:60},(_,i)=>`<path d="${tick(i)}" fill="#${main}"/>`).join('')}<text x="240" y="378" text-anchor="middle" font-size="23" letter-spacing="1" fill="#bfced0">HR</text></g>`;
const heartAccent=accent=>Array.from({length:60},(_,i)=>`<path d="${tick(i)}" fill="#${accent}" opacity="${i/59}"/>`).join('');
const heartPointer=index=>`<path d="${tick(index,42,54,1.2)}" fill="#f7fbfc" stroke="#050a0c" stroke-width=".5"/>`;
function heartPointerBox(index){const [x,y]=polar(240,393,48,((index+30)%60)*6+3);return{x:Math.floor(x-12),y:Math.floor(y-12),w:24,h:24}}
function heartIndex(rate){return Number.isFinite(rate)&&rate>0?Math.round(Math.max(0,Math.min(1,(rate-heartScale.min)/(heartScale.max-heartScale.min)))*59):null}
function heartMarkup(main,accent,rate){const n=heartIndex(rate);return `<g id="fixed-heart" font-family="Bahnschrift">${heartBase(main)}${heartAccent(accent)}${n===null?'':heartPointer(n)}<text x="240" y="420" text-anchor="middle" font-size="40" fill="#${accent}">${n===null?'--':Math.round(rate)}</text></g>`}
const sideLevels=61;
function sideDot(index){const [x,y]=polar(63,63.5,56,180+360*index/(sideLevels-1));return `<circle cx="${x}" cy="${y}" r="3.5" fill="#f7fbfc" stroke="#243b42" stroke-width="1"/>`}
module.exports={heartScale,heartBase,heartAccent,heartPointer,heartPointerBox,heartIndex,heartMarkup,sideLevels,sideDot};
