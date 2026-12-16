// PNG decoding: framing, filters, palette/transparency and Adam7.
// Complements stdlib/png.gs (encoding); depends on stdlib/compression.gs.
// Packed little-endian u32 regions; 320 header/palette words, bytes at 1280.
// Header: status, output start, output count, width, height, depth, color,
// interlace, followed by stage-local coordinates. Palette occupies 64..319.
// Status 1 complete, 2 malformed, 3 capacity, 4 geometry, 5 truncated,
// 6 unknown critical feature. An error publishes count=0.
// extract -> zlib inflate -> expand are independently callable native stages.
fn pngd_workspace()->int ensures result==320 = 320;
fn pngd_tag(a:int,b:int,c:int,d:int)->int = 16777216*a+65536*b+256*c+d;
fn pngd_status(s:ints)->int = ints_get(s,0,3);
fn pngd_clear(s:ints,i:int)->ints = ints_set(s,i,0);
fn pngd_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(iterate(pngd_clear,64,s),0,1),1,1280),8,1280),31,1347307313);
fn pngd_fail(s:ints,code:int)->ints = ints_set(ints_set(s,0,code),2,0);
// The quotient is an unsigned physical coordinate; each iteration selects
// one distinct bit, making its range independent of the iteration count.
fn pngd_div_step(q:int,i:int,n:int,d:int)->int =
  let candidate=u32_or(q,u32_shl(1,31-i)) in candidate*d<=n ? candidate : q;
fn pngd_div(n:int,d:int)->int = iterate(pngd_div_step,32,0,n,d);
fn pngd_abs(n:int)->int = n<0 ? -n : n;
fn pngd_paeth(a:int,b:int,c:int)->int =
  let pa=pngd_abs(b-c) in let pb=pngd_abs(a-c) in let pc=pngd_abs(a+b-2*c) in
  pa<=pb && pa<=pc ? a : pb<=pc ? b : c;
fn pngd_predict(filter:int,a:int,b:int,c:int)->int =
  filter==0 ? 0 : filter==1 ? a : filter==2 ? b :
  filter==3 ? u32_shr(a+b,1) : pngd_paeth(a,b,c);
fn pngd_dimensions(w:int,h:int)->bool = w>=1 && h>=1 && w<=2147483647 && h<=2147483647;
fn pngd_depth(depth:int,color:int)->bool =
  color==0 ? depth==1 || depth==2 || depth==4 || depth==8 || depth==16 :
  color==3 ? depth==1 || depth==2 || depth==4 || depth==8 :
  (color==2 || color==4 || color==6) && (depth==8 || depth==16);
fn pngd_channels(color:int)->int = color==0 || color==3 ? 1 : color==2 ? 3 : color==4 ? 2 : 4;
fn pngd_be16(b:ints,p:int)->int = 256*df_byte(b,p)+df_byte(b,p+1);
fn pngd_pack(r:int,g:int,b:int,a:int)->int =
  u32_or(u32_or(r,u32_shl(g,8)),u32_or(u32_shl(b,16),u32_shl(a,24)));
fn pngd_letter(c:int)->bool = c>=65 && c<=90 || c>=97 && c<=122;
fn pngd_chunk_type(b:ints,p:int)->bool =
  pngd_letter(df_byte(b,p)) && pngd_letter(df_byte(b,p+1)) &&
  pngd_letter(df_byte(b,p+2)) && pngd_letter(df_byte(b,p+3));

// Extract the exact concatenated zlib stream, preserving its byte framing.
fn pngd_header(s:ints,b:ints,p:int,n:int)->ints =
  ints_get(s,20,0)!=0 || n!=13 ? pngd_fail(s,2) :
  let w=df_be32(b,p) in let h=df_be32(b,p+4) in
  let depth=df_byte(b,p+8) in let color=df_byte(b,p+9) in
  !pngd_dimensions(w,h) || !pngd_depth(depth,color) || df_byte(b,p+10)!=0 ||
    df_byte(b,p+11)!=0 || df_byte(b,p+12)>1 ? pngd_fail(s,2) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,3,w),4,h),5,depth),6,color),7,df_byte(b,p+12)),20,1);
fn pngd_palette_step(s:ints,i:int,b:ints,p:int)->ints =
  ints_set(s,64+i,pngd_pack(df_byte(b,p+3*i),df_byte(b,p+3*i+1),df_byte(b,p+3*i+2),255));
fn pngd_palette(s:ints,b:ints,p:int,n:int)->ints =
  let color=ints_get(s,6,0) in let count=pngd_div(n,3) in
  ints_get(s,16,0)!=0 || ints_get(s,15,0)!=0 || ints_get(s,11,0)!=0 || color==0 || color==4 ||
    n==0 || n>768 || 3*count!=n || color==3 && count>u32_shl(1,ints_get(s,5,0)) ? pngd_fail(s,2) :
  ints_set(ints_set(iterate(pngd_palette_step,count,s,b,p),10,count),16,1);
fn pngd_palette_alpha(s:ints,i:int,b:ints,p:int)->ints =
  ints_set(s,64+i,u32_or(u32_and(ints_get(s,64+i,0),16777215),u32_shl(df_byte(b,p+i),24)));
fn pngd_transparency(s:ints,b:ints,p:int,n:int)->ints =
  let color=ints_get(s,6,0) in let depth=ints_get(s,5,0) in
  ints_get(s,11,0)!=0 || ints_get(s,15,0)!=0 || color==4 || color==6 ? pngd_fail(s,2) :
  color==3 ? (ints_get(s,16,0)==0 || n>ints_get(s,10,0) ? pngd_fail(s,2) :
    ints_set(iterate(pngd_palette_alpha,n,s,b,p),11,1)) :
  color==0 && n!=2 || color==2 && n!=6 ? pngd_fail(s,2) :
  let mask=u32_shl(1,depth)-1 in
  let a=ints_set(ints_set(s,11,1),12,u32_and(pngd_be16(b,p),mask)) in
  color==0 ? a : ints_set(ints_set(a,13,u32_and(pngd_be16(b,p+2),mask)),14,u32_and(pngd_be16(b,p+4),mask));
fn pngd_idat_byte(s:ints,i:int,b:ints,p:int)->ints =
  pngd_status(s)!=1 ? s : let cursor=ints_get(s,8,1280) in
  cursor>=4*ints_len(s) ? pngd_fail(s,3) : ints_set(df_put(s,cursor,df_byte(b,p+i)),8,cursor+1);
fn pngd_idat(s:ints,b:ints,p:int,n:int)->ints =
  ints_get(s,17,0)!=0 || ints_get(s,6,0)==3 && ints_get(s,16,0)==0 ? pngd_fail(s,2) :
  let count=ints_get(s,28,0)+n in
  ints_get(s,30,0)==1 ? ints_set(ints_set(s,28,count),15,1) :
  n>4*ints_len(s)-ints_get(s,8,1280) ? pngd_fail(s,3) :
  ints_set(ints_set(iterate(pngd_idat_byte,n,s,b,p),28,count),15,1);
fn pngd_dispatch(s:ints,b:ints,p:int,n:int,kind:int)->ints =
  kind==pngd_tag(73,72,68,82) ? pngd_header(s,b,p,n) :
  kind==pngd_tag(80,76,84,69) ? pngd_palette(s,b,p,n) :
  kind==pngd_tag(116,82,78,83) ? pngd_transparency(s,b,p,n) :
  kind==pngd_tag(73,68,65,84) ? pngd_idat(s,b,p,n) :
  kind==pngd_tag(73,69,78,68) ? (n!=0 || ints_get(s,15,0)==0 ? pngd_fail(s,2) : ints_set(s,18,1)) :
  u32_and(u32_shr(kind,24),32)==0 ? pngd_fail(s,6) : s;
fn pngd_chunk_advance(s:ints,end:int,kind:int)->ints =
  let closed=ints_get(s,15,0)!=0 && kind!=pngd_tag(73,68,65,84) ? ints_set(s,17,1) : s in
  ints_set(ints_set(closed,9,end),21,end);
fn pngd_extract_step(s:ints,i:int,b:ints,n:int)->ints =
  pngd_status(s)!=1 || ints_get(s,18,0)!=0 ? s :
  let p=ints_get(s,9,8) in
  n-p<12 ? pngd_fail(s,5) : let count=df_be32(b,p) in
  count>2147483647 ? pngd_fail(s,2) : count>n-p-12 ? pngd_fail(s,5) :
  let kind=df_be32(b,p+4) in
  !pngd_chunk_type(b,p+4) || ints_get(s,20,0)==0 && kind!=pngd_tag(73,72,68,82) ? pngd_fail(s,2) :
  compression_crc32(b,p+4,count+4,0)!=df_be32(b,p+8+count) ? pngd_fail(s,2) :
  pngd_chunk_advance(pngd_dispatch(s,b,p+8,count,kind),p+12+count,kind);
fn pngd_extract_done(s:ints,n:int)->ints =
  pngd_status(s)!=1 ? s : ints_get(s,18,0)==0 ? pngd_fail(s,5) :
  ints_get(s,9,0)!=n ? pngd_fail(s,2) : ints_set(s,2,ints_get(s,30,0)==1?0:ints_get(s,28,0));
fn pngd_parse(s:ints,b:ints,n:int,inspect:int)->ints =
  ints_len(s)<320 ? pngd_fail(s,3) :
  n<0 || n>4294967295 || n>4*ints_len(b) ? pngd_fail(pngd_init(s),4) :
  n<8 ? pngd_fail(pngd_init(s),5) :
  df_be32(b,0)!=pngd_tag(137,80,78,71) || df_be32(b,4)!=pngd_tag(13,10,26,10) ? pngd_fail(pngd_init(s),2) :
  pngd_extract_done(iterate(pngd_extract_step,pngd_div(n,12)+1,ints_set(ints_set(pngd_init(s),9,8),30,inspect),b,n),n);
fn pngd_extract(s:ints,b:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_parse(s,b,n,0);
// Inspection validates framing and every CRC without retaining IDAT data.
// Word 28 is the compressed byte count in both parsing modes.
fn pngd_inspect(s:ints,b:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_parse(s,b,n,1);

// Scratch consists of two scanlines after the output pixels. Each Adam7
// pass uses the same scanline/pixel program with different coordinates.
fn pngd_pass_x(pass:int)->int = ints_get(ints(0,4,0,2,0,1,0),pass,0);
fn pngd_pass_y(pass:int)->int = ints_get(ints(0,0,4,0,2,0,1),pass,0);
fn pngd_pass_sx(pass:int)->int = ints_get(ints(3,3,2,2,1,1,0),pass,0);
fn pngd_pass_sy(pass:int)->int = ints_get(ints(3,3,3,2,2,1,1),pass,0);
fn pngd_extent(n:int,start:int,shift:int)->int = n<=start ? 0 : u32_shr(n-start+u32_shl(1,shift)-1,shift);
fn pngd_scanline_bytes(w:int,depth:int,channels:int)->int =
  pngd_div(w*u32_and(depth,31)*u32_and(channels,7)+7,8);
// 2^32 denotes a logical byte extent larger than the physical input ABI.
// Saturation preserves rejection without wrapping a large geometry.
fn pngd_expected_step(total:int,pass:int,w:int,h:int,depth:int,channels:int,interlace:int)->int =
  let pw=interlace==0 ? w : pngd_extent(w,pngd_pass_x(pass),pngd_pass_sx(pass)) in
  let ph=interlace==0 ? h : pngd_extent(h,pngd_pass_y(pass),pngd_pass_sy(pass)) in
  let size=pw==0 || ph==0 ? 0 : u32_and(ph,2147483647)*(1+pngd_scanline_bytes(pw,depth,channels)) in
  size>4294967295 ? 4294967296 : total>4294967295-u32(size) ? 4294967296 : u32_add(total,size);
fn pngd_scanline_size(w:int,h:int,depth:int,color:int,interlace:int)->int =
  iterate(pngd_expected_step,interlace==0?1:7,0,w,h,depth,pngd_channels(color),interlace);
fn pngd_unfilter_byte(s:ints,x:int,scan:ints,row:int)->ints =
  let bpp=ints_get(s,20,1) in let here=ints_get(s,23,0) in let prior=ints_get(s,24,0) in
  let raw=df_byte(scan,ints_get(s,8,0)+x) in
  let a=x>=bpp ? df_byte(s,here+x-bpp) : 0 in
  let b=row>0 ? df_byte(s,prior+x) : 0 in
  let c=row>0 && x>=bpp ? df_byte(s,prior+x-bpp) : 0 in
  df_put(s,here+x,u32_and(raw+pngd_predict(ints_get(s,22,0),a,b,c),255));
fn pngd_sample(s:ints,start:int,index:int,depth:int)->int =
  depth==8 ? df_byte(s,start+index) : depth==16 ? pngd_be16(s,start+2*index) :
  let bit=u32_mul(index,depth) in u32_and(u32_shr(df_byte(s,start+u32_shr(bit,3)),8-depth-u32_and(bit,7)),u32_shl(1,depth)-1);
fn pngd_scale8(v:int,depth:int)->int =
  depth==16 ? pngd_div(v+128,257) : depth==8 ? v : depth==4 ? 17*v : depth==2 ? 85*v : 255*v;
fn pngd_scale16(v:int,depth:int)->int =
  depth==16 ? v : depth==8 ? 257*v : depth==4 ? 4369*v : depth==2 ? 21845*v : 65535*v;
fn pngd_rgba(s:ints,x:int,y:int,r:int,g:int,b:int,a:int,sourceDepth:int)->ints =
  let px=ints_get(s,13,0)+u32_shl(x,ints_get(s,15,0)) in
  let py=ints_get(s,14,0)+u32_shl(y,ints_get(s,16,0)) in
  let word=320+u32_mul(u32_add(u32_mul(py,ints_get(s,3,0)),px),ints_get(s,5,0)==16?2:1) in
  ints_get(s,5,0)==8 ? ints_set(s,word,pngd_pack(pngd_scale8(r,sourceDepth),pngd_scale8(g,sourceDepth),pngd_scale8(b,sourceDepth),pngd_scale8(a,sourceDepth))) :
  ints_set(ints_set(s,word,u32_or(pngd_scale16(r,sourceDepth),u32_shl(pngd_scale16(g,sourceDepth),16))),word+1,u32_or(pngd_scale16(b,sourceDepth),u32_shl(pngd_scale16(a,sourceDepth),16)));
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
  pngd_rgba(s,x,y,r,g,b,a,depth);
fn pngd_expand_pixel(s:ints,x:int,y:int,meta:ints)->ints =
  pngd_status(s)!=1 ? s : ints_get(s,18,0)!=3 ? pngd_nonindexed_pixel(s,x,y,meta) :
  let index=pngd_sample(s,ints_get(s,23,0),x,ints_get(s,17,0)) in
  index>=ints_get(meta,10,0) ? pngd_fail(s,2) : let pixel=ints_get(meta,64+index,0) in
  pngd_rgba(s,x,y,u32_and(pixel,255),u32_and(u32_shr(pixel,8),255),u32_and(u32_shr(pixel,16),255),u32_shr(pixel,24),8);
fn pngd_row_pixels(s:ints,meta:ints,y:int,end:int)->ints =
  ints_set(iterate(pngd_expand_pixel,ints_get(s,11,0),s,y,meta),8,end);
fn pngd_expand_row(s:ints,y:int,meta:ints,scan:ints)->ints =
  pngd_status(s)!=1 ? s : let p=ints_get(s,8,0) in let filter=df_byte(scan,p) in
  filter>4 ? pngd_fail(s,2) :
  let stride=ints_get(s,10,0) in let base=ints_get(s,9,0) in
  let rowbytes=pngd_scanline_bytes(ints_get(s,11,0),ints_get(s,17,0),ints_get(s,19,0)) in
  let setup=ints_set(ints_set(ints_set(ints_set(s,8,p+1),22,filter),23,base+u32_and(y,1)*stride),24,base+(1-u32_and(y,1))*stride) in
  pngd_row_pixels(iterate(pngd_unfilter_byte,rowbytes,setup,scan,y),meta,y,p+1+rowbytes);
fn pngd_expand_pass(s:ints,pass:int,meta:ints,scan:ints)->ints =
  pngd_status(s)!=1 ? s : let interlace=ints_get(meta,7,0) in
  let x=interlace==0?0:pngd_pass_x(pass) in let y=interlace==0?0:pngd_pass_y(pass) in
  let sx=interlace==0?0:pngd_pass_sx(pass) in let sy=interlace==0?0:pngd_pass_sy(pass) in
  let w=pngd_extent(ints_get(s,3,0),x,sx) in let h=pngd_extent(ints_get(s,4,0),y,sy) in
  w==0 || h==0 ? s :
  let next=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,11,w),12,h),13,x),14,y),15,sx),16,sy) in
  iterate(pngd_expand_row,h,next,meta,scan);
fn pngd_expand_done(s:ints,n:int)->ints = pngd_status(s)!=1 ? s : ints_set(s,2,n);
fn pngd_metadata(meta:ints)->bool =
  let w=ints_get(meta,3,0) in let h=ints_get(meta,4,0) in
  let depth=ints_get(meta,5,0) in let color=ints_get(meta,6,0) in
  ints_len(meta)>=320 && ints_get(meta,0,0)==1 && ints_get(meta,31,0)==1347307313 &&
  pngd_dimensions(w,h) && pngd_depth(depth,color) && ints_get(meta,7,0)>=0 && ints_get(meta,7,0)<=1 &&
  (color!=3 || ints_get(meta,16,0)==1 && ints_get(meta,10,0)>=1 && ints_get(meta,10,0)<=u32_shl(1,depth));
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
fn pngd_expand(s:ints,meta:ints,scan:ints,n:int,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = pngd_expand_at(s,meta,scan,0,n,outputDepth);
// Resource arithmetic belongs to GS, not to individual host adapters.
// 32 compressed bytes; 33 filtered bytes; 34 output bytes; 35 inflate words;
// 36 reconstruction words; 37 scratch-row bytes; 38/39 source depth/color.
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
fn pngd_finish(s:ints,meta:ints,inflated:ints,outputDepth:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<320 ? pngd_fail(s,3) :
    ints_len(inflated)<2048 || !pngd_metadata(meta) ? pngd_fail(pngd_init(s),4) :
    ints_get(inflated,0,0)!=1 ? pngd_fail(pngd_init(s),ints_get(inflated,0,0)==3?3:ints_get(inflated,0,0)==5?5:2) :
    ints_get(inflated,1,0)!=8192 || ints_get(inflated,5,0)!=3 ? pngd_fail(pngd_init(s),4) :
    ints_get(inflated,22,0)!=ints_get(meta,28,0) ? pngd_fail(pngd_init(s),2) :
    pngd_expand_at(s,meta,inflated,8192,ints_get(inflated,2,0),outputDepth);
