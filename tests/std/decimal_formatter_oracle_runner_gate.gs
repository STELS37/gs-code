// Pure-GS zero-libc local oracle runner probe for GS-QA-DECIMAL-FORMATTER-LOCAL-ORACLE-RUNNER-V1.
// Projects exact wr_c/put_u/put_hex64 helpers from apps/pure-gs/game-loop and validates 1062 TSV cases.

/// Writes a single byte into the output buffer.
effect(mmap) fn wr_c(b:int, off:int, c:int) -> int =
  let w = buf_set_byte(b, off, c & 255) in
  off + 1 + (w & 0);

/// Append the low eight decimal digits; values below 100000000 omit leading zeroes,
/// larger supplied nonnegative values retain the entire padded eight-digit suffix.
effect(mmap) fn put_u_chunk(b:int, pos:int, v:int) -> int =
  let d7 = (v / 10000000) % 10 in
  let d6 = (v / 1000000) % 10 in
  let d5 = (v / 100000) % 10 in
  let d4 = (v / 10000) % 10 in
  let d3 = (v / 1000) % 10 in
  let d2 = (v / 100) % 10 in
  let d1 = (v / 10) % 10 in
  let d0 = v % 10 in
  let p7 = v >= 10000000 ? wr_c(b, pos, 48 + d7) : pos in
  let p6 = v >= 1000000 ? wr_c(b, p7, 48 + d6) : p7 in
  let p5 = v >= 100000 ? wr_c(b, p6, 48 + d5) : p6 in
  let p4 = v >= 10000 ? wr_c(b, p5, 48 + d4) : p5 in
  let p3 = v >= 1000 ? wr_c(b, p4, 48 + d3) : p4 in
  let p2 = v >= 100 ? wr_c(b, p3, 48 + d2) : p3 in
  let p1 = v >= 10 ? wr_c(b, p2, 48 + d1) : p2 in
  wr_c(b, p1, 48 + d0);

/// Append canonical decimal ASCII for a nonnegative signed-i64; legacy negatives clamp to zero.
/// The caller provides 19 backed bytes. At most three eight-digit chunks are needed;
/// the highest is unpadded and each lower chunk is padded to exactly eight digits.
effect(mmap) fn put_u(b:int, pos:int, x:int) -> int =
  let v = x < 0 ? 0 : x in
  v < 100000000 ? put_u_chunk(b, pos, v) :
  let hi = v / 100000000 in
  let start = hi < 100000000 ? put_u_chunk(b, pos, hi) :
    let top = put_u_chunk(b, pos, hi / 100000000) in
    put_u_chunk(b, top, hi) in
  put_u_chunk(b, start, v);

/// Formats a 64-bit integer as 16 lowercase hexadecimal characters.
effect(mmap) fn put_hex64(b:int, pos:int, x:int) -> int =
  let d0 = (x >> 60) & 15 in let c0 = d0 < 10 ? 48 + d0 : 87 + d0 in
  let d1 = (x >> 56) & 15 in let c1 = d1 < 10 ? 48 + d1 : 87 + d1 in
  let d2 = (x >> 52) & 15 in let c2 = d2 < 10 ? 48 + d2 : 87 + d2 in
  let d3 = (x >> 48) & 15 in let c3 = d3 < 10 ? 48 + d3 : 87 + d3 in
  let d4 = (x >> 44) & 15 in let c4 = d4 < 10 ? 48 + d4 : 87 + d4 in
  let d5 = (x >> 40) & 15 in let c5 = d5 < 10 ? 48 + d5 : 87 + d5 in
  let d6 = (x >> 36) & 15 in let c6 = d6 < 10 ? 48 + d6 : 87 + d6 in
  let d7 = (x >> 32) & 15 in let c7 = d7 < 10 ? 48 + d7 : 87 + d7 in
  let d8 = (x >> 28) & 15 in let c8 = d8 < 10 ? 48 + d8 : 87 + d8 in
  let d9 = (x >> 24) & 15 in let c9 = d9 < 10 ? 48 + d9 : 87 + d9 in
  let d10 = (x >> 20) & 15 in let c10 = d10 < 10 ? 48 + d10 : 87 + d10 in
  let d11 = (x >> 16) & 15 in let c11 = d11 < 10 ? 48 + d11 : 87 + d11 in
  let d12 = (x >> 12) & 15 in let c12 = d12 < 10 ? 48 + d12 : 87 + d12 in
  let d13 = (x >> 8) & 15 in let c13 = d13 < 10 ? 48 + d13 : 87 + d13 in
  let d14 = (x >> 4) & 15 in let c14 = d14 < 10 ? 48 + d14 : 87 + d14 in
  let d15 = x & 15 in let c15 = d15 < 10 ? 48 + d15 : 87 + d15 in
  let p0 = wr_c(b, pos, c0) in
  let p1 = wr_c(b, p0, c1) in
  let p2 = wr_c(b, p1, c2) in
  let p3 = wr_c(b, p2, c3) in
  let p4 = wr_c(b, p3, c4) in
  let p5 = wr_c(b, p4, c5) in
  let p6 = wr_c(b, p5, c6) in
  let p7 = wr_c(b, p6, c7) in
  let p8 = wr_c(b, p7, c8) in
  let p9 = wr_c(b, p8, c9) in
  let p10 = wr_c(b, p9, c10) in
  let p11 = wr_c(b, p10, c11) in
  let p12 = wr_c(b, p11, c12) in
  let p13 = wr_c(b, p12, c13) in
  let p14 = wr_c(b, p13, c14) in
  wr_c(b, p14, c15);

/// Fill a completely backed scratch region with a distinctive untouched-byte sentinel.
effect(mmap) fn gld_fill(p:int,i:int)->int =
  p+(buf_set_byte(p,32+i,167)&0);

/// Ensure every byte outside the exact produced output interval stays unchanged.
effect(mmap) fn gld_guard(ok:int,i:int,p:int,end:int)->int =
  ok!=1 ? 0 : let at=32+i in
  at>=64 && at<end ? 1 : buf_byte(p,at)==167 ? 1 : 0;

/// Invoke only the actual projected game formatter and adjacent hex helper on a synthetic i64.
/// Fixture input is one eight-byte little-endian value; no game, clock or simulation is called.
effect(mmap,read,write,exit) fn main()->int =
  let p=sys_mmap_rw(4096) in p<=0 ? sys_exit(99) :
  let n=sys_read(0,p,8) in n!=8 ? sys_exit(90) :
  let v=buf_u64(p,0) in let q=iterate(gld_fill,128,p) in
  let e=put_u(q,64,v) in e<65 || e>83 ? sys_exit(91) :
  let sep=wr_c(q,e,124) in sep!=e+1 ? sys_exit(92) :
  let h=put_hex64(q,sep,v) in h!=sep+16 ? sys_exit(93) :
  let end=wr_c(q,h,10) in end!=h+1 ? sys_exit(94) :
  buf_u64(q,0)!=v || iterate(gld_guard,128,1,q,end)!=1 ? sys_exit(95) :
  let got=sys_write(1,q+64,end-64) in sys_exit(got==end-64 ? 0 : 96);
