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
/// Pack two signed 32-bit bounds into one 64-bit word.
fn rg_pack2(a:int,b:int)->int
  = (a<<32)|(b&4294967295);
/// Unpack signed high 32-bit bound.
fn rg_hi32(p:int)->int
  = p>>32;
/// Unpack signed low 32-bit bound.
fn rg_lo32(p:int)->int
  = let v=p&4294967295 in v>=2147483648?v-4294967296:v;
/// Accumulate clip mask bit for one horizontal sample.
fn rg_clip_sample(mask:int,i:int,sy_sx_en:int,lr:int,tb:int)->int
  = let sy=sy_sx_en&65535 in let startX=(sy_sx_en>>16)&65535 in let enabled=sy_sx_en>>32 in
    let left=rg_hi32(lr) in let right=rg_lo32(lr) in
    let top=rg_hi32(tb) in let bottom=rg_lo32(tb) in
    let x=(startX+i)*128+64 in let y=sy*128+64 in
    (enabled==0 || (x>=left && x<right && y>=top && y<bottom))?
      u32_or(mask,u32_shl(1,i)):mask;
/// Compute sample clip bitmask against scissor rectangle.
fn rg_clip_mask(sy_sx_en:int,lr:int,tb:int)->int
  = iterate(rg_clip_sample,32,0,sy_sx_en,lr,tb);

/// Execute one binary-search step over scanline band.
fn rg_band_search_step(state:int,i:int,num:int,den:int)->int
  = let lo=u32_shr(state,16) in let hi=u32_and(state,65535) in
    let mid=u32_shr(lo+hi,1) in
    rg_before(num,den,mid)?u32_or(u32_shl(lo,16),mid):u32_or(u32_shl(mid+1,16),hi);
/// Toggle even-odd coverage segment in raster band row.
fn rg_band_toggle_segment(out:ints,j:int,rs:int,io:int)->ints
  = let rowBase=rs&4095 in let segmentIndex=io&31 in let offset=io>>5 in
    let at=rowBase+j*4 in
    let low=ints_get(out,at,0)+u32_shl(ints_get(out,at+1,0),16) in
    let high=ints_get(out,at+2,0)+u32_shl(ints_get(out,at+3,0),16) in
    let lowMask=j<segmentIndex?0:j==segmentIndex?(offset<32?u32_shl(4294967295,offset):0):4294967295 in
    let highMask=j<segmentIndex?0:j==segmentIndex?(offset<32?4294967295:u32_shl(4294967295,offset-32)):4294967295 in
    let a=u32_xor(low,lowMask) in let b=u32_xor(high,highMask) in
    ints_set(ints_set(ints_set(ints_set(out,at,u32_and(a,65535)),at+1,u32_shr(a,16)),
      at+2,u32_and(b,65535)),at+3,u32_shr(b,16));
/// Apply one polygon edge under even-odd fill rule.
fn rg_band_evenodd_edge(out:ints,i:int,edges:ints,rs:int,segments:int)->ints
  = let rowIndex=rs&63 in let sy=(rs>>6)&65535 in let startX=rs>>22 in
    let at=i*8 in
    let x0=rg_coord(edges,at) in let y0=rg_coord(edges,at+2) in
    let x1=rg_coord(edges,at+4) in let y1=rg_coord(edges,at+6) in
    let y=sy*128+64 in let dy=y1-y0 in
    let up=y0<=y && y<y1 in let down=y1<=y && y<y0 in
    let num=x0*dy+(y-y0)*(x1-x0)-64*dy in let den=128*dy in
    let bandEnd=startX+segments*64-1 in let rowBase=rowIndex*segments*4 in
    !(up||down)?out:
      rg_before(num,den,startX)?iterate(rg_band_toggle_segment,segments,out,rowBase|(segments<<12),0):
      rg_before(num,den,bandEnd)?
        let initial=u32_or(u32_shl(startX+1,16),bandEnd) in
        let threshold=u32_and(iterate(rg_band_search_step,10,initial,num,den),65535) in
        let delta=threshold-startX in
        iterate(rg_band_toggle_segment,segments,out,rowBase|(segments<<12),u32_shr(delta,6)|(u32_and(delta,63)<<5)):out;
/// Clip raster band coverage segment against scissor bounds.
fn rg_band_clip_segment(out:ints,j:int,rs_en:int,lr:int,tb:int)->ints
  = let rowBase=rs_en&4095 in let sy=(rs_en>>12)&65535 in
    let startX=(rs_en>>28)&65535 in let enabled=rs_en>>44 in
    let at=rowBase+j*4 in
    let low=ints_get(out,at,0)+u32_shl(ints_get(out,at+1,0),16) in
    let high=ints_get(out,at+2,0)+u32_shl(ints_get(out,at+3,0),16) in
    let sxl=startX+j*64 in
    let a=u32_and(low,rg_clip_mask(sy|(sxl<<16)|(enabled<<32),lr,tb)) in
    let b=u32_and(high,rg_clip_mask(sy|((sxl+32)<<16)|(enabled<<32),lr,tb)) in
    ints_set(ints_set(ints_set(ints_set(out,at,u32_and(a,65535)),at+1,u32_shr(a,16)),
      at+2,u32_and(b,65535)),at+3,u32_shr(b,16));
/// Clip one scanline row against scissor bounds.
fn rg_band_clip_row(out:ints,i:int,seg_sy_sx:int,lr:int,tb:int)->ints
  = let segments=seg_sy_sx&31 in let sy=(seg_sy_sx>>5)&65535 in let startX=seg_sy_sx>>21 in
    let rowBase=i*segments*4 in let y=sy+i in
    iterate(rg_band_clip_segment,segments,out,rowBase|(y<<12)|(startX<<28)|(1<<44),lr,tb);
/// Clear winding-number difference entry in scratch buffer.
fn rg_band_clear_diff(scratch:ints,i:int)->ints
  = ints_set(scratch,4096+i,0);
/// Accumulate polygon edge delta into winding difference buffer.
fn rg_band_diff_edge(scratch:ints,i:int,edges:ints,sy_sx:int,total:int)->ints
  = let sy=sy_sx&65535 in let startX=sy_sx>>16 in
    let at=i*8 in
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
/// Rasterize one scanline row using non-zero winding rule (unclipped).
fn rg_band_nonzero_row(out:ints,edges:ints,n:int,sy:int,startX:int,sr:int)->ints
  = let segments=sr&31 in let rowIndex=sr>>5 in
    let total=segments*64 in let rowBase=rowIndex*segments*4 in
    let diff=iterate(rg_band_diff_edge,n,iterate(rg_band_clear_diff,total,out),edges,sy|(startX<<16),total) in
    iterate(rg_band_winding_scan_step,total,ints_set(diff,5120,512),rowBase);
/// Rasterize one scanline row inside active band (unclipped).
fn rg_band_row_step(out:ints,i:int,edges:ints,n_sy_sx:int,seg_nz:int)->ints
  = let n=n_sy_sx&1023 in let sy=(n_sy_sx>>10)&65535 in let startX=n_sy_sx>>26 in
    let segments=seg_nz&31 in let nonzero=seg_nz>>5 in
    let y=sy+i in
    nonzero!=0?
      rg_band_nonzero_row(out,edges,n,y,startX,segments|(i<<5)):
      iterate(rg_band_evenodd_edge,n,out,edges,i|(y<<6)|(startX<<22),segments);
/// Generate raster coverage mask across all rows of band.
fn rg_mask_band(out:ints,edges:ints,n_sy_sx:int,rows_seg_en_nz:int,lr:int,tb:int)->ints
  ensures ints_len(result)==ints_len(out)
  = let n=n_sy_sx&1023 in let sy=(n_sy_sx>>10)&65535 in let startX=n_sy_sx>>26 in
    let rows=rows_seg_en_nz&127 in let segments=(rows_seg_en_nz>>7)&31 in
    let enabled=(rows_seg_en_nz>>12)&1 in let nonzero=(rows_seg_en_nz>>13)&1 in
    n<0 || n>512 || sy<0 || sy>65535 || startX<0 || startX>64512 ||
    rows<0 || rows>64 || segments<1 || segments>16 || startX+segments*64>65536 ||
    ints_len(out)<5121 || ints_len(edges)<4096 ||
    enabled<0 || enabled>1 || nonzero<0 || nonzero>1?out:
    let initial=iterate(arena_zero,rows*segments*4,out) in
    let painted=iterate(rg_band_row_step,rows,initial,edges,n_sy_sx,segments|(nonzero<<5)) in
    let clipped=enabled!=0?iterate(rg_band_clip_row,rows,painted,segments|(sy<<5)|(startX<<21),lr,tb):painted in
    ints_set(clipped,5120,0);
