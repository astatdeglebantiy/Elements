import type {Point2D,StreetSegment,WallSegment} from '../types/city';
const distance=(a:Point2D,b:Point2D)=>Math.hypot(a.x-b.x,a.y-b.y);
const lerp=(a:Point2D,b:Point2D,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function insidePolygon(p:Point2D,poly:Point2D[]){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
}
export function nearestWallPoint(p:Point2D,poly:Point2D[]){
  let nearest=poly[0],best=Infinity;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    const q=lerp(a,b,t),d=distance(p,q);
    if(d<best){nearest=q;best=d;}
  }
  return {point:nearest,distance:best};
}
// Sample each segment at at most 2 map units, with a clearance larger than
// the sample length plus the road stroke. Never join separate valid pieces.
export function constrainStreets(streets:StreetSegment[],walls:WallSegment[]):StreetSegment[]{
  if(!walls.length)return streets;
  const outer=walls[0];
  const valid=(p:Point2D)=>insidePolygon(p,outer.points)&&walls.every(w=>nearestWallPoint(p,w.points).distance>=(w.hasMoat?15:7));
  return streets.flatMap(st=>{
    if(st.tier==='aqueduct'||st.tier==='canal')return [st];
    const pieces:Point2D[][]=[];let current:Point2D[]=[];
    const append=(p:Point2D)=>{
      if(valid(p)){
        const last=current[current.length-1];
        if(!last||distance(p,last)>0.001)current.push(p);
      } else if(current.length){if(current.length>=2)pieces.push(current);current=[];}
    };
    for(let i=0;i<st.points.length-1;i++){
      const a=st.points[i],b=st.points[i+1],count=Math.max(1,Math.ceil(distance(a,b)/2));
      for(let j=0;j<=count;j++)append(lerp(a,b,j/count));
    }
    if(current.length>=2)pieces.push(current);
    return pieces.flatMap((pts,i)=>{
      if(pts.reduce((sum,p,j)=>sum+(j?distance(p,pts[j-1]):0),0)<6)return [];
      // Collapse collinear samples without changing the clipped path.
      const simple=pts.filter((p,j)=>!j||j===pts.length-1||Math.abs((p.x-pts[j-1].x)*(pts[j+1].y-p.y)-(p.y-pts[j-1].y)*(pts[j+1].x-p.x))>1e-6);
      return [{...st,id:`${st.id}_fort_${i}`,points:simple,linear:true}];
    });
  });
}
