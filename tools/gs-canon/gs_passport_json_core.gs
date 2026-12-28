import "std/slice.gs"
import "tools/gs-canon/gs_direct_registry_core.gs"

// Shared bounded top-level passport JSONL identity parser. Caller owns zeroed arena.
// Snapshot mode preserves exact original identity ABI; integrity mode additionally captures
// description/context and explicit parts, without treating unknown metadata as identity.
/// Fixed reviewed metadata/control literals.
fn ss_lit(st:int,k:int)->int=st+14101000+k*128;
/// Materialize exact top-level keys, supported schema and domain tokens.
effect(mmap) fn ss_literals(st:int)->int=(buf_set_u64(ss_lit(st,0),0,25705)+
  buf_set_u64(ss_lit(st,0),120,2)+
  buf_set_u64(ss_lit(st,1),0,1752457584)+
  buf_set_u64(ss_lit(st,1),120,4)+
  buf_set_u64(ss_lit(st,2),0,7088495816300916595)+
  buf_set_u64(ss_lit(st,2),8,1936028793)+
  buf_set_u64(ss_lit(st,2),120,12)+
  buf_set_u64(ss_lit(st,3),0,8313474914945691507)+
  buf_set_u64(ss_lit(st,3),8,232820728168)+
  buf_set_u64(ss_lit(st,3),120,13)+
  buf_set_u64(ss_lit(st,4),0,107122480669555)+
  buf_set_u64(ss_lit(st,4),120,6)+
  buf_set_u64(ss_lit(st,5),0,7307775882661032807)+
  buf_set_u64(ss_lit(st,5),8,8102947016900703331)+
  buf_set_u64(ss_lit(st,5),16,54383672062575)+
  buf_set_u64(ss_lit(st,5),120,22)+
  buf_set_u64(ss_lit(st,6),0,7307775882661098343)+
  buf_set_u64(ss_lit(st,6),8,212436218979)+
  buf_set_u64(ss_lit(st,6),120,13)+
  buf_set_u64(ss_lit(st,7),0,1702195828)+
  buf_set_u64(ss_lit(st,7),120,4)+
  buf_set_u64(ss_lit(st,8),0,435728179558)+
  buf_set_u64(ss_lit(st,8),120,5)+
  buf_set_u64(ss_lit(st,9),0,1819047278)+
  buf_set_u64(ss_lit(st,9),120,4)+
  buf_set_u64(ss_lit(st,10),0,8247621641701453921)+
  buf_set_u64(ss_lit(st,10),8,3347132401563676005)+
  buf_set_u64(ss_lit(st,10),16,8319383698888684144)+
  buf_set_u64(ss_lit(st,10),24,119221572037166)+
  buf_set_u64(ss_lit(st,10),120,30)+
  buf_set_u64(ss_lit(st,11),0,7738140083767699811)+
  buf_set_u64(ss_lit(st,11),8,508743134835)+
  buf_set_u64(ss_lit(st,11),120,13)+
  buf_set_u64(ss_lit(st,12),0,47)+
  buf_set_u64(ss_lit(st,12),120,1)+
  buf_set_u64(ss_lit(st,13),0,30227109702217005)+
  buf_set_u64(ss_lit(st,13),120,7)+
  buf_set_u64(ss_lit(st,14),0,8317990660740230445)+
  buf_set_u64(ss_lit(st,14),8,101)+
  buf_set_u64(ss_lit(st,14),120,9)+
  buf_set_u64(ss_lit(st,15),0,8747795266263199021)+
  buf_set_u64(ss_lit(st,15),8,2036689709)+
  buf_set_u64(ss_lit(st,15),120,12)+
  buf_set_u64(ss_lit(st,16),0,6436593026585285447)+
  buf_set_u64(ss_lit(st,16),8,6003370107946877774)+
  buf_set_u64(ss_lit(st,16),16,2868996803415880)+
  buf_set_u64(ss_lit(st,16),120,23)+
  buf_set_u64(ss_lit(st,17),0,8390322045806929252)+
  buf_set_u64(ss_lit(st,17),8,7237481)+
  buf_set_u64(ss_lit(st,17),120,11)+
  buf_set_u64(ss_lit(st,18),0,32783474438860643)+
  buf_set_u64(ss_lit(st,18),120,7)+
  buf_set_u64(ss_lit(st,19),0,495874892144)+
  buf_set_u64(ss_lit(st,19),120,5))&0;
/// Exact fixed literal comparison.
effect(mmap) fn ss_is(st:int,k:int,p:int,n:int)->int=let q=ss_lit(st,k) in drc_eq(p,n,q,buf_u64(q,120));
/// Canonical repository-relative source path, no escape or symlink.
effect(mmap) fn ss_path(p:int,n:int)->int=n>0&&n<=511&&buf_byte(p,0)!=47&&iterate(drc_path_step,n+1,0,p,n)>=0?1:0;
/// Reconcile-only canonical path token, preserving legacy relative length and directory suffix.
effect(mmap) fn pj_reconcile_path(p:int,n:int)->int=
  n<=0||n>=1020||buf_byte(p,0)==47?0:
  let k=buf_byte(p,n-1)==47?n-1:n in k>0&&iterate(drc_path_step,k+1,0,p,k)>=0?1:0;
/// Decimal integer overflow-safe accumulation.
effect(mmap) fn ss_int_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>922337203685477580||(a==922337203685477580&&c>55)?0-1:a*10+c-48;
/// Exact canonical nonnegative i64 decimal identity field.
effect(mmap) fn ss_int(p:int,n:int)->int=n<=0||n>19||(n>1&&buf_byte(p,0)==48)?0-1:iterate(ss_int_step,n,0,p);
/// JSON row parser state (reset completely for each record).
effect(mmap) fn sj_g(st:int,k:int)->int=buf_u64(st+14110000,k*8);
/// Store parser state.
effect(mmap) fn sj_s(st:int,k:int,v:int)->int=buf_set_u64(st+14110000,k*8,v);
/// Bounded JSON container stack: kind, phase, unique object serial, current key.
fn sj_frame(st:int,depth:int)->int=st+14111000+(depth-1)*32;
/// Bounded raw canonical object key table, separate object serial for each frame.
fn sj_key(st:int,i:int)->int=st+14113000+i*24;
/// ASCII hexadecimal digit used in JSON unicode escape syntax.
fn sj_hex(c:int)->int=(c>=48&&c<=57)||(c>=65&&c<=70)||(c>=97&&c<=102)?1:0;
/// Strict JSON string lexical state: valid escapes and shortest-form raw UTF8.
effect(mmap) fn sj_str_step(a:int,i:int,p:int,base:int)->int=
  a>=0||a==0-99?a:let c=buf_byte(p,base+i) in
  a==0-1?
    (c==34?base+i+1:c==92?0-2:c<32?0-99:c<128?0-1:
     c>=194&&c<=223?0-20:c==224?0-21:c>=225&&c<=236||c>=238&&c<=239?0-22:c==237?0-23:
     c==240?0-24:c>=241&&c<=243?0-25:c==244?0-26:0-99):
  a==0-2?(c==34||c==92||c==47||c==98||c==102||c==110||c==114||c==116?0-1:c==117?0-3:0-99):
  a>=0-6&&a<=0-3?sj_hex(c)!=1?0-99:a==0-6?0-1:a-1:
  a==0-20?c>=128&&c<=191?0-1:0-99:
  a==0-21?c>=160&&c<=191?0-20:0-99:
  a==0-22?c>=128&&c<=191?0-20:0-99:
  a==0-23?c>=128&&c<=159?0-20:0-99:
  a==0-24?c>=144&&c<=191?0-22:0-99:
  a==0-25?c>=128&&c<=191?0-22:0-99:
  a==0-26?c>=128&&c<=143?0-22:0-99:0-99;
/// Return exact end of a quoted JSON token; malformed/unfinished is negative.
effect(mmap) fn sj_string(p:int,pos:int,n:int)->int=
  pos>=n||buf_byte(p,pos)!=34?0-1:let a=iterate(sj_str_step,n-pos-1,0-1,p,pos+1) in a>=0?a:0-1;
/// Reject escaped object keys and identity tokens rather than infer decoded aliases.
effect(mmap) fn sj_plain_step(ok:int,i:int,p:int)->int=ok==1&&buf_byte(p,i)!=92?1:0;
/// Exact unescaped token bytes, validated by string scanner.
effect(mmap) fn sj_plain(p:int,n:int)->int=n>=0?iterate(sj_plain_step,n,1,p):0;
/// JSON token delimiter detection.
fn sj_delim(c:int)->int=c==32||c==9||c==44||c==93||c==125?1:0;
/// RFC JSON number lexical states, including exponent and fraction.
effect(mmap) fn sj_num_step(a:int,i:int,p:int,base:int,n:int)->int=
  a>=0||a==0-99?a:let j=base+i in let c=j==n?32:buf_byte(p,j) in
  sj_delim(c)==1?((a==0-3||a==0-4||a==0-6||a==0-9)?j:0-99):
  let d=c>=48&&c<=57?1:0 in let e=c==101||c==69?1:0 in
  a==0-1?(c==45?0-2:c==48?0-3:c>=49&&c<=57?0-4:0-99):
  a==0-2?(c==48?0-3:c>=49&&c<=57?0-4:0-99):
  a==0-3?(c==46?0-5:e==1?0-7:0-99):
  a==0-4?(d==1?0-4:c==46?0-5:e==1?0-7:0-99):
  a==0-5?(d==1?0-6:0-99):
  a==0-6?(d==1?0-6:e==1?0-7:0-99):
  a==0-7?(c==43||c==45?0-8:d==1?0-9:0-99):
  a==0-8?(d==1?0-9:0-99):
  a==0-9?(d==1?0-9:0-99):0-99;
/// Parse exactly one bounded number token.
effect(mmap) fn sj_number(p:int,pos:int,n:int)->int=let a=iterate(sj_num_step,n-pos+1,0-1,p,pos,n) in a>pos?a:0-1;
/// Push bounded array or object, isolated object serial for duplicate-key checks.
effect(mmap) fn sj_push(st:int,kind:int)->int=
  let d=sj_g(st,0)+1 in d>32?0:
  let r=sj_frame(st,d) in let serial=sj_g(st,2)+1 in
  1+((buf_set_u64(r,0,kind)+buf_set_u64(r,8,0)+buf_set_u64(r,16,serial)+buf_set_u64(r,24,0)+sj_s(st,0,d)+sj_s(st,2,serial))&0);
/// Pop a complete container; root closure is explicit.
effect(mmap) fn sj_pop(st:int)->int=
  let d=sj_g(st,0)-1 in d<0?0:1+((sj_s(st,0,d)+(d==0?sj_s(st,1,2):0))&0);
/// Reject exact duplicate raw canonical key in the same JSON object.
effect(mmap) fn sj_dup(a:int,i:int,st:int,p:int,n:int,serial:int)->int=
  a==1?1:let r=sj_key(st,i) in buf_u64(r,16)==serial&&drc_eq(p,n,buf_u64(r,0),buf_u64(r,8))==1?1:0;
/// Map only reviewed exact top-level identity field names.
effect(mmap) fn sj_code(a:int,i:int,st:int,p:int,n:int)->int=
  a>0?a:ss_is(st,i<5?i:17+i-5,p,n)==1?i+1:0;
/// Parse key token, distinguish top-level identity vs opaque nested metadata.
effect(mmap) fn sj_object_key(st:int,p:int,pos:int,n:int)->int=
  let end=sj_string(p,pos,n) in end<0?0-1:
  let kp=p+pos+1 in let kn=end-pos-2 in let d=sj_g(st,0) in let r=sj_frame(st,d) in
  let ix=sj_g(st,3) in let serial=buf_u64(r,16) in
  kn>4096||sj_plain(kp,kn)!=1||ix>=512||iterate(sj_dup,ix,0,st,kp,kn,serial)==1?0-1:
  let k=sj_key(st,ix) in let code=d==1?(sj_g(st,31)==2?(ss_is(st,1,kp,kn)==1?2:0):iterate(sj_code,sj_g(st,31)==1?8:5,0,st,kp,kn)):0 in
  end+((buf_set_u64(k,0,kp)+buf_set_u64(k,8,kn)+buf_set_u64(k,16,serial)+sj_s(st,3,ix+1)+buf_set_u64(r,8,2)+buf_set_u64(r,24,code))&0);
/// Bounded explicit parts path table for integrity mode only.
fn sj_part(st:int,i:int)->int=st+14126000+i*16;
/// Reject duplicate explicit source part role.
effect(mmap) fn sj_part_dup(a:int,i:int,st:int,p:int,n:int)->int=
  a==1?1:let r=sj_part(st,i) in drc_eq(p,n,buf_u64(r,0),buf_u64(r,8));
/// Capture reviewed direct sibling explicit part path; membership checked by verifier.
effect(mmap) fn sj_part_add(st:int,p:int,n:int)->int=
  let ix=sj_g(st,24) in ss_path(p,n)!=1||ix>=256||iterate(sj_part_dup,ix,0,st,p,n)==1?0:
  let r=sj_part(st,ix) in 1+((buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+sj_s(st,24,ix+1))&0);
/// Capture exact top-level required identity fields and editable raw token spans.
effect(mmap) fn sj_capture(st:int,code:int,p:int,n:int,kind:int)->int=
  code==0?1:
  code==6||code==7?(kind!=1||n<2?0:let a=code==6?19:21 in 1+((sj_s(st,a,p+1)+sj_s(st,a+1,n-2))&0)):
  code==9?(kind!=1||n<2||sj_plain(p+1,n-2)!=1?0:sj_part_add(st,p+1,n-2)):
  code==8?0:
  code==3?
    (kind!=2?0:let v=ss_int(p,n) in v<0?0:1+((sj_s(st,14,v)+sj_s(st,15,p)+sj_s(st,16,n))&0)):
  kind!=1||n<2||sj_plain(p+1,n-2)!=1?0:
  let q=p+1 in let z=n-2 in
  code==1?drc_id_valid(q,z)!=1?0:1+((sj_s(st,10,q)+sj_s(st,11,z))&0):
  code==2?(sj_g(st,31)==2?pj_reconcile_path(q,z):ss_path(q,z))!=1?0:1+((sj_s(st,12,q)+sj_s(st,13,z))&0):
  code==4?drc_hex(q,z,64)!=1?0:1+(sj_s(st,17,q)&0):
  code==5?(let schema=ss_is(st,5,q,z)==1?1:ss_is(st,6,q,z)==1?2:0 in schema==0?0:1+(sj_s(st,18,schema)&0)):0;
/// Parse one JSON value and update parent phase only after exact token validity.
effect(mmap) fn sj_value(st:int,p:int,pos:int,n:int)->int=
  let d=sj_g(st,0) in let r=sj_frame(st,d) in let code=d==1&&buf_u64(r,0)==1?buf_u64(r,24):d==2&&buf_u64(r,0)==2&&buf_u64(r,24)==8?9:0 in
  let c=buf_byte(p,pos) in
  c==123||c==91?
    (code==8&&c==91?
       (let w=buf_set_u64(r,8,4)+sj_s(st,23,1) in sj_push(st+(w&0),2)!=1?0-1:pos+1+(buf_set_u64(sj_frame(st,d+1),24,8)&0)):
     code!=0?0-1:let w=buf_set_u64(r,8,4) in sj_push(st+(w&0),c==123?1:2)==1?pos+1:0-1):
  let kind=c==34?1:c==45||c>=48&&c<=57?2:3 in
  let end=kind==1?sj_string(p,pos,n):kind==2?sj_number(p,pos,n):
    c==116&&pos+4<=n&&ss_is(st,7,p+pos,4)==1?pos+4:
    c==102&&pos+5<=n&&ss_is(st,8,p+pos,5)==1?pos+5:
    c==110&&pos+4<=n&&ss_is(st,9,p+pos,4)==1?pos+4:0-1 in
  end<=pos||sj_capture(st,code,p+pos,end-pos,kind)!=1?0-1:end+(buf_set_u64(r,8,4)&0);
/// Consume a single token from an exact bounded JSON object record.
effect(mmap) fn sj_parse_step(pos:int,i:int,st:int,p:int,n:int)->int=
  pos<0?pos:pos>=n?sj_g(st,0)==0&&sj_g(st,1)==2?pos:0-1:
  let c=buf_byte(p,pos) in c==32||c==9?pos+1:
  let d=sj_g(st,0) in d==0?
    (sj_g(st,1)!=0||c!=123?0-1:sj_push(st,1)!=1?0-1:pos+1+(sj_s(st,1,1)&0)):
  let r=sj_frame(st,d) in let kind=buf_u64(r,0) in let phase=buf_u64(r,8) in
  kind==1?
    (phase==0||phase==1?(c==125&&phase==0?sj_pop(st)==1?pos+1:0-1:c==34?sj_object_key(st,p,pos,n):0-1):
     phase==2?(c==58?pos+1+(buf_set_u64(r,8,3)&0):0-1):
     phase==3?sj_value(st,p,pos,n):
     (c==125?sj_pop(st)==1?pos+1:0-1:c==44?pos+1+(buf_set_u64(r,8,1)&0):0-1)):
  kind==2?
    (phase==0||phase==1?(c==93&&phase==0?sj_pop(st)==1?pos+1:0-1:sj_value(st,p,pos,n)):
     (c==93?sj_pop(st)==1?pos+1:0-1:c==44?pos+1+(buf_set_u64(r,8,1)&0):0-1)):0-1;
/// Clear parser state between records without touching immutable row bytes.
effect(mmap) fn sj_reset_step(a:int,i:int,st:int)->int=a+(sj_s(st,i,0)&0);
/// Shared complete JSON parser; integrity mode captures separately reviewed metadata roles.
effect(mmap) fn sj_row_mode(st:int,p:int,n:int,mode:int)->int=
  n<=0||n>16384||mode<0||mode>2?0:
  let reset=iterate(sj_reset_step,32,0,st) in let set=sj_s(st+(reset&0),31,mode) in
  let end=iterate(sj_parse_step,n+1+(set&0),0,st,p,n) in
  end==n&&sj_g(st,0)==0&&sj_g(st,1)==2&&sj_g(st,12)>0&&
  (mode==2?1:sj_g(st,10)>0&&sj_g(st,15)>0&&(mode==0?sj_g(st,17)>0:sj_g(st,19)>0&&sj_g(st,21)>0)?1:0)==1?1:0;
/// Snapshot compatibility: exact original required ordinary source identity fields.
effect(mmap) fn sj_row(st:int,p:int,n:int)->int=sj_row_mode(st,p,n,0);
/// Path-only reconcile mode validates complete JSON but does not claim source identity.
effect(mmap) fn pj_path_row(st:int,p:int,n:int)->int=sj_row_mode(st,p,n,2);
/// Decode one ASCII hex nibble; caller validates JSON syntax first.
fn pj_hex_value(c:int)->int=c>=48&&c<=57?c-48:c>=65&&c<=70?c-55:c>=97&&c<=102?c-87:0-1;
/// Decode a complete four-hex Unicode escape word.
effect(mmap) fn pj_hex4(p:int)->int=
  let a=pj_hex_value(buf_byte(p,0)) in let b=pj_hex_value(buf_byte(p,1)) in let c=pj_hex_value(buf_byte(p,2)) in let d=pj_hex_value(buf_byte(p,3)) in
  a<0||b<0||c<0||d<0?0-1:(a<<12)|(b<<8)|(c<<4)|d;
/// Emit one valid Unicode scalar as shortest UTF8 bytes.
effect(mmap) fn pj_utf8(p:int,v:int)->int=
  v<0||v>1114111||(v>=55296&&v<=57343)?0-1:
  v<128?1+(buf_set_byte(p,0,v)&0):
  v<2048?2+((buf_set_byte(p,0,192|(v>>6))+buf_set_byte(p,1,128|(v&63)))&0):
  v<65536?3+((buf_set_byte(p,0,224|(v>>12))+buf_set_byte(p,1,128|((v>>6)&63))+buf_set_byte(p,2,128|(v&63)))&0):
  4+((buf_set_byte(p,0,240|(v>>18))+buf_set_byte(p,1,128|((v>>12)&63))+buf_set_byte(p,2,128|((v>>6)&63))+buf_set_byte(p,3,128|(v&63)))&0);
/// Decode exact JSON string escape into canonical raw UTF8, no Unicode normalization.
effect(mmap) fn pj_decode_step(pos:int,i:int,st:int,p:int,n:int,dst:int)->int=
  pos<0||pos>=n?pos:let c=buf_byte(p,pos) in let out=sj_g(st,25) in
  c!=92?pos+1+((buf_set_byte(dst,out,c)+sj_s(st,25,out+1))&0):
  pos+1>=n?0-1:let e=buf_byte(p,pos+1) in
  e!=117?
    (let v=e==34||e==47||e==92?e:e==98?8:e==102?12:e==110?10:e==114?13:e==116?9:0-1 in
     v<0?0-1:pos+2+((buf_set_byte(dst,out,v)+sj_s(st,25,out+1))&0)):
  pos+6>n?0-1:let hi=pj_hex4(p+pos+2) in hi<0?0-1:
  hi>=55296&&hi<=56319?
    (pos+12>n||buf_byte(p,pos+6)!=92||buf_byte(p,pos+7)!=117?0-1:
     let lo=pj_hex4(p+pos+8) in lo<56320||lo>57343?0-1:
     let v=65536+((hi-55296)<<10)+(lo-56320) in let w=pj_utf8(dst+out,v) in w<0?0-1:pos+12+(sj_s(st,25,out+w)&0)):
  let w=pj_utf8(dst+out,hi) in w<0?0-1:pos+6+(sj_s(st,25,out+w)&0);
/// Exact decoded metadata string bytes, bounded by original raw token length.
effect(mmap) fn pj_decode(st:int,p:int,n:int,dst:int,cap:int)->int=
  n<0||n>16384||n>cap?0-1:let w=sj_s(st,25,0) in let end=iterate(pj_decode_step,n+(w&0),0,st,p,n,dst) in end==n?sj_g(st,25):0-1;
