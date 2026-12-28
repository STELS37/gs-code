// Passive bounded local package lock proof over caller-supplied ASCII rows and inert hex payloads.
// No source path opens, source parsing, dependency execution, context authentication or lock update.
// Scratch map: controls [0,4096); units at4096 (65*208); file rows at32768
// (4160*64), payload rows at327680 (4160*32), requirements at524288 (2080*64).
// Input at700416, max131072+1 bytes; canonical assembly at851968 max524280;
// hex decode at1409024 max65536; SHA arena1507328, output32 at1509376,
// hex64 at1509440, context digest64 at1509504. One 2097152-byte mapping.
// Each row key is ptr,len; unit pairs id/version/entry/source; descriptor digest at128.
// This validates a local data model, never asserts actual compiler/ABI/profile availability.
import "std/slice.gs"
import "std/sha256_fast_stream.gs"

/// Store v as a u64 at scratch offset o in m; return m for sequenced memory updates.
effect(mmap) fn lk_set(m:int,o:int,v:int)->int = let w=buf_set_u64(m,o,v) in m+(w&0);
/// Record code in scratch status only if no earlier error is set; return m preserving first failure.
effect(mmap) fn lk_error(m:int,code:int)->int = buf_u64(m,0)!=0 ? m : lk_set(m,0,code);
/// Copy the pointer and length words from s+k into d+o; return d (the referred bytes are not copied).
effect(mmap) fn lk_pair_copy(d:int,o:int,s:int,k:int)->int =
  let a=buf_set_u64(d,o,buf_u64(s,k)) in let b=buf_set_u64(d,o+8,buf_u64(s,k+8)) in d+((a+b)&0);
/// Compare caller-supplied pointer/length pairs a and b byte-for-byte; return 1 for equality, otherwise 0.
effect(mmap) fn lk_eq(a:int,b:int)->int =
  let n=buf_u64(a,8) in n==buf_u64(b,8)&&bslice_cmp_n(buf_u64(a,0),0,buf_u64(b,0),0,n)==0 ? 1 : 0;
/// Compare pointer/length pairs lexicographically by unsigned bytes, then length; return negative, zero or positive.
effect(mmap) fn lk_cmp(a:int,b:int)->int =
  let n=buf_u64(a,8) in let z=buf_u64(b,8) in let k=n<z?n:z in
  let c=bslice_cmp_n(buf_u64(a,0),0,buf_u64(b,0),0,k) in c!=0?c:n-z;
/// For row i of a bounded strided table, retain an existing match or return its address if key pairs match, else 0.
effect(mmap) fn lk_find_step(acc:int,i:int,base:int,stride:int,key:int)->int =
  acc!=0?acc:let r=base+i*stride in lk_eq(r,key)==1?r:0;
/// Search n records at base with stride bytes for an exact key pair; return first matching record address or 0.
effect(mmap) fn lk_find(base:int,n:int,stride:int,key:int)->int =
  n>0?iterate(lk_find_step,n,0,base,stride,key):0;
/// Select the least row key strictly after prev (0 means no lower bound); keep the current best pointer or return the better row.
effect(mmap) fn lk_next_step(best:int,i:int,base:int,stride:int,prev:int)->int =
  let r=base+i*stride in prev!=0&&lk_cmp(r,prev)<=0?best:best==0||lk_cmp(r,best)<0?r:best;
/// Find the next lexicographic key in n strided rows after prev; return its record pointer or 0 when exhausted.
effect(mmap) fn lk_next(base:int,n:int,stride:int,prev:int)->int =
  n>0?iterate(lk_next_step,n,0,base,stride,prev):0;
/// Return 1 if c is an ASCII lowercase letter (97..122), otherwise 0.
fn lk_lower(c:int)->int = c>=97&&c<=122?1:0;
/// Return 1 if c is an ASCII decimal digit (48..57), otherwise 0.
fn lk_digit(c:int)->int = c>=48&&c<=57?1:0;
/// Convert an ASCII lowercase hex digit to 0..15; return -1 for uppercase, non-hex or out-of-domain input.
fn lk_hex(c:int)->int = lk_digit(c)==1?c-48:c>=97&&c<=102?c-87:0-1;
/// Fold one byte of an ID: first byte lowercase letter, later lowercase/digit or nonadjacent nonterminal hyphen; return 1 while valid, otherwise 0.
effect(mmap) fn lk_id_step(ok:int,i:int,p:int,n:int)->int =
  ok==0?0:let c=buf_byte(p,i)&255 in
  i==0?lk_lower(c):c==45?(i+1<n&&buf_byte(p,i-1)!=45?1:0):(lk_lower(c)==1||lk_digit(c)==1?1:0);
/// Validate an ID pointer/length pair against the lowercase ASCII ID grammar and 1..63 byte bound; return boolean 0/1 as int.
effect(mmap) fn lk_id(t:int)->int =
  let n=buf_u64(t,8) in n<1||n>63?0:iterate(lk_id_step,n,1,buf_u64(t,0),n);
/// Fold one byte of a supplied target label, allowing lowercase/digits/underscore and separated internal hyphens; return 0 after any invalid byte.
effect(mmap) fn lk_target_step(ok:int,i:int,p:int,n:int)->int =
  ok==0?0:let c=buf_byte(p,i)&255 in
  c==45?(i>0&&i+1<n&&buf_byte(p,i-1)!=45?1:0):(lk_lower(c)==1||lk_digit(c)==1||c==95?1:0);
/// Check the caller-supplied target label grammar and 1..63 byte bound; return 0/1, without identifying or authenticating any actual target.
effect(mmap) fn lk_target(t:int)->int =
  let n=buf_u64(t,8) in n<1||n>63?0:iterate(lk_target_step,n,1,buf_u64(t,0),n);
/// Advance packed exact-version state (component index, decimal digit count, leading-zero flag); return -1 on invalid component/delimiter.
effect(mmap) fn lk_version_step(st:int,i:int,p:int)->int =
  st<0?st:let c=buf_byte(p,i)&255 in let d=st&15 in let q=st>>5 in
  lk_digit(c)==1?(d>=9||(d>0&&(st&16)!=0)?0-1:st+1+(d==0&&c==48?16:0)):
  c==46&&d>0&&q<2?(q+1)<<5:0-1;
/// Accept exactly three canonical decimal version components of 1..9 digits with no leading zero except 0; return 1 if valid, otherwise 0.
effect(mmap) fn lk_version(t:int)->int =
  let n=buf_u64(t,8) in n<5||n>29?0:let s=iterate(lk_version_step,n,0,buf_u64(t,0)) in
  s>=0&&(s>>5)==2&&(s&15)>0?1:0;
/// Fold a lowercase slash-separated source path byte into 0/1 validity; each segment must start with a letter, digit or underscore.
effect(mmap) fn lk_path_step(ok:int,i:int,p:int,n:int)->int =
  ok==0?0:let c=buf_byte(p,i)&255 in let init=(i==0||(i>0&&buf_byte(p,i-1)==47))?1:0 in
  lk_lower(c)==1||lk_digit(c)==1||c==95?1:init==1?0:
  c==47?(i+1<n?1:0):c==46||c==45?1:0;
/// Validate a caller-supplied relative .gs path token of 4..128 bytes with nonempty canonical segments; return 0/1, never open it.
effect(mmap) fn lk_path(t:int)->int =
  let n=buf_u64(t,8) in let p=buf_u64(t,0) in n<4||n>128?0:
  buf_byte(p,n-3)!=46||buf_byte(p,n-2)!=103||buf_byte(p,n-1)!=115?0:iterate(lk_path_step,n,1,p,n);
/// Check one byte of a lowercase ASCII hex field; preserve 1 while valid, otherwise return 0.
effect(mmap) fn lk_hex_step(ok:int,i:int,p:int)->int =
  ok!=0&&lk_hex(buf_byte(p,i)&255)>=0?1:0;
/// Validate the field as exactly 64 lowercase hex characters; return 0/1 for SHA-256 text shape only.
effect(mmap) fn lk_hash_field(t:int)->int =
  buf_u64(t,8)==64?iterate(lk_hex_step,64,1,buf_u64(t,0)):0;
/// Return the decoded byte count of nonempty even-length lowercase hex, 0 for '-' (empty bytes), or -1 for invalid encoding.
effect(mmap) fn lk_hex_len(t:int)->int =
  let n=buf_u64(t,8) in let p=buf_u64(t,0) in
  n==1&&buf_byte(p,0)==45?0:n<=0||(n&1)!=0?0-1:iterate(lk_hex_step,n,1,p)==1?n>>1:0-1;
/// Fold one ASCII digit into an accumulated nonnegative decimal integer in the caller-bounded scan; return -1 after an invalid digit.
effect(mmap) fn lk_num_step(v:int,i:int,p:int)->int =
  v<0?v:let c=buf_byte(p,i)&255 in lk_digit(c)==1?v*10+c-48:0-1;
/// Parse a canonical decimal file size of at most seven digits and in 0..1048576; return -1 for invalid spelling or bound.
effect(mmap) fn lk_size(t:int)->int =
  let n=buf_u64(t,8) in let p=buf_u64(t,0) in
  n<1||n>7||(n>1&&buf_byte(p,0)==48)?0-1:
  let v=iterate(lk_num_step,n,0,p) in v>=0&&v<=1048576?v:0-1;
/// Return 1 if the field is exactly one byte equal to c, otherwise 0.
effect(mmap) fn lk_char(t:int,c:int)->int = buf_u64(t,8)==1&&buf_byte(buf_u64(t,0),0)==c?1:0;
/// Return the address of owner record i in the initialized scratch unit table (208-byte stride, caller validates 0..64).
effect(mmap) fn lk_unit(m:int,i:int)->int = m+4096+i*208;
/// Examine catalog owner i+1, excluding the project; keep prior match or return record address for exact ID and version pairs.
effect(mmap) fn lk_version_find_step(acc:int,i:int,m:int,key:int)->int =
  acc!=0?acc:let u=lk_unit(m,i+1) in lk_eq(u,key)==1&&lk_eq(u+16,key+16)==1?u:0;
/// Look up exact package ID and version in catalog units only; return matching record pointer or 0 if not present.
effect(mmap) fn lk_find_version(m:int,key:int)->int =
  let n=buf_u64(m,32) in n>1?iterate(lk_version_find_step,n-1,0,m,key):0;
/// Examine catalog owner i+1; return the first already-selected record with matching package ID, or preserve the previous result.
effect(mmap) fn lk_selected_find_step(acc:int,i:int,m:int,key:int)->int =
  acc!=0?acc:let u=lk_unit(m,i+1) in buf_u64(u,120)==1&&lk_eq(u,key)==1?u:0;
/// Look up a selected package by ID (not version) to detect version conflicts; return record pointer or 0.
effect(mmap) fn lk_selected_find(m:int,key:int)->int =
  let n=buf_u64(m,32) in n>1?iterate(lk_selected_find_step,n-1,0,m,key):0;

/// Compare padded input bytes p,n with fixed transport/context/project/package schema token k=1..4; return exact 0/1.
effect(mmap) fn lk_literal(p:int,n:int,k:int)->int =
  k==1 ? (n==30&&buf_u64(p,0)==7809632559044588391&&buf_u64(p,8)==7306916034288644141&&buf_u64(p,16)==7955940155979689005&&(buf_u64(p,24)&281474976710655)==54383672063344 ? 1 : 0) :
  k==2 ? (n==32&&buf_u64(p,0)==7809632559044588391&&buf_u64(p,8)==8026308900157353005&&buf_u64(p,16)==7594807799866291310&&buf_u64(p,24)==3564088267868828792 ? 1 : 0) :
  k==3 ? (n==30&&buf_u64(p,0)==7809632559044588391&&buf_u64(p,8)==8386658438904705069&&buf_u64(p,16)==8100131176265901101&&(buf_u64(p,24)&281474976710655)==54383671930740 ? 1 : 0) :
  k==4 ? (n==30&&buf_u64(p,0)==7809632559044588391&&buf_u64(p,8)==7306916034288644141&&buf_u64(p,16)==8100131176265901101&&(buf_u64(p,24)&281474976710655)==54383671930740 ? 1 : 0) : 0;
/// Append fixed canonical ASCII fragment k=1..15 to the scratch assembly; return m, preserving first error or record BOUND if it cannot fit.
effect(mmap) fn lk_label(m:int,k:int)->int =
  buf_u64(m,0)!=0 ? m : let n=buf_u64(m,72) in let p=m+851968+n in
  k==1 && n+23<=524280 ? (let w=buf_set_u64(p,0,7809632559044588391)+buf_set_u64(p,8,3271130047602193197)+buf_set_u64(p,16,2869133439165811) in lk_set(m,72,n+23+(w&0))) :
  k==2 && n+5<=524280 ? (let w=buf_set_u64(p,0,40356309350) in lk_set(m,72,n+5+(w&0))) :
  k==3 && n+31<=524280 ? (let w=buf_set_u64(p,0,7809632559044588391)+buf_set_u64(p,8,7306916034288644141)+buf_set_u64(p,16,8100131176265901101)+buf_set_u64(p,24,2869133439037300) in lk_set(m,72,n+31+(w&0))) :
  k==4 && n+31<=524280 ? (let w=buf_set_u64(p,0,7809632559044588391)+buf_set_u64(p,8,8386658438904705069)+buf_set_u64(p,16,8100131176265901101)+buf_set_u64(p,24,2869133439037300) in lk_set(m,72,n+31+(w&0))) :
  k==5 && n+8<=524280 ? (let w=buf_set_u64(p,0,681278730868322928) in lk_set(m,72,n+8+(w&0))) :
  k==6 && n+8<=524280 ? (let w=buf_set_u64(p,0,677060987100291440) in lk_set(m,72,n+8+(w&0))) :
  k==7 && n+11<=524280 ? (let w=buf_set_u64(p,0,8299401166110158707)+buf_set_u64(p,8,619621) in lk_set(m,72,n+11+(w&0))) :
  k==8 && n+9<=524280 ? (let w=buf_set_u64(p,0,8315178084276987250)+buf_set_u64(p,8,9) in lk_set(m,72,n+9+(w&0))) :
  k==9 && n+33<=524280 ? (let w=buf_set_u64(p,0,7809632559044588391)+buf_set_u64(p,8,8026308900157353005)+buf_set_u64(p,16,7594807799866291310)+buf_set_u64(p,24,3564088267868828792)+buf_set_u64(p,32,10) in lk_set(m,72,n+33+(w&0))) :
  k==10 && n+8<=524280 ? (let w=buf_set_u64(p,0,677066518935073392) in lk_set(m,72,n+8+(w&0))) :
  k==11 && n+7<=524280 ? (let w=buf_set_u64(p,0,2661253666464116) in lk_set(m,72,n+7+(w&0))) :
  k==12 && n+18<=524280 ? (let w=buf_set_u64(p,0,7593465222953660276)+buf_set_u64(p,8,8100116882380696942)+buf_set_u64(p,16,2420) in lk_set(m,72,n+18+(w&0))) :
  k==13 && n+25<=524280 ? (let w=buf_set_u64(p,0,7809632559044588391)+buf_set_u64(p,8,7306916034288644141)+buf_set_u64(p,16,3564088293386578989)+buf_set_u64(p,24,10) in lk_set(m,72,n+25+(w&0))) :
  k==14 && n+8<=524280 ? (let w=buf_set_u64(p,0,681301820780212067) in lk_set(m,72,n+8+(w&0))) :
  k==15 && n+5<=524280 ? (let w=buf_set_u64(p,0,40355980389) in lk_set(m,72,n+5+(w&0))) : lk_error(m,14);


/// Return the address of token pair i in the scratch tokenizer table; caller bounds i to the seven token slots.
effect(mmap) fn lk_tok(m:int,i:int)->int = m+256+i*16;
/// Split one TAB-delimited field in the current LF row into a pointer/length slot and advance cursor; return m, record FORMAT on excess fields.
effect(mmap) fn lk_split_step(m:int,i:int)->int =
  buf_u64(m,0)!=0?m:let p=buf_u64(m,160) in let end=buf_u64(m,152) in
  p>end?m:let n=buf_u64(m,144) in n>=7?lk_error(m,1):
  let q=bslice_find_u8(m,700416+p,end-p,9) in let len=q<0?end-p:q in
  let t=lk_tok(m,n) in let a=buf_set_u64(t,0,m+700416+p) in let b=buf_set_u64(t,8,len) in
  lk_set(lk_set(m,144,n+1+((a+b)&0)),160,p+len+1);
/// Check a token pair against exact schema literal k; return 0/1.
effect(mmap) fn lk_token_schema(t:int,k:int)->int = lk_literal(buf_u64(t,0),buf_u64(t,8),k);
/// Validate the five-field C fixture-context row, retain supplied profile/target/receipt pairs, advance phase; return m with FORMAT set on failure, no authentication.
effect(mmap) fn lk_context_row(m:int,n:int)->int =
  n!=5||lk_char(lk_tok(m,0),67)!=1||lk_token_schema(lk_tok(m,1),2)!=1||
  lk_id(lk_tok(m,2))!=1||lk_target(lk_tok(m,3))!=1||lk_hash_field(lk_tok(m,4))!=1?lk_error(m,1):
  let a=lk_pair_copy(m,96,lk_tok(m,2),0) in let b=lk_pair_copy(a,112,lk_tok(m,3),0) in
  lk_set(lk_pair_copy(b,128,lk_tok(m,4),0),24,3);
/// Validate seven-field U (root then catalog), schema and lexical fields, unique catalog ID/version. Store owner or first error in m.
effect(mmap) fn lk_unit_row(m:int,n:int)->int =
  let count=buf_u64(m,32) in let proj=count==0?1:0 in
  n!=7||lk_char(lk_tok(m,1),proj==1?80:76)!=1||
  lk_token_schema(lk_tok(m,2),proj==1?3:4)!=1||lk_id(lk_tok(m,3))!=1||
  lk_version(lk_tok(m,4))!=1||lk_path(lk_tok(m,5))!=1||lk_hash_field(lk_tok(m,6))!=1?lk_error(m,1):
  count>=65?lk_error(m,14):
  let u=lk_unit(m,count) in
  let a=lk_pair_copy(u,0,lk_tok(m,3),0) in let b=lk_pair_copy(a,16,lk_tok(m,4),0) in
  let c=lk_pair_copy(b,32,lk_tok(m,5),0) in let d=lk_pair_copy(c,48,lk_tok(m,6),0) in
  proj==0&&lk_find_version(m,d)!=0?lk_error(m,7):
  let e=buf_set_u64(d,64,proj==1?0:1) in
  let f=buf_set_u64(d,72,m+32768+buf_u64(m,40)*64) in
  let g=buf_set_u64(d,88,m+327680+buf_u64(m,48)*32) in
  let h=buf_set_u64(d,104,m+524288+buf_u64(m,56)*64) in
  lk_set(m,32,count+1+((e+f+g+h)&0));
/// Validate and append one F path/size/hash row for owner u; reject duplicate path, malformed data or file-table bounds; return scratch m.
effect(mmap) fn lk_file_row(m:int,n:int,u:int)->int =
  let v=n==4?lk_size(lk_tok(m,2)):0-1 in
  n!=4||lk_path(lk_tok(m,1))!=1||v<0||lk_hash_field(lk_tok(m,3))!=1?lk_error(m,1):
  let c=buf_u64(u,80) in let g=buf_u64(m,40) in
  c>=64||g>=4160?lk_error(m,14):
  lk_find(buf_u64(u,72),c,64,lk_tok(m,1))!=0?lk_error(m,2):
  let row=m+32768+g*64 in let a=lk_pair_copy(row,0,lk_tok(m,1),0) in
  let b=lk_pair_copy(a,16,lk_tok(m,2),0) in let d=lk_pair_copy(b,32,lk_tok(m,3),0) in
  let e=buf_set_u64(d,48,v) in let f=buf_set_u64(u,80,c+1+(e&0)) in lk_set(m,40,g+1+(f&0));
/// Validate and append one B path/lowercase-hex payload row for owner u; reject duplicate, malformed or table overflow; return m, no file opens.
effect(mmap) fn lk_blob_row(m:int,n:int,u:int)->int =
  n!=3||lk_path(lk_tok(m,1))!=1||lk_hex_len(lk_tok(m,2))<0?lk_error(m,1):
  let c=buf_u64(u,96) in let g=buf_u64(m,48) in c>=64||g>=4160?lk_error(m,14):
  lk_find(buf_u64(u,88),c,32,lk_tok(m,1))!=0?lk_error(m,4):
  let row=m+327680+g*32 in let a=lk_pair_copy(row,0,lk_tok(m,1),0) in
  let b=lk_pair_copy(a,16,lk_tok(m,2),0) in let f=buf_set_u64(u,96,c+1+(b&0)) in lk_set(m,48,g+1+(f&0));
/// Validate and append an R exact package ID/version/source-set digest requirement for owner u; reject duplicate ID or bound/shape error; return m.
effect(mmap) fn lk_req_row(m:int,n:int,u:int)->int =
  n!=4||lk_id(lk_tok(m,1))!=1||lk_version(lk_tok(m,2))!=1||lk_hash_field(lk_tok(m,3))!=1?lk_error(m,1):
  let c=buf_u64(u,112) in let g=buf_u64(m,56) in c>=32||g>=2080?lk_error(m,14):
  lk_find(buf_u64(u,104),c,64,lk_tok(m,1))!=0?lk_error(m,6):
  let row=m+524288+g*64 in let a=lk_pair_copy(row,0,lk_tok(m,1),0) in
  let b=lk_pair_copy(a,16,lk_tok(m,2),0) in let d=lk_pair_copy(b,32,lk_tok(m,3),0) in
  let f=buf_set_u64(u,112,c+1+(d&0)) in lk_set(m,56,g+1+(f&0));
/// Accept final L/M absent lock or L/P supplied hex bytes, store data and terminal phase; return m with FORMAT on malformed row.
effect(mmap) fn lk_lock_row(m:int,n:int)->int =
  buf_u64(m,32)==0?lk_error(m,1):
  n==2&&lk_char(lk_tok(m,1),77)==1?lk_set(lk_set(m,64,0),24,4):
  n==3&&lk_char(lk_tok(m,1),80)==1&&lk_hex_len(lk_tok(m,2))>=0?
  lk_set(lk_set(lk_set(lk_set(m,64,1),80,buf_u64(lk_tok(m,2),0)),88,lk_hex_len(lk_tok(m,2))*2),24,4):lk_error(m,1);
/// Dispatch U/F/B/R/L after header phases; return m with FORMAT set for unexpected row or absent owner.
effect(mmap) fn lk_data_row(m:int,n:int)->int =
  let tag=lk_tok(m,0) in let count=buf_u64(m,32) in
  lk_char(tag,85)==1?lk_unit_row(m,n):
  lk_char(tag,76)==1?lk_lock_row(m,n):
  count==0?lk_error(m,1):let u=lk_unit(m,count-1) in
  lk_char(tag,70)==1?lk_file_row(m,n,u):
  lk_char(tag,66)==1?lk_blob_row(m,n,u):
  lk_char(tag,82)==1?lk_req_row(m,n,u):lk_error(m,1);
/// Dispatch the next exact V/M/C header or data row according to parser phase; return scratch with first status preserved, reject rows after final L.
effect(mmap) fn lk_parse_row(m:int)->int =
  buf_u64(m,0)!=0?m:let n=buf_u64(m,144) in let phase=buf_u64(m,24) in
  phase==0?(n==2&&lk_char(lk_tok(m,0),86)==1&&lk_token_schema(lk_tok(m,1),1)==1?lk_set(m,24,1):lk_error(m,1)):
  phase==1?(n==2&&lk_char(lk_tok(m,0),77)==1&&lk_id(lk_tok(m,1))==1?lk_set(m,24,2):lk_error(m,1)):
  phase==2?lk_context_row(m,n):phase==3?lk_data_row(m,n):lk_error(m,1);
/// Find and split one LF row in accepted transport, dispatch and advance offset; return m preserving first format error.
effect(mmap) fn lk_line_step(m:int,i:int)->int =
  buf_u64(m,0)!=0?m:let p=buf_u64(m,16) in let len=buf_u64(m,8) in
  p==len?m:let q=bslice_find_u8(m,700416+p,len-p,10) in q<0?lk_error(m,1):
  let r=p+q in let a=lk_set(lk_set(lk_set(m,144,0),152,r),160,p) in
  let b=iterate(lk_split_step,8,a) in let c=lk_parse_row(b) in lk_set(c,16,r+1);
/// Read one bounded chunk from stdin into the transport buffer; state 0 continues, 1 means EOF, 2 read failure, 3 byte cap exceeded.
effect(mmap,read) fn lk_read_step(st:int,i:int,m:int)->int =
  st!=0?st:let n=buf_u64(m,8) in let got=sys_read(0,m+700416+n,131073-n) in
  got<0?2:got==0?1:n+got>131072?3:let w=buf_set_u64(m,8,n+got) in w&0;
/// Append n caller-owned bytes at p to the canonical assembly in scratch, cap 524280; return m and record BOUND on overflow.
effect(mmap) fn lk_add(m:int,p:int,n:int)->int =
  buf_u64(m,0)!=0?m:let a=buf_u64(m,72) in n<0||a+n>524280?lk_error(m,14):
  let w=bslice_copy_n(m+851968,a,p,0,n) in lk_set(m,72,a+n+(w&0));
/// Append a single byte to the bounded canonical assembly; return scratch pointer with first error status preserved.
effect(mmap) fn lk_byte(m:int,b:int)->int =
  buf_u64(m,0)!=0?m:let n=buf_u64(m,72) in n>=524280?lk_error(m,14):
  let w=buf_set_byte(m+851968,n,b) in lk_set(m,72,n+1+(w&0));
/// Append a pointer/length field and separator byte to canonical assembly; return m, inheriting bounded append status.
effect(mmap) fn lk_add_pair(m:int,t:int,sep:int)->int =
  lk_byte(lk_add(m,buf_u64(t,0),buf_u64(t,8)),sep);
/// Decode validated lowercase hex pair at index i into one byte of d; return destination pointer for chained decode.
effect(mmap) fn lk_decode_step(d:int,i:int,p:int)->int =
  let h=lk_hex(buf_byte(p,i*2)&255) in let l=lk_hex(buf_byte(p,i*2+1)&255) in
  let w=buf_set_byte(d,i,h*16+l) in d+(w&0);
/// Encode digest byte i as two lowercase ASCII hex digits in d; return destination pointer.
effect(mmap) fn lk_digest_hex_step(d:int,i:int,p:int)->int =
  let c=buf_byte(p,i)&255 in let a=c>>4 in let b=c&15 in
  let x=buf_set_byte(d,i*2,a<10?a+48:a+87) in let y=buf_set_byte(d,i*2+1,b<10?b+48:b+87) in d+((x+y)&0);
/// Hash n bytes at caller pointer p with initialized scratch SHA arena; return the 64-byte lowercase hex digest pointer; no file access.
effect(mmap) fn lk_digest(m:int,p:int,n:int)->int =
  let z=s256f_digest_buf_arena(m+1507328,p,n,m+1509376) in
  let a=iterate(lk_digest_hex_step,32,m+1509440+(z&0),m+1509376) in a;
/// Assemble canonical caller-supplied fixture profile/target/receipt bytes, compute their SHA-256 into context slot; return m, not an actual toolchain claim.
effect(mmap) fn lk_build_context(m:int)->int =
  let a=lk_label(lk_set(m,72,0),9) in let b=lk_add_pair(lk_label(a,10),m+96,10) in
  let c=lk_add_pair(lk_label(b,11),m+112,10) in let d=lk_add_pair(lk_label(c,12),m+128,10) in
  let h=lk_digest(d,m+851968,buf_u64(d,72)) in let w=bslice_copy_n(m+1509504,0,h,0,64) in m+(w&0);
/// Match declared file f to exact supplied payload of u, check byte count and SHA; return m with SOURCE_BYTES_MISMATCH/BOUND on failure, opening no named path.
effect(mmap) fn lk_verify_file(m:int,u:int,f:int)->int =
  let b=lk_find(buf_u64(u,88),buf_u64(u,96),32,f) in b==0?lk_error(m,4):
  let n=lk_hex_len(b+16) in n!=buf_u64(f,48)?lk_error(m,4):n>65536?lk_error(m,14):
  let d=m+1409024 in let a=n>0?iterate(lk_decode_step,n,d,buf_u64(b,16)):d in
  let h=lk_digest(m,a,n) in bslice_cmp_n(h,0,buf_u64(f,32),0,64)!=0?lk_error(m,4):m;
/// Choose next declared file by sorted path, verify its inert bytes, append canonical file row; return selected row pointer, preserve scratch error.
effect(mmap) fn lk_file_emit_step(prev:int,i:int,m:int,u:int)->int =
  buf_u64(m,0)!=0?prev:let f=lk_next(buf_u64(u,72),buf_u64(u,80),64,prev) in
  f==0?(lk_error(m,1)&0):let a=lk_verify_file(m,u,f) in
  let b=lk_add_pair(lk_add_pair(lk_add_pair(lk_label(a,2),f,9),f+16,9),f+32,10) in f+(b&0);
/// Choose next direct requirement by sorted package ID and append canonical requires row; return selected row pointer with scratch status.
effect(mmap) fn lk_req_emit_step(prev:int,i:int,m:int,u:int)->int =
  buf_u64(m,0)!=0?prev:let r=lk_next(buf_u64(u,104),buf_u64(u,112),64,prev) in
  r==0?(lk_error(m,1)&0):
  let a=lk_add_pair(lk_add_pair(lk_add_pair(lk_label(m,8),r,9),r+16,9),r+32,10) in r+(a&0);
/// Check one owner entry/file/payload set and source-set digest, then compute exact descriptor digest from sorted metadata; return m with first error set.
effect(mmap) fn lk_unit_verify(m:int,i:int)->int =
  buf_u64(m,0)!=0?m:let u=lk_unit(m,i) in let n=buf_u64(u,80) in
  n==0?lk_error(m,1):lk_find(buf_u64(u,72),n,64,u+32)==0?lk_error(m,3):
  n!=buf_u64(u,96)?lk_error(m,4):
  let a=lk_label(lk_set(m,72,0),1) in let f=iterate(lk_file_emit_step,n,0,a,u) in
  buf_u64(m+(f&0),0)!=0?m:let h=lk_digest(m,m+851968,buf_u64(m,72)) in
  bslice_cmp_n(h,0,buf_u64(u,48),0,64)!=0?lk_error(m,5):
  let kind=buf_u64(u,64) in
  let b=lk_label(lk_set(m,72,0),kind==0?4:3) in
  let c=lk_add_pair(lk_add_pair(lk_add_pair(lk_label(b,kind==0?5:6),u,9),u+16,9),u+32,10) in
  let d=lk_add_pair(lk_label(c,7),u+48,10) in let nr=buf_u64(u,112) in
  let z=nr>0?iterate(lk_req_emit_step,nr,0,d,u):0 in
  buf_u64(m+(z&0),0)!=0?m:let k=lk_digest(m,m+851968,buf_u64(m,72)) in
  let w=bslice_copy_n(u,128,k,0,64) in m+(w&0);
/// Find one exact reachable catalog version and digest, require one selected version per ID, mark target; return m with first graph error.
effect(mmap) fn lk_resolve_req(m:int,i:int,u:int)->int =
  buf_u64(m,0)!=0?m:let r=buf_u64(u,104)+i*64 in let target=lk_find_version(m,r) in
  target==0?lk_error(m,8):lk_eq(target+48,r+32)!=1?lk_error(m,9):
  let old=lk_selected_find(m,r) in old!=0&&old!=target?lk_error(m,10):
  let a=buf_set_u64(target,120,1) in let b=buf_set_u64(r,48,target+(a&0)) in m+(b&0);
/// Process each direct requirement of selected but not-yet-processed owner i, mark it processed; return scratch and preserve first dependency error.
effect(mmap) fn lk_resolve_unit(m:int,i:int)->int =
  buf_u64(m,0)!=0?m:let u=lk_unit(m,i) in
  buf_u64(u,120)!=1||buf_u64(u,192)!=0?m:
  let n=buf_u64(u,112) in let v=n>0?iterate(lk_resolve_req,n,m,u):m in
  let w=buf_set_u64(u,192,1) in v+(w&0);
/// Perform one bounded pass over all owner units, processing selected unprocessed requirements; return scratch with graph status.
effect(mmap) fn lk_resolve_pass(m:int,i:int)->int =
  buf_u64(m,0)!=0?m:iterate(lk_resolve_unit,buf_u64(m,32),m);
/// Fold whether target of requirement i has been removed as a dependency leaf; return 1 only while all examined targets are removed.
effect(mmap) fn lk_leaf_step(ok:int,i:int,u:int)->int =
  ok==0?0:let r=buf_u64(u,104)+i*64 in let v=buf_u64(r,48) in
  v!=0&&buf_u64(v,200)==1?1:0;
/// For selected catalog owner i+1, mark it removed when all selected direct targets have been removed or it has no requirements; return m.
effect(mmap) fn lk_leaf_unit(m:int,i:int)->int =
  let u=lk_unit(m,i+1) in buf_u64(u,120)!=1||buf_u64(u,200)!=0?m:
  let n=buf_u64(u,112) in let good=n==0?1:iterate(lk_leaf_step,n,1,u) in
  good!=1?m:let w=buf_set_u64(u,200,1) in m+(w&0);
/// Perform one bounded leaf-removal pass over catalog units, excluding root project; return scratch.
effect(mmap) fn lk_leaf_pass(m:int,i:int)->int =
  let n=buf_u64(m,32)-1 in n<=0?m:iterate(lk_leaf_unit,n,m);
/// After bounded leaf removal, record DEPENDENCY_CYCLE if selected catalog owner i+1 was not removed; return m.
effect(mmap) fn lk_cycle_check(m:int,i:int)->int =
  let u=lk_unit(m,i+1) in buf_u64(u,120)==1&&buf_u64(u,200)!=1?lk_error(m,11):m;
/// Select exact reachable package records; reject missing/digest/version conflicts and cycles. Return m (metadata only).
effect(mmap) fn lk_graph(m:int)->int =
  buf_u64(m,0)!=0?m:let w=buf_set_u64(lk_unit(m,0),120,1) in
  let a=iterate(lk_resolve_pass,buf_u64(m,32),m+(w&0)) in
  buf_u64(a,0)!=0?a:let n=buf_u64(a,32)-1 in n<=0?a:
  let b=iterate(lk_leaf_pass,n,a) in iterate(lk_cycle_check,n,b);
/// Accumulate count of selected catalog owner i+1 (project excluded); return updated integer count.
effect(mmap) fn lk_selected_count(acc:int,i:int,m:int)->int =
  acc+buf_u64(lk_unit(m,i+1),120);
/// Choose least selected catalog ID strictly after prev, preserving best pointer while scanning; return selected record pointer or 0.
effect(mmap) fn lk_next_selected_step(best:int,i:int,m:int,prev:int)->int =
  let u=lk_unit(m,i+1) in buf_u64(u,120)!=1||(prev!=0&&lk_cmp(u,prev)<=0)?best:
  best==0||lk_cmp(u,best)<0?u:best;
/// Return next selected catalog owner in canonical ascending package-ID order, or 0 when exhausted.
effect(mmap) fn lk_next_selected(m:int,prev:int)->int =
  let n=buf_u64(m,32)-1 in n<=0?0:iterate(lk_next_selected_step,n,0,m,prev);
/// Append exact project/package row using declared identity and computed descriptor digest; return bounded assembly scratch.
effect(mmap) fn lk_lock_unit(m:int,u:int)->int =
  let kind=buf_u64(u,64) in let a=lk_label(m,kind==0?5:6) in
  let b=lk_add_pair(lk_add_pair(lk_add_pair(lk_add_pair(a,u,9),u+16,9),u+32,9),u+48,9) in
  lk_byte(lk_add(b,u+128,64),10);
/// Append next selected package in canonical ID order; return its unit pointer and preserve assembly error.
effect(mmap) fn lk_lock_package_step(prev:int,i:int,m:int)->int =
  buf_u64(m,0)!=0?prev:let u=lk_next_selected(m,prev) in u==0?(lk_error(m,1)&0):
  let w=lk_lock_unit(m,u) in u+(w&0);
/// Append one next sorted exact direct edge for owner u with explicit project/package kind; return requirement pointer, preserving error.
effect(mmap) fn lk_lock_edge_step(prev:int,i:int,m:int,u:int)->int =
  buf_u64(m,0)!=0?prev:let r=lk_next(buf_u64(u,104),buf_u64(u,112),64,prev) in r==0?(lk_error(m,1)&0):
  let a=lk_label(lk_label(m,15),buf_u64(u,64)==0?5:6) in
  let b=lk_add_pair(lk_add_pair(lk_add_pair(lk_add_pair(a,u,9),r,9),r+16,9),r+32,10) in r+(b&0);
/// Append all direct edges for one owner in ascending dependency-ID order; return scratch, no actual source/compile execution.
effect(mmap) fn lk_edges(m:int,u:int)->int =
  let n=buf_u64(u,112) in n<=0?m:let z=iterate(lk_lock_edge_step,n,0,m,u) in m+(z&0);
/// Append all edges of next selected package sorted by ID; return owner pointer, preserving first status.
effect(mmap) fn lk_lock_edges_step(prev:int,i:int,m:int)->int =
  buf_u64(m,0)!=0?prev:let u=lk_next_selected(m,prev) in u==0?(lk_error(m,1)&0):
  let w=lk_edges(m,u) in u+(w&0);
/// Compare canonical assembly byte i with one supplied validated lock hex-byte pair; return accumulated 1 while equal, otherwise 0.
effect(mmap) fn lk_lock_cmp_step(ok:int,i:int,m:int,p:int)->int =
  ok==0?0:let b=buf_byte(m+851968,i)&255 in let h=lk_hex(buf_byte(p,i*2)&255) in
  let l=lk_hex(buf_byte(p,i*2+1)&255) in b==h*16+l?1:0;
/// Assemble canonical lock, compare supplied bytes exactly; return m with LOCK_MISSING/LOCK_MISMATCH on failure. Never emit a lock.
effect(mmap) fn lk_verify_lock(m:int)->int =
  buf_u64(m,0)!=0?m:buf_u64(m,64)!=1?lk_error(m,12):
  let a=lk_lock_unit(lk_label(lk_set(m,72,0),13),lk_unit(m,0)) in
  let b=lk_byte(lk_add(lk_label(a,14),m+1509504,64),10) in
  let n=buf_u64(m,32)-1 in let cnt=n>0?iterate(lk_selected_count,n,0,m):0 in
  let c=cnt>0?iterate(lk_lock_package_step,cnt,0,b):0 in
  let d=cnt>0?iterate(lk_lock_edges_step,cnt,0,m+(c&0)):0 in
  let e=lk_edges(m+(d&0),lk_unit(m,0)) in
  buf_u64(e,0)!=0?e:let len=buf_u64(e,72) in
  len*2!=buf_u64(e,88)?lk_error(e,13):
  iterate(lk_lock_cmp_step,len,1,e,buf_u64(e,80))!=1?lk_error(e,13):e;
/// Initialize hash arena, parse rows, verify supplied identities and reachable graph, compare lock; return m with first status.
effect(mmap) fn lk_check(m:int)->int =
  let a=s256f_arena_init(m+1507328) in
  let b=iterate(lk_line_step,buf_u64(m,8),m+(a&0)) in
  buf_u64(b,0)!=0?b:buf_u64(b,24)!=4||buf_u64(b,32)<1?lk_error(b,1):
  let c=lk_build_context(b) in
  let d=iterate(lk_unit_verify,buf_u64(c,32),c) in lk_verify_lock(lk_graph(d));
/// Write DATA_ONLY success or error category. Return 0 on full success write, 1 on data reject, 2 on IO status or failed/short success write.
effect(write) fn lk_report(code:int)->int =
  code==0?(sys_write(1,"GS_LOCAL_PACKAGE_LOCK=PASS DATA_ONLY\n",37)==37?0:2):
  let n=code==1?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=FORMAT\n",35):
    code==2?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=DUPLICATE_FILE\n",43):
    code==3?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=ENTRY_MISSING\n",42):
    code==4?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=SOURCE_BYTES_MISMATCH\n",50):
    code==5?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=SOURCE_SET_MISMATCH\n",48):
    code==6?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=DUPLICATE_REQUIREMENT\n",50):
    code==7?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=DUPLICATE_PACKAGE_VERSION\n",54):
    code==8?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=MISSING_PACKAGE_VERSION\n",52):
    code==9?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=DEPENDENCY_SOURCE_MISMATCH\n",55):
    code==10?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=VERSION_CONFLICT\n",45):
    code==11?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=DEPENDENCY_CYCLE\n",45):
    code==12?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=LOCK_MISSING\n",41):
    code==13?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=LOCK_MISMATCH\n",42):
    code==14?sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=BOUND\n",34):
    sys_write(2,"GS_LOCAL_PACKAGE_LOCK_ERROR=IO\n",31) in (code==15?2:1)+(n&0);
/// Read bounded stdin, verify supplied metadata/source bytes and lock, report status and exit. Never open names or execute sources.
effect(mmap,read,write,exit) fn main()->int =
  let m=sys_mmap_rw(2097152) in
  sys_exit(m<=0?lk_report(15):
    let r=iterate(lk_read_step,131073,0,m) in
    r!=1?lk_report(r==3?14:15):
    let z=lk_check(m) in lk_report(buf_u64(z,0)));
