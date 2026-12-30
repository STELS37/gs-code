// Module: src/stdlib/wire.gs
// Role: Pure-GS byte-oriented wire encoding primitives over packed little-endian u32 word buffers.
// Returns: Status code (1 complete, 2 malformed, 3 output capacity, 4 geometry) and 8-word header slots.
// Effects: Pure in-memory reads/writes over caller-owned ints capacity; zero I/O, zero libc.
// Safety: Failure always publishes count=0; no host strings and strict caller-owned capacity bounds.
// Invariants: DET=2/2 pure-GS zero-libc, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
// Byte-oriented wire encodings. Input and output use packed little-endian
// u32 words, not host strings. Header: status, byte start, byte count,
// pending, accumulator, padding state, reserved, reserved.
// 1 complete; 2 malformed encoding; 3 output capacity; 4 argument geometry.
// A failure publishes count=0. Capacity belongs to the caller.
/// Header -> int ensures result.
fn wire_header()->int ensures result==8 = 8;
/// Status (s) -> int.
fn wire_status(s:ints)->int = ints_get(s,0,3);
/// Count (s) -> int.
fn wire_count(s:ints)->int = ints_get(s,2,0);
/// Pending (s) -> int.
fn wire_pending(s:ints)->int = ints_get(s,3,0);
/// Acc (s) -> int.
fn wire_acc(s:ints)->int = ints_get(s,4,0);
/// Zero (s, i) -> ints.
fn wire_zero(s:ints,i:int)->ints = ints_set(s,i,0);
/// Initialize (s) -> ints.
fn wire_init(s:ints)->ints = ints_set(ints_set(iterate(wire_zero,8,s),0,1),1,32);
/// Fail (s, status) -> ints.
fn wire_fail(s:ints,status:int)->ints = ints_set(ints_set(s,0,status),2,0);
/// State (s, p, a) -> ints.
fn wire_state(s:ints,p:int,a:int)->ints = ints_set(ints_set(s,3,p),4,a);
/// Byte (input, i) -> int.
fn wire_byte(input:ints,i:int)->int =
  u32_and(u32_shr(ints_get(input,u32_shr(i,2),0),8*u32_and(i,3)),255);
/// Put (s, i, c) -> ints.
fn wire_put(s:ints,i:int,c:int)->ints =
  let w=u32_shr(i,2) in let shift=8*u32_and(i,3) in
  let mask=u32_shl(255,shift) in
  ints_set(s,w,u32_or(u32_and(ints_get(s,w,0),u32_xor(mask,4294967295)),u32_shl(c,shift)));
/// Push (s, c) -> ints.
fn wire_push(s:ints,c:int)->ints =
  wire_status(s)!=1 ? s :
  let n=wire_count(s) in
  n>=4*ints_len(s)-32 ? wire_fail(s,3) : ints_set(wire_put(s,32+n,c),2,n+1);
/// Geometry (s, input, n) -> bool.
fn wire_geometry(s:ints,input:ints,n:int)->bool =
  ints_len(s)>=8 && n>=0 && n<=4294967295 && n<=4*ints_len(input);
/// B64 char (v, mode) -> int.
fn wire_b64_char(v:int,mode:int)->int =
  v<26 ? 65+v : v<52 ? 71+v : v<62 ? v-4 :
  v==62 ? (u32_and(mode,1)==1 ? 45 : 43) : (u32_and(mode,1)==1 ? 95 : 47);
/// B64 value (c, mode) -> int.
fn wire_b64_value(c:int,mode:int)->int =
  c>=65 && c<=90 ? c-65 : c>=97 && c<=122 ? c-71 :
  c>=48 && c<=57 ? c+4 :
  c==(u32_and(mode,1)==1 ? 45 : 43) ? 62 :
  c==(u32_and(mode,1)==1 ? 95 : 47) ? 63 : -1;
/// B64 quad (s, a, mode) -> ints.
fn wire_b64_quad(s:ints,a:int,mode:int)->ints =
  wire_push(wire_push(wire_push(wire_push(s,
    wire_b64_char(u32_shr(a,18),mode)),
    wire_b64_char(u32_and(u32_shr(a,12),63),mode)),
    wire_b64_char(u32_and(u32_shr(a,6),63),mode)),
    wire_b64_char(u32_and(a,63),mode));
/// B64 encode step (s, i, input, mode) -> ints.
fn wire_b64_encode_step(s:ints,i:int,input:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let p=wire_pending(s) in let a=256*wire_acc(s)+wire_byte(input,i) in
  p<2 ? wire_state(s,p+1,a) : wire_state(wire_b64_quad(s,a,mode),0,0);
/// B64 encode finish (s, mode) -> ints.
fn wire_b64_encode_finish(s:ints,mode:int)->ints =
  wire_status(s)!=1 || wire_pending(s)==0 ? s :
  let p=wire_pending(s) in let a=wire_acc(s) in
  p==1 ?
    let t=wire_push(wire_push(s,wire_b64_char(u32_shr(a,2),mode)),wire_b64_char(u32_shl(u32_and(a,3),4),mode)) in
    wire_state(mode<2 ? wire_push(wire_push(t,61),61) : t,0,0) :
    let t=wire_push(wire_push(wire_push(s,wire_b64_char(u32_shr(a,10),mode)),
      wire_b64_char(u32_and(u32_shr(a,4),63),mode)),wire_b64_char(u32_shl(u32_and(a,15),2),mode)) in
    wire_state(mode<2 ? wire_push(t,61) : t,0,0);
// Mode bits: bit 0 selects the URL alphabet; bit 1 omits padding.
/// Base64 encode (s, input, n, mode) -> ints.
fn wire_base64_encode(s:ints,input:ints,n:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) || mode<0 || mode>3 ? wire_fail(wire_init(s),4) :
    wire_b64_encode_finish(iterate(wire_b64_encode_step,n,wire_init(s),input,mode),mode);
/// B64 one (s, a) -> ints.
fn wire_b64_one(s:ints,a:int)->ints = wire_push(s,u32_shr(a,4));
/// B64 two (s, a) -> ints.
fn wire_b64_two(s:ints,a:int)->ints =
  wire_push(wire_push(s,u32_shr(a,10)),u32_and(u32_shr(a,2),255));
/// B64 three (s, a) -> ints.
fn wire_b64_three(s:ints,a:int)->ints =
  wire_push(wire_push(wire_push(s,u32_shr(a,16)),u32_and(u32_shr(a,8),255)),u32_and(a,255));
/// B64 pad (s, mode) -> ints.
fn wire_b64_pad(s:ints,mode:int)->ints =
  mode>=2 ? wire_fail(s,2) :
  let p=wire_pending(s) in let a=wire_acc(s) in let pad=ints_get(s,5,0) in
  pad==1 ? ints_set(s,5,2) : pad!=0 ? wire_fail(s,2) :
  p==2 && u32_and(a,15)==0 ? ints_set(wire_state(wire_b64_one(s,a),0,0),5,1) :
  p==3 && u32_and(a,3)==0 ? ints_set(wire_state(wire_b64_two(s,a),0,0),5,2) : wire_fail(s,2);
/// B64 decode step (s, i, input, mode) -> ints.
fn wire_b64_decode_step(s:ints,i:int,input:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let c=wire_byte(input,i) in
  c==61 ? wire_b64_pad(s,mode) :
  let v=wire_b64_value(c,mode) in
  v<0 || ints_get(s,5,0)!=0 ? wire_fail(s,2) :
  let p=wire_pending(s) in let a=64*wire_acc(s)+v in
  p<3 ? wire_state(s,p+1,a) : wire_state(wire_b64_three(s,a),0,0);
/// B64 decode finish (s, mode) -> ints.
fn wire_b64_decode_finish(s:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let p=wire_pending(s) in let a=wire_acc(s) in
  mode<2 ? (p==0 && ints_get(s,5,0)!=1 ? s : wire_fail(s,2)) :
  p==0 ? s :
  p==2 && u32_and(a,15)==0 ? wire_state(wire_b64_one(s,a),0,0) :
  p==3 && u32_and(a,3)==0 ? wire_state(wire_b64_two(s,a),0,0) : wire_fail(s,2);
/// Base64 decode (s, input, n, mode) -> ints.
fn wire_base64_decode(s:ints,input:ints,n:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) || mode<0 || mode>3 ? wire_fail(wire_init(s),4) :
    wire_b64_decode_finish(iterate(wire_b64_decode_step,n,wire_init(s),input,mode),mode);
/// Hex value (c) -> int.
fn wire_hex_value(c:int)->int =
  c>=48 && c<=57 ? c-48 : c>=65 && c<=70 ? c-55 : c>=97 && c<=102 ? c-87 : -1;
/// Hex char (v, mode) -> int.
fn wire_hex_char(v:int,mode:int)->int =
  v<0 || v>15 ? -1 : v<10 ? 48+v : mode==1 ? 87+v : 55+v;
/// Alnum (c) -> bool.
fn wire_alnum(c:int)->bool = (c>=48 && c<=57) || (c>=65 && c<=90) || (c>=97 && c<=122);
/// Unreserved (c, mode) -> bool.
fn wire_unreserved(c:int,mode:int)->bool =
  wire_alnum(c) || c==45 || c==46 || c==95 || c==(mode==1 ? 42 : 126);
/// Percent encode step (s, i, input, mode) -> ints.
fn wire_percent_encode_step(s:ints,i:int,input:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let c=wire_byte(input,i) in
  wire_unreserved(c,mode) ? wire_push(s,c) :
  mode==1 && c==32 ? wire_push(s,43) :
  wire_push(wire_push(wire_push(s,37),wire_hex_char(u32_shr(c,4),0)),wire_hex_char(u32_and(c,15),0));
/// Percent encode (s, input, n, mode) -> ints.
fn wire_percent_encode(s:ints,input:ints,n:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) || mode<0 || mode>1 ? wire_fail(wire_init(s),4) :
    iterate(wire_percent_encode_step,n,wire_init(s),input,mode);
/// Percent decode step (s, i, input, mode) -> ints.
fn wire_percent_decode_step(s:ints,i:int,input:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let c=wire_byte(input,i) in let p=wire_pending(s) in
  p==0 ? (c==37 ? wire_state(s,1,0) : wire_push(s,mode==1 && c==43 ? 32 : c)) :
  let h=wire_hex_value(c) in
  h<0 ? wire_fail(s,2) :
  p==1 ? wire_state(s,2,h) : wire_state(wire_push(s,16*wire_acc(s)+h),0,0);
/// Finish pairs (s) -> ints.
fn wire_finish_pairs(s:ints)->ints =
  wire_status(s)==1 && wire_pending(s)!=0 ? wire_fail(s,2) : s;
/// Percent decode (s, input, n, mode) -> ints.
fn wire_percent_decode(s:ints,input:ints,n:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) || mode<0 || mode>1 ? wire_fail(wire_init(s),4) :
    wire_finish_pairs(iterate(wire_percent_decode_step,n,wire_init(s),input,mode));
/// Hex encode step (s, i, input, mode) -> ints.
fn wire_hex_encode_step(s:ints,i:int,input:ints,mode:int)->ints =
  wire_status(s)!=1 ? s :
  let c=wire_byte(input,i) in wire_push(wire_push(s,wire_hex_char(u32_shr(c,4),mode)),wire_hex_char(u32_and(c,15),mode));
/// Hex encode (s, input, n, mode) -> ints.
fn wire_hex_encode(s:ints,input:ints,n:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) || mode<0 || mode>1 ? wire_fail(wire_init(s),4) :
    iterate(wire_hex_encode_step,n,wire_init(s),input,mode);
/// Hex decode step (s, i, input) -> ints.
fn wire_hex_decode_step(s:ints,i:int,input:ints)->ints =
  wire_status(s)!=1 ? s :
  let h=wire_hex_value(wire_byte(input,i)) in
  h<0 ? wire_fail(s,2) :
  wire_pending(s)==0 ? wire_state(s,1,h) : wire_state(wire_push(s,16*wire_acc(s)+h),0,0);
/// Hex decode (s, input, n) -> ints.
fn wire_hex_decode(s:ints,input:ints,n:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<8 ? wire_fail(s,3) :
    !wire_geometry(s,input,n) ? wire_fail(wire_init(s),4) :
    wire_finish_pairs(iterate(wire_hex_decode_step,n,wire_init(s),input));
// A single native executable exposes the six transforms. All parsing,
// validation, bit packing and output selection are owned by this source.
/// Transform (s, input, n, ...) -> ints.
fn wire_transform(s:ints,input:ints,n:int,operation:int,mode:int)->ints
  ensures ints_len(result)==ints_len(s)
  = operation==0 ? wire_base64_encode(s,input,n,mode) :
    operation==1 ? wire_base64_decode(s,input,n,mode) :
    operation==2 ? wire_percent_encode(s,input,n,mode) :
    operation==3 ? wire_percent_decode(s,input,n,mode) :
    operation==4 ? wire_hex_encode(s,input,n,mode) :
    operation==5 && mode==0 ? wire_hex_decode(s,input,n) : wire_fail(s,4);
