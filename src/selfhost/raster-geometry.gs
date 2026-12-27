/// Tile-local exact scan conversion. Coordinates are biased signed-24
/// fixed-point values split across two u16 lanes. A row is represented by
/// two 32-bit sample masks, so no crossing sort or temporary vector exists.
/// The even-odd path toggles suffix masks per edge; nonzero winding uses
/// the same exact crossing predicate. Output lanes 0..4095 hold masks,
/// 4096..5119 hold row differences and lane 5120 holds winding state.
/// All mutable state has one owner; contour edges remain borrowed.
fn rg_coord(s:ints,i:int)->int
  = ints_get(s,i,0)+65536*u32_and(ints_get(s,i+1,0),255)-8388608;
/// Return true if rational edge position precedes scanline x.
fn rg_before(num:int,den:int,x:int)->bool
  = den>0?num<=x*den:num>=x*den;
/// Accumulate clip mask bit for one horizontal sample.
fn rg_clip_sample(mask:int,i:int,sy:int,startX:int,left:int,right:int,top:int,bottom:int,enabled:int)->int
  = let x=(startX+i)*128+64 in let y=sy*128+64 in
    (enabled==0 || (x>=left && x<right && y>=top && y<bottom))?
      u32_or(mask,u32_shl(1,i)):mask;
/// Compute sample clip bitmask against scissor rectangle.
fn rg_clip_mask(sy:int,startX:int,left:int,right:int,top:int,bottom:int,enabled:int)->int
  = iterate(rg_clip_sample,32,0,sy,startX,left,right,top,bottom,enabled);

/// Execute one binary-search step over scanline band.
fn rg_band_search_step(state:int,i:int,num:int,den:int)->int
  = let lo=u32_shr(state,16) in let hi=u32_and(state,65535) in
    let mid=u32_shr(lo+hi,1) in
    rg_before(num,den,mid)?u32_or(u32_shl(lo,16),mid):u32_or(u32_shl(mid+1,16),hi);
/// Toggle even-odd coverage segment in raster band row.
fn rg_band_toggle_segment(out:ints,j:int,rowBase:int,segments:int,segmentIndex:int,offset:int)->ints
  = let at=rowBase+j*4 in
    let low=ints_get(out,at,0)+u32_shl(ints_get(out,at+1,0),16) in
    let high=ints_get(out,at+2,0)+u32_shl(ints_get(out,at+3,0),16) in
    let lowMask=j<segmentIndex?0:j==segmentIndex?(offset<32?u32_shl(4294967295,offset):0):4294967295 in
    let highMask=j<segmentIndex?0:j==segmentIndex?(offset<32?4294967295:u32_shl(4294967295,offset-32)):4294967295 in
    let a=u32_xor(low,lowMask) in let b=u32_xor(high,highMask) in
    ints_set(ints_set(ints_set(ints_set(out,at,u32_and(a,65535)),at+1,u32_shr(a,16)),
      at+2,u32_and(b,65535)),at+3,u32_shr(b,16));
/// Apply one polygon edge under even-odd fill rule.
fn rg_band_evenodd_edge(out:ints,i:int,edges:ints,rowIndex:int,sy:int,startX:int,segments:int)->ints
  = let at=i*8 in
    let x0=rg_coord(edges,at) in let y0=rg_coord(edges,at+2) in
    let x1=rg_coord(edges,at+4) in let y1=rg_coord(edges,at+6) in
    let y=sy*128+64 in let dy=y1-y0 in
    let up=y0<=y && y<y1 in let down=y1<=y && y<y0 in
    let num=x0*dy+(y-y0)*(x1-x0)-64*dy in let den=128*dy in
    let bandEnd=startX+segments*64-1 in let rowBase=rowIndex*segments*4 in
    !(up||down)?out:
      rg_before(num,den,startX)?iterate(rg_band_toggle_segment,segments,out,rowBase,segments,0,0):
      rg_before(num,den,bandEnd)?
        let initial=u32_or(u32_shl(startX+1,16),bandEnd) in
        let threshold=u32_and(iterate(rg_band_search_step,10,initial,num,den),65535) in
        let delta=threshold-startX in
        iterate(rg_band_toggle_segment,segments,out,rowBase,segments,u32_shr(delta,6),u32_and(delta,63)):out;
/// Clip raster band coverage segment against scissor bounds.
fn rg_band_clip_segment(out:ints,j:int,rowBase:int,sy:int,startX:int,left:int,right:int,top:int,bottom:int,enabled:int)->ints
  = let at=rowBase+j*4 in
    let low=ints_get(out,at,0)+u32_shl(ints_get(out,at+1,0),16) in
    let high=ints_get(out,at+2,0)+u32_shl(ints_get(out,at+3,0),16) in
    let a=u32_and(low,rg_clip_mask(sy,startX+j*64,left,right,top,bottom,enabled)) in
    let b=u32_and(high,rg_clip_mask(sy,startX+j*64+32,left,right,top,bottom,enabled)) in
    ints_set(ints_set(ints_set(ints_set(out,at,u32_and(a,65535)),at+1,u32_shr(a,16)),
      at+2,u32_and(b,65535)),at+3,u32_shr(b,16));
/// Clear winding-number difference entry in scratch buffer.
fn rg_band_clear_diff(scratch:ints,i:int)->ints
  = ints_set(scratch,4096+i,0);
/// Accumulate polygon edge delta into winding difference buffer.
fn rg_band_diff_edge(scratch:ints,i:int,edges:ints,sy:int,startX:int,total:int)->ints
  = let at=i*8 in
    let x0=rg_coord(edges,at) in let y0=rg_coord(edges,at+2) in
    let x1=rg_coord(edges,at+4) in let y1=rg_coord(edges,at+6) in
    let y=sy*128+64 in let dy=y1-y0 in
    let up=y0<=y && y<y1 in let down=y1<=y && y<y0 in
    let num=x0*dy+(y-y0)*(x1-x0)-64*dy in let den=128*dy in
    let bandEnd=startX+total-1 in let delta=up?1:4294967295 in
    !(up||down)?scratch:
      rg_before(num,den,startX)?
        ints_set(scratch,4096,u32_and(u32_add(ints_get(scratch,4096,0),delta),65535)):
      rg_before(num,den,bandEnd)?
        let initial=u32_or(u32_shl(startX+1,16),bandEnd) in
        let threshold=u32_and(iterate(rg_band_search_step,10,initial,num,den),65535) in
        let index=threshold-startX in
        ints_set(scratch,4096+index,u32_and(u32_add(ints_get(scratch,4096+index,0),delta),65535)):scratch;
/// Integrate one winding-number cell across raster band row.
fn rg_band_winding_scan_step(out:ints,i:int,rowBase:int)->ints
  = let raw=ints_get(out,4096+i,0) in let delta=raw>32767?raw-65536:raw in
    let winding=ints_get(out,5120,512)+delta in
    let segment=u32_shr(i,6) in let offset=u32_and(i,63) in
    let word=offset<32?0:2 in let bit=offset<32?offset:offset-32 in
    let at=rowBase+segment*4+word in
    let previous=ints_get(out,at,0)+u32_shl(ints_get(out,at+1,0),16) in
    let next=winding!=512?u32_or(previous,u32_shl(1,bit)):previous in
    ints_set(ints_set(ints_set(out,at,u32_and(next,65535)),at+1,u32_shr(next,16)),5120,u32_and(winding,65535));
/// Rasterize one scanline row using non-zero winding rule.
fn rg_band_nonzero_row(out:ints,edges:ints,n:int,sy:int,startX:int,segments:int,rowIndex:int,left:int,right:int,top:int,bottom:int,enabled:int)->ints
  = let total=segments*64 in let rowBase=rowIndex*segments*4 in
    let diff=iterate(rg_band_diff_edge,n,iterate(rg_band_clear_diff,total,out),edges,sy,startX,total) in
    let masks=iterate(rg_band_winding_scan_step,total,ints_set(diff,5120,512),rowBase) in
    enabled!=0?iterate(rg_band_clip_segment,segments,masks,rowBase,sy,startX,left,right,top,bottom,enabled):masks;
/// Rasterize one scanline row inside active band.
fn rg_band_row_step(out:ints,i:int,edges:ints,n:int,sy:int,startX:int,segments:int,left:int,right:int,top:int,bottom:int,enabled:int,nonzero:int)->ints
  = let y=sy+i in let rowBase=i*segments*4 in
    let valid=enabled==0 || (y*128+64>=top && y*128+64<bottom) in
    !valid?out:
      nonzero!=0?
        rg_band_nonzero_row(out,edges,n,y,startX,segments,i,left,right,top,bottom,enabled):
        let painted=iterate(rg_band_evenodd_edge,n,out,edges,i,y,startX,segments) in
        enabled!=0?iterate(rg_band_clip_segment,segments,painted,rowBase,y,startX,left,right,top,bottom,enabled):painted;
/// Generate raster coverage mask across all rows of band.
fn rg_mask_band(out:ints,edges:ints,n:int,sy:int,startX:int,rows:int,segments:int,left:int,right:int,top:int,bottom:int,enabled:int,nonzero:int)->ints
  ensures ints_len(result)==ints_len(out)
  = n<0 || n>512 || sy<0 || sy>65535 || startX<0 || startX>64512 ||
    rows<0 || rows>64 || segments<1 || segments>16 || startX+segments*64>65536 ||
    ints_len(out)<5121 || ints_len(edges)<4096 ||
    enabled<0 || enabled>1 || nonzero<0 || nonzero>1?out:
    let initial=iterate(arena_zero,rows*segments*4,out) in
    let finished=iterate(rg_band_row_step,rows,initial,edges,n,sy,startX,segments,left,right,top,bottom,enabled,nonzero) in
    ints_set(finished,5120,0);

