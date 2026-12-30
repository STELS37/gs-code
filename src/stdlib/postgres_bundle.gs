// Consolidated domain module: src/stdlib/postgres_bundle.gs
// Members: src/stdlib/postgres-scram.gs, src/stdlib/postgres.gs, src/stdlib/scram.gs

// === begin src/stdlib/postgres-scram.gs ===
// PostgreSQL v3 authentication composed from postgres.gs and scram.gs.
// Receives one complete backend frame from pg_receive. SCRAM payloads
// remain borrowed windows in that frame; outgoing PasswordMessage headers
// are prepended inside already-cleared scratch, without copying the proof.
// Header is the SCRAM header. Phase 3 means the server signature was
// verified; phase 5 additionally means PostgreSQL AuthenticationOk arrived.
// Status 9 means no mechanism satisfies the caller's binding selection.
// bindingMode: 0 disabled, 1 prefer PLUS when connection binding is present,
// 2 require PLUS. Connection binding bytes are supplied by the TLS owner.
/// Postgres: pg scram reset over (s) returning ints.
fn pg_scram_reset(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1);
/// Postgres: pg scram mech byte over (i) returning int.
fn pg_scram_mech_byte(i:int)->int =
  ints_get(ints(83,67,82,65,77,45,83,72,65,45,50,53,54,45,80,76,85,83),i,0);
/// Postgres: pg scram mechanism step over (v, i, input, base) returning int.
fn pg_scram_mechanism_step(v:int,i:int,input:ints,base:int)->int =
  let c=pg_byte(input,base+9+i),pos=u32_and(v,31),found=u32_and(v,384),matched=u32_and(u32_shr(v,5),3) in
  v<0||u32_and(v,512)!=0?-1:
  c==0?(pos==0?u32_or(found,512):u32_or(96,u32_or(found,
    pos==13&&u32_and(matched,1)!=0?128:pos==18&&u32_and(matched,2)!=0?256:0))):
  pos>=20||!((c>=65&&c<=90)||(c>=48&&c<=57)||c==45||c==95)?-1:
  found+pos+1+(pos<13&&u32_and(matched,1)!=0&&c==pg_scram_mech_byte(pos)?32:0)+
    (pos<18&&u32_and(matched,2)!=0&&c==pg_scram_mech_byte(pos)?64:0);
/// Postgres: pg scram mechanisms over (input, base, n) returning int.
fn pg_scram_mechanisms(input:ints,base:int,n:int)->int =
  let scanned=iterate(pg_scram_mechanism_step,n-9,96,input,base) in
  scanned<0||u32_and(scanned,512)==0?-1:u32_and(u32_shr(scanned,7),3);
/// Postgres: pg scram binding step over (diff, i, input) returning int.
fn pg_scram_binding_step(diff:int,i:int,input:ints)->int =
  u32_or(diff,u32_xor(pg_byte(input,i),ints_get(ints(116,108,115,45,115,101,114,118,101,114,45,101,110,100,45,112,111,105,110,116),i,0)));
/// Postgres: pg scram selection over 4 parameters returning int.
fn pg_scram_selection(input:ints,channelType:ints,channel:ints,meta:ints)->int =
  let base=ints_get(meta,0,0),n=ints_get(meta,1,0),typeBytes=ints_get(meta,2,0),channelBytes=ints_get(meta,3,0),mode=ints_get(meta,4,0) in
  !scram_geometry(channelType,typeBytes)||!scram_geometry(channel,channelBytes)||mode<0||mode>2?-2:
  (typeBytes==0)!=(channelBytes==0)?-2:
  typeBytes!=0&&(typeBytes!=20||iterate(pg_scram_binding_step,20,0,channelType)!=0)?-2:
  let offered=pg_scram_mechanisms(input,base,n),bound=mode!=0&&channelBytes!=0 in
  offered<0?-2:bound&&u32_and(offered,2)!=0?2:mode==2?-9:
  u32_and(offered,1)==0?-9:bound?1:0;
/// Postgres: pg scram mechanism write over (s, i, start) returning ints.
fn pg_scram_mechanism_write(s:ints,i:int,start:int)->ints=pg_put(s,start+i,pg_scram_mech_byte(i));
/// Postgres: pg scram wrap initial over (s, plus) returning ints.
fn pg_scram_wrap_initial(s:ints,plus:bool)->ints =
  scram_status(s)!=1?s:
  let name=plus?18:13,body=ints_get(s,1,0),count=ints_get(s,2,0),prefix=10+name,start=body-prefix,total=count+prefix in
  body<prefix||total>2147483648?scram_fail(s,2):
  let tag=pg_put32(pg_put(s,start,112),start+1,total-1),
    mechanism=pg_put(iterate(pg_scram_mechanism_write,name,tag,start+5),start+5+name,0),
    length=pg_put32(mechanism,body-4,count) in
  ints_set(ints_set(length,1,start),2,total);
/// Postgres: pg scram wrap response over (s) returning ints.
fn pg_scram_wrap_response(s:ints)->ints =
  scram_status(s)!=1?s:
  let body=ints_get(s,1,0),count=ints_get(s,2,0),start=body-5 in
  body<5||count>2147483643?scram_fail(s,2):
  ints_set(ints_set(pg_put32(pg_put(s,start,112),start+1,count+4),1,start),2,count+5);
/// Postgres: pg scram begin selected over 6 parameters returning ints.
fn pg_scram_begin_selected(s:ints,user:ints,nonce:ints,channelType:ints,channel:ints,meta:ints)->ints =
  let userBytes=ints_get(meta,0,0),nonceBytes=ints_get(meta,1,0),typeBytes=ints_get(meta,2,0),channelBytes=ints_get(meta,3,0),flag=ints_get(meta,4,0) in
  flag<0?scram_fail(s,flag==-9?9:2):
  pg_scram_wrap_initial(scram_begin(s,user,nonce,channelType,channel,ints(userBytes,nonceBytes,flag==2?typeBytes:0,flag==2?channelBytes:0,flag)),flag==2);
/// Postgres: pg scram verified over (s) returning ints.
fn pg_scram_verified(s:ints)->ints =
  scram_status(s)!=1?s:ints_set(ints_set(s,256,scram_magic()),257,3);
/// Postgres: pg scram ack over (s, n) returning ints.
fn pg_scram_ack(s:ints,n:int)->ints =
  n!=9?scram_fail(s,2):
  scram_status(s)!=1||ints_get(s,3,0)!=3||ints_get(s,256,0)!=scram_magic()||ints_get(s,257,0)!=3?scram_fail(s,4):
  ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1),3,5);
/// Postgres: pg scram step range over 6 parameters returning ints.
fn pg_scram_step_range(s:ints,input:ints,userOrPass:ints,nonce:ints,channelType:ints,meta:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let base=ints_get(meta,0,0),n=ints_get(meta,1,0),userBytes=ints_get(meta,2,0),nonceBytes=ints_get(meta,3,0),
      typeBytes=ints_get(meta,4,0),channelBytes=ints_get(meta,5,0),passwordBytes=ints_get(meta,6,0),
      maxIterations=ints_get(meta,7,0),bindingMode=ints_get(meta,8,0),channel=ints(0) in
    ints_len(s)<288?scram_fail(s,3):
    !pg_geometry(s,input,n)||!scram_window(input,base,n)||n<5||pg_u32(input,base+1)!=n-1?scram_fail(s,2):
    pg_byte(input,base)==69?scram_fail(s,7):
    pg_byte(input,base)!=82||n<9?scram_fail(s,2):
    let method=pg_u32(input,base+5),phase=ints_get(s,3,0) in
    method==10?(phase!=0||ints_get(s,256,0)!=0||ints_get(s,257,0)!=0?scram_fail(s,4):
      pg_scram_begin_selected(s,userOrPass,nonce,channelType,channel,
        ints(userBytes,nonceBytes,typeBytes,channelBytes,
          pg_scram_selection(input,channelType,channel,ints(base,n,typeBytes,channelBytes,bindingMode))))):
    method==11?(phase!=1?scram_fail(s,4):pg_scram_wrap_response(scram_continue_range(s,userOrPass,input,ints(passwordBytes,base+9,n-9,maxIterations)))):
    method==12?(phase!=2?scram_fail(s,4):pg_scram_verified(scram_finish_range(s,input,base+9,n-9))):
    method==0?pg_scram_ack(s,n):scram_fail(s,9);
/// Postgres: pg scram step over 6 parameters returning ints.
fn pg_scram_step(s:ints,input:ints,userOrPass:ints,nonce:ints,channelType:ints,meta:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = pg_scram_step_range(s,input,userOrPass,nonce,channelType,ints_set(meta,0,0));
// === end src/stdlib/postgres-scram.gs ===

// === begin src/stdlib/postgres.gs ===
// PostgreSQL v3 wire semantics over packed little-endian u32 regions.
// The protocol itself uses big-endian lengths and integer fields.
// Header (32 words): status, output byte start/count, consumed bytes,
// tag, frame bytes, remaining fields, detail, payload start/length,
// cursor, descriptor count, unknown-message flag, parser phase, scratch.
// Status: 0 incomplete, 1 complete, 2 malformed, 3 capacity, 4 geometry.
// Descriptors (10 words): kind, byte start/length, null/tag, table OID,
// attribute, type OID, type size, modifier, format. Spans borrow input.
/// Postgres: pg header over zero arguments returning int.
fn pg_header()->int ensures result==32 = 32;
/// Postgres: pg status over (s) returning int.
fn pg_status(s:ints)->int = ints_get(s,0,3);
/// Postgres: pg zero over (s, i) returning ints.
fn pg_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Postgres: pg init over (s) returning ints.
fn pg_init(s:ints)->ints = ints_set(ints_set(iterate(pg_zero,32,s),0,1),1,128);
/// Postgres: pg fail over (s, code) returning ints.
fn pg_fail(s:ints,code:int)->ints = ints_set(ints_set(ints_set(ints_set(s,0,code),2,0),3,0),11,0);
/// Postgres: pg byte over (b, i) returning int.
fn pg_byte(b:ints,i:int)->int = u32_and(u32_shr(ints_get(b,u32_shr(i,2),0),8*u32_and(i,3)),255);
/// Postgres: pg u16 over (b, i) returning int.
fn pg_u16(b:ints,i:int)->int = 256*pg_byte(b,i)+pg_byte(b,i+1);
/// Postgres: pg u32 over (b, i) returning int.
fn pg_u32(b:ints,i:int)->int = 65536*pg_u16(b,i)+pg_u16(b,i+2);
/// Postgres: pg put over (s, i, b) returning ints.
fn pg_put(s:ints,i:int,b:int)->ints =
  let w=u32_shr(i,2),shift=8*u32_and(i,3),mask=u32_shl(255,shift) in
  ints_set(s,w,u32_or(u32_and(ints_get(s,w,0),u32_xor(mask,4294967295)),u32_shl(b,shift)));
/// Postgres: pg put32 over (s, i, v) returning ints.
fn pg_put32(s:ints,i:int,v:int)->ints =
  pg_put(pg_put(pg_put(pg_put(s,i,u32_shr(v,24)),i+1,u32_and(u32_shr(v,16),255)),i+2,u32_and(u32_shr(v,8),255)),i+3,u32_and(v,255));
/// Postgres: pg geometry over (s, input, n) returning bool.
fn pg_geometry(s:ints,input:ints,n:int)->bool =
  ints_len(s)>=32 && n>=0 && n<=2147483647 && n<=4*ints_len(input);
/// Postgres: pg emit over (s, c) returning ints.
fn pg_emit(s:ints,c:int)->ints =
  pg_status(s)!=1 ? s :
  let n=ints_get(s,2,0) in n>=4*ints_len(s)-128 ? pg_fail(s,3) : ints_set(pg_put(s,128+n,c),2,n+1);
/// Postgres: pg emit16 over (s, v) returning ints.
fn pg_emit16(s:ints,v:int)->ints = pg_emit(pg_emit(s,u32_shr(v,8)),u32_and(v,255));
/// Postgres: pg emit32 over (s, v) returning ints.
fn pg_emit32(s:ints,v:int)->ints = pg_emit16(pg_emit16(s,u32_shr(v,16)),u32_and(v,65535));
/// Postgres: pg copy step over (s, i, input, start) returning ints.
fn pg_copy_step(s:ints,i:int,input:ints,start:int)->ints = pg_emit(s,pg_byte(input,start+i));
/// Postgres: pg copy over 5 parameters returning ints.
fn pg_copy(s:ints,input:ints,start:int,count:int,n:int)->ints =
  pg_status(s)!=1 ? s : start<0 || start>n || count<0 || count>n-start ? pg_fail(s,4) :
  count>4*ints_len(s)-128-ints_get(s,2,0) ? pg_fail(s,3) : iterate(pg_copy_step,count,s,input,start);
/// Postgres: pg string step over (s, i, input, start) returning ints.
fn pg_string_step(s:ints,i:int,input:ints,start:int)->ints =
  pg_status(s)!=1 ? s : let c=pg_byte(input,start+i) in c==0 ? pg_fail(s,2) : pg_emit(s,c);
/// Postgres: pg string over 5 parameters returning ints.
fn pg_string(s:ints,input:ints,start:int,count:int,n:int)->ints =
  pg_status(s)!=1 ? s : start<0 || start>n || count<0 || count>n-start ? pg_fail(s,4) :
  count+1>4*ints_len(s)-128-ints_get(s,2,0) ? pg_fail(s,3) : pg_emit(iterate(pg_string_step,count,s,input,start),0);
/// Postgres: pg message over (s, tag) returning ints.
fn pg_message(s:ints,tag:int)->ints = ints_set(pg_emit32(pg_emit(pg_init(s),tag),0),4,tag);
/// Postgres: pg finish over (s, tagged) returning ints.
fn pg_finish(s:ints,tagged:bool)->ints =
  pg_status(s)!=1 ? s : let n=ints_get(s,2,0) in
  n>(tagged?2147483648:2147483647) ? pg_fail(s,4) : pg_put32(s,tagged?129:128,n-(tagged?1:0));
/// Postgres: pg simple over (s, input, n, tag) returning ints.
fn pg_simple(s:ints,input:ints,n:int,tag:int)->ints = pg_finish(pg_string(pg_message(s,tag),input,0,n,n),true);
/// Postgres: pg raw over (s, input, n, tag) returning ints.
fn pg_raw(s:ints,input:ints,n:int,tag:int)->ints = pg_finish(pg_copy(pg_message(s,tag),input,0,n,n),true);
/// Postgres: pg empty over (s, n, tag) returning ints.
fn pg_empty(s:ints,n:int,tag:int)->ints = n!=0 ? pg_fail(pg_init(s),4) : pg_finish(pg_message(s,tag),true);
/// Postgres: pg startup step over (s, i, input) returning ints.
fn pg_startup_step(s:ints,i:int,input:ints)->ints =
  pg_status(s)!=1 ? s : let c=pg_byte(input,i),mode=ints_get(s,15,0),count=ints_get(s,16,0) in
  c==0 && mode==0 && count==0 ? pg_fail(s,2) :
  c==0 ? ints_set(ints_set(pg_emit(s,0),15,1-mode),16,0) : ints_set(pg_emit(s,c),16,count+1);
/// Postgres: pg startup finish over (s) returning ints.
fn pg_startup_finish(s:ints)->ints =
  pg_status(s)!=1 ? s : ints_get(s,15,0)!=0 || ints_get(s,16,0)!=0 ? pg_fail(s,2) : pg_finish(pg_emit(s,0),false);
/// Postgres: pg startup over (s, input, n, minor) returning ints.
fn pg_startup(s:ints,input:ints,n:int,minor:int)->ints =
  minor<0 || minor>65535 ? pg_fail(pg_init(s),4) :
  pg_startup_finish(iterate(pg_startup_step,n,pg_emit32(pg_emit32(pg_init(s),0),196608+minor),input));
/// Postgres: pg oid step over (s, i, meta) returning ints.
fn pg_oid_step(s:ints,i:int,meta:ints)->ints =
  let oid=ints_get(meta,i+1,0) in oid<0 || oid>4294967295 ? pg_fail(s,4) : pg_emit32(s,oid);
/// Postgres: pg parse message over (s, input, meta, n) returning ints.
fn pg_parse_message(s:ints,input:ints,meta:ints,n:int)->ints =
  let count=ints_len(meta)-1,name=ints_get(meta,0,0) in
  count<0 || count>65535 || name<0 || name>n ? pg_fail(pg_init(s),4) :
  let out=pg_string(pg_string(pg_message(s,80),input,0,name,n),input,name,n-name,n) in
  pg_finish(iterate(pg_oid_step,count,pg_emit16(out,count),meta),true);
/// Postgres: pg bind format over (s, i, meta) returning ints.
fn pg_bind_format(s:ints,i:int,meta:ints)->ints =
  let f=ints_get(meta,5+2*i,2) in f<0 || f>1 ? pg_fail(s,2) : pg_emit16(s,f);
/// Postgres: pg bind value over 5 parameters returning ints.
fn pg_bind_value(s:ints,i:int,input:ints,meta:ints,n:int)->ints =
  pg_status(s)!=1 ? s : let count=ints_get(meta,4+2*i,4294967295),start=ints_get(s,10,0) in
  count==4294967295 ? pg_emit32(s,count) :
  count<0 || count>2147483647 || start>n || count>n-start ? pg_fail(s,4) :
  ints_set(pg_copy(pg_emit32(s,count),input,start,count,n),10,start+count);
/// Postgres: pg bind result over (s, i, meta, start) returning ints.
fn pg_bind_result(s:ints,i:int,meta:ints,start:int)->ints =
  let f=ints_get(meta,start+i,2) in f<0 || f>1 ? pg_fail(s,2) : pg_emit16(s,f);
// Metadata: portal bytes, statement bytes, parameter count, result-format
// count, then (byte length, format) per parameter, then result formats.
// 0xffffffff represents SQL NULL, distinct from a zero-byte value.
/// Postgres: pg bind finish over 5 parameters returning ints.
fn pg_bind_finish(s:ints,meta:ints,n:int,count:int,results:int)->ints =
  pg_status(s)!=1 ? s : ints_get(s,10,0)!=n ? pg_fail(s,4) :
  pg_finish(iterate(pg_bind_result,results,pg_emit16(s,results),meta,4+2*count),true);
/// Postgres: pg bind message over (s, input, meta, n) returning ints.
fn pg_bind_message(s:ints,input:ints,meta:ints,n:int)->ints =
  let portal=ints_get(meta,0,0),statement=ints_get(meta,1,0),count=ints_get(meta,2,0),results=ints_get(meta,3,0) in
  ints_len(meta)<4 || count<0 || count>65535 || results<0 || results>65535 || ints_len(meta)!=4+2*count+results ||
  portal<0 || portal>n || statement<0 || statement>n-portal ? pg_fail(pg_init(s),4) :
  let names=pg_string(pg_string(pg_message(s,66),input,0,portal,n),input,portal,statement,n) in
  let formats=iterate(pg_bind_format,count,pg_emit16(names,count),meta) in
  let values=iterate(pg_bind_value,count,ints_set(pg_emit16(formats,count),10,portal+statement),input,meta,n) in
  pg_bind_finish(values,meta,n,count,results);
/// Postgres: pg named over 5 parameters returning ints.
fn pg_named(s:ints,input:ints,n:int,tag:int,kind:int)->ints =
  kind!=80 && kind!=83 ? pg_fail(pg_init(s),4) : pg_finish(pg_string(pg_emit(pg_message(s,tag),kind),input,0,n,n),true);
/// Postgres: pg execute over (s, input, n, rows) returning ints.
fn pg_execute(s:ints,input:ints,n:int,rows:int)->ints =
  rows<0 || rows>2147483647 ? pg_fail(pg_init(s),4) : pg_finish(pg_emit32(pg_string(pg_message(s,69),input,0,n,n),rows),true);
/// Postgres: pg sasl initial over (s, input, meta, n) returning ints.
fn pg_sasl_initial(s:ints,input:ints,meta:ints,n:int)->ints =
  let name=ints_get(meta,0,0),count=ints_get(meta,1,4294967295) in
  ints_len(meta)!=2 || name<=0 || name>n || (count==4294967295 ? n!=name : count<0 || count>2147483647 || count!=n-name) ? pg_fail(pg_init(s),4) :
  let out=pg_emit32(pg_string(pg_message(s,112),input,0,name,n),count) in
  pg_finish(pg_copy(out,input,name,n-name,n),true);
/// Postgres: pg special over 5 parameters returning ints.
fn pg_special(s:ints,input:ints,n:int,operation:int,pid:int)->ints =
  operation==18 ? (n<4 || n>256 ? pg_fail(pg_init(s),4) :
    pg_finish(pg_copy(pg_emit32(pg_emit32(pg_emit32(pg_init(s),0),80877102),pid),input,0,n,n),false)) :
  n!=0 ? pg_fail(pg_init(s),4) : pg_finish(pg_emit32(pg_emit32(pg_init(s),0),operation==16?80877103:80877104),false);
// 0 startup, 1 query, 2 parse, 3 bind, 4 describe, 5 execute, 6 sync,
// 7 flush, 8 terminate, 9 close, 10 password, 11 SASL initial,
// 12 SASL response, 13 copy data, 14 copy done, 15 copy fail,
// 16 SSL request, 17 GSSENC request, 18 cancel request.
/// Postgres: pg encode over 6 parameters returning ints.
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
/// Postgres: pg clear descriptor over (s, i, start) returning ints.
fn pg_clear_descriptor(s:ints,i:int,start:int)->ints = ints_set(s,start+i,0);
/// Postgres: pg add over 5 parameters returning ints.
fn pg_add(s:ints,kind:int,start:int,count:int,flag:int)->ints =
  pg_status(s)!=1 ? s : let index=ints_get(s,11,0),at=32+10*index in
  at+10>ints_len(s) ? pg_fail(s,3) :
  let out=iterate(pg_clear_descriptor,10,s,at) in
  ints_set(ints_set(ints_set(ints_set(ints_set(out,at,kind),at+1,start),at+2,count),at+3,flag),11,index+1);
/// Postgres: pg aux over (s, slot, value) returning ints.
fn pg_aux(s:ints,slot:int,value:int)->ints =
  pg_status(s)!=1 ? s : ints_set(s,32+10*(ints_get(s,11,0)-1)+slot,value);
/// Postgres: pg phase over (s, phase, cursor) returning ints.
fn pg_phase(s:ints,phase:int,cursor:int)->ints = ints_set(ints_set(s,13,phase),10,cursor);
/// Postgres: pg list over 5 parameters returning ints.
fn pg_list(s:ints,phase:int,cursor:int,count:int,kind:int)->ints =
  ints_set(ints_set(pg_phase(s,count==0?0:phase,cursor),6,count),18,kind);
/// Postgres: pg next over (s, cursor) returning ints.
fn pg_next(s:ints,cursor:int)->ints =
  let left=ints_get(s,6,0)-1 in ints_set(pg_phase(s,left==0?0:ints_get(s,13,0),cursor),6,left);
/// Postgres: pg row value over (s, input, i, end) returning ints.
fn pg_row_value(s:ints,input:ints,i:int,end:int)->ints =
  i+4>end ? pg_fail(s,2) : let count=pg_u32(input,i) in
  count==4294967295 ? pg_next(pg_add(s,1,i+4,0,1),i+4) :
  count>2147483647 || count>end-i-4 ? pg_fail(s,2) : pg_next(pg_add(s,1,i+4,count,0),i+4+count);
/// Postgres: pg column over (s, input, i, end) returning ints.
fn pg_column(s:ints,input:ints,i:int,end:int)->ints =
  pg_byte(input,i)!=0 ? s : i+19>end ? pg_fail(s,2) :
  let start=ints_get(s,10,0),format=pg_u16(input,i+17) in format>1 ? pg_fail(s,2) :
  let out=pg_add(s,2,start,i-start,0) in
  pg_next(pg_aux(pg_aux(pg_aux(pg_aux(pg_aux(pg_aux(out,4,pg_u32(input,i+1)),5,pg_u16(input,i+5)),
    6,pg_u32(input,i+7)),7,pg_u16(input,i+11)),8,pg_u32(input,i+13)),9,format),i+19);
/// Postgres: pg cstring over (s, input, i) returning ints.
fn pg_cstring(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  pg_next(pg_add(s,ints_get(s,18,0),start,i-start,0),i+1);
/// Postgres: pg error tag over (s, input, i) returning ints.
fn pg_error_tag(s:ints,input:ints,i:int)->ints =
  let tag=pg_byte(input,i) in tag==0 ? pg_phase(s,0,i+1) : ints_set(pg_phase(s,5,i+1),15,tag);
/// Postgres: pg error string over (s, input, i) returning ints.
fn pg_error_string(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  pg_phase(pg_add(s,4,start,i-start,ints_get(s,15,0)),4,i+1);
/// Postgres: pg mechanism over (s, input, i) returning ints.
fn pg_mechanism(s:ints,input:ints,i:int)->ints =
  pg_byte(input,i)!=0 ? s : let start=ints_get(s,10,0) in
  i==start ? (ints_get(s,11,0)==0 ? pg_fail(s,2) : pg_phase(s,0,i+1)) : pg_phase(pg_add(s,6,start,i-start,0),8,i+1);
/// Postgres: pg parameter type over (s, input, i, end) returning ints.
fn pg_parameter_type(s:ints,input:ints,i:int,end:int)->ints =
  i+4>end ? pg_fail(s,2) : pg_next(pg_aux(pg_add(s,7,i,4,0),6,pg_u32(input,i)),i+4);
/// Postgres: pg copy format over (s, input, i, end) returning ints.
fn pg_copy_format(s:ints,input:ints,i:int,end:int)->ints =
  i+2>end ? pg_fail(s,2) : let format=pg_u16(input,i) in
  format>1 ? pg_fail(s,2) : pg_next(pg_aux(pg_add(s,10,i,2,0),9,format),i+2);
/// Postgres: pg decode step over 5 parameters returning ints.
fn pg_decode_step(s:ints,k:int,input:ints,start:int,end:int)->ints =
  pg_status(s)!=1 ? s : let i=start+k,phase=ints_get(s,13,0) in
  i<ints_get(s,10,0) || phase==0 ? s :
  phase==1 ? pg_row_value(s,input,i,end) : phase==2 ? pg_column(s,input,i,end) :
  phase==3 ? pg_cstring(s,input,i) : phase==4 ? pg_error_tag(s,input,i) :
  phase==5 ? pg_error_string(s,input,i) : phase==8 ? pg_mechanism(s,input,i) :
  phase==10 ? pg_parameter_type(s,input,i,end) : phase==11 ? pg_copy_format(s,input,i,end) : pg_fail(s,2);
/// Postgres: pg counted over 4 parameters returning ints.
fn pg_counted(s:ints,input:ints,span:ints,spec:ints)->ints =
  let start=ints_get(span,0,0),end=ints_get(span,1,0),phase=ints_get(spec,0,0),width=ints_get(spec,1,0),kind=ints_get(spec,2,0) in
  end-start<2 ? pg_fail(s,2) : let count=pg_u16(input,start) in
  count*width>end-start-2 ? pg_fail(s,2) : pg_list(s,phase,start+2,count,kind);
/// Postgres: pg auth over (s, input, start, end) returning ints.
fn pg_auth(s:ints,input:ints,start:int,end:int)->ints =
  end-start<4 ? pg_fail(s,2) : let kind=pg_u32(input,start),out=ints_set(s,7,kind) in
  kind==0 || kind==2 || kind==3 || kind==6 || kind==7 || kind==9 ?
    (end-start!=4 ? pg_fail(out,2) : pg_phase(out,0,end)) :
  kind==5 ? (end-start!=8 ? pg_fail(out,2) : pg_phase(pg_add(out,9,start+4,4,0),0,end)) :
  kind==10 ? pg_phase(out,8,start+4) :
  pg_phase(pg_add(kind==8 || kind==11 || kind==12 ? out : ints_set(out,12,1),9,start+4,end-start-4,0),0,end);
/// Postgres: pg backend begin over 5 parameters returning ints.
fn pg_backend_begin(s:ints,input:ints,start:int,end:int,tag:int)->ints =
  tag==68 ? pg_counted(s,input,ints(start,end),ints(1,4,1)) : tag==84 ? pg_counted(s,input,ints(start,end),ints(2,19,2)) :
  tag==83 ? pg_list(s,3,start,2,3) : tag==69 || tag==78 ? pg_phase(s,4,start) :
  tag==67 ? pg_list(s,3,start,1,11) : tag==82 ? pg_auth(s,input,start,end) :
  tag==90 ? (end-start!=1 || (pg_byte(input,start)!=73 && pg_byte(input,start)!=84 && pg_byte(input,start)!=69) ?
    pg_fail(s,2) : pg_phase(ints_set(s,7,pg_byte(input,start)),0,end)) :
  tag==75 ? (end-start<8 || end-start>260 ? pg_fail(s,2) :
    pg_phase(pg_add(ints_set(s,7,pg_u32(input,start)),8,start+4,end-start-4,0),0,end)) :
  tag==65 ? (end-start<6 ? pg_fail(s,2) : pg_list(ints_set(s,7,pg_u32(input,start)),3,start+4,2,5)) :
  tag==116 ? pg_counted(s,input,ints(start,end),ints(10,4,7)) :
  tag==71 || tag==72 || tag==87 ? (end-start<3 || pg_byte(input,start)>1 ? pg_fail(s,2) :
    pg_counted(ints_set(s,7,pg_byte(input,start)),input,start+1,end,11,2,10)) :
  tag==86 ? pg_list(s,1,start,1,1) :
  tag==118 ? (end-start<8 ? pg_fail(s,2) : let count=pg_u32(input,start+4) in
    count>end-start-8 ? pg_fail(s,2) : pg_list(ints_set(s,7,pg_u32(input,start)),3,start+8,count,12)) :
  tag==49 || tag==50 || tag==51 || tag==110 || tag==115 || tag==73 || tag==99 ?
    (end!=start ? pg_fail(s,2) : pg_phase(s,0,end)) :
  pg_phase(tag==100 ? s : ints_set(s,12,1),0,end);
/// Postgres: pg decode finish over (s, end, count) returning ints.
fn pg_decode_finish(s:ints,end:int,count:int)->ints =
  pg_status(s)!=1 ? s : ints_get(s,13,0)!=0 || ints_get(s,10,0)!=end ? pg_fail(s,2) :
  ints_set(ints_set(s,3,count),2,40*ints_get(s,11,0));
/// Postgres: pg decode complete over 5 parameters returning ints.
fn pg_decode_complete(s:ints,input:ints,start:int,count:int,tag:int)->ints =
  let body=start+5,end=start+count in
  let initial=ints_set(ints_set(ints_set(ints_set(s,4,tag),5,count),8,body),9,count-5) in
  let parsed=iterate(pg_decode_step,count-5,pg_backend_begin(initial,input,body,end,tag),input,body,end) in
  pg_decode_finish(parsed,end,count);
/// Postgres: pg decode over (s, input, n, start) returning ints.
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
/// Postgres: pg receive reset over (s) returning ints.
fn pg_receive_reset(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : ints_set(ints_set(pg_init(s),0,0),31,1196642375);
/// Postgres: pg receive length over (s) returning ints.
fn pg_receive_length(s:ints)->ints =
  let count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  count<5 ? s : let size=pg_u32(s,129) in
  size<4 || size>2147483647 ? pg_fail(s,2) : size+1>capacity ? pg_fail(s,3) :
  let checked=ints_set(ints_set(s,4,pg_byte(s,128)),5,size+1) in
  count==size+1 ? ints_set(ints_set(checked,0,1),2,size+1) : checked;
/// Postgres: pg receive step over (s, i, input) returning ints.
fn pg_receive_step(s:ints,i:int,input:ints)->ints =
  pg_status(s)!=0 ? s : let count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  count>=capacity ? pg_fail(s,3) :
  pg_receive_length(ints_set(ints_set(pg_put(s,128+count,pg_byte(input,i)),14,count+1),3,i+1));
/// Postgres: pg receive valid over (s) returning bool.
fn pg_receive_valid(s:ints)->bool =
  let status=pg_status(s),count=ints_get(s,14,0),capacity=4*ints_len(s)-128 in
  status>=0 && status<=4 && ints_get(s,1,0)==128 && count>=0 && count<=capacity &&
  (status>=2 ? ints_get(s,2,0)==0 :
    count<5 ? status==0 && ints_get(s,2,0)==0 && ints_get(s,5,0)==0 :
    let size=pg_u32(s,129) in size>=4 && size<=2147483647 && size+1<=capacity &&
    ints_get(s,4,0)==pg_byte(s,128) && ints_get(s,5,0)==size+1 &&
    (status==0 ? count<size+1 && ints_get(s,2,0)==0 : count==size+1 && ints_get(s,2,0)==count));
/// Postgres: pg receive ready over (s, input, n) returning ints.
fn pg_receive_ready(s:ints,input:ints,n:int)->ints =
  !pg_receive_valid(s) ? pg_fail(pg_receive_reset(s),4) :
  iterate(pg_receive_step,n,ints_set(s,3,0),input);
/// Postgres: pg receive over (s, input, n) returning ints.
fn pg_receive(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<32 ? pg_fail(s,3) : !pg_geometry(s,input,n) ? pg_fail(s,4) :
    pg_receive_ready(ints_get(s,31,0)==1196642375?s:pg_receive_reset(s),input,n);
// === end src/stdlib/postgres.gs ===

// === begin src/stdlib/scram.gs ===
// SCRAM-SHA-256 / SCRAM-SHA-256-PLUS client state machine, RFC 5802/7677.
// Compose sha256.gs, stdlib/pbkdf2.gs and stdlib/wire.gs before this source.
// Prepared UTF-8 usernames and password bytes enter through borrowed regions.
// Nonces and channel-binding bytes come from the caller's connection context.
// State is caller-owned packed LE u32. Header: status, message byte offset,
// message byte count, phase. Phases: 1 first, 2 proof, 3 authenticated, 4 failed.
// Status: 1 success, 2 malformed/geometry, 3 capacity, 4 wrong phase,
// 5 nonce mismatch, 6 iteration budget, 7 server error, 8 bad server signature.
// Scratch: 0..223 SHA/PBKDF2, 224..231 salted password, 232..239 verifier,
// 240..255 keys/proof, 256..271 session metadata, 272..287 label/decoder.
// Session messages start at byte 1152. No password survives continue().
/// Postgres: scram header over zero arguments returning int.
fn scram_header()->int ensures result==288;
/// Postgres: scram magic over zero arguments returning int.
fn scram_magic()->int ensures result==1196643139;
/// Postgres: scram status over (s) returning int.
fn scram_status(s:ints)->int=ints_get(s,0,3);
/// Postgres: scram fail over (s, code) returning ints.
fn scram_fail(s:ints,code:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,code),3,4);
/// Postgres: scram geometry over (input, n) returning bool.
fn scram_geometry(input:ints,n:int)->bool=n>=0&&n<=4294967295&&n<=4*ints_len(input);
/// Postgres: scram window over (input, base, n) returning bool.
fn scram_window(input:ints,base:int,n:int)->bool =
  base>=0&&base<=4294967295&&scram_geometry(input,n)&&base<=4*ints_len(input)-n&&base<=4294967295-n;
/// Postgres: scram out over (s, start) returning ints.
fn scram_out(s:ints,start:int)->ints=ints_set(ints_set(ints_set(s,0,1),1,start),2,0);
/// Postgres: scram push over (s, c) returning ints.
fn scram_push(s:ints,c:int)->ints =
  scram_status(s)!=1?s:
  let at=ints_get(s,1,0)+ints_get(s,2,0) in
  at<0||at>=4*ints_len(s)?scram_fail(s,3):ints_set(wire_put(s,at,c),2,ints_get(s,2,0)+1);
/// Postgres: scram input step over (s, i, input, start) returning ints.
fn scram_input_step(s:ints,i:int,input:ints,start:int)->ints=scram_push(s,wire_byte(input,start+i));
/// Postgres: scram self step over (s, i, start) returning ints.
fn scram_self_step(s:ints,i:int,start:int)->ints=scram_push(s,wire_byte(s,start+i));
/// Postgres: scram copy step over (s, i, input, dst) returning ints.
fn scram_copy_step(s:ints,i:int,input:ints,dst:int)->ints=wire_put(s,dst+i,wire_byte(input,i));
/// Postgres: scram nonce step over (ok, i, input, start) returning int.
fn scram_nonce_step(ok:int,i:int,input:ints,start:int)->int =
  let c=wire_byte(input,start+i) in ok==1&&c>=33&&c<=126&&c!=44?1:0;
// Compact validation-only UTF-8 automaton, including overlong, surrogate
// and >U+10FFFF exclusions. Unlike decoding, it needs no output allocation.
/// Postgres: scram utf8 step over (state, i, input, base) returning int.
fn scram_utf8_step(state:int,i:int,input:ints,base:int)->int =
  let c=wire_byte(input,base+i),pending=u32_and(state,3),lo=u32_and(u32_shr(state,2),255),hi=u32_shr(state,10) in
  state<0?-1:state!=0?(c<lo||c>hi?-1:pending==1?0:pending-1+512+195584):
  c>=1&&c<=127?0:c>=194&&c<=223?1+512+195584:
  c>=224&&c<=239?2+4*(c==224?160:128)+1024*(c==237?159:191):
  c>=240&&c<=244?3+4*(c==240?144:128)+1024*(c==244?143:191):-1;
/// Postgres: scram utf8 range over (input, base, n) returning bool.
fn scram_utf8_range(input:ints,base:int,n:int)->bool=iterate(scram_utf8_step,n,0,input,base)==0;
/// Postgres: scram utf8 over (input, n) returning bool.
fn scram_utf8(input:ints,n:int)->bool=scram_utf8_range(input,0,n);
/// Postgres: scram escape count over (n, i, input) returning int.
fn scram_escape_count(n:int,i:int,input:ints)->int =
  let c=wire_byte(input,i) in n+(c==44||c==61?3:1);
/// Postgres: scram escape step over (s, i, input) returning ints.
fn scram_escape_step(s:ints,i:int,input:ints)->ints =
  let c=wire_byte(input,i) in c==44?scram_push(scram_push(scram_push(s,61),50),67):
  c==61?scram_push(scram_push(scram_push(s,61),51),68):scram_push(s,c);
/// Postgres: scram type step over (ok, i, input) returning int.
fn scram_type_step(ok:int,i:int,input:ints)->int =
  let c=wire_byte(input,i) in ok==1&&(wire_alnum(c)||c==45||c==46)?1:0;
/// Postgres: scram begin ready over 6 parameters returning ints.
fn scram_begin_ready(s:ints,user:ints,nonce:ints,channelType:ints,channel:ints,meta:ints)->ints =
  let userBytes=ints_get(meta,0,0),nonceBytes=ints_get(meta,1,0),typeBytes=ints_get(meta,2,0),
    channelBytes=ints_get(meta,3,0),flag=ints_get(meta,4,0),escaped=ints_get(meta,5,0) in
  let gs2=flag==2?typeBytes+4:3,first=5+escaped+nonceBytes,total=gs2+first,
    channelAt=1152+4*sha256_packed_words(total),end=sha256_packed_words(channelAt+channelBytes) in
  total>4294966143||channelAt+channelBytes>4294967295||end>ints_len(s)?scram_fail(s,3):
  let clean=scram_out(iterate(sha256_zero_word,ints_len(s),s,0),1152),
    header=flag==2?scram_push(scram_push(iterate(scram_input_step,typeBytes,
      scram_push(scram_push(clean,112),61),channelType,0),44),44):scram_push(scram_push(scram_push(clean,flag==0?110:121),44),44),
    named=iterate(scram_escape_step,userBytes,scram_push(scram_push(header,110),61),user),
    firstMessage=iterate(scram_input_step,nonceBytes,scram_push(scram_push(scram_push(named,44),114),61),nonce,0),
    bound=iterate(scram_copy_step,channelBytes,firstMessage,channel,channelAt) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(bound,
    3,1),256,scram_magic()),257,1),258,gs2),259,first),260,5+escaped),261,nonceBytes),262,channelAt),263,channelBytes),264,end);
/// Postgres: scram begin over 6 parameters returning ints.
fn scram_begin(s:ints,user:ints,nonce:ints,channelType:ints,channel:ints,meta:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let userBytes=ints_get(meta,0,0),nonceBytes=ints_get(meta,1,0),typeBytes=ints_get(meta,2,0),
      channelBytes=ints_get(meta,3,0),flag=ints_get(meta,4,0) in
    ints_len(s)<288?scram_fail(s,3):
    !scram_geometry(user,userBytes)||!scram_geometry(nonce,nonceBytes)||!scram_geometry(channelType,typeBytes)||
    !scram_geometry(channel,channelBytes)||nonceBytes==0||flag<0||flag>2||
    (flag!=2&&(typeBytes!=0||channelBytes!=0))||(flag==2&&(typeBytes==0||channelBytes==0))?scram_fail(s,2):
    !scram_utf8(user,userBytes)||iterate(scram_nonce_step,nonceBytes,1,nonce,0)!=1||
    iterate(scram_type_step,typeBytes,1,channelType)!=1?scram_fail(s,2):
    scram_begin_ready(s,user,nonce,channelType,channel,
      ints(userBytes,nonceBytes,typeBytes,channelBytes,flag,iterate(scram_escape_count,userBytes,0,user)));

// Attribute grammar is ordered for r/s/i and v-or-e; unknown optional
// extensions retain their exact bytes in the authenticated transcript.
// Two bitsets track every ASCII letter, so duplicate unknown attributes
// cannot hide ambiguous protocol fields either.
/// Postgres: scram alpha over (c) returning bool.
fn scram_alpha(c:int)->bool=(c>=65&&c<=90)||(c>=97&&c<=122);
/// Postgres: scram attribute over (s, end, kind) returning ints.
fn scram_attribute(s:ints,end:int,kind:int)->ints =
  let key=ints_get(s,5,0),start=ints_get(s,6,0),count=ints_get(s,7,0),n=end-start,
    index=key<=90?key-65:key-71,slot=index<32?8:9,mask=u32_shl(1,u32_and(index,31)),
    seen=ints_get(s,slot,0) in
  key==109||n<0||(n==0&&!(kind==0&&count==1&&key==115))||u32_and(seen,mask)!=0||
    (kind==0&&((count==0&&key!=114)||(count==1&&key!=115)||(count==2&&key!=105)))||
    (kind==1&&((count==0&&key!=118&&key!=101)||(count>0&&(key==118||key==101))))?scram_fail(s,2):
  let marked=ints_set(ints_set(s,slot,u32_or(seen,mask)),7,count+1) in
  kind==1&&count==0?ints_set(ints_set(ints_set(marked,10,start),11,n),12,key):
  kind==0&&count<3?ints_set(ints_set(marked,10+2*count,start),11+2*count,n):marked;
/// Postgres: scram parse step over 5 parameters returning ints.
fn scram_parse_step(s:ints,i:int,input:ints,kind:int,base:int)->ints =
  scram_status(s)!=1?s:
  let at=base+i,c=wire_byte(input,at),phase=ints_get(s,4,0) in
  phase==0?(scram_alpha(c)?ints_set(ints_set(s,4,1),5,c):scram_fail(s,2)):
  phase==1?(c==61?ints_set(ints_set(s,4,2),6,at+1):scram_fail(s,2)):
  c==44?ints_set(scram_attribute(s,at,kind),4,0):c==0?scram_fail(s,2):s;
/// Postgres: scram parse count over (s, kind) returning ints.
fn scram_parse_count(s:ints,kind:int)->ints =
  scram_status(s)!=1?s:ints_get(s,7,0)<(kind==0?3:1)?scram_fail(s,2):s;
/// Postgres: scram parse end over (s, n, kind) returning ints.
fn scram_parse_end(s:ints,n:int,kind:int)->ints =
  scram_status(s)!=1?s:ints_get(s,4,0)!=2?scram_fail(s,2):
  scram_parse_count(scram_attribute(s,n,kind),kind);
/// Postgres: scram parse range over 5 parameters returning ints.
fn scram_parse_range(s:ints,input:ints,base:int,n:int,kind:int)->ints =
  scram_parse_end(iterate(scram_parse_step,n,ints_set(iterate(sha256_zero_word,16,s,0),0,1),input,kind,base),base+n,kind);
/// Postgres: scram parse over (s, input, n, kind) returning ints.
fn scram_parse(s:ints,input:ints,n:int,kind:int)->ints = scram_parse_range(s,input,0,n,kind);
/// Postgres: scram decimal step over (v, i, input, start) returning int.
fn scram_decimal_step(v:int,i:int,input:ints,start:int)->int =
  let c=wire_byte(input,start+i) in
  v<0||c<48||c>57||(i==0&&c==48)||v>429496729||(v==429496729&&c>53)?-1:u32_add(u32_mul(v,10),c-48);
/// Postgres: scram prefix step over 5 parameters returning int.
fn scram_prefix_step(v:int,i:int,s:ints,input:ints,meta:ints)->int =
  u32_or(v,u32_xor(wire_byte(s,ints_get(meta,0,0)+i),wire_byte(input,ints_get(meta,1,0)+i)));
/// Postgres: scram initial state over (s) returning bool.
fn scram_initial_state(s:ints)->bool =
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),offset=ints_get(s,260,0),nonce=ints_get(s,261,0),
    channel=ints_get(s,262,0),bound=ints_get(s,263,0),end=ints_get(s,264,0) in
  ints_len(s)>=288&&ints_get(s,256,0)==scram_magic()&&ints_get(s,257,0)==1&&
  gs2>=3&&first>=5&&offset>=5&&nonce>0&&offset+nonce==first&&bound>=0&&
  gs2+first<=4294966143&&channel==1152+4*sha256_packed_words(gs2+first)&&
  channel+bound<=4294967295&&end==sha256_packed_words(channel+bound)&&end<=ints_len(s);

// Windowed base64 projection uses the canonical wire alphabet. Complete
// quanta, final padding and unused bits are checked before using salt or
// verifier bytes. Output goes to the requested disjoint state window.
/// Postgres: scram decode quad over 4 parameters returning ints.
fn scram_decode_quad(s:ints,i:int,input:ints,meta:ints)->ints =
  scram_status(s)!=1?s:
  let start=ints_get(meta,0,0),n=ints_get(meta,1,0),dst=ints_get(meta,2,0) in
  let at=start+4*i,a=wire_b64_value(wire_byte(input,at),0),b=wire_b64_value(wire_byte(input,at+1),0),
    c=wire_byte(input,at+2),d=wire_byte(input,at+3),cv=wire_b64_value(c,0),dv=wire_b64_value(d,0),last=4*i+4==n,
    count=c==61&&d==61?1:d==61?2:3 in
  a<0||b<0||(count==1&&(!last||u32_and(b,15)!=0))||
    (count==2&&(cv<0||!last||u32_and(cv,3)!=0))||(count==3&&(cv<0||dv<0))?scram_fail(s,2):
  let one=wire_put(s,dst+3*i,4*a+u32_shr(b,4)),
    two=count<2?one:wire_put(one,dst+3*i+1,16*u32_and(b,15)+u32_shr(cv,2)),
    three=count<3?two:wire_put(two,dst+3*i+2,64*u32_and(cv,3)+dv) in
  ints_set(three,2,3*i+count);
/// Postgres: scram decode over 5 parameters returning ints.
fn scram_decode(s:ints,input:ints,start:int,n:int,dst:int)->ints =
  u32_and(n,3)!=0||start<0||n<0||start+n>4*ints_len(input)?scram_fail(s,2):
  dst<0||dst+3*u32_shr(n,2)>4*ints_len(s)?scram_fail(s,3):
  iterate(scram_decode_quad,u32_shr(n,2),ints_set(s,2,0),input,ints(start,n,dst));
/// Postgres: scram b64 len over (n) returning int.
fn scram_b64_len(n:int)->int =
  let q=u32_shr(u32_mul_hi(n,2863311531),1) in 4*(q+(n==3*q?0:1));
/// Postgres: scram b64 take over (s, c) returning ints.
fn scram_b64_take(s:ints,c:int)->ints =
  let p=ints_get(s,4,0),a=256*ints_get(s,5,0)+c in
  p<2?ints_set(ints_set(s,4,p+1),5,a):
  ints_set(ints_set(scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,18),0)),
    wire_b64_char(u32_and(u32_shr(a,12),63),0)),wire_b64_char(u32_and(u32_shr(a,6),63),0)),wire_b64_char(u32_and(a,63),0)),4,0),5,0);
/// Postgres: scram b64 finish over (s) returning ints.
fn scram_b64_finish(s:ints)->ints =
  let p=ints_get(s,4,0),a=ints_get(s,5,0) in p==0?s:p==1?
    scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,2),0)),wire_b64_char(u32_shl(u32_and(a,3),4),0)),61),61):
    scram_push(scram_push(scram_push(scram_push(s,wire_b64_char(u32_shr(a,10),0)),wire_b64_char(u32_and(u32_shr(a,4),63),0)),
      wire_b64_char(u32_shl(u32_and(a,15),2),0)),61);
/// Postgres: scram binding step over (s, i, gs2, channel) returning ints.
fn scram_binding_step(s:ints,i:int,gs2:int,channel:int)->ints =
  scram_b64_take(s,wire_byte(s,i<gs2?1152+i:channel+i-gs2));
/// Postgres: scram b64 self step over (s, i, src) returning ints.
fn scram_b64_self_step(s:ints,i:int,src:int)->ints=scram_b64_take(s,wire_byte(s,src+i));
/// Postgres: scram auth over 3 parameters returning ints.
fn scram_auth(s:ints,input:ints,meta:ints)->ints =
  let base=ints_get(meta,0,0),n=ints_get(meta,1,0),nonceAt=ints_get(meta,2,0),nonceBytes=ints_get(meta,3,0),
    auth=ints_get(meta,4,0),gs2=ints_get(meta,5,0),first=ints_get(meta,6,0),channel=ints_get(meta,7,0),bound=ints_get(meta,8,0) in
  let firstPart=iterate(scram_self_step,first,scram_out(s,4*auth),1152+gs2),
    serverPart=iterate(scram_input_step,n,scram_push(firstPart,44),input,base),
    beforeBinding=ints_set(ints_set(scram_push(scram_push(scram_push(serverPart,44),99),61),4,0),5,0),
    binding=scram_b64_finish(iterate(scram_binding_step,gs2+bound,beforeBinding,gs2,channel)) in
  iterate(scram_input_step,nonceBytes,scram_push(scram_push(scram_push(binding,44),114),61),input,nonceAt);
/// Postgres: scram label step over (s, i, server) returning ints.
fn scram_label_step(s:ints,i:int,server:bool)->ints =
  wire_put(s,1088+i,server?ints_get(ints(83,101,114,118,101,114,32,75,101,121),i,0):
    ints_get(ints(67,108,105,101,110,116,32,75,101,121),i,0));
/// Postgres: scram proof word over (s, i) returning ints.
fn scram_proof_word(s:ints,i:int)->ints=ints_set(s,240+i,u32_xor(sha256_get(s,240+i),sha256_bswap(sha256_get(s,i))));
/// Postgres: scram keys over (s, auth, n) returning ints.
fn scram_keys(s:ints,auth:int,n:int)->ints =
  let client=iterate(sha256_digest_word,8,sha256_hmac_range(
      sha256_load_key(iterate(scram_label_step,10,s,false),224,32),272,10),240),
    stored=iterate(sha256_digest_word,8,sha256_hash_range(client,240,32),248),
    server=iterate(sha256_digest_word,8,sha256_hmac_range(
      sha256_load_key(iterate(scram_label_step,10,stored,true),224,32),272,10),224),
    signed=iterate(sha256_digest_word,8,sha256_hmac_range(sha256_load_key(server,224,32),auth,n),232),
    signature=sha256_hmac_range(sha256_load_key(signed,248,32),auth,n) in
  iterate(scram_proof_word,8,signature);
/// Postgres: scram scrub word over (s, i, start, n) returning ints.
fn scram_scrub_word(s:ints,i:int,start:int,n:int)->ints =
  i>=232&&i<240?s:
  let mask=u32_xor(sha256_le_mask(start+n-4*i),sha256_le_mask(start-4*i)) in
  ints_set(s,i,u32_and(sha256_get(s,i),mask));
/// Postgres: scram publish over (s, start, n) returning ints.
fn scram_publish(s:ints,start:int,n:int)->ints =
  let clean=iterate(scram_scrub_word,ints_len(s),s,start,n) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(clean,0,1),1,start),2,n),3,2),256,scram_magic()),257,2);
/// Postgres: scram message publish over (s, start, n) returning ints.
fn scram_message_publish(s:ints,start:int,n:int)->ints =
  scram_status(s)!=1?s:scram_publish(s,start,n);
/// Postgres: scram continue decoded over 4 parameters returning ints.
fn scram_continue_decoded(s:ints,password:ints,input:ints,meta:ints)->ints =
  scram_status(s)!=1?s:
  let passwordBytes=ints_get(meta,0,0),base=ints_get(meta,1,0),n=ints_get(meta,2,0),iterations=ints_get(meta,3,0) in
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),channel=ints_get(s,262,0),bound=ints_get(s,263,0),
    nonceAt=ints_get(s,10,0),nonceBytes=ints_get(s,11,0),saltEncoded=ints_get(s,13,0),saltBytes=ints_get(s,2,0),
    key=ints_get(s,264,0),salt=key+sha256_packed_words(passwordBytes),
    auth=salt+sha256_packed_words(3*u32_shr(saltEncoded,2))+1,
    finalBytes=5+scram_b64_len(gs2+bound)+nonceBytes,authBytes=first+n+2+finalBytes,
    finalStart=4*auth+first+n+2,
    copied=iterate(pbkdf2_copy_input,sha256_packed_words(passwordBytes),s,password,key,passwordBytes),
    transcript=scram_auth(copied,input,ints(base,n,nonceAt,nonceBytes,auth,gs2,first,channel,bound)),
    salted=pbkdf2_compute(pbkdf2_stage_meta(transcript,salt,saltBytes,iterations,32),key,passwordBytes),
    proof=scram_keys(salted,auth,authBytes),
    tail=ints_set(ints_set(ints_set(scram_out(proof,finalStart),2,finalBytes),4,0),5,0),
    tagged=scram_push(scram_push(scram_push(tail,44),112),61) in
  scram_message_publish(scram_b64_finish(iterate(scram_b64_self_step,32,tagged,960)),finalStart,finalBytes+47);
/// Postgres: scram continue ready over 4 parameters returning ints.
fn scram_continue_ready(s:ints,password:ints,input:ints,meta:ints)->ints =
  let passwordBytes=ints_get(meta,0,0),base=ints_get(meta,1,0),n=ints_get(meta,2,0) in
  let gs2=ints_get(s,258,0),first=ints_get(s,259,0),bound=ints_get(s,263,0),
    nonceBytes=ints_get(s,11,0),saltAt=ints_get(s,12,0),saltEncoded=ints_get(s,13,0),
    key=ints_get(s,264,0),salt=key+sha256_packed_words(passwordBytes),
    auth=salt+sha256_packed_words(3*u32_shr(saltEncoded,2))+1,
    authBytes=first+n+7+scram_b64_len(gs2+bound)+nonceBytes,end=auth+sha256_packed_words(authBytes+47) in
  gs2+bound>4294967295||authBytes>4294967231||4*end>4294967295||end>ints_len(s)?scram_fail(s,3):
  scram_continue_decoded(scram_decode(s,input,saltAt,saltEncoded,4*salt),password,input,meta);
/// Postgres: scram continue parsed over 4 parameters returning ints.
fn scram_continue_parsed(s:ints,password:ints,input:ints,meta:ints)->ints =
  scram_status(s)!=1?s:
  let passwordBytes=ints_get(meta,0,0),base=ints_get(meta,1,0),n=ints_get(meta,2,0),maxIterations=ints_get(meta,3,0) in
  let nonceAt=ints_get(s,10,0),nonceBytes=ints_get(s,11,0),own=ints_get(s,261,0),
    start=1152+ints_get(s,258,0)+ints_get(s,260,0),
    iterations=iterate(scram_decimal_step,ints_get(s,15,0),0,input,ints_get(s,14,0)) in
  iterations<1?scram_fail(s,2):iterations>maxIterations?scram_fail(s,6):
  nonceBytes<=own||iterate(scram_nonce_step,nonceBytes,1,input,nonceAt)!=1||
    iterate(scram_prefix_step,own,0,s,input,ints(start,nonceAt))!=0?scram_fail(s,5):
  scram_continue_ready(s,password,input,ints(passwordBytes,base,n,iterations));
/// Postgres: scram continue range over 4 parameters returning ints.
fn scram_continue_range(s:ints,password:ints,input:ints,meta:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = let passwordBytes=ints_get(meta,0,0),base=ints_get(meta,1,0),n=ints_get(meta,2,0),maxIterations=ints_get(meta,3,0) in
    !scram_initial_state(s)?scram_fail(s,4):
    !scram_geometry(password,passwordBytes)||!scram_window(input,base,n)||maxIterations<1||maxIterations>4294967295||
    !scram_utf8_range(input,base,n)?scram_fail(s,2):
    scram_continue_parsed(scram_parse_range(s,input,base,n,0),password,input,meta);
/// Postgres: scram continue over 6 parameters returning ints.
fn scram_continue(s:ints,password:ints,passwordBytes:int,input:ints,n:int,maxIterations:int)->ints
  ensures ints_len(result)==ints_len(s)
  = scram_continue_range(s,password,input,ints(passwordBytes,0,n,maxIterations));
/// Postgres: scram equal word over (diff, i, s) returning int.
fn scram_equal_word(diff:int,i:int,s:ints)->int =
  u32_or(diff,u32_xor(sha256_get(s,232+i),sha256_get(s,272+i)));
/// Postgres: scram authenticated over (s) returning ints.
fn scram_authenticated(s:ints)->ints =
  ints_set(ints_set(iterate(sha256_zero_word,ints_len(s),s,0),0,1),3,3);
/// Postgres: scram finish decoded over (s) returning ints.
fn scram_finish_decoded(s:ints)->ints =
  scram_status(s)!=1?s:ints_get(s,2,0)!=32?scram_fail(s,2):
  iterate(scram_equal_word,8,0,s)!=0?scram_fail(s,8):scram_authenticated(s);
/// Postgres: scram finish parsed over (s, input) returning ints.
fn scram_finish_parsed(s:ints,input:ints)->ints =
  scram_status(s)!=1?s:ints_get(s,12,0)==101?scram_fail(s,7):
  ints_get(s,11,0)!=44?scram_fail(s,2):
  scram_finish_decoded(scram_decode(s,input,ints_get(s,10,0),44,1088));
/// Postgres: scram finish range over (s, input, base, n) returning ints.
fn scram_finish_range(s:ints,input:ints,base:int,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<288||ints_get(s,256,0)!=scram_magic()||ints_get(s,257,0)!=2?scram_fail(s,4):
    !scram_window(input,base,n)||!scram_utf8_range(input,base,n)?scram_fail(s,2):
    scram_finish_parsed(scram_parse_range(s,input,base,n,1),input);
/// Postgres: scram finish over (s, input, n) returning ints.
fn scram_finish(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = scram_finish_range(s,input,0,n);
// === end src/stdlib/scram.gs ===

