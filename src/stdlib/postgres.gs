// PostgreSQL v3 wire semantics over packed little-endian u32 regions.
// The protocol itself uses big-endian lengths and integer fields.
// Header (32 words): status, output byte start/count, consumed bytes,
// tag, frame bytes, remaining fields, detail, payload start/length,
// cursor, descriptor count, unknown-message flag, parser phase, scratch.
// Status: 0 incomplete, 1 complete, 2 malformed, 3 capacity, 4 geometry.
// Descriptors (10 words): kind, byte start/length, null/tag, table OID,
// attribute, type OID, type size, modifier, format. Spans borrow input.
fn pg_header()->int ensures result==32 = 32;
fn pg_status(s:ints)->int = ints_get(s,0,3);
fn pg_zero(s:ints,i:int)->ints = ints_set(s,i,0);
fn pg_init(s:ints)->ints = ints_set(ints_set(iterate(pg_zero,32,s),0,1),1,128);
fn pg_fail(s:ints,code:int)->ints = ints_set(ints_set(ints_set(ints_set(s,0,code),2,0),3,0),11,0);
fn pg_byte(b:ints,i:int)->int = u32_and(u32_shr(ints_get(b,u32_shr(i,2),0),8*u32_and(i,3)),255);
fn pg_u16(b:ints,i:int)->int = 256*pg_byte(b,i)+pg_byte(b,i+1);
fn pg_u32(b:ints,i:int)->int = 65536*pg_u16(b,i)+pg_u16(b,i+2);
fn pg_put(s:ints,i:int,b:int)->ints =
  let w=u32_shr(i,2),shift=8*u32_and(i,3),mask=u32_shl(255,shift) in
  ints_set(s,w,u32_or(u32_and(ints_get(s,w,0),u32_xor(mask,4294967295)),u32_shl(b,shift)));
fn pg_put32(s:ints,i:int,v:int)->ints =
  pg_put(pg_put(pg_put(pg_put(s,i,u32_shr(v,24)),i+1,u32_and(u32_shr(v,16),255)),i+2,u32_and(u32_shr(v,8),255)),i+3,u32_and(v,255));
fn pg_geometry(s:ints,input:ints,n:int)->bool =
  ints_len(s)>=32 && n>=0 && n<=2147483647 && n<=4*ints_len(input);
fn pg_emit(s:ints,c:int)->ints =
  pg_status(s)!=1 ? s :
  let n=ints_get(s,2,0) in n>=4*ints_len(s)-128 ? pg_fail(s,3) : ints_set(pg_put(s,128+n,c),2,n+1);
fn pg_emit16(s:ints,v:int)->ints = pg_emit(pg_emit(s,u32_shr(v,8)),u32_and(v,255));
fn pg_emit32(s:ints,v:int)->ints = pg_emit16(pg_emit16(s,u32_shr(v,16)),u32_and(v,65535));
fn pg_copy_step(s:ints,i:int,input:ints,start:int)->ints = pg_emit(s,pg_byte(input,start+i));
fn pg_copy(s:ints,input:ints,start:int,count:int,n:int)->ints =
  pg_status(s)!=1 ? s : start<0 || start>n || count<0 || count>n-start ? pg_fail(s,4) :
  count>4*ints_len(s)-128-ints_get(s,2,0) ? pg_fail(s,3) : iterate(pg_copy_step,count,s,input,start);
fn pg_string_step(s:ints,i:int,input:ints,start:int)->ints =
  pg_status(s)!=1 ? s : let c=pg_byte(input,start+i) in c==0 ? pg_fail(s,2) : pg_emit(s,c);
fn pg_string(s:ints,input:ints,start:int,count:int,n:int)->ints =
  pg_status(s)!=1 ? s : start<0 || start>n || count<0 || count>n-start ? pg_fail(s,4) :
  count+1>4*ints_len(s)-128-ints_get(s,2,0) ? pg_fail(s,3) : pg_emit(iterate(pg_string_step,count,s,input,start),0);
fn pg_message(s:ints,tag:int)->ints = ints_set(pg_emit32(pg_emit(pg_init(s),tag),0),4,tag);
fn pg_finish(s:ints,tagged:bool)->ints =
  pg_status(s)!=1 ? s : let n=ints_get(s,2,0) in
  n>(tagged?2147483648:2147483647) ? pg_fail(s,4) : pg_put32(s,tagged?129:128,n-(tagged?1:0));
fn pg_simple(s:ints,input:ints,n:int,tag:int)->ints = pg_finish(pg_string(pg_message(s,tag),input,0,n,n),true);
fn pg_raw(s:ints,input:ints,n:int,tag:int)->ints = pg_finish(pg_copy(pg_message(s,tag),input,0,n,n),true);
fn pg_empty(s:ints,n:int,tag:int)->ints = n!=0 ? pg_fail(pg_init(s),4) : pg_finish(pg_message(s,tag),true);
fn pg_startup_step(s:ints,i:int,input:ints)->ints =
  pg_status(s)!=1 ? s : let c=pg_byte(input,i),mode=ints_get(s,15,0),count=ints_get(s,16,0) in
  c==0 && mode==0 && count==0 ? pg_fail(s,2) :
  c==0 ? ints_set(ints_set(pg_emit(s,0),15,1-mode),16,0) : ints_set(pg_emit(s,c),16,count+1);
fn pg_startup_finish(s:ints)->ints =
  pg_status(s)!=1 ? s : ints_get(s,15,0)!=0 || ints_get(s,16,0)!=0 ? pg_fail(s,2) : pg_finish(pg_emit(s,0),false);
fn pg_startup(s:ints,input:ints,n:int,minor:int)->ints =
  minor<0 || minor>65535 ? pg_fail(pg_init(s),4) :
  pg_startup_finish(iterate(pg_startup_step,n,pg_emit32(pg_emit32(pg_init(s),0),196608+minor),input));
fn pg_oid_step(s:ints,i:int,meta:ints)->ints =
  let oid=ints_get(meta,i+1,0) in oid<0 || oid>4294967295 ? pg_fail(s,4) : pg_emit32(s,oid);
fn pg_parse_message(s:ints,input:ints,meta:ints,n:int)->ints =
  let count=ints_len(meta)-1,name=ints_get(meta,0,0) in
  count<0 || count>65535 || name<0 || name>n ? pg_fail(pg_init(s),4) :
  let out=pg_string(pg_string(pg_message(s,80),input,0,name,n),input,name,n-name,n) in
  pg_finish(iterate(pg_oid_step,count,pg_emit16(out,count),meta),true);
fn pg_bind_format(s:ints,i:int,meta:ints)->ints =
  let f=ints_get(meta,5+2*i,2) in f<0 || f>1 ? pg_fail(s,2) : pg_emit16(s,f);
fn pg_bind_value(s:ints,i:int,input:ints,meta:ints,n:int)->ints =
  pg_status(s)!=1 ? s : let count=ints_get(meta,4+2*i,4294967295),start=ints_get(s,10,0) in
  count==4294967295 ? pg_emit32(s,count) :
  count<0 || count>2147483647 || start>n || count>n-start ? pg_fail(s,4) :
  ints_set(pg_copy(pg_emit32(s,count),input,start,count,n),10,start+count);
fn pg_bind_result(s:ints,i:int,meta:ints,start:int)->ints =
  let f=ints_get(meta,start+i,2) in f<0 || f>1 ? pg_fail(s,2) : pg_emit16(s,f);
// Metadata: portal bytes, statement bytes, parameter count, result-format
// count, then (byte length, format) per parameter, then result formats.
// 0xffffffff represents SQL NULL, distinct from a zero-byte value.
fn pg_bind_finish(s:ints,meta:ints,n:int,count:int,results:int)->ints =
  pg_status(s)!=1 ? s : ints_get(s,10,0)!=n ? pg_fail(s,4) :
  pg_finish(iterate(pg_bind_result,results,pg_emit16(s,results),meta,4+2*count),true);
fn pg_bind_message(s:ints,input:ints,meta:ints,n:int)->ints =
  let portal=ints_get(meta,0,0),statement=ints_get(meta,1,0),count=ints_get(meta,2,0),results=ints_get(meta,3,0) in
  ints_len(meta)<4 || count<0 || count>65535 || results<0 || results>65535 || ints_len(meta)!=4+2*count+results ||
  portal<0 || portal>n || statement<0 || statement>n-portal ? pg_fail(pg_init(s),4) :
  let names=pg_string(pg_string(pg_message(s,66),input,0,portal,n),input,portal,statement,n) in
  let formats=iterate(pg_bind_format,count,pg_emit16(names,count),meta) in
  let values=iterate(pg_bind_value,count,ints_set(pg_emit16(formats,count),10,portal+statement),input,meta,n) in
  pg_bind_finish(values,meta,n,count,results);
fn pg_named(s:ints,input:ints,n:int,tag:int,kind:int)->ints =
  kind!=80 && kind!=83 ? pg_fail(pg_init(s),4) : pg_finish(pg_string(pg_emit(pg_message(s,tag),kind),input,0,n,n),true);
fn pg_execute(s:ints,input:ints,n:int,rows:int)->ints =
  rows<0 || rows>2147483647 ? pg_fail(pg_init(s),4) : pg_finish(pg_emit32(pg_string(pg_message(s,69),input,0,n,n),rows),true);
fn pg_sasl_initial(s:ints,input:ints,meta:ints,n:int)->ints =
  let name=ints_get(meta,0,0),count=ints_get(meta,1,4294967295) in
  ints_len(meta)!=2 || name<=0 || name>n || (count==4294967295 ? n!=name : count<0 || count>2147483647 || count!=n-name) ? pg_fail(pg_init(s),4) :
  let out=pg_emit32(pg_string(pg_message(s,112),input,0,name,n),count) in
  pg_finish(pg_copy(out,input,name,n-name,n),true);
fn pg_special(s:ints,input:ints,n:int,operation:int,pid:int)->ints =
  operation==18 ? (n<4 || n>256 ? pg_fail(pg_init(s),4) :
    pg_finish(pg_copy(pg_emit32(pg_emit32(pg_emit32(pg_init(s),0),80877102),pid),input,0,n,n),false)) :
  n!=0 ? pg_fail(pg_init(s),4) : pg_finish(pg_emit32(pg_emit32(pg_init(s),0),operation==16?80877103:80877104),false);
// 0 startup, 1 query, 2 parse, 3 bind, 4 describe, 5 execute, 6 sync,
// 7 flush, 8 terminate, 9 close, 10 password, 11 SASL initial,
// 12 SASL response, 13 copy data, 14 copy done, 15 copy fail,
// 16 SSL request, 17 GSSENC request, 18 cancel request.
fn pg_encode(s:ints,input:ints,meta:ints,n:int,operation:int,arg:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : !pg_geometry(s,input,n) || operation<0 || operation>18 || arg<0 || arg>4294967295 ? pg_fail(pg_init(s),4) :
    operation==0 ? pg_startup(s,input,n,arg) : operation==1 ? pg_simple(s,input,n,81) :
    operation==2 ? pg_parse_message(s,input,meta,n) : operation==3 ? pg_bind_message(s,input,meta,n) :
    operation==4 ? pg_named(s,input,n,68,arg) : operation==5 ? pg_execute(s,input,n,arg) :
    operation==6 ? pg_empty(s,n,83) : operation==7 ? pg_empty(s,n,72) : operation==8 ? pg_empty(s,n,88) :
    operation==9 ? pg_named(s,input,n,67,arg) : operation==10 ? pg_simple(s,input,n,112) :
    operation==11 ? pg_sasl_initial(s,input,meta,n) : operation==12 ? pg_raw(s,input,n,112) :
    operation==13 ? pg_raw(s,input,n,100) : operation==14 ? pg_empty(s,n,99) :
    operation==15 ? pg_simple(s,input,n,102) : pg_special(s,input,n,operation,arg);

// Backend descriptors retain byte offsets into the original packet.
// No text decoding, value coercion or payload duplication is performed.
fn pg_clear_descriptor(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
fn pg_add(s:ints,kind:int,start:int,count:int,flag:int)->ints =
  pg_status(s)!=1 ? s : let index=ints_get(s,11,0),at=32+10*index in
  at+10>ints_len(s) ? pg_fail(s,3) :
  let out=iterate(pg_clear_descriptor,10,s,at) in
  ints_set(ints_set(ints_set(ints_set(ints_set(out,at,kind),at+1,start),at+2,count),at+3,flag),11,index+1);
fn pg_aux(s:ints,slot:int,value:int)->ints =
  pg_status(s)!=1 ? s : ints_set(s,32+10*(ints_get(s,11,0)-1)+slot,value);
fn pg_phase(s:ints,phase:int,cursor:int)->ints = ints_set(ints_set(s,13,phase),10,cursor);
fn pg_list(s:ints,phase:int,cursor:int,count:int,kind:int)->ints =
  ints_set(ints_set(pg_phase(s,count==0?0:phase,cursor),6,count),18,kind);
fn pg_next(s:ints,cursor:int)->ints =
  let left=ints_get(s,6,0)-1 in ints_set(pg_phase(s,left==0?0:ints_get(s,13,0),cursor),6,left);
fn pg_row_value(s:ints,input:ints,i:int,end:int)->ints =
  i+4>end ? pg_fail(s,2) : let count=pg_u32(input,i) in
  count==4294967295 ? pg_next(pg_add(s,1,i+4,0,1),i+4) :
  count>2147483647 || count>end-i-4 ? pg_fail(s,2) : pg_next(pg_add(s,1,i+4,count,0),i+4+count);
fn pg_column(s:ints,input:ints,i:int,end:int)->ints =
  pg_byte(input,i)!=0 ? s : i+19>end ? pg_fail(s,2) :
  let start=ints_get(s,10,0),format=pg_u16(input,i+17) in format>1 ? pg_fail(s,2) :
  let out=pg_add(s,2,start,i-start,0) in
  pg_next(pg_aux(pg_aux(pg_aux(pg_aux(pg_aux(pg_aux(out,4,pg_u32(input,i+1)),5,pg_u16(input,i+5)),
    6,pg_u32(input,i+7)),7,pg_u16(input,i+11)),8,pg_u32(input,i+13)),9,format),i+19);
fn pg_cstring(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  pg_next(pg_add(s,ints_get(s,18,0),start,i-start,0),i+1);
fn pg_error_tag(s:ints,input:ints,i:int)->ints =
  let tag=pg_byte(input,i) in tag==0 ? pg_phase(s,0,i+1) : ints_set(pg_phase(s,5,i+1),15,tag);
fn pg_error_string(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  pg_phase(pg_add(s,4,start,i-start,ints_get(s,15,0)),4,i+1);
fn pg_mechanism(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  i==start ? (ints_get(s,11,0)==0 ? pg_fail(s,2) : pg_phase(s,0,i+1)) : pg_phase(pg_add(s,6,start,i-start,0),8,i+1);
fn pg_parameter_type(s:ints,input:ints,i:int,end:int)->ints =
  i+4>end ? pg_fail(s,2) : pg_next(pg_aux(pg_add(s,7,i,4,0),6,pg_u32(input,i)),i+4);
fn pg_copy_format(s:ints,input:ints,i:int,end:int)->ints =
  i+2>end ? pg_fail(s,2) : let format=pg_u16(input,i) in
  format>1 ? pg_fail(s,2) : pg_next(pg_aux(pg_add(s,10,i,2,0),9,format),i+2);
fn pg_decode_step(s:ints,k:int,input:ints,start:int,end:int)->ints =
  pg_status(s)!=1 ? s : let i=start+k,phase=ints_get(s,13,0) in
  i<ints_get(s,10,0) || phase==0 ? s :
  phase==1 ? pg_row_value(s,input,i,end) : phase==2 ? pg_column(s,input,i,end) :
  phase==3 ? pg_cstring(s,input,i) : phase==4 ? pg_error_tag(s,input,i) :
  phase==5 ? pg_error_string(s,input,i) : phase==8 ? pg_mechanism(s,input,i) :
  phase==10 ? pg_parameter_type(s,input,i,end) : phase==11 ? pg_copy_format(s,input,i,end) : pg_fail(s,2);
fn pg_counted(s:ints,input:ints,start:int,end:int,phase:int,width:int,kind:int)->ints =
  end-start<2 ? pg_fail(s,2) : let count=pg_u16(input,start) in
  count*width>end-start-2 ? pg_fail(s,2) : pg_list(s,phase,start+2,count,kind);
fn pg_auth(s:ints,input:ints,start:int,end:int)->ints =
  end-start<4 ? pg_fail(s,2) : let kind=pg_u32(input,start),out=ints_set(s,7,kind) in
  kind==0 || kind==2 || kind==3 || kind==6 || kind==7 || kind==9 ?
    (end-start!=4 ? pg_fail(out,2) : pg_phase(out,0,end)) :
  kind==5 ? (end-start!=8 ? pg_fail(out,2) : pg_phase(pg_add(out,9,start+4,4,0),0,end)) :
  kind==10 ? pg_phase(out,8,start+4) :
  pg_phase(pg_add(kind==8 || kind==11 || kind==12 ? out : ints_set(out,12,1),9,start+4,end-start-4,0),0,end);
fn pg_backend_begin(s:ints,input:ints,start:int,end:int,tag:int)->ints =
  tag==68 ? pg_counted(s,input,start,end,1,4,1) : tag==84 ? pg_counted(s,input,start,end,2,19,2) :
  tag==83 ? pg_list(s,3,start,2,3) : tag==69 || tag==78 ? pg_phase(s,4,start) :
  tag==67 ? pg_list(s,3,start,1,11) : tag==82 ? pg_auth(s,input,start,end) :
  tag==90 ? (end-start!=1 || (pg_byte(input,start)!=73 && pg_byte(input,start)!=84 && pg_byte(input,start)!=69) ?
    pg_fail(s,2) : pg_phase(ints_set(s,7,pg_byte(input,start)),0,end)) :
  tag==75 ? (end-start<8 || end-start>260 ? pg_fail(s,2) :
    pg_phase(pg_add(ints_set(s,7,pg_u32(input,start)),8,start+4,end-start-4,0),0,end)) :
  tag==65 ? (end-start<6 ? pg_fail(s,2) : pg_list(ints_set(s,7,pg_u32(input,start)),3,start+4,2,5)) :
  tag==116 ? pg_counted(s,input,start,end,10,4,7) :
  tag==71 || tag==72 || tag==87 ? (end-start<3 || pg_byte(input,start)>1 ? pg_fail(s,2) :
    pg_counted(ints_set(s,7,pg_byte(input,start)),input,start+1,end,11,2,10)) :
  tag==86 ? pg_list(s,1,start,1,1) :
  tag==118 ? (end-start<8 ? pg_fail(s,2) : let count=pg_u32(input,start+4) in
    count>end-start-8 ? pg_fail(s,2) : pg_list(ints_set(s,7,pg_u32(input,start)),3,start+8,count,12)) :
  tag==49 || tag==50 || tag==51 || tag==110 || tag==115 || tag==73 || tag==99 ?
    (end!=start ? pg_fail(s,2) : pg_phase(s,0,end)) :
  pg_phase(tag==100 ? s : ints_set(s,12,1),0,end);
fn pg_decode_finish(s:ints,end:int,count:int)->ints =
  pg_status(s)!=1 ? s : ints_get(s,13,0)!=0 || ints_get(s,10,0)!=end ? pg_fail(s,2) :
  ints_set(ints_set(s,3,count),2,40*ints_get(s,11,0));
fn pg_decode_complete(s:ints,input:ints,start:int,count:int,tag:int)->ints =
  let body=start+5,end=start+count in
  let initial=ints_set(ints_set(ints_set(ints_set(s,4,tag),5,count),8,body),9,count-5) in
  let parsed=iterate(pg_decode_step,count-5,pg_backend_begin(initial,input,body,end,tag),input,body,end) in
  pg_decode_finish(parsed,end,count);
fn pg_decode(s:ints,input:ints,n:int,start:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : !pg_geometry(s,input,n) || start<0 || start>n ? pg_fail(pg_init(s),4) :
    n-start<5 ? ints_set(ints_set(pg_init(s),0,0),5,5) :
    let count=pg_u32(input,start+1) in count<4 || count>2147483647 ? pg_fail(pg_init(s),2) :
    count+1>n-start ? ints_set(ints_set(pg_init(s),0,0),5,count+1) :
    pg_decode_complete(pg_init(s),input,start,count+1,pg_byte(input,start));

// A transport can feed arbitrary chunks without retaining or reparsing
// their predecessors. The first complete frame is retained at byte 128;
// word 3 reports this call's consumed bytes, leaving pipelined bytes alone.
fn pg_receive_reset(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : ints_set(ints_set(pg_init(s),0,0),31,1196642375);
fn pg_receive_length(s:ints)->ints =
  let count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  count<5 ? s : let size=pg_u32(s,129) in
  size<4 || size>2147483647 ? pg_fail(s,2) : size+1>capacity ? pg_fail(s,3) :
  let checked=ints_set(ints_set(s,4,pg_byte(s,128)),5,size+1) in
  count==size+1 ? ints_set(ints_set(checked,0,1),2,size+1) : checked;
fn pg_receive_step(s:ints,i:int,input:ints)->ints =
  pg_status(s)!=0 ? s : let count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  count>=capacity ? pg_fail(s,3) :
  pg_receive_length(ints_set(ints_set(pg_put(s,128+count,pg_byte(input,i)),14,count+1),3,i+1));
fn pg_receive_valid(s:ints)->bool =
  let status=pg_status(s),count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  status>=0 && status<=4 && ints_get(s,1,0)==128 && count>=0 && count<=capacity &&
  (status>=2 ? ints_get(s,2,0)==0 :
    count<5 ? status==0 && ints_get(s,2,0)==0 && ints_get(s,5,0)==0 :
    let size=pg_u32(s,129) in size>=4 && size<=2147483647 && size+1<=capacity &&
    ints_get(s,4,0)==pg_byte(s,128) && ints_get(s,5,0)==size+1 &&
    (status==0 ? count<size+1 && ints_get(s,2,0)==0 : count==size+1 && ints_get(s,2,0)==count));
fn pg_receive_ready(s:ints,input:ints,n:int)->ints =
  !pg_receive_valid(s) ? pg_fail(pg_receive_reset(s),4) :
  iterate(pg_receive_step,n,ints_set(s,3,0),input);
fn pg_receive(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : !pg_geometry(s,input,n) ? pg_fail(s,4) :
    pg_receive_ready(ints_get(s,31,0)==1196642375?s:pg_receive_reset(s),input,n);
