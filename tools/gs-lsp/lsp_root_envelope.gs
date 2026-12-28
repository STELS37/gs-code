import "std/codec_json.gs"
import "std/unicode_text.gs"

// Generic LOCAL JSON-RPC root classification over canonical std JSON tape.
// No second structural JSON parser. Pure ints-region adapter is required because
// mixed effect/region entrypoint ABI is not certified by current native seed.
// Body <=65536 byte words; first owner >=767584 words. Canonical tape at
// 0..655375, typed projection at +700000, never a different result owner.
// Output header: status1 ready or -1 malformed JSON/string, -2 root schema,
// -3 bounded capacity, -4 unsupported typed scalar/shape. Class1 request,
// 2 notification,3 result,4 error,5 cancellation,6 unsupported batch.
// Method IDs1 offer,2 resolve,3/4/5 doc open/change/close,6 cancel,0 unknown.
// ID kind0 absent,1 int32,2 decoded UTF8 string,3 null response only.
// Header slots0..12: status,class,method,id kind,id value/len,method len,
// params start/end,result start/end,error code,detail,body len.
// Slot13 is local immutable corpus offset; exposed spans are body-relative.
// ID bytes +128, method bytes +1152, token scratch +2048 (65536 words).
// Root and error/cancel keys exact decoded uniqueness; nested arbitrary JSON
// is strict syntax/UTF8, not semantic authorization. Batch unsupported.
// No live I/O, no action execution, no automatic edit or capability inference.

/// Read a typed region metadata slot.
fn lre_get(w:ints,i:int)->int = ints_get(w,700000+i,0);
/// Store a typed region metadata slot.
fn lre_put(w:ints,i:int,v:int)->ints = ints_set(w,700000+i,v);
/// Clear all authoritative header slots before parse or failure.
fn lre_clear_step(w:ints,i:int)->ints = lre_put(w,i,0);
/// Mark invalid classification; no previous ID or class remains authoritative.
fn lre_fail(w:ints,e:int)->ints = lre_put(iterate(lre_clear_step,32,w),0,e);
/// Require every input region word to be one exact raw byte.
fn lre_byte_step(ok:int,i:int,b:ints,start:int)->int =
  let x=ints_get(b,start+i,-1) in ok!=0 && x>=0 && x<=255 ? 1 : 0;
/// Accumulate one bounded ASCII comparison byte.
fn lre_ascii_step(a:int,i:int,w:ints,start:int)->int = a*256+ints_get(w,700000+start+i,-1);
/// Read a narrow ASCII comparison chunk from decoded token scratch.
fn lre_ascii(w:ints,start:int,n:int)->int = iterate(lre_ascii_step,n,0,w,start);
/// Map precise decoded JSON-RPC root keys.
fn lre_root_key(w:ints,n:int)->int =
  n==7 && lre_ascii(w,2048+0,7)==29963269962887267 ? 1 :
  n==2 && lre_ascii(w,2048+0,2)==26980 ? 2 :
  n==6 && lre_ascii(w,2048+0,6)==120282512125796 ? 3 :
  n==6 && lre_ascii(w,2048+0,6)==123563833126259 ? 4 :
  n==6 && lre_ascii(w,2048+0,6)==125780054338676 ? 5 :
  n==5 && lre_ascii(w,2048+0,5)==435711799154 ? 6 :
  0;
/// Map precise decoded JSON-RPC error keys.
fn lre_error_key(w:ints,n:int)->int =
  n==4 && lre_ascii(w,2048+0,4)==1668244581 ? 1 :
  n==7 && lre_ascii(w,2048+0,7)==30792318992869221 ? 2 :
  n==4 && lre_ascii(w,2048+0,4)==1684108385 ? 3 :
  0;
/// Map known local methods without trusting a raw substring.
fn lre_method_kind(w:ints,n:int)->int =
  n==23 && lre_ascii(w,2048+0,7)==32762665319559011 && lre_ascii(w,2048+7,7)==33052854687379299 && lre_ascii(w,2048+14,7)==31354108466394217 && lre_ascii(w,2048+21,2)==28526 ? 1 :
  n==18 && lre_ascii(w,2048+0,7)==27988499680551796 && lre_ascii(w,2048+7,7)==29677391587730803 && lre_ascii(w,2048+14,4)==1869379173 ? 2 :
  n==20 && lre_ascii(w,2048+0,7)==32762665319559011 && lre_ascii(w,2048+7,7)==33052854687379300 && lre_ascii(w,2048+14,6)==115879550412142 ? 3 :
  n==22 && lre_ascii(w,2048+0,7)==32762665319559011 && lre_ascii(w,2048+7,7)==33052854687379300 && lre_ascii(w,2048+14,7)==29665113231421031 && lre_ascii(w,2048+21,1)==101 ? 4 :
  n==21 && lre_ascii(w,2048+0,7)==32762665319559011 && lre_ascii(w,2048+7,7)==33052854687379300 && lre_ascii(w,2048+14,7)==29665113299448677 ? 5 :
  n==15 && lre_ascii(w,2048+0,7)==10185203044475749 && lre_ascii(w,2048+7,7)==30489893133444467 && lre_ascii(w,2048+14,1)==116 ? 6 :
  0;
/// Validate noncontrol method bytes only; method syntax beyond this is unsupported.
fn lre_noncontrol_step(ok:int,i:int,w:ints)->int =
  let x=ints_get(w,702048+i,-1) in ok!=0 && x>=32 && x!=127 ? 1 : 0;
/// Decode one valid hexadecimal escape digit.
fn lre_hex(x:int)->int = x>=48 && x<=57 ? x-48 : x>=65 && x<=70 ? x-55 : x>=97 && x<=102 ? x-87 : -1;
/// Accumulate exactly four UTF16 hex digits in one canonical JSON escape.
fn lre_hex_step(v:int,i:int,b:ints,p:int)->int =
  let x=lre_hex(ints_get(b,p+i,-1)) in v<0 || x<0 ? -1 : v*16+x;
/// Decode one bounded UTF16 code unit.
fn lre_hex4(b:ints,p:int,end:int)->int =
  p<0 || p+4>end ? -1 : iterate(lre_hex_step,4,0,b,p);
/// Append a canonical UTF8 scalar byte into pure region token scratch.
fn lre_scalar_step(w:ints,i:int,cp:int,start:int)->ints =
  ints_set(w,702048+start+i,std_utf8_scalar_byte(cp,i));
/// Append a complete valid scalar and advance token cursor.
fn lre_scalar(w:ints,cp:int,next:int)->ints =
  let width=std_utf8_scalar_len(cp),n=lre_get(w,65) in
  width<=0 ? lre_put(w,66,-1) : width>65536-n ? lre_put(w,66,-3) :
  let q=iterate(lre_scalar_step,width,w,cp,n) in lre_put(lre_put(q,64,next),65,n+width);
/// Decode a strict escaped scalar, using canonical UTF16 surrogate pair helper.
fn lre_unicode(w:ints,b:ints,p:int,end:int)->ints =
  let a=lre_hex4(b,p+2,end) in
  a<0 || utf16_is_low_surrogate(a)==1 ? lre_put(w,66,-1) :
  utf16_is_high_surrogate(a)==0 ? lre_scalar(w,a,p+6) :
  p+12>end || ints_get(b,p+6,-1)!=92 || ints_get(b,p+7,-1)!=117 ? lre_put(w,66,-1) :
  let z=lre_hex4(b,p+8,end),cp=utf16_decode_pair(a,z) in cp<0 ? lre_put(w,66,-1) : lre_scalar(w,cp,p+12);
/// Decode one exact JSON escape in pure region storage.
fn lre_escape(w:ints,b:ints,p:int,end:int)->ints =
  p+1>=end ? lre_put(w,66,-1) :
  let x=ints_get(b,p+1,-1) in
  x==117 ? lre_unicode(w,b,p,end) :
  let cp=std_json_escape_decode(x) in cp<0 ? lre_put(w,66,-1) : lre_scalar(w,cp,p+2);
/// Validate one canonical UTF8 tail byte using shared scalar transition bounds.
fn lre_tail_step(ok:int,i:int,b:ints,p:int)->int =
  let x=ints_get(b,p+i+1,-1) in
  ok!=0 && (i==0 ? std_utf8_first_tail_ok(ints_get(b,p,-1),x)==1 : x>=128 && x<=191) ? 1 : 0;
/// Copy exact validated raw token bytes without Unicode normalization.
fn lre_raw_step(w:ints,i:int,b:ints,p:int,n:int)->ints = ints_set(w,702048+n+i,ints_get(b,p+i,-1));
/// Preserve a complete raw canonical UTF8 sequence in the decoded token.
fn lre_raw(w:ints,b:ints,p:int,end:int)->ints =
  let x=ints_get(b,p,-1),width=std_utf8_seq_len(x),n=lre_get(w,65) in
  x<32 || x==34 || width<=0 || p+width>end ? lre_put(w,66,-1) :
  width>65536-n ? lre_put(w,66,-3) :
  width>1 && iterate(lre_tail_step,width-1,1,b,p)!=1 ? lre_put(w,66,-1) :
  let q=iterate(lre_raw_step,width,w,b,p,n) in lre_put(lre_put(q,64,p+width),65,n+width);
/// Decode one complete canonical JSON string token step in region scratch.
fn lre_string_step(w:ints,i:int,b:ints,end:int)->ints =
  let p=lre_get(w,64) in lre_get(w,66)!=0 || p>=end ? w :
  ints_get(b,p,-1)==92 ? lre_escape(w,b,p,end) : lre_raw(w,b,p,end);
/// Decode strict string/key token from canonical tape span, no raw key matching.
fn lre_string(w:ints,b:ints,node:int)->ints =
  let base=lre_get(w,13) in
  let a=std_json_node_start(w,node)+base,end=std_json_node_end(w,node)+base,kind=std_json_node_kind(w,node) in
  let q=lre_put(lre_put(lre_put(w,64,a+1),65,0),66,0) in
  (kind!=3 && kind!=8) || a<0 || end-a<2 || end>ints_len(b) ||
  ints_get(b,a,-1)!=34 || ints_get(b,end-1,-1)!=34 ? lre_put(q,66,-1) :
  let z=iterate(lre_string_step,end-a-2,q,b,end-1) in
  lre_get(z,64)!=end-1 && lre_get(z,66)==0 ? lre_put(z,66,-1) : z;
/// Validate every string/key token in the complete parsed JSON body.
fn lre_strings_step(w:ints,i:int,b:ints)->ints =
  lre_get(w,67)!=0 ? w :
  let k=std_json_node_kind(w,i) in k!=3 && k!=8 ? w :
  let q=lre_string(w,b,i) in lre_get(q,66)!=0 ? lre_put(q,67,lre_get(q,66)) : q;
/// Copy one decoded token byte into authoritative ID or method storage.
fn lre_store_step(w:ints,i:int,dst:int)->ints = ints_set(w,700000+dst+i,ints_get(w,702048+i,-1));
/// Accumulate exact nonnegative signed-int32 magnitude, never exponent/fraction.
fn lre_int_step(v:int,i:int,b:ints,p:int)->int =
  let x=ints_get(b,p+i,-1) in
  v<0 || x<48 || x>57 || v>(2147483648-(x-48))/10 ? -1 : v*10+x-48;
/// Decode one exact LSP int32 token from canonical tape boundaries.
fn lre_integer(w:ints,b:ints,node:int)->int =
  let base=lre_get(w,13) in
  let a=std_json_node_start(w,node)+base,end=std_json_node_end(w,node)+base in
  std_json_node_kind(w,node)!=4 || a<0 || end<=a ? 0-2147483649 :
  let neg=ints_get(b,a,-1)==45,p=a+(neg ? 1 : 0) in
  end<=p || end-p>10 ? 0-2147483649 :
  let v=iterate(lre_int_step,end-p,0,b,p) in
  v<0 || v>(neg ? 2147483648 : 2147483647) ? 0-2147483649 : neg ? 0-v : v;
/// Decode exact typed ID into unpublished work storage.
fn lre_id(w:ints,b:ints,node:int,allow_null:int)->ints =
  let k=std_json_node_kind(w,node) in
  k==7 && allow_null!=0 ? lre_put(lre_put(w,3,3),4,0) :
  k==4 ? (let v=lre_integer(w,b,node) in v<0-2147483648 ? lre_put(w,68,-4) : lre_put(lre_put(w,3,1),4,v)) :
  k==3 ? (let q=lre_string(w,b,node) in let n=lre_get(q,65) in
    lre_get(q,66)!=0 || n>1024 ? lre_put(q,68,-4) :
    lre_put(lre_put(iterate(lre_store_step,n,q,128),3,2),4,n)) : lre_put(w,68,-4);
/// Project one exact decoded root key and preserve its canonical tape value node.
fn lre_root_step(w:ints,i:int,b:ints,root:int)->ints =
  lre_get(w,68)!=0 ? w :
  let key=std_json_object_key(w,root,i),value=std_json_object_value(w,root,i) in
  let q=lre_string(w,b,key) in let k=lre_root_key(q,lre_get(q,65)),mask=lre_get(q,69) in
  lre_get(q,66)!=0 || k<=0 || value<0 || (mask&(1<<k))!=0 ? lre_put(q,68,-2) :
  lre_put(lre_put(q,69,mask|(1<<k)),20+k,value);
/// Require exact JSON-RPC version 2.0 as a decoded string.
fn lre_version(w:ints,b:ints)->ints =
  let q=lre_string(w,b,lre_get(w,21)) in
  lre_get(q,66)!=0 || lre_get(q,65)!=3 || lre_ascii(q,2048,3)!=3288624 ? lre_put(q,68,-2) : q;
/// Validate and retain a decoded generic method token in the same owner.
fn lre_method_finish(q:ints)->ints =
  let n=lre_get(q,65) in n<=0 || n>128 || lre_get(q,66)!=0 ? lre_put(q,68,-4) :
  iterate(lre_noncontrol_step,n,1,q)!=1 ? lre_put(q,68,-4) :
  let method=lre_method_kind(q,n) in
  let copied=iterate(lre_store_step,n,q,1152) in
  lre_put(lre_put(copied,2,method),5,n);
/// Decode method name and retain exact bytes before parsing typed semantics.
fn lre_method(w:ints,b:ints)->ints =
  let node=lre_get(w,23) in std_json_node_kind(w,node)!=3 ? lre_put(w,68,-2) :
  lre_method_finish(lre_string(w,b,node));
/// Retain an optional canonical params span but never trust its application semantics.
fn lre_params(w:ints,mask:int)->ints =
  (mask&16)==0 ? w :
  let node=lre_get(w,24),k=std_json_node_kind(w,node) in
  k!=1 && k!=2 ? lre_put(w,68,-2) :
  lre_put(lre_put(w,6,std_json_node_start(w,node)),7,std_json_node_end(w,node));
/// Project one decoded error member exactly; arbitrary data remains inert.
fn lre_error_step(w:ints,i:int,b:ints,node:int)->ints =
  lre_get(w,68)!=0 ? w :
  let key=std_json_object_key(w,node,i),v=std_json_object_value(w,node,i) in
  let q=lre_string(w,b,key) in let k=lre_error_key(q,lre_get(q,65)),m=lre_get(q,70) in
  k<=0 || v<0 || lre_get(q,66)!=0 || (m&(1<<k))!=0 ? lre_put(q,68,-2) :
  let a=lre_put(q,70,m|(1<<k)) in
  k==1 ? (let code=lre_integer(a,b,v) in code<0-2147483648 ? lre_put(a,68,-4) : lre_put(a,10,code)) :
  k==2 ? (let s=lre_string(a,b,v) in lre_get(s,66)!=0 || lre_get(s,65)>1024 || std_json_node_kind(w,v)!=3 ? lre_put(s,68,-4) : s) : a;
/// Require exact typed error code/message and optional inert data.
fn lre_error(w:ints,b:ints)->ints =
  let node=lre_get(w,26),cnt=std_json_node_children(w,node) in
  std_json_node_kind(w,node)!=1 || cnt<4 || cnt>6 || cnt%2!=0 ? lre_put(w,68,-2) :
  let q=iterate(lre_error_step,cnt/2,lre_put(w,70,0),b,node) in
  lre_get(q,68)!=0 ? q : (lre_get(q,70)&6)!=6 ? lre_put(q,68,-2) : q;
/// Recognize a typed cancellation notification or record explicit invalid params.
fn lre_cancel(w:ints,b:ints,mask:int)->ints =
  (mask&16)==0 ? lre_put(w,11,1) :
  let node=lre_get(w,24) in
  std_json_node_kind(w,node)!=1 || std_json_node_children(w,node)!=2 ? lre_put(w,11,1) :
  let key=std_json_object_key(w,node,0),v=std_json_object_value(w,node,0) in
  let q=lre_string(w,b,key) in lre_root_key(q,lre_get(q,65))!=2 || lre_get(q,66)!=0 ? lre_put(q,11,1) :
  let s=lre_id(q,b,v,0) in lre_get(s,68)!=0 ?
    lre_put(lre_put(lre_put(lre_put(s,68,0),3,0),4,0),11,1) : lre_put(s,1,5);
/// Classify exact generic method envelope independently of semantic params.
fn lre_call(w:ints,b:ints,mask:int)->ints =
  let q=lre_params(lre_method(w,b),mask) in
  lre_get(q,68)!=0 ? q :
  (mask&4)!=0 ?
    (let s=lre_id(q,b,lre_get(q,22),0) in lre_get(s,2)==6 ? lre_put(s,68,-4) : lre_put(s,1,1)) :
  let s=lre_put(q,1,2) in lre_get(s,2)==6 ? lre_cancel(s,b,mask) : s;
/// Classify exact response union including explicit uncorrelatable null ID.
fn lre_response(w:ints,b:ints,mask:int)->ints =
  let q=lre_id(w,b,lre_get(w,22),1) in lre_get(q,68)!=0 ? q :
  mask==38 ? (let node=lre_get(q,25) in lre_put(lre_put(lre_put(q,8,std_json_node_start(q,node)),9,std_json_node_end(q,node)),1,3)) :
  lre_put(lre_error(q,b),1,4);
/// Project a canonical root object without positional key assumptions.
fn lre_project(w:ints,b:ints,n:int)->ints =
  let root=std_json_root(w),kind=std_json_node_kind(w,root),cnt=std_json_node_children(w,root) in
  kind==2 ? lre_put(lre_put(lre_put(w,1,6),12,n),0,1) :
  kind!=1 || cnt<4 || cnt>8 || cnt%2!=0 ? lre_fail(w,-2) :
  let q=iterate(lre_root_step,cnt/2,lre_put(lre_put(w,68,0),69,0),b,root) in
  let m=lre_get(q,69) in lre_get(q,68)!=0 || (m&2)==0 ? lre_fail(q,-2) :
  let s=lre_version(q,b) in lre_get(s,68)!=0 ? lre_fail(s,-2) :
  let z=(m&8)!=0 && (m&96)==0 ? lre_call(s,b,m) :
    m==38 || m==70 ? lre_response(s,b,m) : lre_put(s,68,-2) in
  lre_get(z,68)!=0 ? lre_fail(z,lre_get(z,68)) : lre_put(lre_put(z,12,n),0,1);
/// Feed a bounded immutable body subspan to the existing canonical tape machine.
fn lre_tape_step(w:ints,i:int,b:ints,start:int,n:int)->ints =
  std_json_status(w)!=1 ? w :
  i==n ? std_json_finish(w,n) : std_json_accept_byte(w,ints_get(b,start+i,-1),i);
/// Complete canonical parse and project only after strict Unicode validation.
fn lre_finish_parse(t:ints,b:ints,n:int)->ints =
  std_json_status(t)!=1 || std_json_err_pos(t)!=n || std_json_parent(t)>=0 ?
    lre_fail(t,std_json_status(t)==3 ? -3 : -1) :
  let s=iterate(lre_strings_step,std_json_count(t),lre_put(t,67,0),b) in
  lre_get(s,67)!=0 ? lre_fail(s,lre_get(s,67)== -3 ? -3 : -1) :
  lre_project(s,b,n);
/// Parse one complete generic root from an immutable corpus subspan.
fn lre_classify_slice(w:ints,b:ints,start:int,n:int)->ints =
  ints_len(w)<700032 ? ints_set(w,0,-3) :
  ints_len(w)<767584 ? lre_fail(w,-3) : let q=iterate(lre_clear_step,32,w) in
  n<=0 ? lre_fail(q,-1) :
  start<0 || n>65536 || start>ints_len(b) || n>ints_len(b)-start ? lre_fail(q,-3) :
  iterate(lre_byte_step,n,1,b,start)!=1 ? lre_fail(q,-1) :
  let a=lre_put(q,13,start) in
  let t=iterate(lre_tape_step,n+1,std_json_init(a,n,0),b,start,n) in lre_finish_parse(t,b,n);
/// Parse one complete body beginning at zero in the same canonical tape owner.
fn lre_classify(w:ints,b:ints,n:int)->ints = lre_classify_slice(w,b,0,n);
