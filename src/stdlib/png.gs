// GS PNG RGBA8 encoder. One DEFLATE stream retains cross-scanline history.
// A bounded prefix probe chooses fixed Huffman or stored blocks for entropy.
// The arena contains the 2048-word codec workspace, a bounded output span
// and a disjoint filtered-image scratch span. Input pixels remain borrowed.
// PNG framing, scanline packing, compression and both checksums are GS-owned.
fn png_put_be32(s:ints,p:int,value:int)->ints =
  df_put(df_put(df_put(df_put(s,p,u32_shr(value,24)),p+1,u32_and(u32_shr(value,16),255)),
    p+2,u32_and(u32_shr(value,8),255)),p+3,u32_and(value,255));
fn png_chunk_crc(s:ints,start:int)->ints =
  df_status(s)!=1 ? s : df_emit_be32(s,df_crc_span(s,s,8192+start,df_count(s)-start,0));
fn png_ihdr_body(s:ints,width:int,height:int)->ints =
  df_push(df_push(df_push(df_push(df_push(df_emit_be32(df_emit_be32(s,width),height),8),6),0),0),0);
fn png_ihdr(s:ints,width:int,height:int)->ints =
  png_chunk_crc(png_ihdr_body(df_emit_be32(df_emit_be32(s,13),1229472850),width,height),12);
fn png_head(s:ints,width:int,height:int)->ints =
  df_encode_header(df_emit_be32(df_emit_be32(
    png_ihdr(df_emit_be32(df_emit_be32(s,2303741511),218765834),width,height),0),1229209940),1);
fn png_copy_pixel(s:ints,x:int,rgba:ints,y:int,width:int,start:int)->ints =
  df_put_word(s,u32_add(start,4*x+1),ints_get(rgba,u32_add(u32_mul(y,width),x),0));
fn png_prepare_row(s:ints,y:int,rgba:ints,width:int,base:int)->ints =
  let start=u32_add(base,u32_mul(y,4*width+1)) in
  iterate(png_copy_pixel,width,df_put(s,start,0),rgba,y,width,start);
fn png_iend(s:ints)->ints =
  df_status(s)!=1 ? s : png_chunk_crc(df_emit_be32(df_emit_be32(s,0),1229278788),df_count(s)+4);
fn png_idat_finish(s:ints)->ints =
  df_status(s)!=1 ? s : png_iend(png_chunk_crc(png_put_be32(s,8192+33,df_count(s)-41),37));
fn png_adler(s:ints)->ints = df_status(s)!=1 ? s : df_emit_be32(s,ints_get(s,18,1));
fn png_encode_fixed_end(s:ints,n:int,start:int)->ints =
  png_idat_finish(png_adler(df_write_finish(df_write_symbol(iterate(df_encode_owned_step,n,s,n,start),256))));
fn png_encode_stored(s:ints,n:int,start:int)->ints =
  png_idat_finish(png_adler(iterate(df_store_owned_step,n+1,
    ints_set(ints_set(ints_set(ints_set(s,2,43),26,0),27,0),30,0),n,start)));
fn png_choose_stream(s:ints,n:int,start:int,sample:int)->ints =
  df_status(s)!=1 ? s :
  n>=256 && 8*(df_count(s)-43)+ints_get(s,27,0)>8*sample ? png_encode_stored(s,n,start) : png_encode_fixed_end(s,n,start);
fn png_encode_prepared(s:ints,width:int,height:int,n:int,start:int)->ints =
  let checksum=compression_adler32(s,start,n,1) in let sample=n<256?n:256 in
  png_choose_stream(iterate(df_encode_owned_step,sample,
    df_write(png_head(ints_set(s,18,checksum),width,height),3,3),sample,start),n,start,sample);
fn png_encode_span(s:ints,rgba:ints,width:int,height:int,n:int,capacity:int)->ints =
  capacity>4294967292 ? df_fail(s,3) :
  let base=8192+4*u32_shr(capacity+3,2) in
  let words=u32_shr(n,2)+(u32_and(n,3)>0?1:0) in
  base+4*words>4*ints_len(s) ? df_fail(s,3) :
  png_encode_prepared(iterate(png_prepare_row,height,
    ints_set(iterate(df_zero,1024,s,32),2047,base-8192),rgba,width,base),width,height,n,base);
fn png_encode_shape(s:ints,rgba:ints,width:int,height:int,n:int)->ints =
  n>4294967295 ? df_fail(s,4) :
  png_encode_span(s,rgba,width,height,u32_add(n,0),67+u32_add(n,0)+u32_shr(n,3));
fn png_encode(s:ints,rgba:ints,width:int,height:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<2048 ? df_fail(s,3) :
    width<1 || height<1 || width>1073741823 || height>1073741823 || width*height>1073741823 || ints_len(rgba)!=width*height ? df_fail(df_init(s),4) :
    png_encode_shape(df_init(s),rgba,width,height,4*width*height+height);
