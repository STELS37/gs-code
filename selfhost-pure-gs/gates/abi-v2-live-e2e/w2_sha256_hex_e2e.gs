// Pure-GS FIPS 180-4 SHA-256 + 64-byte lowercase hex encoder (W2 --sys-crypto E2E, effect=0)
// Workspace s:ints (192 i32 words, --regions 1 --scalars 0 --geo 192,0,0 --region-result):
//   [0..7]     chaining value / IV (output digest words H0..H7)
//   [8..15]    working state a..h
//   [16..31]   rolling 16-word message schedule
//   [32..95]   FIPS 180-4 round constants K[0..63]
//   [96..111]  padded message block (W[0..15])
//   [112]      input message byte length (0 for "", 3 for "abc")
//   [128..191] 64 lowercase ASCII hex digest bytes
fn m32(x:int)->int = x & 4294967295;
fn s32(x:int)->int =
  let u = x & 4294967295 in
  u >= 2147483648 ? u - 4294967296 : u;
fn rotr32(x:int,n:int)->int = m32((m32(x)>>n) | (m32(x)<<(32-n)));
fn w2_hex_nibble(v:int)->int = (v & 15) < 10 ? 48 + (v & 15) : 87 + (v & 15);
fn w2_get(s:ints,i:int)->int = m32(ints_get(s,i,0));
fn w2_set(s:ints,i:int,v:int)->ints = ints_set(s,i,s32(v));
fn w2_copy_iv(s:ints,i:int)->ints = w2_set(s,8+i,w2_get(s,i));
fn w2_acc(s:ints,i:int)->ints = w2_set(s,i,w2_get(s,i)+w2_get(s,8+i));
fn w2_sched_word(s:ints,i:int)->int =
  i < 16 ? w2_get(s,96+(i & 15)) :
  let w15 = w2_get(s,16+((i-15)&15)) in
  let w2 = w2_get(s,16+((i-2)&15)) in
  let s0 = rotr32(w15,7) ^ rotr32(w15,18) ^ (w15>>3) in
  let s1 = rotr32(w2,17) ^ rotr32(w2,19) ^ (w2>>10) in
  m32(w2_get(s,16+(i&15)) + s0 + w2_get(s,16+((i-7)&15)) + s1);
fn w2_round(s:ints,i:int)->ints =
  let a = w2_get(s,8) in
  let b = w2_get(s,9) in
  let c = w2_get(s,10) in
  let d = w2_get(s,11) in
  let e = w2_get(s,12) in
  let f = w2_get(s,13) in
  let g = w2_get(s,14) in
  let h = w2_get(s,15) in
  let j = i & 15 in
  let w = w2_sched_word(s,i) in
  let big1 = rotr32(e,6) ^ rotr32(e,11) ^ rotr32(e,25) in
  let ch = g ^ (e & (f ^ g)) in
  let t1 = m32(h + big1 + ch + w2_get(s,32+i) + w) in
  let big0 = rotr32(a,2) ^ rotr32(a,13) ^ rotr32(a,22) in
  let maj = (a & b) | (c & (a | b)) in
  let t2 = m32(big0 + maj) in
  w2_set(w2_set(w2_set(w2_set(w2_set(w2_set(w2_set(w2_set(w2_set(s,16+j,w),15,g),14,f),13,e),12,d+t1),11,c),10,b),9,a),8,t1+t2);
fn w2_hex_fill(s:ints,i:int)->ints =
  let word = w2_get(s, i >> 3) in
  let sh = (7 - (i & 7)) * 4 in
  ints_set(s, 128 + i, w2_hex_nibble(word >> sh));
fn main(s:ints)->ints =
  let size = w2_get(s,112) in
  let w0 = size == 3 ? 1633837952 : (0 - 2147483648) in
  let s1 = w2_set(w2_set(s,96,w0),111,size * 8) in
  iterate(w2_hex_fill,64,iterate(w2_acc,8,iterate(w2_round,64,iterate(w2_copy_iv,8,s1))));
