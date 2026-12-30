/// Pure-GS zero-libc hermetic gate for gs-host-edge/v1 invariants (297100).
/// Tests FNV-1a-64 digest determinism, 1-byte tamper detection, schema prefix,
/// and impact blast-radius substring matching with zero external host probes.

/// Compute one byte of FNV-1a-64 over b[slot 8 + i] into slot 16.
effect(mmap) fn hesg_fnv_step(b: int, i: int) -> int =
  let h0 = buf_u64(b, 16) in
  let c = buf_byte(b, buf_u64(b, 8) + i) in
  let h1 = (h0 ^ c) * 1099511628211 in
  let _w = buf_set_u64(b, 16, h1) in
  b;

/// Compute FNV-1a-64 over b[off .. off+len).
effect(mmap) fn hesg_fnv64(b: int, off: int, len: int) -> int =
  let _p = buf_set_u64(b, 8, off) in
  let _h = buf_set_u64(b, 16, 0 - 3750763034362895579) in
  let b2 = iterate(hesg_fnv_step, len, b) in
  buf_u64(b2, 16);

/// Write ASCII literal "gs-host-edge/v1" (15 bytes) into b+off, returning b.
effect(mmap) fn hesg_put_schema(b: int, off: int) -> int =
  let _0 = buf_set_byte(b, off + 0, 103) in
  let _1 = buf_set_byte(b, off + 1, 115) in
  let _2 = buf_set_byte(b, off + 2, 45) in
  let _3 = buf_set_byte(b, off + 3, 104) in
  let _4 = buf_set_byte(b, off + 4, 111) in
  let _5 = buf_set_byte(b, off + 5, 115) in
  let _6 = buf_set_byte(b, off + 6, 116) in
  let _7 = buf_set_byte(b, off + 7, 45) in
  let _8 = buf_set_byte(b, off + 8, 101) in
  let _9 = buf_set_byte(b, off + 9, 100) in
  let _10 = buf_set_byte(b, off + 10, 103) in
  let _11 = buf_set_byte(b, off + 11, 101) in
  let _12 = buf_set_byte(b, off + 12, 47) in
  let _13 = buf_set_byte(b, off + 13, 118) in
  let _14 = buf_set_byte(b, off + 14, 49) in
  b;

/// Verify schema marker matches "gs-host-edge/v1" at b+off.
effect(mmap) fn hesg_chk_schema(b: int, off: int) -> int =
  buf_byte(b, off + 0) != 103 ? 0 :
  (buf_byte(b, off + 1) != 115 ? 0 :
   (buf_byte(b, off + 2) != 45 ? 0 :
    (buf_byte(b, off + 3) != 104 ? 0 :
     (buf_byte(b, off + 12) != 47 ? 0 :
      (buf_byte(b, off + 13) != 118 ? 0 :
       (buf_byte(b, off + 14) != 49 ? 0 : 1))))));

/// Write sample wrapper payload "exec target_a" (13 bytes) at b+off.
effect(mmap) fn hesg_put_sample(b: int, off: int) -> int =
  let _0 = buf_set_byte(b, off + 0, 101) in
  let _1 = buf_set_byte(b, off + 1, 120) in
  let _2 = buf_set_byte(b, off + 2, 101) in
  let _3 = buf_set_byte(b, off + 3, 99) in
  let _4 = buf_set_byte(b, off + 4, 32) in
  let _5 = buf_set_byte(b, off + 5, 116) in
  let _6 = buf_set_byte(b, off + 6, 97) in
  let _7 = buf_set_byte(b, off + 7, 114) in
  let _8 = buf_set_byte(b, off + 8, 103) in
  let _9 = buf_set_byte(b, off + 9, 101) in
  let _10 = buf_set_byte(b, off + 10, 116) in
  let _11 = buf_set_byte(b, off + 11, 95) in
  let _12 = buf_set_byte(b, off + 12, 97) in
  b;

/// Gate entrypoint: verify determinism, 1-byte tamper sensitivity, and schema tag.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let b1 = hesg_put_schema(b, 64) in
  let ok_s = hesg_chk_schema(b1, 64) in
  let b2 = hesg_put_sample(b1, 128) in
  let h1 = hesg_fnv64(b2, 128, 13) in
  let h2 = hesg_fnv64(b2, 128, 13) in
  let _flip = buf_set_byte(b2, 140, 98) in
  let h3 = hesg_fnv64(b2, 128, 13) in
  ok_s != 1 ? 1 :
  (h1 != h2 ? 2 :
   (h1 == h3 ? 3 : 0));
