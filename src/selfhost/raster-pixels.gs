// RGBA8 little-endian sample words. This kernel owns the color arithmetic
// and writes directly into a borrowed tile region; no host pixel evaluator.
/// Extracts an 8-bit color channel from packed pixel v at bit shift.
fn rp_byte(v:int,shift:int)->int = u32_and(u32_shr(v,shift),255);
/// Packs r, g, b, and a 8-bit channels into a 32-bit RGBA pixel.
fn rp_pack(r:int,g:int,b:int,a:int)->int = u32_or(u32_or(r,u32_shl(g,8)),u32_or(u32_shl(b,16),u32_shl(a,24)));
/// Divides each packed color lane by 255 using fixed-point rounding.
fn rp_divide_lanes(n:int)->int = u32_and(u32_shr(u32_add(u32_add(n,65537),u32_and(u32_shr(n,8),16711935)),8),16711935);
/// Composites source pixel over destination pixel with the given opacity.
fn rp_over(src:int,dst:int,opacity:int)->int
  = opacity==255?src:
    let inv=255-opacity in
    let even=u32_add(u32_add(u32_mul(u32_and(src,16711935),opacity),u32_mul(u32_and(dst,16711935),inv)),8323199) in
    let odd=u32_add(u32_add(u32_mul(u32_and(u32_shr(src,8),16711935),opacity),u32_mul(u32_and(u32_shr(dst,8),16711935),inv)),8323199) in
    u32_or(rp_divide_lanes(even),u32_shl(rp_divide_lanes(odd),8));
/// Writes value to pixel buffer s at index start + i.
fn rp_fill_step(s:ints,i:int,start:int,value:int)->ints = ints_set(s,start+i,value);
/// Fills count consecutive pixels starting at start with value.
fn rp_fill(s:ints,start:int,count:int,value:int)->ints
  = start+count>ints_len(s)?s:iterate(rp_fill_step,count,s,start,value);
/// Looks up a pixel color in table relative to base for index v.
fn rp_table_pixel_at(table:ints,base:int,v:int)->int
  = rp_pack(ints_get(table,base+rp_byte(v,0),0),ints_get(table,base+256+rp_byte(v,8),0),ints_get(table,base+512+rp_byte(v,16),0),ints_get(table,base+768+rp_byte(v,24),0));
/// Looks up a pixel color in table starting at offset 0 for index v.
fn rp_table_pixel(table:ints,v:int)->int = rp_table_pixel_at(table,0,v);
/// Applies a lookup-table color mapping to pixel index i.
fn rp_table_step(s:ints,i:int,table:ints,start:int)->ints
  = let j=start+i in ints_set(s,j,rp_table_pixel(table,ints_get(s,j,0)));
/// Maps count pixels starting at start through the given lookup table.
fn rp_tables(s:ints,table:ints,start:int,count:int)->ints
  = start+count>ints_len(s)||ints_len(table)<1024?s:iterate(rp_table_step,count,s,table,start);
/// Composites one gradient palette pixel at index i using phases and meta=(start,opacity).
fn rp_gradient_step(s:ints,i:int,palette:ints,phases:ints,meta:ints)->ints
  = let start=ints_get(meta,0,0),opacity=ints_get(meta,1,0) in
    let j=start+i in let src=ints_get(palette,ints_get(phases,i,0),0) in ints_set(s,j,rp_over(src,ints_get(s,j,0),opacity));
/// Renders count gradient pixels starting at start from palette and phases.
fn rp_gradient(s:ints,palette:ints,phases:ints,start:int,count:int,opacity:int)->ints
  = start+count>ints_len(s)||count>ints_len(phases)||ints_len(palette)<256?s:iterate(rp_gradient_step,count,s,palette,phases,ints(start,opacity));
// Exact monotone transfer: base output plus the count of attained thresholds.
/// Computes one thresholded color channel against table entry and dst.
fn rp_threshold_channel(table:ints,j:int,stride:int,dst:int)->int
  = ints_get(table,j,0)+(stride>1&&dst>=ints_get(table,j+1,256)?1:0)+(stride>2&&dst>=ints_get(table,j+2,256)?1:0)+(stride>3&&dst>=ints_get(table,j+3,256)?1:0)+(stride>4&&dst>=ints_get(table,j+4,256)?1:0);
/// Applies threshold compositing at base offset for phase, stride, and dst.
fn rp_threshold_pixel_at(table:ints,base:int,phase:int,stride:int,dst:int)->int
  = let j=base+phase*4*stride in rp_pack(rp_threshold_channel(table,j,stride,rp_byte(dst,0)),rp_threshold_channel(table,j+stride,stride,rp_byte(dst,8)),rp_threshold_channel(table,j+2*stride,stride,rp_byte(dst,16)),rp_threshold_channel(table,j+3*stride,stride,rp_byte(dst,24)));
/// Applies threshold compositing at base 0 for phase, stride, and dst.
fn rp_threshold_pixel(table:ints,phase:int,stride:int,dst:int)->int = rp_threshold_pixel_at(table,0,phase,stride,dst);
/// Applies threshold compositing to pixel index i using meta=(start,stride).
fn rp_threshold_step(s:ints,i:int,table:ints,phases:ints,meta:ints)->ints
  = let start=ints_get(meta,0,0),stride=ints_get(meta,1,0) in
    let j=start+i in ints_set(s,j,rp_threshold_pixel(table,ints_get(phases,i,0),stride,ints_get(s,j,0)));
/// Renders count thresholded pixels starting at start.
fn rp_threshold(s:ints,table:ints,phases:ints,start:int,count:int,stride:int)->ints
  = start+count>ints_len(s)||count>ints_len(phases)||ints_len(table)<1024*stride?s:iterate(rp_threshold_step,count,s,table,phases,ints(start,stride));
// For four premultiplied samples the straight color is the rounded ratio
// of channel sum times 255 to alpha sum. Search exactly eight quotient bits;
// the bounded result also implements saturation without floating point.
/// Performs one binary long-division step for numerator n and denominator d.
fn rp_ratio_step(q:int,i:int,n:int,d:int)->int
  = let next=u32_add(q,u32_shl(1,7-i)) in u32_mul(next,d)<=n?next:q;
/// Computes the normalized channel ratio sum / alpha.
fn rp_ratio(sum:int,alpha:int)->int
  = alpha<2?0:iterate(rp_ratio_step,8,0,510*sum+alpha,2*alpha);
/// Sums one shifted color channel across four neighbor pixels a, b, c, d.
fn rp_sum(a:int,b:int,c:int,d:int,shift:int)->int
  = rp_byte(a,shift)+rp_byte(b,shift)+rp_byte(c,shift)+rp_byte(d,shift);
/// Downsamples four pixels a, b, c, d into a single averaged RGBA pixel.
fn rp_pixel(a:int,b:int,c:int,d:int)->int
  = let alpha=rp_sum(a,b,c,d,24) in rp_pack(rp_ratio(rp_sum(a,b,c,d,0),alpha),rp_ratio(rp_sum(a,b,c,d,8),alpha),rp_ratio(rp_sum(a,b,c,d,16),alpha),u32_shr(alpha+2,2));
/// Resolves one downsampled pixel at (x, y) for row width w.
fn rp_resolve_step(s:ints,x:int,w:int,y:int)->ints
  = let i=u32_add(u32_mul(u32_mul(4,w),y),u32_mul(2,x)) in let j=u32_add(i,u32_mul(2,w)) in ints_set(s,u32_add(u32_mul(y,w),x),rp_pixel(ints_get(s,i,0),ints_get(s,i+1,0),ints_get(s,j,0),ints_get(s,j+1,0)));
/// Resolves an entire downsampled row y of width w.
fn rp_resolve_row(s:ints,y:int,w:int)->ints = iterate(rp_resolve_step,w,s,w,y);
/// Resolves a full w-by-h downsampled pixel surface.
fn rp_resolve(s:ints,w:int,h:int)->ints
  = 4*w*h>ints_len(s)?s:iterate(rp_resolve_row,h,s,w);

// A tile program is seven u32 words per ordered span:
// operation, sample start, sample count, source coordinate or fill word,
// phase coordinate, opacity, threshold stride. Tables and phase values
// occupy the immutable program after its command records. The same
// operation functions are used by the direct and program entry points.
/// Validates one raster command entry inside program buffer p.
fn rp_program_valid_step(ok:bool,i:int,p:ints,limit:int,header:int)->bool
  = let j=i*7 in
    let op=ints_get(p,j,4) in let start=ints_get(p,j+1,0) in let n=ints_get(p,j+2,0) in
    let src=ints_get(p,j+3,0) in let phase=ints_get(p,j+4,0) in
    let a=ints_get(p,j+5,0) in let stride=ints_get(p,j+6,0) in
    ok && op>=0 && op<=3 && start>=0 && n>=0 && start+n<=limit &&
    (op==0 || src>=header && (op==1?src+1024<=ints_len(p):
      phase>=header && phase+n<=ints_len(p) &&
      (op==2?a>=0 && a<=255 && src+256<=ints_len(p):stride>=1 && stride<=5 && src+1024*stride<=ints_len(p))));
/// Executes one table-lookup pixel step from raster program p.
fn rp_program_table_step(s:ints,i:int,p:ints,start:int,src:int)->ints
  = let j=start+i in ints_set(s,j,rp_table_pixel_at(p,src,ints_get(s,j,0)));
/// Executes one gradient pixel step from raster program p using meta=(start,src,phase,a).
fn rp_program_gradient_step(s:ints,i:int,p:ints,meta:ints)->ints
  = let start=ints_get(meta,0,0),src=ints_get(meta,1,0),phase=ints_get(meta,2,0),a=ints_get(meta,3,0) in
    let j=start+i in let t=u32_and(ints_get(p,phase+i,0),255) in
    ints_set(s,j,rp_over(ints_get(p,src+t,0),ints_get(s,j,0),a));
/// Executes one threshold pixel step from raster program p using meta=(start,src,phase,stride).
fn rp_program_threshold_step(s:ints,i:int,p:ints,meta:ints)->ints
  = let start=ints_get(meta,0,0),src=ints_get(meta,1,0),phase=ints_get(meta,2,0),stride=ints_get(meta,3,0) in
    let j=start+i in let t=u32_and(ints_get(p,phase+i,0),255) in
    ints_set(s,j,rp_threshold_pixel_at(p,src,t,stride,ints_get(s,j,0)));
/// Dispatches and executes raster program command index i.
fn rp_program_step(s:ints,i:int,p:ints)->ints
  = let j=u32_mul(i,7) in let op=ints_get(p,j,0) in
    let start=ints_get(p,j+1,0) in let count=ints_get(p,j+2,0) in
    let src=ints_get(p,j+3,0) in let phase=ints_get(p,j+4,0) in
    op==0?iterate(rp_fill_step,count,s,start,src):
    op==1?iterate(rp_program_table_step,count,s,p,start,src):
    op==2?iterate(rp_program_gradient_step,count,s,p,ints(start,src,phase,ints_get(p,j+5,0))):
    iterate(rp_program_threshold_step,count,s,p,ints(start,src,phase,ints_get(p,j+6,0)));
// Validation precedes all writes. An invalid command structure returns
// the original sample region. Successful execution resolves in place.
/// Executes n raster commands from program p against pixel buffer s.
fn rp_program(s:ints,p:ints,n:int)->ints
  = n<0 || n*7>ints_len(p)?s:
    iterate(rp_program_valid_step,n,true,p,ints_len(s),n*7)?iterate(rp_program_step,n,s,p):s;
/// Executes n raster program commands and resolves the w-by-h tile.
fn rp_tile(s:ints,p:ints,n:int,w:int,h:int)->ints
  = n<0 || w<1 || w>32 || h<1 || h>32 || 4*w*h>ints_len(s) || n*7>ints_len(p)?s:
    iterate(rp_program_valid_step,n,true,p,4*w*h,n*7)?rp_resolve(iterate(rp_program_step,n,s,p),w,h):s;

// A bounded exact linear projection. Compare eight quotient bits in
// integer arithmetic, with saturation before any scaled products.
// Physical callers admit a complete row in the safe projection box.
/// Computes one fractional bit of phase ratio n / d.
fn rp_phase_bit(q:int,i:int,n:int,d:int)->int
  = let next=u32_and(u32_add(q,u32_shl(1,7-i)),255) in next*d<=n?next:q;
/// Computes the fixed-point phase value for ratio n / d.
fn rp_phase(n:int,d:int)->int
  = d==0 || n<=0?0:n>=d?255:iterate(rp_phase_bit,8,0,510*n+d,2*d);
/// Stores the computed phase value at row slot start + i using meta=(start,n,delta,d).
fn rp_phase_row_step(s:ints,i:int,meta:ints)->ints
  = let start=ints_get(meta,0,0),n=ints_get(meta,1,0),delta=ints_get(meta,2,0),d=ints_get(meta,3,0) in
    ints_set(s,start+i,rp_phase(n+u32_and(i,63)*delta,d));
/// Populates phaseCount phase entries across a scanline row.
fn rp_phase_row(s:ints,start:int,phaseCount:int,projection:int,delta:int,d:int)->ints
  = phaseCount<0 || phaseCount>64 || start<0 || start+phaseCount>ints_len(s) || d<0?s:
    iterate(rp_phase_row_step,phaseCount,s,ints(start,projection,delta,d));

// RGB endpoints carry an opaque alpha byte. The resulting word ramp
// uses the very same rounded source-over law as the sample executor.
/// Writes blended color ramp sample i from color from to color to.
fn rp_ramp_step(s:ints,i:int,from:int,to:int)->ints = ints_set(s,i,rp_over(to,from,i));
/// Generates an opacity ramp blending from color from to color to.
fn rp_ramp(s:ints,from:int,to:int)->ints
  = ints_len(s)<256?s:iterate(rp_ramp_step,256,s,from,to);

// Opt-in exact scalar phase over the entire signed integer input domain.
// For candidate q in 1..255, round(255*n/d)>=q iff
// n>=ceil((2*q-1)*d/510). Decompose d=510*whole+rem so the
// threshold is representable whenever d is positive. No scaled
// signed-word product of the original numerator/denominator is formed.
/// Internal eight-bit threshold search using nonnegative quotient and remainder of positive d by 510.
fn rp_phase_ratio_step_v1(q:int,i:int,n:int,whole:int,rem:int)->int =
  let next=q|(1<<(7-i)) in
  let factor=2*next-1 in
  let threshold=whole*factor+(rem*factor+509)/510 in
  n>=threshold ? next : q;

/// For positive d, return nearest 8-bit phase to 255*n/d with ties upward, clamped to 0..255; return -1 for d<=0.
/// All signed i64 inputs are admitted. This opt-in scalar API neither renders pixels nor changes the legacy bounded projection.
fn rp_phase_ratio_total_v1(n:int,d:int)->int =
  d<=0 ? -1 : n<=0 ? 0 : n>=d ? 255 :
  iterate(rp_phase_ratio_step_v1,8,0,n,d/510,d%510);
