import React,{useRef,useState,useEffect} from 'react';
import {Download,ChevronDown} from 'lucide-react';
import {tr} from '../i18n';
export function MapExportMenu({onExport}:{onExport:(format:'svg'|'png')=>void}){
 const [open,setOpen]=useState(false),ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const close=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);};},[open]);
 return <div ref={ref} className="relative shrink-0" data-interactive="true">
  <button type="button" aria-expanded={open} aria-haspopup="menu" onClick={()=>setOpen(v=>!v)} className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] px-2.5 py-1 text-xs font-medium bg-[#FAF6EC] border border-[#CBB68B] rounded-lg hover:bg-[#F3E9D2] whitespace-nowrap"><Download size={14}/>{tr('Сохранить в')}<ChevronDown size={12}/></button>
  {open&&<div role="menu" className="absolute right-0 top-full mt-1 z-50 min-w-32 bg-[#FAF6EC] border border-[#CBB68B] rounded-lg shadow-lg p-1">{(['svg','png'] as const).map(f=><button key={f} role="menuitem" type="button" className="block w-full text-left px-3 py-2 text-xs rounded hover:bg-[#EFE4CB]" onClick={()=>{setOpen(false);onExport(f);}}>{f.toUpperCase()}</button>)}</div>}
 </div>;
}
