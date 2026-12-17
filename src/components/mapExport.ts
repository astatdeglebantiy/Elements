export async function exportMap(svg:SVGSVGElement|null,name:string,format:'svg'|'png'){
 if(!svg)return;
 const clone=svg.cloneNode(true) as SVGSVGElement;
 clone.removeAttribute('style');clone.removeAttribute('class');
 const box=svg.viewBox.baseVal,w=box.width,h=box.height;
 if(!w||!h)return;
 clone.setAttribute('width',String(w));clone.setAttribute('height',String(h));
 clone.setAttribute('font-family','Georgia, serif');
 const source=new XMLSerializer().serializeToString(clone);
 const blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
 const download=(file:Blob,ext:string)=>{const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=name.replace(/[\\/:*?"<>|\s]+/g,'_')+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);};
 if(format==='svg'){download(blob,'svg');return;}
 const url=URL.createObjectURL(blob);
 try{
   const img=new Image();img.src=url;await img.decode();
   const scale=Math.min(4,4096/Math.max(w,h)),canvas=document.createElement('canvas');
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const png=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
   if(png)download(png,'png');
 }finally{URL.revokeObjectURL(url);}
}
