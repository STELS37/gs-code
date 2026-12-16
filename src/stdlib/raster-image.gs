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
fn image_workspace()->int ensures result==32 = 32;
fn image_zero(s:ints,i:int)->ints = ints_set(s,i,0);
fn image_fail(s:ints,code:int)->ints = ints_set(ints_set(s,0,code),2,0);
fn image_init(s:ints,w:int,h:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(iterate(image_zero,32,s),0,1),1,128),2,4*u32_mul(w,h)),3,w),4,h),5,8),6,6);
fn image_dimensions(w:int,h:int)->bool = w>=1 && h>=1 && w<=1073741823 && h<=1073741823;
fn image_quotient_step(q:int,i:int,n:int,d:int)->int =
  let next=u32_or(q,u32_shl(1,31-i)) in next*u32_and(d,2147483647)<=n ? next : q;
fn image_quotient(n:int,d:int)->int = iterate(image_quotient_step,32,0,n,d);
fn image_ratio_step(q:int,i:int,n:int,d:int)->int =
  let next=u32_and(u32_or(q,u32_shl(1,7-i)),255) in next*d<=n ? next : q;
fn image_ratio(n:int,d:int)->int = d==0 ? 0 : iterate(image_ratio_step,8,0,2*n+d,2*d);
fn image_valid(pixels:ints,sw:int,sh:int,base:int,cx:int,cy:int,cw:int,ch:int,orientation:int,tw:int,th:int,filter:int)->bool =
  image_dimensions(sw,sh) && base>=0 && base<=ints_len(pixels) &&
  u32_and(sw,1073741823)*u32_and(sh,1073741823)<=ints_len(pixels)-base &&
  cx>=0 && cy>=0 && cw>=1 && ch>=1 && cx<=sw && cy<=sh && cw<=sw-cx && ch<=sh-cy &&
  orientation>=1 && orientation<=8 && image_dimensions(tw,th) && filter>=0 && filter<=1;
fn image_source(s:ints,pixels:ints,x:int,y:int)->int =
  let mode=ints_get(s,15,1) in let w=ints_get(s,13,0) in let h=ints_get(s,14,0) in
  let sx=mode==1 || mode==4 ? x : mode==2 || mode==3 ? w-1-x : mode==5 || mode==6 ? y : w-1-y in
  let sy=mode==1 || mode==2 ? y : mode==3 || mode==4 ? h-1-y : mode==5 || mode==8 ? x : h-1-x in
  let index=u32_add(ints_get(s,10,0),u32_add(u32_mul(ints_get(s,12,0)+sy,ints_get(s,8,0)),ints_get(s,11,0)+sx)) in
  ints_get(pixels,index,0);
// Exact division leaves a remainder smaller than the physical axis.
// Low-word subtraction recovers that remainder without widening n-q*d.
fn image_axis_ready(s:ints,n:int,d:int,word:int,q:int)->ints =
  ints_set(ints_set(s,word,q),word+1,image_quotient(u32_sub(n,u32_mul(q,d))*65536,d));
fn image_axis(s:ints,x:int,source:int,target:int,word:int)->ints =
  let d=2*u32_and(target,1073741823) in
  let n=(2*u32_and(x,1073741823)+1)*u32_and(source,1073741823)-u32_and(target,1073741823) in
  n<=0 ? ints_set(ints_set(s,word,0),word+1,0) :
  n>=(u32_and(source,1073741823)-1)*d ? ints_set(ints_set(s,word,source-1),word+1,0) :
  image_axis_ready(s,n,d,word,image_quotient(n,d));
fn image_nearest(x:int,source:int,target:int)->int =
  image_quotient((2*u32_and(x,1073741823)+1)*u32_and(source,1073741823),2*u32_and(target,1073741823));
fn image_weight(v:int,shift:int,wx:int,wy:int)->int =
  rp_byte(v,24)*(shift==24?1:rp_byte(v,shift))*wx*wy;
fn image_weighted(a:int,b:int,c:int,d:int,fx:int,fy:int,shift:int)->int =
  let x=u32_and(fx,65535) in let y=u32_and(fy,65535) in
  image_weight(a,shift,65536-x,65536-y)+image_weight(b,shift,x,65536-y)+
  image_weight(c,shift,65536-x,y)+image_weight(d,shift,x,y);
fn image_bilinear(s:ints,pixels:ints,x:int,y:int,fx:int,fy:int,ow:int,oh:int)->int =
  let right=x+1<ow?x+1:x in let bottom=y+1<oh?y+1:y in
  let a=image_source(s,pixels,x,y) in let b=image_source(s,pixels,right,y) in
  let cc=image_source(s,pixels,x,bottom) in let d=image_source(s,pixels,right,bottom) in
  let sum=image_weighted(a,b,cc,d,fx,fy,24) in let alpha=image_ratio(sum,4294967296) in
  alpha==0 ? 0 : rp_pack(image_ratio(image_weighted(a,b,cc,d,fx,fy,0),sum),
    image_ratio(image_weighted(a,b,cc,d,fx,fy,8),sum),image_ratio(image_weighted(a,b,cc,d,fx,fy,16),sum),alpha);
fn image_bilinear_write(s:ints,x:int,pixels:ints,y:int,ow:int,oh:int)->ints =
  let value=image_bilinear(s,pixels,ints_get(s,20,0),ints_get(s,22,0),ints_get(s,21,0),ints_get(s,23,0),ow,oh) in
  ints_set(s,32+u32_add(u32_mul(y,ints_get(s,16,0)),x),value);
fn image_transform_column(s:ints,x:int,pixels:ints,y:int,ow:int,oh:int)->ints =
  ints_get(s,18,0)==0 ?
    ints_set(s,32+u32_add(u32_mul(y,ints_get(s,16,0)),x),image_source(s,pixels,image_nearest(x,ow,ints_get(s,16,0)),ints_get(s,22,0))) :
    image_bilinear_write(image_axis(s,x,ow,ints_get(s,16,0),20),x,pixels,y,ow,oh);
fn image_transform_row(s:ints,y:int,pixels:ints,ow:int,oh:int)->ints =
  ints_get(s,18,0)==0 ?
    iterate(image_transform_column,ints_get(s,16,0),ints_set(s,22,image_nearest(y,oh,ints_get(s,17,0))),pixels,y,ow,oh) :
    iterate(image_transform_column,ints_get(s,16,0),image_axis(s,y,oh,ints_get(s,17,0),22),pixels,y,ow,oh);
fn image_execute(s:ints,pixels:ints)->ints =
  let rotated=ints_get(s,15,0)>=5 in
  let ow=ints_get(s,rotated?14:13,0) in let oh=ints_get(s,rotated?13:14,0) in
  iterate(image_transform_row,ints_get(s,4,0),s,pixels,ow,oh);
// All scalar and descriptor entry points converge on the same owned
// metadata. No temporary mutable descriptor escapes into a borrowed view.
fn image_transform_values(s:ints,pixels:ints,sw:int,sh:int,base:int,cx:int,cy:int,cw:int,ch:int,orientation:int,tw:int,th:int,filter:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? image_fail(s,3) :
    !image_valid(pixels,sw,sh,base,cx,cy,cw,ch,orientation,tw,th,filter) ? image_fail(s,4) :
    u32_and(tw,1073741823)*u32_and(th,1073741823)>ints_len(s)-32 ? image_fail(s,3) :
    let a=ints_set(ints_set(ints_set(ints_set(image_init(s,tw,th),8,sw),9,sh),10,base),11,cx) in
    let b=ints_set(ints_set(ints_set(ints_set(a,12,cy),13,cw),14,ch),15,orientation) in
    image_execute(ints_set(ints_set(ints_set(b,16,tw),17,th),18,filter),pixels);
fn image_transform(s:ints,pixels:ints,c:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? image_fail(s,3) : ints_len(c)<11 ? image_fail(s,4) :
    image_transform_values(s,pixels,ints_get(c,0,0),ints_get(c,1,0),ints_get(c,2,0),
      ints_get(c,3,0),ints_get(c,4,0),ints_get(c,5,0),ints_get(c,6,0),ints_get(c,7,0),
      ints_get(c,8,0),ints_get(c,9,0),ints_get(c,10,0));
fn image_resize(s:ints,pixels:ints,sw:int,sh:int,tw:int,th:int,orientation:int,filter:int)->ints
  ensures ints_len(result)==ints_len(s)
  = image_transform_values(s,pixels,sw,sh,0,0,0,sw,sh,orientation,tw,th,filter);

// Exact straight-alpha source-over. Opacity is an additional 0..255
// coverage factor; each channel is rounded once, after full composition.
fn image_over_channel(src:int,dst:int,shift:int,coverage:int,total:int)->int =
  image_ratio(rp_byte(src,shift)*coverage*255+rp_byte(dst,shift)*rp_byte(dst,24)*(65025-coverage),total);
fn image_over(src:int,dst:int,opacity:int)->int =
  let coverage=rp_byte(src,24)*u32_and(opacity,255) in
  coverage==0 ? dst :
  let total=coverage*255+rp_byte(dst,24)*(65025-coverage) in
  let alpha=image_ratio(total,65025) in
  alpha==0 ? 0 : rp_pack(image_over_channel(src,dst,0,coverage,total),image_over_channel(src,dst,8,coverage,total),image_over_channel(src,dst,16,coverage,total),alpha);
fn image_compose_column(s:ints,x:int,front:ints,back:ints,sw:int,sh:int,dw:int,y:int,left:int,top:int,opacity:int)->ints =
  let index=u32_add(u32_mul(y,dw),x) in let dst=ints_get(back,index,0) in
  let sx=x-left in let sy=y-top in
  let value=sx<0 || sy<0 || sx>=sw || sy>=sh ? dst : image_over(ints_get(front,u32_add(u32_mul(sy,sw),sx),0),dst,opacity) in
  ints_set(s,32+index,value);
fn image_compose_row(s:ints,y:int,front:ints,back:ints,sw:int,sh:int,dw:int,left:int,top:int,opacity:int)->ints =
  iterate(image_compose_column,dw,s,front,back,sw,sh,dw,y,left,top,opacity);
fn image_composite(s:ints,front:ints,back:ints,sw:int,sh:int,dw:int,dh:int,left:int,top:int,opacity:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? image_fail(s,3) :
    !image_dimensions(sw,sh) || !image_dimensions(dw,dh) || opacity<0 || opacity>255 ||
    left< -2147483648 || left>2147483647 || top< -2147483648 || top>2147483647 ||
    u32_and(sw,1073741823)*u32_and(sh,1073741823)>ints_len(front) ||
    u32_and(dw,1073741823)*u32_and(dh,1073741823)>ints_len(back) ? image_fail(s,4) :
    u32_and(dw,1073741823)*u32_and(dh,1073741823)>ints_len(s)-32 ? image_fail(s,3) :
    iterate(image_compose_row,dh,image_init(s,dw,dh),front,back,sw,sh,dw,left,top,opacity);
