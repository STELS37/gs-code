import "tools/gs-lsp/lsp_snapshot_action_resolve.gs"

// Strict local versioned action ticket JSON and disabled preview serialization.
// No top-level executable edit or command; semantic validation always not_run.
// Writer context 4096 bytes, caller output cap <=262144, distinct buffers.
// Negative length means no authoritative serialized result; caller must discard.
// Ticket JSON cap16384, 20 exact required fields. Session/generation/open epoch
// are canonical positive signed-i64 DECIMAL STRINGS (no JS Number precision loss).

/// Read checked writer metadata.
fn law_get(w:int,i:int)->int = buf_u64(w,i*8);
/// Store checked writer metadata with pointer-safe sequencing.
fn law_put(w:int,i:int,v:int)->int = w+(buf_set_u64(w,i*8,v)&0);
/// Preserve writer error and suppress partial result publication.
fn law_fail(w:int)->int = law_put(w,3,1);
/// Initialize one bounded caller-owned output writer.
fn law_init(w:int,out:int,cap:int)->int =
  law_put(law_put(law_put(law_put(w,0,out),1,cap),2,0),3,out<=0 || cap<0 || cap>262144 ? 1 : 0);
/// Append exact bytes only when the complete slice fits within capacity.
fn law_append(w:int,src:int,n:int)->int =
  let p=law_get(w,2),cap=law_get(w,1) in
  law_get(w,3)!=0 ? w : src<=0 || n<0 || n>cap-p ? law_fail(w) :
  let z=n>0 ? buf_copy(law_get(w,0)+p,src,n) : 0 in law_put(w+(z&0),2,p+n);
/// Append one exact byte with no overflow or truncation.
fn law_byte(w:int,x:int)->int =
  let p=law_get(w,2) in law_get(w,3)!=0 ? w :
  p>=law_get(w,1) || x<0 || x>255 ? law_fail(w) :
  let z=buf_set_byte(law_get(w,0),p,x) in law_put(w+(z&0),2,p+1);
/// Copy one packed canonical ASCII JSON fragment into the checked writer.
fn law_lit(w:int,id:int)->int =
  let q=w+256 in
  id==1 ? (let z=buf_set_u64(q,0,7020378893159965307)+buf_set_u64(q,8,8317072585521248802)+buf_set_u64(q,16,7957695015191391600)+buf_set_u64(q,24,3419469528984810541)+buf_set_u64(q,32,7598264310957224310)+buf_set_u64(q,40,14882) in law_append(w+(z&0),q,42)) :
  id==2 ? (let z=buf_set_u64(q,0,8028074745930326572)+buf_set_u64(q,8,3809902) in law_append(w+(z&0),q,11)) :
  id==3 ? (let z=buf_set_u64(q,0,8028074750225097260)+buf_set_u64(q,8,3809902) in law_append(w+(z&0),q,11)) :
  id==4 ? (let z=buf_set_u64(q,0,7021786293846090284)+buf_set_u64(q,8,63919556094324) in law_append(w+(z&0),q,14)) :
  id==5 ? (let z=buf_set_u64(q,0,7304678502575317548)+buf_set_u64(q,8,63919454646128) in law_append(w+(z&0),q,14)) :
  id==6 ? (let z=buf_set_u64(q,0,7305808869231632940)+buf_set_u64(q,8,4189037482990985823) in law_append(w+(z&0),q,16)) :
  id==7 ? (let z=buf_set_u64(q,0,7305808869231632940)+buf_set_u64(q,8,2465216336530797407)+buf_set_u64(q,16,58) in law_append(w+(z&0),q,17)) :
  id==8 ? (let z=buf_set_u64(q,0,7235424701590479404)+buf_set_u64(q,8,7310601558543397985)+buf_set_u64(q,16,3809907) in law_append(w+(z&0),q,19)) :
  id==9 ? (let z=buf_set_u64(q,0,7235424701590479404)+buf_set_u64(q,8,3630297619368342625)+buf_set_u64(q,16,975320629) in law_append(w+(z&0),q,20)) :
  id==10 ? (let z=buf_set_u64(q,0,7160569928547115564)+buf_set_u64(q,8,63919656695151) in law_append(w+(z&0),q,14)) :
  id==11 ? (let z=buf_set_u64(q,0,8241433839116034604)+buf_set_u64(q,8,8313491463302636389)+buf_set_u64(q,16,16363164865290600) in law_append(w+(z&0),q,23)) :
  id==12 ? (let z=buf_set_u64(q,0,6878248293792686636)+buf_set_u64(q,8,63919405033836) in law_append(w+(z&0),q,14)) :
  id==13 ? (let z=buf_set_u64(q,0,6878248293792686636)+buf_set_u64(q,8,16363164801594485) in law_append(w+(z&0),q,15)) :
  id==14 ? (let z=buf_set_u64(q,0,7596551556420674092)+buf_set_u64(q,8,975332718) in law_append(w+(z&0),q,12)) :
  id==15 ? (let z=buf_set_u64(q,0,8391718365628277292)+buf_set_u64(q,8,249682080102) in law_append(w+(z&0),q,13)) :
  id==16 ? (let z=buf_set_u64(q,0,6878248293792686636)+buf_set_u64(q,8,63919405431138) in law_append(w+(z&0),q,14)) :
  id==17 ? (let z=buf_set_u64(q,0,8746658311260414508)+buf_set_u64(q,8,975332724) in law_append(w+(z&0),q,12)) :
  id==18 ? (let z=buf_set_u64(q,0,8389750278319186476)+buf_set_u64(q,8,7235433442201002857)+buf_set_u64(q,16,2466321603649696865)+buf_set_u64(q,24,2481049578815909742)+buf_set_u64(q,32,8244249722772136492)+buf_set_u64(q,40,7885630759910732645)+buf_set_u64(q,48,8247280737027123568)+buf_set_u64(q,56,8217973) in law_append(w+(z&0),q,59)) :
  id==19 ? (let z=buf_set_u64(q,0,2478506417178550907)+buf_set_u64(q,8,7307502048466969146)+buf_set_u64(q,16,7597132141291577463)+buf_set_u64(q,24,3414695418308354403)+buf_set_u64(q,32,7791355325602752101)+buf_set_u64(q,40,2462380979846609249)+buf_set_u64(q,48,8152142194882275691)+buf_set_u64(q,56,2483851083104086389)+buf_set_u64(q,64,7809911852131164716)+buf_set_u64(q,72,7309943057827390565)+buf_set_u64(q,80,5774241591798494049)+buf_set_u64(q,88,8007531414909511026)+buf_set_u64(q,96,7882833305055882350)+buf_set_u64(q,104,7022836280273956449)+buf_set_u64(q,112,7957695015158049132)+buf_set_u64(q,120,7959393400165199392)+buf_set_u64(q,128,8386094079078638126)+buf_set_u64(q,136,7163384373754602081)+buf_set_u64(q,144,249686156651) in law_append(w+(z&0),q,149)) :
  id==20 ? (let z=buf_set_u64(q,0,8389750278319186476)+buf_set_u64(q,8,7235433442201002857)+buf_set_u64(q,16,2466321603649696865)+buf_set_u64(q,24,2481049578815909742)+buf_set_u64(q,32,8244249722772136492)+buf_set_u64(q,40,7885630759910732645)+buf_set_u64(q,48,8247280737027123568)+buf_set_u64(q,56,8531350895058511221)+buf_set_u64(q,64,2482725173971084649)+buf_set_u64(q,72,7887319652481792826)+buf_set_u64(q,80,7453001533780946533)+buf_set_u64(q,88,8368386689355379557)+buf_set_u64(q,96,7887319651950295141)+buf_set_u64(q,104,8440444141262106213)+buf_set_u64(q,112,975333746) in law_append(w+(z&0),q,116)) :
  id==21 ? (let z=buf_set_u64(q,0,8319390291574533245)+buf_set_u64(q,8,5978658) in law_append(w+(z&0),q,11)) :
  id==22 ? (let z=buf_set_u64(q,0,2478500893716259451)+buf_set_u64(q,8,8390876208520395578)+buf_set_u64(q,16,7308895158424779298)+buf_set_u64(q,24,14882) in law_append(w+(z&0),q,26)) :
  id==23 ? (let z=buf_set_u64(q,0,7161130645184520748)+buf_set_u64(q,8,249686025588) in law_append(w+(z&0),q,13)) :
  id==24 ? (let z=buf_set_u64(q,0,4189021028713901181)+buf_set_u64(q,8,4189022128297484923) in law_append(w+(z&0),q,16)) :
  id==25 ? (let z=buf_set_u64(q,0,6086444945108663677)+buf_set_u64(q,8,249686161509) in law_append(w+(z&0),q,13)) :
  id==26 ? (let z=buf_set_u64(q,0,125) in law_append(w+(z&0),q,1)) :
  id==27 ? (let z=buf_set_u64(q,0,44) in law_append(w+(z&0),q,1)) :
  id==28 ? (let z=buf_set_u64(q,0,137977927662941) in law_append(w+(z&0),q,6)) : law_fail(w);
/// Convert one nonnegative magnitude digit into reverse decimal scratch.
fn law_digit_step(s:int,i:int,unused:int)->int =
  let v=buf_u64(s,0),n=buf_u64(s,8) in v==0 && n>0 ? s :
  let z=buf_set_byte(s+32,n,48+v%10) in
  let a=buf_set_u64(s,0,v/10)+buf_set_u64(s,8,n+1) in s+((z+a)&0);
/// Append one digit in exact forward decimal order.
fn law_digit_out(w:int,i:int,s:int,n:int)->int = law_byte(w,buf_byte(s+32,n-1-i)&255);
/// Serialize bounded signed int32 or nonnegative signed-i64 decimal without multiply overflow.
fn law_decimal(w:int,v:int)->int =
  v<0-2147483648 ? law_fail(w) :
  let s=w+1024,neg=v<0,x=neg ? 0-v : v in
  let z=buf_set_u64(s,0,x)+buf_set_u64(s,8,0) in
  let q=iterate(law_digit_step,19,s+(z&0),0) in let n=buf_u64(q,8) in
  buf_u64(q,0)!=0 ? law_fail(w) :
  let a=neg ? law_byte(w,45) : w in iterate(law_digit_out,n,a,q,n);
/// Serialize full positive i64 identity as exact canonical decimal JSON string.
fn law_identity_number(w:int,v:int)->int =
  v<=0 ? law_fail(w) : law_byte(law_decimal(law_byte(w,34),v),34);
/// Map one nibble to canonical lowercase hex ASCII.
fn law_hex_nib(x:int)->int = x<10 ? 48+x : 87+x;
/// Append one exact SHA256 digest byte as two lowercase hex digits.
fn law_hash_step(w:int,i:int,p:int)->int =
  let x=buf_byte(p,i)&255 in law_byte(law_byte(w,law_hex_nib(x/16)),law_hex_nib(x%16));
/// Serialize exact 32-byte digest as a lowercase 64-character JSON string.
fn law_hash(w:int,p:int)->int = law_byte(iterate(law_hash_step,32,law_byte(w,34),p),34);
/// Escape one validated UTF8 string byte canonically, including all JSON controls.
fn law_escape_step(w:int,i:int,p:int)->int =
  let x=buf_byte(p,i)&255 in
  x==34 || x==92 ? law_byte(law_byte(w,92),x) :
  x<32 ? law_byte(law_byte(law_byte(law_byte(law_byte(law_byte(w,92),117),48),48),law_hex_nib(x/16)),law_hex_nib(x%16)) :
  law_byte(w,x);
/// Serialize exact UTF8 bytes with deterministic JSON escaping.
fn law_string(w:int,p:int,n:int)->int =
  p<=0 || n<0 || n>16384 ? law_fail(w) :
  law_byte(iterate(law_escape_step,n,law_byte(w,34),p),34);
/// Append exact canonical action ticket object; identity serialization is not authorization.
fn law_ticket_body(w:int,t:int)->int =
  let a=law_string(law_lit(w,1),t+256,lar_get(t,8)) in
  let b=law_decimal(law_lit(a,2),lar_get(t,4)) in
  let c=law_identity_number(law_lit(b,3),lar_get(t,1)) in
  let d=law_identity_number(law_lit(c,4),lar_get(t,2)) in
  let e=law_identity_number(law_lit(d,5),lar_get(t,3)) in
  let f=law_decimal(law_lit(e,6),lar_get(t,5)) in
  let g=law_hash(law_lit(f,7),t+128) in
  let h=law_decimal(law_lit(g,8),lar_get(t,6)) in
  let i=law_hash(law_lit(h,9),t+160) in
  let j=law_decimal(law_lit(i,10),lar_get(t,7)) in
  let k=law_hash(law_lit(j,11),t+192) in
  let m=law_decimal(law_lit(k,12),lar_get(t,9)) in
  let n=law_decimal(law_lit(m,13),lar_get(t,10)) in
  let o=law_decimal(law_lit(n,14),lar_get(t,11)) in
  let p=law_decimal(law_lit(o,15),lar_get(t,12)) in
  let q=law_decimal(law_lit(p,16),lar_get(t,13)) in
  let r=law_decimal(law_lit(q,17),lar_get(t,14)) in law_lit(r,18);
/// Return authoritative complete writer length or negative error.
fn law_finish(w:int)->int = law_get(w,3)!=0 ? -1 : law_get(w,2);
/// Encode a typed ticket object for local round-trip, without conferring authority.
effect(mmap) fn law_encode_ticket(t:int,out:int,cap:int,w:int)->int =
  w<=0 ? -1 :
  let q=law_init(w,out,cap) in lar_ticket_shape(t)!=1 ? -1+(law_fail(q)&0) :
  iterate(lsc_uri_byte_step,lar_get(t,8),1,t+256)!=1 || lsm_validate_utf8(t+256,lar_get(t,8),q+1536)!=1 ? -1+(law_fail(q)&0) :
  law_finish(law_ticket_body(q,t));
/// Encode one exact standard TextEdit shape nested only in disabled preview data.
fn law_edit_step(w:int,i:int,preview:int)->int =
  let row=preview+256+i*64 in let a=i>0 ? law_lit(w,27) : w in
  let b=law_decimal(law_lit(a,22),buf_u64(row,0)) in
  let c=law_decimal(law_lit(b,23),buf_u64(row,8)) in
  let d=law_decimal(law_lit(c,24),buf_u64(row,16)) in
  let e=law_decimal(law_lit(d,23),buf_u64(row,24)) in
  let f=law_string(law_lit(e,25),buf_u64(row,40),buf_u64(row,48)) in law_lit(f,26);
/// Encode a disabled LSP CodeAction object after exact snapshot/receipt validation.
effect(mmap) fn law_encode_action(bar:int,cache:int,t:int,preview:int,out:int,cap:int,w:int)->int =
  w<=0 ? -2 :
  let q=law_init(w,out,cap) in lar_preview_valid(bar,cache,t,preview)!=1 ? -2+(law_fail(q)&0) :
  let a=law_ticket_body(law_lit(q,19),t) in
  let b=law_string(law_lit(a,20),t+256,lar_get(t,8)) in
  let c=law_decimal(law_lit(b,2),lar_get(t,4)) in
  let d=iterate(law_edit_step,lar_get(t,7),law_lit(c,21),preview) in
  let e=law_lit(d,28) in
  law_finish(e)<0 ? -1 : lar_preview_valid(bar,cache,t,preview)!=1 ? -2+(law_fail(e)&0) : law_finish(e);


/// Map exact decoded ticket field names to the versioned typed schema.
fn law_key_kind(b:int,n:int)->int =
  n==6 && (buf_u64(b,0)&281474976710655)==107122480669555 ? 1 :
  n==3 && (buf_u64(b,0)&16777215)==6910581 ? 2 :
  n==7 && (buf_u64(b,0)&72057594037927935)==31084746137298294 ? 3 :
  n==7 && (buf_u64(b,0)&72057594037927935)==31084746137363827 ? 4 :
  n==10 && buf_u64(b,0)==7598805615236769127 && (buf_u64(b,8)&65535)==28271 ? 5 :
  n==10 && buf_u64(b,0)==8030029596150034543 && (buf_u64(b,8)&65535)==26723 ? 6 :
  n==12 && buf_u64(b,0)==7088495816300916595 && (buf_u64(b,8)&4294967295)==1936028793 ? 7 :
  n==13 && buf_u64(b,0)==8313474914945691507 && (buf_u64(b,8)&1099511627775)==232820728168 ? 8 :
  n==15 && buf_u64(b,0)==8386094384959873379 && (buf_u64(b,8)&72057594037927935)==32481173248827237 ? 9 :
  n==16 && buf_u64(b,0)==8386094384959873379 && buf_u64(b,8)==3906083645759381349 ? 10 :
  n==10 && buf_u64(b,0)==8462091486478558309 && (buf_u64(b,8)&65535)==29806 ? 11 :
  n==19 && buf_u64(b,0)==7162256536703165541 && buf_u64(b,8)==7018986873069529445 && (buf_u64(b,16)&16777215)==3552562 ? 12 :
  n==10 && buf_u64(b,0)==7596551625207018611 && (buf_u64(b,8)&65535)==25966 ? 13 :
  n==11 && buf_u64(b,0)==8391718434414621811 && (buf_u64(b,8)&16777215)==3551590 ? 14 :
  n==8 && buf_u64(b,0)==7308895159446695525 ? 15 :
  n==9 && buf_u64(b,0)==3559660602943368805 && (buf_u64(b,8)&255)==54 ? 16 :
  n==10 && buf_u64(b,0)==8746658380046759027 && (buf_u64(b,8)&65535)==25972 ? 17 :
  n==8 && buf_u64(b,0)==7310601558543330917 ? 18 :
  n==19 && buf_u64(b,0)==7163384699739268467 && buf_u64(b,8)==8386094385093244511 && (buf_u64(b,16)&16777215)==7237481 ? 19 :
  n==18 && buf_u64(b,0)==8315178084276987250 && buf_u64(b,8)==7597692896550416991 && (buf_u64(b,16)&65535)==25964 ? 20 : 0;
/// Check exact decoded schema identity.
fn law_schema(b:int,n:int)->int = n==23 && buf_u64(b,0)==7002376636669457255 && buf_u64(b,8)==7598748423619703907 && (buf_u64(b,16)&72057594037927935)==13922220047166307 ? 1 : 0;
/// Require semantic validation to be explicitly not_run.
fn law_not_run(b:int,n:int)->int = n==7 && (buf_u64(b,0)&72057594037927935)==31091381526359918 ? 1 : 0;
/// Decode one exact known field key using the shared strict JSON string transport.
effect(mmap) fn law_key(c:int)->int =
  let n=lrp_string(c,c+16384,128,770) in n<0 ? 0 :
  let k=law_key_kind(c+16384,n) in k==0 ? lrp_bad(c,4) : k;
/// Parse one exact object key or consumed closing delimiter without trailing comma.
effect(mmap) fn law_next_key(c:int,seen:int)->int =
  lrp_get(c,3)!=0 ? -2 :
  lrp_peek(c)==125 ? -1+(lrp_take(c,125)&0) :
  let a=seen==0 ? 1 : lrp_take(c,44) in
  a!=1 || lrp_peek(c)==125 ? -2+(lrp_bad(c,3)&0) :
  let k=law_key(c) in k<=0 || lrp_take(c,58)!=1 ? -2 : k;
/// Parse one positive-i64 magnitude digit using exact overflow precheck.
fn law_i64_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in
  x<48 || x>57 ? -1 :
  let d=x-48 in v>(9223372036854775807-d)/10 ? -1 : v*10+d;
/// Require canonical positive decimal identity string, never JSON Number.
effect(mmap) fn law_read_identity(c:int)->int =
  let n=lrp_string(c,c+16384,19,116) in
  n<=0 || buf_byte(c+16384,0)==48 ? 0+(lrp_bad(c,5)&0) :
  let v=iterate(law_i64_step,n,0,c+16384) in v<=0 ? 0+(lrp_bad(c,5)&0) : v;
/// Decode one canonical lowercase hexadecimal hash digit.
fn law_read_nib(x:int)->int = x>=48 && x<=57 ? x-48 : x>=97 && x<=102 ? x-87 : -1;
/// Decode one exact pair of lowercase SHA256 hexadecimal characters.
fn law_read_hash_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 :
  let a=law_read_nib(buf_byte(b,i*2)&255),z=law_read_nib(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Require exactly 64 lowercase hexadecimal characters; no digest prefix.
effect(mmap) fn law_read_hash(c:int,out:int)->int =
  let n=lrp_string(c,c+16384,64,386) in
  n!=64 || iterate(law_read_hash_step,32,1,c+16384,out)!=1 ? lrp_bad(c,4) : 1;
/// Require exact JSON true literal; false or string coercion is rejected.
fn law_read_true(c:int)->int =
  lrp_peek(c)!=116 ? lrp_bad(c,4) :
  let b=lrp_get(c,0),p=lrp_get(c,2),n=lrp_get(c,1) in
  p+4>n || buf_byte(b,p+1)!=114 || buf_byte(b,p+2)!=117 || buf_byte(b,p+3)!=101 ? lrp_bad(c,4) :
  1+(lrp_put(c,2,p+4)&0);
/// Decode exactly one required typed ticket field into unpublished caller memory.
effect(mmap) fn law_read_field(c:int,t:int,k:int)->int =
  k==1 ? (let n=lrp_string(c,c+16384,128,770) in law_schema(c+16384,n)==1 ? 1 : lrp_bad(c,4)) :
  k==2 ? (let n=lrp_string(c,t+256,1024,6146) in
    n<=0 || iterate(lsc_uri_byte_step,n,1,t+256)!=1 ? lrp_bad(c,4) : 1+(buf_set_u64(t,64,n)&0)) :
  k==3 ? 1+(buf_set_u64(t,32,lrp_integer(c,0))&0) :
  k==4 || k==5 || k==6 ? 1+(buf_set_u64(t,(k-3)*8,law_read_identity(c))&0) :
  k==7 ? 1+(buf_set_u64(t,40,lrp_integer(c,1))&0) :
  k==8 ? law_read_hash(c,t+128) :
  k==9 ? 1+(buf_set_u64(t,48,lrp_integer(c,1))&0) :
  k==10 ? law_read_hash(c,t+160) :
  k==11 ? 1+(buf_set_u64(t,56,lrp_integer(c,1))&0) :
  k==12 ? law_read_hash(c,t+192) :
  k>=13 && k<=18 ? 1+(buf_set_u64(t,(k-4)*8,lrp_integer(c,1))&0) :
  k==19 ? (let n=lrp_string(c,c+16384,16,98) in
    law_not_run(c+16384,n)==1 ? 1+(buf_set_u64(t,120,0)&0) : lrp_bad(c,4)) :
  k==20 ? law_read_true(c) : lrp_bad(c,4);
/// Replay one exact ticket object field with decoded duplicate-key rejection.
effect(mmap) fn law_decode_step(mask:int,i:int,c:int,t:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=law_next_key(c,mask) in k== -1 ? 0-mask-1 :
  k<0 || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let ok=law_read_field(c,t,k) in (mask|(1<<k))+(ok&0);
/// Decode one exact versioned ticket JSON object; schema remains invalid on any failure.
effect(mmap) fn law_decode_ticket(c:int,body:int,n:int,t:int)->int =
  t<=0 ? 201 :
  let clear=buf_set_u64(t,0,0) in c<=0 ? 201+(clear&0) : let reset=iterate(lrp_reset_step,16,0,c+(clear&0)) in
  body<=0 || n<=0 || n>16384 ? 201+(reset&0) :
  let q=lrp_put(lrp_put(c+(reset&0),0,body),1,n) in
  lrp_take(q,123)!=1 ? 20 :
  let mask=lrp_finish(q,iterate(law_decode_step,21,0,q,t)) in
  lrp_get(q,3)!=0 || mask!=2097150 ? 20 :
  let tail=lrp_peek(q) in
  lrp_get(q,3)!=0 || tail!= -1 || lrp_get(q,2)!=n ? 20 :
  let schema=buf_set_u64(t,0,1) in lar_ticket_shape(t+(schema&0))!=1 ? 20+(buf_set_u64(t,0,0)&0) : 0;
