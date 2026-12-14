// One continuous basketball singlet, drawn in garment coordinates. The photo only
// determines the placement; its clothing outline does not define the garment.
export function drawJersey(ctx: OffscreenCanvasRenderingContext2D, cx: number, shoulder: number,
  width: number, height: number, white: boolean, number: string, crest: ImageBitmap, skin: number[] | null) {
  const ink = white ? '#171719' : '#f4f4f0';
  const shell = new Path2D('M 136 30 Q 177 9 215 7 C 220 92 302 93 309 7 Q 354 12 388 33 C 377 110 384 165 441 205 Q 435 325 451 545 Q 264 573 76 544 Q 88 379 82 205 C 142 167 147 104 136 30 Z');
  const neck = new Path2D('M 215 7 C 220 92 302 93 309 7');
  const holes = new Path2D('M 136 30 C 147 104 142 167 82 205 M 388 33 C 377 110 384 165 441 205');
  ctx.save();
  ctx.translate(cx-width/2, shoulder); ctx.scale(width/520,height/560);
  if (skin) {
    const tone=(light:number)=>'rgb('+skin.map(ch=>Math.round(Math.min(255,ch*light))).join(',')+')';
    const shoulders = new Path2D('M 226 -19 C 223 4 201 12 168 17 C 112 20 95 48 85 104 L 31 321 Q 21 370 18 416 L 79 427 L 133 239 L 380 234 L 436 426 L 502 413 Q 489 353 485 327 L 439 119 C 431 57 411 25 359 18 Q 300 12 296 -19 Q 263 2 226 -19 Z');
    const skinLight=ctx.createLinearGradient(34,0,487,16);
    [0,.17,.37,.50,.71,.86,1].forEach((n,i)=>skinLight.addColorStop(n,tone([.73,.98,.86,.78,.91,1.02,.68][i])));
    ctx.fillStyle=skinLight;ctx.fill(shoulders);
    ctx.save();ctx.clip(shoulders);
    for (const x of [100,417]) {
      const muscle=ctx.createRadialGradient(x,68,4,x,79,91);
      muscle.addColorStop(0,'rgba(255,238,222,.16)');muscle.addColorStop(.64,'rgba(90,55,40,.02)');muscle.addColorStop(1,'rgba(64,36,25,.18)');
      ctx.fillStyle=muscle;ctx.beginPath();ctx.ellipse(x,80,53,78,x<200?.23:-.23,0,2*Math.PI);ctx.fill();
    }
    ctx.restore();
  }
  const cloth = ctx.createLinearGradient(70,0,452,35);
  const colors = white ? ['#a8aaad','#ececef','#fafafa','#ebebec','#c4c5c6'] : ['#09090a','#28282a','#171719','#212124','#09090a'];
  [0,0.19,0.48,0.78,1].forEach((n,i)=>cloth.addColorStop(n,colors[i]));
  ctx.fillStyle=cloth;ctx.fill(shell);ctx.save();ctx.clip(shell);
  // Long fabric folds follow the side panels. The centre stays clear for the lettering.
  for (const [x,lean,opacity] of [[86,25,.20],[126,-16,.09],[397,20,.13],[423,-18,.22]]) {
    const fold=ctx.createLinearGradient(x-10,0,x+26,0);
    fold.addColorStop(0,'transparent');fold.addColorStop(.42,'rgba(0,0,0,'+opacity+')');fold.addColorStop(1,'transparent');
    ctx.save();ctx.transform(1,0,lean/560,1,0,0);ctx.fillStyle=fold;ctx.fillRect(x-10,95,36,465);ctx.restore();
  }
  ctx.strokeStyle=white?'#353538':'#e1e1df';ctx.lineWidth=3;
  ctx.stroke(new Path2D('M 89 203 Q 111 360 94 549 M 434 203 Q 413 360 433 550'));
  const knit=new OffscreenCanvas(6,6), stitch=knit.getContext('2d')!;
  stitch.fillStyle=white?'rgba(0,0,0,.055)':'rgba(255,255,255,.055)';
  stitch.fillRect(1,1,1,2);stitch.fillRect(4,4,1,2);
  ctx.fillStyle=ctx.createPattern(knit,'repeat')!;ctx.fillRect(70,0,385,560);
  ctx.lineJoin='round';
  for(const seam of [neck,holes]) {
    ctx.strokeStyle=ink;ctx.lineWidth=19;ctx.stroke(seam);
    ctx.strokeStyle=white?'#efeff0':'#252528';ctx.lineWidth=9;ctx.stroke(seam);
    ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.stroke(seam);
  }
  ctx.strokeStyle=white?'#abadb0':'#3c3c40';ctx.lineWidth=1.3;
  ctx.stroke(new Path2D('M 79 533 Q 264 555 449 534'));
  const emblem=crest.height*.45;
  ctx.drawImage(crest,(crest.width-emblem)/2,0,emblem,emblem,159,61,32,32);
  // Each letter follows the shallow arch of the chest print.
  ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='alphabetic';
  const team='NNN BASKETBALL';
  ctx.font='bold 35px sans-serif';
  const advances=Array.from(team,l=>ctx.measureText(l).width+1.3);
  const total=advances.reduce((a,b)=>a+b,0);
  let position=0;
  Array.from(team).forEach((letter,i)=>{
    const t=(position+advances[i]/2)/total*2-1;
    ctx.save();ctx.translate(262+t*119,151+21*t*t);ctx.rotate(Math.atan(42*t/119));
    ctx.scale(238/total,1.28);ctx.fillText(letter,0,0);ctx.restore();position+=advances[i];
  });
  ctx.font='bold 120px sans-serif';ctx.save();ctx.translate(262,286);ctx.scale(.79,1);
  ctx.fillText(number,0,0);ctx.restore();
  ctx.restore();ctx.restore();
}
