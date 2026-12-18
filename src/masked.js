// GoldSrc masks use palette slot 255. Keep opaque blues, and never let the
// unused RGB of that slot contribute to bilinear or trilinear filtering.
((root)=>{
 'use strict';
 function pad(data,w,h){
  for(let i=0;i<data.length;i+=4){
   if(data[i+3])continue;
   const x=(i/4)%w,y=Math.floor(i/(4*w));
   let r=0,g=0,b=0,sum=0;
   for(let dy=-1;dy<=1;dy++){
    const row=((y+dy+h)%h)*w;
    for(let dx=-1;dx<=1;dx++){
     const k=4*(row+(x+dx+w)%w),a=data[k+3];
     r+=data[k]*a;g+=data[k+1]*a;b+=data[k+2]*a;sum+=a
    }
   }
   const weight=sum||1;
   data[i]=Math.round(r/weight);data[i+1]=Math.round(g/weight);data[i+2]=Math.round(b/weight)
  }
 }
 function prepare(texture){
  let {data,width:w,height:h}=texture.image;
  const mipmaps=[];
  while(true){
   pad(data,w,h);mipmaps.push({data,width:w,height:h});
   if(w===1&&h===1)break;
   const nw=Math.max(1,w>>1),nh=Math.max(1,h>>1),next=new Uint8Array(nw*nh*4);
   for(let y=0;y<nh;y++)for(let x=0;x<nw;x++){
    const endX=Math.floor((x+1)*w/nw),endY=Math.floor((y+1)*h/nh);
    let a=0,r=0,g=0,b=0,count=0;
    for(let v=Math.floor(y*h/nh);v<endY;v++)for(let u=Math.floor(x*w/nw);u<endX;u++){
     const k=4*(v*w+u),weight=data[k+3];
     r+=data[k]*weight;g+=data[k+1]*weight;b+=data[k+2]*weight;a+=weight;count++
    }
    if(a){
     const j=4*(y*nw+x);
     next[j]=Math.round(r/a);next[j+1]=Math.round(g/a);next[j+2]=Math.round(b/a);next[j+3]=Math.round(a/count)
    }
   }
   w=nw;h=nh;data=next
  }
  texture.mipmaps=mipmaps;texture.generateMipmaps=false
 }
 root.UKDMasked={prepare};
 if(typeof module==='object'&&module.exports)module.exports=root.UKDMasked
})(globalThis);
