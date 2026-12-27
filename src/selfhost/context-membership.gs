// Canonical GS native-v1 function-membership checker.
// SHA-256 is the existing source-owned selfhost/sha256.gs implementation.
// This checker authenticates supplied canonical function BYTES at one ordinal
// against an independently pinned program root. It does not parse/prove the
// function, establish authority/freshness, or verify whole-program validity.
//
// Single u32-word region, little-endian physical storage:
// 0..191 SHA scratch; 192 result (1 accepted, 0 rejected); 193..199 scratch;
// 200..207 pinned root as eight numeric big-endian SHA words;
// 208..215 current digest; 224 count; 225 ordinal; 226 path node count;
// 227 function byte length; 256..831 canonical JSON scratch (2304 bytes).
// Nodes from word 832, LEAF FIRST, 258 words each:
// [level, child count, up to 32 digests of eight big-endian SHA words].
// Packed canonical function bytes immediately follow the path nodes.
// Count and ordinal are limited to u32; at most seven index levels.
// Every writable scratch value and SHA constant is initialized in GS.

/// Computes context-membership cm sha256 workspace word.
fn cm_sha256_workspace_word(i:int)->int =
  ints_get(ints(
    1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,
    3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,
    3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,
    2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,
    666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,
    2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,
    430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,
    1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298
  ),i,0);
/// Updates state for context-membership cm seed.
fn cm_seed(s:ints,i:int)->ints = ints_set(s,i,cm_sha256_workspace_word(i));
/// Computes updated state for context-membership cm initialize.
fn cm_initialize(s:ints)->ints
  = sha256_save_iv(iterate(cm_seed,96,iterate(arena_zero,200,s)));
/// Computes updated state for context-membership cm push.
fn cm_push(s:ints,c:int)->ints =
  let p=arena_get(s,193) in
  let at=256+u32_shr(p,2) in
  let shift=8*u32_and(p,3) in
  let mask=u32_shl(255,shift) in
  ints_set(ints_set(s,at,u32_or(u32_and(arena_get(s,at),u32_xor(mask,4294967295)),u32_shl(c,shift))),193,p+1);
// Exact ASCII fragments: {"children":[ ; ],"kind":"function-index","level": ;
// {"functionCount": ; ,"functionsRoot":" ; ","kind":"program","schema":"gs-code/native-v1"}
// Fixed byte tables avoid materializing dynamic text in the native region ABI.
/// Computes context-membership cm text byte.
fn cm_text_byte(tag:int,i:int)->int =
  tag==0 ? ints_get(ints(123,34,99,104,105,108,100,114,101,110,34,58,91),i,0) :
  tag==1 ? ints_get(ints(93,44,34,107,105,110,100,34,58,34,102,117,110,99,116,105,111,110,45,105,110,100,101,120,34,44,34,108,101,118,101,108,34,58),i,0) :
  tag==2 ? ints_get(ints(123,34,102,117,110,99,116,105,111,110,67,111,117,110,116,34,58),i,0) :
  tag==3 ? ints_get(ints(44,34,102,117,110,99,116,105,111,110,115,82,111,111,116,34,58,34),i,0) :
  ints_get(ints(34,44,34,107,105,110,100,34,58,34,112,114,111,103,114,97,109,34,44,34,115,99,104,101,109,97,34,58,34,103,115,45,99,111,100,101,47,110,97,116,105,118,101,45,118,49,34,125),i,0);
/// Runs iteration for context-membership cm text size.
fn cm_text_size(tag:int)->int = tag==0 ? 13 : tag==1 ? 34 : tag==2 ? 17 : tag==3 ? 18 : 48;
/// Computes updated state for context-membership cm text step.
fn cm_text_step(s:ints,i:int,tag:int)->ints = cm_push(s,cm_text_byte(tag,i));
/// Computes updated state for context-membership cm text.
fn cm_text(s:ints,tag:int)->ints = iterate(cm_text_step,cm_text_size(tag),s,tag);
/// Computes updated state for context-membership cm hex digit step.
fn cm_hex_step(s:ints,i:int,start:int)->ints =
  let digit=u32_and(u32_shr(arena_get(s,start+u32_shr(i,3)),28-4*u32_and(i,7)),15) in
  cm_push(s,digit<10?48+digit:87+digit);
/// Computes updated state for context-membership cm hex digit.
fn cm_hex(s:ints,start:int)->ints = iterate(cm_hex_step,64,s,start);
/// Computes updated state for context-membership cm child.
fn cm_child(s:ints,i:int,start:int)->ints =
  cm_push(cm_hex(cm_push(i==0?s:cm_push(s,44),34),start+8*i),34);
/// Updates state for context-membership cm node json.
fn cm_node_json(s:ints,start:int,children:int,level:int)->ints =
  let a=cm_text(ints_set(s,193,0),0) in
  let b=iterate(cm_child,children,a,start) in
  cm_push(cm_push(cm_text(b,1),48+level),125);
/// Runs iteration for context-membership cm difference.
fn cm_difference(a:int,i:int,s:ints,left:int,right:int)->int =
  u32_or(a,u32_xor(arena_get(s,left+i),arena_get(s,right+i)));
/// Returns whether context-membership cm equal.
fn cm_equal(s:ints,left:int,right:int)->bool = iterate(cm_difference,8,0,s,left,right)==0;
/// Updates state for context-membership cm save.
fn cm_save(s:ints)->ints = iterate(arena_copy_at,8,s,0,208);
/// Updates state for context-membership cm hash json.
fn cm_hash_json(s:ints)->ints = sha256_hash_range(s,256,arena_get(s,193));
/// Updates state for context-membership cm publish.
fn cm_publish(s:ints)->ints = ints_set(s,192,cm_equal(s,0,200)?1:0);
/// Computes context-membership cm stride.
fn cm_stride(level:int)->int =
  level==0?1:level==1?32:level==2?1024:level==3?32768:
  level==4?1048576:level==5?33554432:1073741824;
/// Computes context-membership cm levels.
fn cm_levels(count:int)->int =
  count<=32?1:count<=1024?2:count<=32768?3:count<=1048576?4:
  count<=33554432?5:count<=1073741824?6:7;
/// Computes updated state for context-membership cm path step.
fn cm_path_step(s:ints,level:int,count:int,ordinal:int)->ints =
  arena_get(s,192)!=1 ? s :
  let at=832+258*level in
  let stride=cm_stride(level) in
  let base=level>=6?0:u32_shl(u32_shr(ordinal,5*(level+1)),5*(level+1)) in
  let left=count-base in
  let extent=left<32*stride?left:32*stride in
  let children=u32_shr(extent-1,5*level)+1 in
  let selected=u32_and(u32_shr(ordinal,5*level),31) in
  arena_get(s,at)!=level || arena_get(s,at+1)!=children || selected>=children ||
    !cm_equal(s,208,at+2+8*selected) ? ints_set(s,192,0) :
  cm_save(cm_hash_json(cm_node_json(s,at+2,children,level)));
/// Computes context-membership cm power10.
fn cm_power10(i:int)->int =
  i==0?1000000000:i==1?100000000:i==2?10000000:i==3?1000000:
  i==4?100000:i==5?10000:i==6?1000:i==7?100:i==8?10:1;
/// Computes context-membership cm digit.
fn cm_digit(n:int,d:int)->int =
  n>=9*d?9:n>=8*d?8:n>=7*d?7:n>=6*d?6:n>=5*d?5:
  n>=4*d?4:n>=3*d?3:n>=2*d?2:n>=d?1:0;
/// Updates state for context-membership cm decimal step.
fn cm_decimal_step(s:ints,i:int)->ints =
  let n=arena_get(s,194) in let d=cm_power10(i) in let digit=cm_digit(n,d) in
  let next=ints_set(s,194,n-digit*d) in
  digit>0 || arena_get(s,195)!=0 || i==9 ? ints_set(cm_push(next,48+digit),195,1) : next;
/// Updates state for context-membership cm decimal.
fn cm_decimal(s:ints,n:int)->ints = iterate(cm_decimal_step,10,ints_set(ints_set(s,194,n),195,0));
/// Updates state for context-membership cm program json.
fn cm_program_json(s:ints,count:int)->ints =
  let a=cm_decimal(cm_text(ints_set(s,193,0),2),count) in
  let b=cm_hex(cm_text(a,3),208) in
  cm_text(b,4);
/// Computes updated state for context-membership cm finalize.
fn cm_finish(s:ints,count:int)->ints =
  arena_get(s,192)!=1 ? s :
  cm_publish(cm_hash_json(cm_program_json(s,count)));
/// Updates state for context-membership cm verify.
fn cm_verify(s:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<832 ? ints_set(s,192,0) :
    let count=arena_get(s,224) in let ordinal=arena_get(s,225) in
    let levels=arena_get(s,226) in let bytes=arena_get(s,227) in
    count<1 || count>4294967295 || ordinal<0 || ordinal>=count ||
      levels!=cm_levels(count) || bytes<1 || bytes>4294967295 ? ints_set(s,192,0) :
    let start=832+258*levels in
    start+arena_packed_words(bytes)>ints_len(s) ? ints_set(s,192,0) :
    let initialized=ints_set(cm_initialize(s),192,1) in
    let leaf=cm_save(sha256_hash_range(initialized,start,bytes)) in
    cm_finish(iterate(cm_path_step,levels,leaf,count,ordinal),count);
