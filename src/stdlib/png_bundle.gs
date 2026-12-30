// Consolidated domain module: src/stdlib/png_bundle.gs
// Members: src/stdlib/png-decode.gs, src/stdlib/png.gs, src/stdlib/raster-image.gs

// === begin src/stdlib/png-decode.gs ===
// PNG decoding: framing, filters, palette/transparency and Adam7.
// Complements stdlib/png.gs (encoding); depends on stdlib/compression.gs.
// Packed little-endian u32 regions; 320 header/palette words, bytes at 1280.
// Header: status, output start, output count, width, height, depth, color,
// interlace, followed by stage-local coordinates. Palette occupies 64..319.
// Status 1 complete, 2 malformed, 3 capacity, 4 geometry, 5 truncated,
// 6 unknown critical feature. An error publishes count=0.
// extract -> zlib inflate -> expand are independently callable native stages.
/// PNG: pngd workspace over zero arguments returning int.
fn pngd_workspace()->int ensures result==320 = 320;
/// PNG: pngd tag over (a, b, c, d) returning int.
fn pngd_tag(a:int,b:int,c:int,d:int)->int = 16777216*a+65536*b+256*c+d;
/// PNG: pngd status over (s) returning int.
fn pngd_status(s:ints)->int = ints_get(s,0,3);
/// PNG: pngd clear over (s, i) returning ints.
fn pngd_clear(s:ints,i:int)->ints = ints_set(s,i,0);
/// PNG: pngd init over (s) returning ints.
fn pngd_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(iterate(pngd_clear,64,s),0,1),1,1280),8,1280),31,1347307313);
/// PNG: pngd fail over (s, code) returning ints.
fn pngd_fail(s:ints,code:int)->ints = ints_set(ints_set(s,0,code),2,0);
// The quotient is an unsigned physical coordinate; each iteration selects
// one distinct bit, making its range independent of the iteration count.
/// PNG: pngd div step over (q, i, n, d) returning int.
fn pngd_div_step(q:int,i:int,n:int,d:int)->int =
  let candidate=u32_or(q,u32_shl(1,31-i)) in candidate*d<=n ? candidate : q;
/// PNG: pngd div over (n, d) returning int.
fn pngd_div(n:int,d:int)->int = iterate(pngd_div_step,32,0,n,d);
/// PNG: pngd abs over (n) returning int.
fn pngd_abs(n:int)->int = n<0 ? -n : n;
/// PNG: pngd paeth over (a, b, c) returning int.
fn pngd_paeth(a:int,b:int,c:int)->int =
  let pa=pngd_abs(b-c) in let pb=pngd_abs(a-c) in let pc=pngd_abs(a+b-2*c) in
  pa<=pb && pa<=pc ? a : pb<=pc ? b : c;
/// PNG: pngd predict over (filter, a, b, c) returning int.
fn pngd_predict(filter:int,a:int,b:int,c:int)->int =
  filter==0 ? 0 : filter==1 ? a : filter==2 ? b :
  filter==3 ? u32_shr(a+b,1) : pngd_paeth(a,b,c);
/// PNG: pngd dimensions over (w, h) returning bool.
fn pngd_dimensions(w:int,h:int)->bool = w>=1 && h>=1 && w<=2147483647 && h<=2147483647;
/// PNG: pngd depth over (depth, color) returning bool.
fn pngd_depth(depth:int,color:int)->bool =
  color==0 ? depth==1 || depth==2 || depth==4 || depth==8 || depth==16 :
  color==3 ? depth==1 || depth==2 || depth==4 || depth==8 :
  (color==2 || color==4 || color==6) && (depth==8 || depth==16);
/// PNG: pngd channels over (color) returning int.
fn pngd_channels(color:int)->int = color==0 || color==3 ? 1 : color==2 ? 3 : color==4 ? 2 : 4;
/// PNG: pngd be16 over (b, p) returning int.
fn pngd_be16(b:ints,p:int)->int = 256*df_byte(b,p)+df_byte(b,p+1);
/// PNG: pngd pack over (r, g, b, a) returning int.
fn pngd_pack(r:int,g:int,b:int,a:int)->int =
  u32_or(u32_or(r,u32_shl(g,8)),u32_or(u32_shl(b,16),u32_shl(a,24)));
/// PNG: pngd letter over (c) returning bool.
fn pngd_letter(c:int)->bool = c>=65 && c<=90 || c>=97 && c<=122;
/// PNG: pngd chunk type over (b, p) returning bool.
fn pngd_chunk_type(b:ints,p:int)->bool =
  pngd_letter(df_byte(b,p)) && pngd_letter(df_byte(b,p+1)) &&
  pngd_letter(df_byte(b,p+2)) && pngd_letter(df_byte(b,p+3));

// Extract the exact concatenated zlib stream, preserving its byte framing.
/// PNG: pngd header over (s, b, p, n) returning ints.
fn pngd_header(s:ints,b:ints,p:int,n:int)->ints =
  ints_get(s,20,0)!=0 || n!=13 ? pngd_fail(s,2) :
  let w=df_be32(b,p) in let h=df_be32(b,p+4) in
  let depth=df_byte(b,p+8) in let color=df_byte(b,p+9) in
  !pngd_dimensions(w,h) || !pngd_depth(depth,color) || df_byte(b,p+10)!=0 ||
    df_byte(b,p+11)!=0 || df_byte(b,p+12)>1 ? pngd_fail(s,2) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,3,w),4,h),5,depth),6,color),7,df_byte(b,p+12)),20,1);
/// PNG: pngd palette step over (s, i, b, p) returning ints.
fn pngd_palette_step(s:ints,i:int,b:ints,p:int)->ints =
  ints_set(s,64+i,pngd_pack(df_byte(b,p+3*i),df_byte(b,p+3*i+1),df_byte(b,p+3*i+2),255));
/// PNG: pngd palette over (s, b, p, n) returning ints.
fn pngd_palette(s:ints,b:ints,p:int,n:int)->ints =
  let color=ints_get(s,6,0) in let count=pngd_div(n,3) in
  ints_get(s,16,0)!=0 || ints_get(s,15,0)!=0 || ints_get(s,11,0)!=0 || color==0 || color==4 ||
    n==0 || n>768 || 3*count!=n || color==3 && count>u32_shl(1,ints_get(s,5,0)) ? pngd_fail(s,2) :
  ints_set(ints_set(iterate(pngd_palette_step,count,s,b,p),10,count),16,1);
/// PNG: pngd palette alpha over (s, i, b, p) returning ints.
fn pngd_palette_alpha(s:ints,i:int,b:ints,p:int)->ints =
  ints_set(s,64+i,u32_or(u32_and(ints_get(s,64+i,0),16777215),u32_shl(df_byte(b,p+i),24)));
/// PNG: pngd transparency over (s, b, p, n) returning ints.
fn pngd_transparency(s:ints,b:ints,p:int,n:int)->ints =
  let color=ints_get(s,6,0) in let depth=ints_get(s,5,0) in
  ints_get(s,11,0)!=0 || ints_get(s,15,0)!=0 || color==4 || color==6 ? pngd_fail(s,2) :
  color==3 ? (ints_get(s,16,0)==0 || n>ints_get(s,10,0) ? pngd_fail(s,2) :
    ints_set(iterate(pngd_palette_alpha,n,s,b,p),11,1)) :
  color==0 && n!=2 || color==2 && n!=6 ? pngd_fail(s,2) :
  let mask=u32_shl(1,depth)-1 in
  let a=ints_set(ints_set(s,11,1),12,u32_and(pngd_be16(b,p),mask)) in
  color==0 ? a : ints_set(ints_set(a,13,u32_and(pngd_be16(b,p+2),mask)),14,u32_and(pngd_be16(b,p+4),mask));
/// PNG: pngd idat byte over (s, i, b, p) returning ints.
fn pngd_idat_byte(s:ints,i:int,b:ints,p:int)->ints =
  pngd_status(s)!=1 ? s : let cursor=ints_get(s,8,1280) in
  cursor>=4*ints_len(s) ? pngd_fail(s,3) : ints_set(df_put(s,cursor,df_byte(b,p+i)),8,cursor+1);
/// PNG: pngd idat over (s, b, p, n) returning ints.
fn pngd_idat(s:ints,b:ints,p:int,n:int)->ints =
  ints_get(s,17,0)!=0 || ints_get(s,6,0)==3 && ints_get(s,16,0)==0 ? pngd_fail(s,2) :
  let count=ints_get(s,28,0)+n in
  ints_get(s,30,0)==1 ? ints_set(ints_set(s,28,count),15,1) :
  n>4*ints_len(s)-ints_get(s,8,1280) ? pngd_fail(s,3) :
  ints_set(ints_set(iterate(pngd_idat_byte,n,s,b,p),28,count),15,1);
/// PNG: pngd dispatch over 5 parameters returning ints.
fn pngd_dispatch(s:ints,b:ints,p:int,n:int,kind:int)->ints =
  kind==pngd_tag(73,72,68,82) ? pngd_header(s,b,p,n) :
  kind==pngd_tag(80,76,84,69) ? pngd_palette(s,b,p,n) :
  kind==pngd_tag(116,82,78,83) ? pngd_transparency(s,b,p,n) :
  kind==pngd_tag(73,68,65,84) ? pngd_idat(s,b,p,n) :
  kind==pngd_tag(73,69,78,68) ? (n!=0 || ints_get(s,15,0)==0 ? pngd_fail(s,2) : ints_set(s,18,1)) :
  u32_and(u32_shr(kind,24),32)==0 ? pngd_fail(s,6) : s;
/// PNG: pngd chunk advance over (s, end, kind) returning ints.
fn pngd_chunk_advance(s:ints,end:int,kind:int)->ints =
  let closed=ints_get(s,15,0)!=0 && kind!=pngd_tag(73,68,65,84) ? ints_set(s,17,1) : s in
  ints_set(ints_set(closed,9,end),21,end);
/// PNG: pngd extract step over (s, i, b, n) returning ints.
fn pngd_extract_step(s:ints,i:int,b:ints,n:int)->ints =
  pngd_status(s)!=1 || ints_get(s,18,0)!=0 ? s :
  let p=ints_get(s,9,8) in
  n-p<12 ? pngd_fail(s,5) : let count=df_be32(b,p) in
  count>2147483647 ? pngd_fail(s,2) : count>n-p-12 ? pngd_fail(s,5) :
  let kind=df_be32(b,p+4) in
  !pngd_chunk_type(b,p+4) || ints_get(s,20,0)==0 && kind!=pngd_tag(73,72,68,82) ? pngd_fail(s,2) :
  compression_crc32(b,p+4,count+4,0)!=df_be32(b,p+8+count) ? pngd_fail(s,2) :
  pngd_chunk_advance(pngd_dispatch(s,b,p+8,count,kind),p+12+count,kind);
/// PNG: pngd extract done over (s, n) returning ints.
fn pngd_extract_done(s:ints,n:int)->ints =
  pngd_status(s)!=1 ? s : ints_get(s,18,0)==0 ? pngd_fail(s,5) :
  ints_get(s,9,0)!=n ? pngd_fail(s,2) : ints_set(s,2,ints_get(s,30,0)==1?0:ints_get(s,28,0));
/// PNG: pngd parse over (s, b, n, inspect) returning ints.
fn pngd_parse(s:ints,b:ints,n:int,inspect:int)->ints =
  ints_len(s)<320 ? pngd_fail(s,3) :
  n<0 || n>4294967295 || n>4*ints_len(b) ? pngd_fail(pngd_init(s),4) :
  n<8 ? pngd_fail(pngd_init(s),5) :
  df_be32(b,0)!=pngd_tag(137,80,78,71) || df_be32(b,4)!=pngd_tag(13,10,26,10) ? pngd_fail(pngd_init(s),2) :
  pngd_extract_done(iterate(pngd_extract_step,pngd_div(n,12)+1,ints_set(ints_set(pngd_init(s),9,8),30,inspect),b,n),n);
/// PNG: pngd extract over (s, b, n) returning ints.
fn pngd_extract(s:ints,b:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_parse(s,b,n,0);
// Inspection validates framing and every CRC without retaining IDAT data.
// Word 28 is the compressed byte count in both parsing modes.
/// PNG: pngd inspect over (s, b, n) returning ints.
fn pngd_inspect(s:ints,b:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_parse(s,b,n,1);

// Scratch consists of two scanlines after the output pixels. Each Adam7
// pass uses the same scanline/pixel program with different coordinates.
/// PNG: pngd pass x over (pass) returning int.
fn pngd_pass_x(pass:int)->int = ints_get(ints(0,4,0,2,0,1,0),pass,0);
/// PNG: pngd pass y over (pass) returning int.
fn pngd_pass_y(pass:int)->int = ints_get(ints(0,0,4,0,2,0,1),pass,0);
/// PNG: pngd pass sx over (pass) returning int.
fn pngd_pass_sx(pass:int)->int = ints_get(ints(3,3,2,2,1,1,0),pass,0);
/// PNG: pngd pass sy over (pass) returning int.
fn pngd_pass_sy(pass:int)->int = ints_get(ints(3,3,3,2,2,1,1),pass,0);
/// PNG: pngd extent over (n, start, shift) returning int.
fn pngd_extent(n:int,start:int,shift:int)->int = n<=start ? 0 : u32_shr(n-start+u32_shl(1,shift)-1,shift);
/// PNG: pngd scanline bytes over (w, depth, channels) returning int.
fn pngd_scanline_bytes(w:int,depth:int,channels:int)->int =
  pngd_div(w*u32_and(depth,31)*u32_and(channels,7)+7,8);
// 2^32 denotes a logical byte extent larger than the physical input ABI.
// Saturation preserves rejection without wrapping a large geometry.
/// PNG: pngd expected step over 5 parameters returning int.
fn pngd_expected_step(total:int,pass:int,w:int,h:int,cfg:ints)->int =
  let depth=ints_get(cfg,0,0) in let channels=ints_get(cfg,1,0) in let interlace=ints_get(cfg,2,0) in
  let pw=interlace==0 ? w : pngd_extent(w,pngd_pass_x(pass),pngd_pass_sx(pass)) in
  let ph=interlace==0 ? h : pngd_extent(h,pngd_pass_y(pass),pngd_pass_sy(pass)) in
  let size=pw==0 || ph==0 ? 0 : u32_and(ph,2147483647)*(1+pngd_scanline_bytes(pw,depth,channels)) in
  size>4294967295 ? 4294967296 : total>4294967295-u32(size) ? 4294967296 : u32_add(total,size);
/// PNG: pngd scanline size over 5 parameters returning int.
fn pngd_scanline_size(w:int,h:int,depth:int,color:int,interlace:int)->int =
  iterate(pngd_expected_step,interlace==0?1:7,0,w,h,ints(depth,pngd_channels(color),interlace));
/// PNG: pngd unfilter byte over (s, x, scan, row) returning ints.
fn pngd_unfilter_byte(s:ints,x:int,scan:ints,row:int)->ints =
  let bpp=ints_get(s,20,1) in let here=ints_get(s,23,0) in let prior=ints_get(s,24,0) in
  let raw=df_byte(scan,ints_get(s,8,0)+x) in
  let a=x>=bpp ? df_byte(s,here+x-bpp) : 0 in
  let b=row>0 ? df_byte(s,prior+x) : 0 in
  let c=row>0 && x>=bpp ? df_byte(s,prior+x-bpp) : 0 in
  df_put(s,here+x,u32_and(raw+pngd_predict(ints_get(s,22,0),a,b,c),255));
/// PNG: pngd sample over (s, start, index, depth) returning int.
fn pngd_sample(s:ints,start:int,index:int,depth:int)->int =
  depth==8 ? df_byte(s,start+index) : depth==16 ? pngd_be16(s,start+2*index) :
  let bit=u32_mul(index,depth) in u32_and(u32_shr(df_byte(s,start+u32_shr(bit,3)),8-depth-u32_and(bit,7)),u32_shl(1,depth)-1);
/// PNG: pngd scale8 over (v, depth) returning int.
fn pngd_scale8(v:int,depth:int)->int =
  depth==16 ? pngd_div(v+128,257) : depth==8 ? v : depth==4 ? 17*v : depth==2 ? 85*v : 255*v;
/// PNG: pngd scale16 over (v, depth) returning int.
fn pngd_scale16(v:int,depth:int)->int =
  depth==16 ? v : depth==8 ? 257*v : depth==4 ? 4369*v : depth==2 ? 21845*v : 65535*v;
/// PNG: pngd rgba over 5 parameters returning ints.
fn pngd_rgba(s:ints,x:int,y:int,rgba:ints,sourceDepth:int)->ints =
  let r=ints_get(rgba,0,0) in let g=ints_get(rgba,1,0) in let b=ints_get(rgba,2,0) in let a=ints_get(rgba,3,0) in
  let px=ints_get(s,13,0)+u32_shl(x,ints_get(s,15,0)) in
  let py=ints_get(s,14,0)+u32_shl(y,ints_get(s,16,0)) in
  let word=320+u32_mul(u32_add(u32_mul(py,ints_get(s,3,0)),px),ints_get(s,5,0)==16?2:1) in
  ints_get(s,5,0)==8 ? ints_set(s,word,pngd_pack(pngd_scale8(r,sourceDepth),pngd_scale8(g,sourceDepth),pngd_scale8(b,sourceDepth),pngd_scale8(a,sourceDepth))) :
  ints_set(ints_set(s,word,u32_or(pngd_scale16(r,sourceDepth),u32_shl(pngd_scale16(g,sourceDepth),16))),word+1,u32_or(pngd_scale16(b,sourceDepth),u32_shl(pngd_scale16(a,sourceDepth),16)));
/// PNG: pngd nonindexed pixel over (s, x, y, meta) returning ints.
fn pngd_nonindexed_pixel(s:ints,x:int,y:int,meta:ints)->ints =
  let depth=ints_get(s,17,0) in let color=ints_get(s,18,0) in
  let start=ints_get(s,23,0) in let index=u32_mul(x,ints_get(s,19,1)) in
  let r=pngd_sample(s,start,index,depth) in
  let g=color==0 || color==4 ? r : pngd_sample(s,start,index+1,depth) in
  let b=color==0 || color==4 ? r : pngd_sample(s,start,index+2,depth) in
  let transparent=ints_get(meta,11,0)!=0 && r==ints_get(meta,12,0) &&
    (color==0 || g==ints_get(meta,13,0) && b==ints_get(meta,14,0)) in
  let a=color==4 ? pngd_sample(s,start,index+1,depth) : color==6 ? pngd_sample(s,start,index+3,depth) :
    transparent ? 0 : u32_shl(1,depth)-1 in
  pngd_rgba(s,x,y,ints(r,g,b,a),depth);
/// PNG: pngd expand pixel over (s, x, y, meta) returning ints.
fn pngd_expand_pixel(s:ints,x:int,y:int,meta:ints)->ints =
  pngd_status(s)!=1 ? s : ints_get(s,18,0)!=3 ? pngd_nonindexed_pixel(s,x,y,meta) :
  let index=pngd_sample(s,ints_get(s,23,0),x,ints_get(s,17,0)) in
  index>=ints_get(meta,10,0) ? pngd_fail(s,2) : let pixel=ints_get(meta,64+index,0) in
  pngd_rgba(s,x,y,ints(u32_and(pixel,255),u32_and(u32_shr(pixel,8)),255),u32_and(u32_shr(pixel,16),255),u32_shr(pixel,24),8);
/// PNG: pngd row pixels over (s, meta, y, end) returning ints.
fn pngd_row_pixels(s:ints,meta:ints,y:int,end:int)->ints =
  ints_set(iterate(pngd_expand_pixel,ints_get(s,11,0),s,y,meta),8,end);
/// PNG: pngd expand row over (s, y, meta, scan) returning ints.
fn pngd_expand_row(s:ints,y:int,meta:ints,scan:ints)->ints =
  pngd_status(s)!=1 ? s : let p=ints_get(s,8,0) in let filter=df_byte(scan,p) in
  filter>4 ? pngd_fail(s,2) :
  let stride=ints_get(s,10,0) in let base=ints_get(s,9,0) in
  let rowbytes=pngd_scanline_bytes(ints_get(s,11,0),ints_get(s,17,0),ints_get(s,19,0)) in
  let setup=ints_set(ints_set(ints_set(ints_set(s,8,p+1),22,filter),23,base+u32_and(y,1)*stride),24,base+(1-u32_and(y,1))*stride) in
  pngd_row_pixels(iterate(pngd_unfilter_byte,rowbytes,setup,scan,y),meta,y,p+1+rowbytes);
/// PNG: pngd expand pass over (s, pass, meta, scan) returning ints.
fn pngd_expand_pass(s:ints,pass:int,meta:ints,scan:ints)->ints =
  pngd_status(s)!=1 ? s : let interlace=ints_get(meta,7,0) in
  let x=interlace==0?0:pngd_pass_x(pass) in let y=interlace==0?0:pngd_pass_y(pass) in
  let sx=interlace==0?0:pngd_pass_sx(pass) in let sy=interlace==0?0:pngd_pass_sy(pass) in
  let w=pngd_extent(ints_get(s,3,0),x,sx) in let h=pngd_extent(ints_get(s,4,0),y,sy) in
  w==0 || h==0 ? s :
  let next=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,11,w),12,h),13,x),14,y),15,sx),16,sy) in
  iterate(pngd_expand_row,h,next,meta,scan);
/// PNG: pngd expand done over (s, n) returning ints.
fn pngd_expand_done(s:ints,n:int)->ints = pngd_status(s)!=1 ? s : ints_set(s,2,n);
/// PNG: pngd metadata over (meta) returning bool.
fn pngd_metadata(meta:ints)->bool =
  let w=ints_get(meta,3,0) in let h=ints_get(meta,4,0) in
  let depth=ints_get(meta,5,0) in let color=ints_get(meta,6,0) in
  ints_len(meta)>=320 && ints_get(meta,0,0)==1 && ints_get(meta,31,0)==1347307313 &&
  pngd_dimensions(w,h) && pngd_depth(depth,color) && ints_get(meta,7,0)>=0 && ints_get(meta,7,0)<=1 &&
  (color!=3 || ints_get(meta,16,0)==1 && ints_get(meta,10,0)>=1 && ints_get(meta,10,0)<=u32_shl(1,depth));
/// PNG: pngd expand at over 6 parameters returning ints.
fn pngd_expand_at(s:ints,meta:ints,scan:ints,start:int,n:int,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<320 ? pngd_fail(s,3) :
    !pngd_metadata(meta) || outputDepth!=8 && outputDepth!=16 ||
    start<0 || start>4294967295 || n<0 || n>4294967295 || n>4*ints_len(scan)-start ? pngd_fail(pngd_init(s),4) :
    let w=ints_get(meta,3,0) in let h=ints_get(meta,4,0) in let depth=ints_get(meta,5,0) in
    let color=ints_get(meta,6,0) in let interlace=ints_get(meta,7,0) in
    let count=u32_and(w,2147483647)*u32_and(h,2147483647) in let pixelWords=outputDepth==16?2:1 in
    count>ints_len(s)-320 || count*pixelWords>ints_len(s)-320 ? pngd_fail(pngd_init(s),3) :
    let channels=pngd_channels(color) in let rowbytes=pngd_scanline_bytes(w,depth,channels) in
    let outputBytes=u32_mul(count,4*pixelWords) in let scratch=1280+outputBytes in
    2*rowbytes>4*ints_len(s)-scratch ? pngd_fail(pngd_init(s),3) :
    let expected=pngd_scanline_size(w,h,depth,color,interlace) in
    n!=expected ? pngd_fail(pngd_init(s),n<expected?5:2) :
    let a=ints_set(ints_set(ints_set(ints_set(ints_set(pngd_init(s),3,w),4,h),5,outputDepth),6,6),7,interlace) in
    let b=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(a,8,start),9,scratch),10,rowbytes),17,depth),18,color),19,channels) in
    let bpp=depth*channels<8?1:u32_shr(depth*channels,3) in
    pngd_expand_done(iterate(pngd_expand_pass,interlace==0?1:7,ints_set(b,20,bpp),meta,scan),outputBytes);
/// PNG: pngd expand over 5 parameters returning ints.
fn pngd_expand(s:ints,meta:ints,scan:ints,n:int,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_expand_at(s,meta,scan,0,n,outputDepth);
// Resource arithmetic belongs to GS, not to individual host adapters.
// 32 compressed bytes; 33 filtered bytes; 34 output bytes; 35 inflate words;
// 36 reconstruction words; 37 scratch-row bytes; 38/39 source depth/color.
/// PNG: pngd plan over (s, meta, outputDepth) returning ints.
fn pngd_plan(s:ints,meta:ints,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<320 ? pngd_fail(s,3) :
    !pngd_metadata(meta) || outputDepth!=8 && outputDepth!=16 ? pngd_fail(pngd_init(s),4) :
    let w=ints_get(meta,3,0) in let h=ints_get(meta,4,0) in let depth=ints_get(meta,5,0) in
    let color=ints_get(meta,6,0) in let interlace=ints_get(meta,7,0) in
    let count=u32_and(w,2147483647)*u32_and(h,2147483647) in let pixelWords=outputDepth==16?2:1 in
    count*pixelWords>1073741503 ? pngd_fail(pngd_init(s),3) :
    let outputWords=u32_mul(count,pixelWords) in
    let rowbytes=pngd_scanline_bytes(w,depth,pngd_channels(color)) in
    let expected=pngd_scanline_size(w,h,depth,color,interlace) in
    let reconstruction=320+outputWords+pngd_div(2*rowbytes+3,4) in
    expected>4294959100 || reconstruction>1073741823 ? pngd_fail(pngd_init(s),3) :
    let a=ints_set(ints_set(ints_set(ints_set(ints_set(pngd_init(s),3,w),4,h),5,outputDepth),6,6),7,interlace) in
    let b=ints_set(ints_set(ints_set(ints_set(a,32,ints_get(meta,28,0)),33,expected),34,4*outputWords),35,2048+pngd_div(expected+3,4)) in
    ints_set(ints_set(ints_set(ints_set(b,36,reconstruction),37,rowbytes),38,depth),39,color);
// Consume the canonical decompressor's arena in place. A PNG contains one
// exact zlib stream: a successful prefix with trailing IDAT bytes is not a
// successful image. No intermediate full-frame copy is required here.
/// PNG: pngd finish over (s, meta, inflated, outputDepth) returning ints.
fn pngd_finish(s:ints,meta:ints,inflated:ints,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<320 ? pngd_fail(s,3) :
    ints_len(inflated)<2048 || !pngd_metadata(meta) ? pngd_fail(pngd_init(s),4) :
    ints_get(inflated,0,0)!=1 ? pngd_fail(pngd_init(s),ints_get(inflated,0,0)==3?3:ints_get(inflated,0,0)==5?5:2) :
    ints_get(inflated,1,0)!=8192 || ints_get(inflated,5,0)!=3 ? pngd_fail(pngd_init(s),4) :
    ints_get(inflated,22,0)!=ints_get(meta,28,0) ? pngd_fail(pngd_init(s),2) :
    pngd_expand_at(s,meta,inflated,8192,ints_get(inflated,2,0),outputDepth);
// === end src/stdlib/png-decode.gs ===

// === begin src/stdlib/png.gs ===
// GS PNG RGBA8 encoder. One DEFLATE stream retains cross-scanline history.
// A bounded prefix probe chooses fixed Huffman or stored blocks for entropy.
// The arena contains the 2048-word codec workspace, a bounded output span
// and a disjoint filtered-image scratch span. Input pixels remain borrowed.
// PNG framing, scanline packing, compression and both checksums are GS-owned.
/// PNG: png put be32 over (s, p, value) returning ints.
fn png_put_be32(s:ints,p:int,value:int)->ints =
  df_put(df_put(df_put(df_put(s,p,u32_shr(value,24)),p+1,u32_and(u32_shr(value,16),255)),
    p+2,u32_and(u32_shr(value,8),255)),p+3,u32_and(value,255));
/// PNG: png chunk crc over (s, start) returning ints.
fn png_chunk_crc(s:ints,start:int)->ints =
  df_status(s)!=1 ? s : df_emit_be32(s,df_crc_span(s,s,8192+start,df_count(s)-start,0));
/// PNG: png ihdr body over (s, width, height) returning ints.
fn png_ihdr_body(s:ints,width:int,height:int)->ints =
  df_push(df_push(df_push(df_push(df_push(df_emit_be32(df_emit_be32(s,width),height),8),6),0),0),0);
/// PNG: png ihdr over (s, width, height) returning ints.
fn png_ihdr(s:ints,width:int,height:int)->ints =
  png_chunk_crc(png_ihdr_body(df_emit_be32(df_emit_be32(s,13),1229472850),width,height),12);
/// PNG: png head over (s, width, height) returning ints.
fn png_head(s:ints,width:int,height:int)->ints =
  df_encode_header(df_emit_be32(df_emit_be32(
    png_ihdr(df_emit_be32(df_emit_be32(s,2303741511),218765834),width,height),0),1229209940),1);
/// PNG: png copy pixel over 5 parameters returning ints.
fn png_copy_pixel(s:ints,x:int,rgba:ints,y:int,meta:ints)->ints =
  let width=ints_get(meta,0,0) in let start=ints_get(meta,1,0) in
  df_put_word(s,u32_add(start,4*x+1),ints_get(rgba,u32_add(u32_mul(y,width),x),0));
/// PNG: png prepare row over 5 parameters returning ints.
fn png_prepare_row(s:ints,y:int,rgba:ints,width:int,base:int)->ints =
  let start=u32_add(base,u32_mul(y,4*width+1)) in
  iterate(png_copy_pixel,width,df_put(s,start,0),rgba,y,ints(width,start));
/// PNG: png iend over (s) returning ints.
fn png_iend(s:ints)->ints =
  df_status(s)!=1 ? s : png_chunk_crc(df_emit_be32(df_emit_be32(s,0),1229278788),df_count(s)+4);
/// PNG: png idat finish over (s) returning ints.
fn png_idat_finish(s:ints)->ints =
  df_status(s)!=1 ? s : png_iend(png_chunk_crc(png_put_be32(s,8192+33,df_count(s)-41),37));
/// PNG: png adler over (s) returning ints.
fn png_adler(s:ints)->ints = df_status(s)!=1 ? s : df_emit_be32(s,ints_get(s,18,1));
/// PNG: png encode fixed end over (s, n, start) returning ints.
fn png_encode_fixed_end(s:ints,n:int,start:int)->ints =
  png_idat_finish(png_adler(df_write_finish(df_write_symbol(iterate(df_encode_owned_step,n,s,n,start),256))));
/// PNG: png encode stored over (s, n, start) returning ints.
fn png_encode_stored(s:ints,n:int,start:int)->ints =
  png_idat_finish(png_adler(iterate(df_store_owned_step,n+1,
    ints_set(ints_set(ints_set(ints_set(s,2,43),26,0),27,0),30,0),n,start)));
/// PNG: png choose stream over (s, n, start, sample) returning ints.
fn png_choose_stream(s:ints,n:int,start:int,sample:int)->ints =
  df_status(s)!=1 ? s :
  n>=256 && 8*(df_count(s)-43)+ints_get(s,27,0)>8*sample ? png_encode_stored(s,n,start) : png_encode_fixed_end(s,n,start);
/// PNG: png encode prepared over 5 parameters returning ints.
fn png_encode_prepared(s:ints,width:int,height:int,n:int,start:int)->ints =
  let checksum=compression_adler32(s,start,n,1) in let sample=n<256?n:256 in
  png_choose_stream(iterate(df_encode_owned_step,sample,
    df_write(png_head(ints_set(s,18,checksum),width,height),3,3),sample,start),n,start,sample);
/// PNG: png encode span over 6 parameters returning ints.
fn png_encode_span(s:ints,rgba:ints,width:int,height:int,n:int,capacity:int)->ints =
  capacity>4294967292 ? df_fail(s,3) :
  let base=8192+4*u32_shr(capacity+3,2) in
  let words=u32_shr(n,2)+(u32_and(n,3)>0?1:0) in
  base+4*words>4*ints_len(s) ? df_fail(s,3) :
  png_encode_prepared(iterate(png_prepare_row,height,
    ints_set(iterate(df_zero,1024,s,32),2047,base-8192),rgba,width,base),width,height,n,base);
/// PNG: png encode shape over 5 parameters returning ints.
fn png_encode_shape(s:ints,rgba:ints,width:int,height:int,n:int)->ints =
  n>4294967295 ? df_fail(s,4) :
  png_encode_span(s,rgba,width,height,u32_add(n,0),67+u32_add(n,0)+u32_shr(n,3));
/// PNG: png encode over (s, rgba, width, height) returning ints.
fn png_encode(s:ints,rgba:ints,width:int,height:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2048 ? df_fail(s,3) :
    width<1 || height<1 || width>1073741823 || height>1073741823 || width*height>1073741823 || ints_len(rgba)!=width*height ? df_fail(df_init(s),4) :
    png_encode_shape(df_init(s),rgba,width,height,4*width*height+height);
// === end src/stdlib/png.gs ===

// === begin src/stdlib/raster-image.gs ===
// Source-owned RGBA8 image transforms and straight-alpha composition.
// Reuses the canonical raster channel extraction and pixel packing.
// Output: 32 u32 header words, then little-endian RGBA8 pixel words.
// Header 0 status (1 complete, 3 capacity, 4 geometry), 1 byte start,
// 2 byte count, 3 width, 4 height, 5 depth=8, 6 color=6.
// Transform descriptor: source width,height,word base,crop x,y,width,height,
// orientation (1..8), output width,height, filter (0 nearest, 1 bilinear).
// Orientations: identity, mirror X, rotate 180, mirror Y, transpose,
// rotate clockwise, transverse, rotate counterclockwise.
// Bilinear interpolation uses 16 fractional coordinate bits and exact
// alpha-weighted channel sums; no intermediate 8-bit premultiplication.
/// PNG: image workspace over zero arguments returning int.
fn image_workspace()->int ensures result==32 = 32;
/// PNG: image zero over (s, i) returning ints.
fn image_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// PNG: image fail over (s, code) returning ints.
fn image_fail(s:ints,code:int)->ints = ints_set(ints_set(s,0,code),2,0);
/// PNG: image init over (s, w, h) returning ints.
fn image_init(s:ints,w:int,h:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(image_zero,32,s),0,1),1,128),2,4*u32_mul(w,h)),3,w),4,h),5,8),6,6);
/// PNG: image dimensions over (w, h) returning bool.
fn image_dimensions(w:int,h:int)->bool = w>=1 && h>=1 && w<=1073741823 && h<=1073741823;
/// PNG: image quotient step over (q, i, n, d) returning int.
fn image_quotient_step(q:int,i:int,n:int,d:int)->int =
  let next=u32_or(q,u32_shl(1,31-i)) in next*u32_and(d,2147483647)<=n ? next : q;
/// PNG: image quotient over (n, d) returning int.
fn image_quotient(n:int,d:int)->int = iterate(image_quotient_step,32,0,n,d);
/// PNG: image ratio step over (q, i, n, d) returning int.
fn image_ratio_step(q:int,i:int,n:int,d:int)->int =
  let next=u32_and(u32_or(q,u32_shl(1,7-i)),255) in next*d<=n ? next : q;
/// PNG: image ratio over (n, d) returning int.
fn image_ratio(n:int,d:int)->int = d==0 ? 0 : iterate(image_ratio_step,8,0,2*n+d,2*d);
/// PNG: image valid over 4 parameters returning bool.
fn image_valid(pixels:ints,src:ints,crop:ints,dst:ints)->bool =
  let sw=ints_get(src,0,0) in let sh=ints_get(src,1,0) in let base=ints_get(src,2,0) in
  let cx=ints_get(crop,0,0) in let cy=ints_get(crop,1,0) in let cw=ints_get(crop,2,0) in let ch=ints_get(crop,3,0) in
  let orientation=ints_get(dst,0,0) in let tw=ints_get(dst,1,0) in let th=ints_get(dst,2,0) in let filter=ints_get(dst,3,0) in
  image_dimensions(sw,sh) && base>=0 && base<=ints_len(pixels) &&
  u32_and(sw,1073741823)*u32_and(sh,1073741823)<=ints_len(pixels)-base &&
  cx>=0 && cy>=0 && cw>=1 && ch>=1 && cx<=sw && cy<=sh && cw<=sw-cx && ch<=sh-cy &&
  orientation>=1 && orientation<=8 && image_dimensions(tw,th) && filter>=0 && filter<=1;
/// PNG: image source over (s, pixels, x, y) returning int.
fn image_source(s:ints,pixels:ints,x:int,y:int)->int =
  let mode=ints_get(s,15,1) in let w=ints_get(s,13,0) in let h=ints_get(s,14,0) in
  let sx=mode==1 || mode==4 ? x : mode==2 || mode==3 ? w-1-x : mode==5 || mode==6 ? y : w-1-y in
  let sy=mode==1 || mode==2 ? y : mode==3 || mode==4 ? h-1-y : mode==5 || mode==8 ? x : h-1-x in
  let index=u32_add(ints_get(s,10,0),u32_add(u32_mul(ints_get(s,12,0)+sy,ints_get(s,8,0)),ints_get(s,11,0)+sx)) in
  ints_get(pixels,index,0);
// Exact division leaves a remainder smaller than the physical axis.
// Low-word subtraction recovers that remainder without widening n-q*d.
/// PNG: image axis ready over 5 parameters returning ints.
fn image_axis_ready(s:ints,n:int,d:int,word:int,q:int)->ints =
  ints_set(ints_set(s,word,q),word+1,image_quotient(u32_sub(n,u32_mul(q,d))*65536,d));
/// PNG: image axis over 5 parameters returning ints.
fn image_axis(s:ints,x:int,source:int,target:int,word:int)->ints =
  let d=2*u32_and(target,1073741823) in
  let n=(2*u32_and(x,1073741823)+1)*u32_and(source,1073741823)-u32_and(target,1073741823) in
  n<=0 ? ints_set(ints_set(s,word,0),word+1,0) :
  n>=(u32_and(source,1073741823)-1)*d ? ints_set(ints_set(s,word,source-1),word+1,0) :
  image_axis_ready(s,n,d,word,image_quotient(n,d));
/// PNG: image nearest over (x, source, target) returning int.
fn image_nearest(x:int,source:int,target:int)->int =
  image_quotient((2*u32_and(x,1073741823)+1)*u32_and(source,1073741823),2*u32_and(target,1073741823));
/// PNG: image weight over (v, shift, wx, wy) returning int.
fn image_weight(v:int,shift:int,wx:int,wy:int)->int =
  rp_byte(v,24)*(shift==24?1:rp_byte(v,shift))*wx*wy;
/// PNG: image weighted over 4 parameters returning int.
fn image_weighted(px:ints,fx:int,fy:int,shift:int)->int =
  let a=ints_get(px,0,0) in let b=ints_get(px,1,0) in let c=ints_get(px,2,0) in let d=ints_get(px,3,0) in
  let x=u32_and(fx,65535) in let y=u32_and(fy,65535) in
  image_weight(a,shift,65536-x,65536-y)+image_weight(b,shift,x,65536-y)+
  image_weight(c,shift,65536-x,y)+image_weight(d,shift,x,y);
/// PNG: image bilinear over 5 parameters returning int.
fn image_bilinear(s:ints,pixels:ints,xy:ints,frac:ints,dims:ints)->int =
  let x=ints_get(xy,0,0) in let y=ints_get(xy,1,0) in
  let fx=ints_get(frac,0,0) in let fy=ints_get(frac,1,0) in
  let ow=ints_get(dims,0,0) in let oh=ints_get(dims,1,0) in
  let right=x+1<ow?x+1:x in let bottom=y+1<oh?y+1:y in
  let px=ints(image_source(s,pixels,x,y),image_source(s,pixels,right,y),image_source(s,pixels,x,bottom),image_source(s,pixels,right,bottom)) in
  let sum=image_weighted(px,fx,fy,24) in let alpha=image_ratio(sum,4294967296) in
  alpha==0 ? 0 : rp_pack(image_ratio(image_weighted(px,fx,fy,0),sum),
    image_ratio(image_weighted(px,fx,fy,8),sum),image_ratio(image_weighted(px,fx,fy,16),sum),alpha);
/// PNG: image bilinear write over 5 parameters returning ints.
fn image_bilinear_write(s:ints,x:int,pixels:ints,y:int,dims:ints)->ints =
  let value=image_bilinear(s,pixels,ints(ints_get(s,20,0),ints_get(s,22,0)),ints(ints_get(s,21,0),ints_get(s,23,0)),dims) in
  ints_set(s,32+u32_add(u32_mul(y,ints_get(s,16,0)),x),value);
/// PNG: image transform column over 5 parameters returning ints.
fn image_transform_column(s:ints,x:int,pixels:ints,y:int,dims:ints)->ints =
  let ow=ints_get(dims,0,0) in
  ints_get(s,18,0)==0 ?
    ints_set(s,32+u32_add(u32_mul(y,ints_get(s,16,0)),x),image_source(s,pixels,image_nearest(x,ow,ints_get(s,16,0)),ints_get(s,22,0))) :
    image_bilinear_write(image_axis(s,x,ow,ints_get(s,16,0),20),x,pixels,y,dims);
/// PNG: image transform row over 5 parameters returning ints.
fn image_transform_row(s:ints,y:int,pixels:ints,ow:int,oh:int)->ints =
  let dims=ints(ow,oh) in
  ints_get(s,18,0)==0 ?
    iterate(image_transform_column,ints_get(s,16,0),ints_set(s,22,image_nearest(y,oh,ints_get(s,17,0))),pixels,y,dims) :
    iterate(image_transform_column,ints_get(s,16,0),image_axis(s,y,oh,ints_get(s,17,0),22),pixels,y,dims);
/// PNG: image execute over (s, pixels) returning ints.
fn image_execute(s:ints,pixels:ints)->ints =
  let rotated=ints_get(s,15,0)>=5 in
  let ow=ints_get(s,rotated?14:13,0) in let oh=ints_get(s,rotated?13:14,0) in
  iterate(image_transform_row,ints_get(s,4,0),s,pixels,ow,oh);
// All scalar and descriptor entry points converge on the same owned
// metadata. No temporary mutable descriptor escapes into a borrowed view.
/// PNG: image transform values over 5 parameters returning ints.
fn image_transform_values(s:ints,pixels:ints,src:ints,crop:ints,dst:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let sw=ints_get(src,0,0) in let sh=ints_get(src,1,0) in let base=ints_get(src,2,0) in
    let cx=ints_get(crop,0,0) in let cy=ints_get(crop,1,0) in let cw=ints_get(crop,2,0) in let ch=ints_get(crop,3,0) in
    let orientation=ints_get(dst,0,0) in let tw=ints_get(dst,1,0) in let th=ints_get(dst,2,0) in let filter=ints_get(dst,3,0) in
    ints_len(s)<32 ? image_fail(s,3) :
    !image_valid(pixels,src,crop,dst) ? image_fail(s,4) :
    u32_and(tw,1073741823)*u32_and(th,1073741823)>ints_len(s)-32 ? image_fail(s,3) :
    let a=ints_set(ints_set(ints_set(ints_set(image_init(s,tw,th),8,sw),9,sh),10,base),11,cx) in
    let b=ints_set(ints_set(ints_set(ints_set(a,12,cy),13,cw),14,ch),15,orientation) in
    image_execute(ints_set(ints_set(ints_set(b,16,tw),17,th),18,filter),pixels);
/// PNG: image transform over (s, pixels, c) returning ints.
fn image_transform(s:ints,pixels:ints,c:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? image_fail(s,3) : ints_len(c)<11 ? image_fail(s,4) :
    image_transform_values(s,pixels,
      ints(ints_get(c,0,0),ints_get(c,1,0),ints_get(c,2,0)),
      ints(ints_get(c,3,0),ints_get(c,4,0),ints_get(c,5,0),ints_get(c,6,0)),
      ints(ints_get(c,7,0),ints_get(c,8,0),ints_get(c,9,0),ints_get(c,10,0)));
/// PNG: image resize over 5 parameters returning ints.
fn image_resize(s:ints,pixels:ints,srcDims:ints,dstDims:ints,opts:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let sw=ints_get(srcDims,0,0) in let sh=ints_get(srcDims,1,0) in
    image_transform_values(s,pixels,ints(sw,sh,0),ints(0,0,sw,sh),
      ints(ints_get(opts,0,0),ints_get(dstDims,0,0),ints_get(dstDims,1,0),ints_get(opts,1,0)));

// Exact straight-alpha source-over. Opacity is an additional 0..255
// coverage factor; each channel is rounded once, after full composition.
/// PNG: image over channel over 5 parameters returning int.
fn image_over_channel(src:int,dst:int,shift:int,coverage:int,total:int)->int =
  image_ratio(rp_byte(src,shift)*coverage*255+rp_byte(dst,shift)*rp_byte(dst,24)*(65025-coverage),total);
/// PNG: image over over (src, dst, opacity) returning int.
fn image_over(src:int,dst:int,opacity:int)->int =
  let coverage=rp_byte(src,24)*u32_and(opacity,255) in
  coverage==0 ? dst :
  let total=coverage*255+rp_byte(dst,24)*(65025-coverage) in
  let alpha=image_ratio(total,65025) in
  alpha==0 ? 0 : rp_pack(image_over_channel(src,dst,0,coverage,total),image_over_channel(src,dst,8,coverage,total),image_over_channel(src,dst,16,coverage,total),alpha);
/// PNG: image compose column over 5 parameters returning ints.
fn image_compose_column(s:ints,x:int,front:ints,back:ints,cfg:ints)->ints =
  let sw=ints_get(cfg,0,0) in let sh=ints_get(cfg,1,0) in let dw=ints_get(cfg,2,0) in
  let y=ints_get(cfg,3,0) in let left=ints_get(cfg,4,0) in let top=ints_get(cfg,5,0) in let opacity=ints_get(cfg,6,0) in
  let index=u32_add(u32_mul(y,dw),x) in let dst=ints_get(back,index,0) in
  let sx=x-left in let sy=y-top in
  let value=sx<0 || sy<0 || sx>=sw || sy>=sh ? dst : image_over(ints_get(front,u32_add(u32_mul(sy,sw),sx),0),dst,opacity) in
  ints_set(s,32+index,value);
/// PNG: image compose row over 5 parameters returning ints.
fn image_compose_row(s:ints,y:int,front:ints,back:ints,cfg:ints)->ints =
  let sw=ints_get(cfg,0,0) in let sh=ints_get(cfg,1,0) in let dw=ints_get(cfg,2,0) in
  let left=ints_get(cfg,3,0) in let top=ints_get(cfg,4,0) in let opacity=ints_get(cfg,5,0) in
  iterate(image_compose_column,dw,s,front,back,ints(sw,sh,dw,y,left,top,opacity));
/// PNG: image composite over 5 parameters returning ints.
fn image_composite(s:ints,front:ints,back:ints,dims:ints,opts:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let sw=ints_get(dims,0,0) in let sh=ints_get(dims,1,0) in let dw=ints_get(dims,2,0) in let dh=ints_get(dims,3,0) in
    let left=ints_get(opts,0,0) in let top=ints_get(opts,1,0) in let opacity=ints_get(opts,2,0) in
    ints_len(s)<32 ? image_fail(s,3) :
    !image_dimensions(sw,sh) || !image_dimensions(dw,dh) || opacity<0 || opacity>255 ||
    left< -2147483648 || left>2147483647 || top< -2147483648 || top>2147483647 ||
    u32_and(sw,1073741823)*u32_and(sh,1073741823)>ints_len(front) ||
    u32_and(dw,1073741823)*u32_and(dh,1073741823)>ints_len(back) ? image_fail(s,4) :
    u32_and(dw,1073741823)*u32_and(dh,1073741823)>ints_len(s)-32 ? image_fail(s,3) :
    iterate(image_compose_row,dh,image_init(s,dw,dh),front,back,ints(sw,sh,dw,left,top,opacity));
// === end src/stdlib/raster-image.gs ===

