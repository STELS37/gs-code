// Pure-GS zero-libc fleet binary parity sync helper (port of gs-fleet-parity-sync.py).
// Location: tools/gs-fleet-monitor/gs_fleet_parity_sync.gs
// Contracts: fn params <= 6, iterate() nargs <= 6, zero libc, zero base64, O_NOFOLLOW.
// Fixed 64 KiB mmap arena layout:
//   0..255     SHA-256 K[0..63] (u32 words packed at i*4) -> actually u64-aligned? Store as 64*8=512 bytes at 0..511.
//   512..1023  SHA-256 message schedule W[0..63] (64*8 = 512 bytes)
//   1024..1087 SHA-256 state H[0..7] (8*8 = 64 bytes)
//   1088..1151 working vars a..h (8*8 = 64 bytes)
//   1152..1215 64-byte message block
//   1216..1279 hex output buffer (64 bytes)
//   1280..1343 manifest expected digest (64 hex bytes)
//   1344..1407 source actual digest (64 hex bytes)
//   1408..1471 dest actual digest (64 hex bytes)
//   1536..1663 output text buffer
//   2048..4095 general scratch / path buffer

/// fps_u32: mask value to unsigned 32-bit integer.
fn fps_u32(x:int) -> int = x & 4294967295;

/// fps_rotr32: rotate 32-bit integer right by n bits.
fn fps_rotr32(x:int, n:int) -> int =
  let v = x & 4294967295 in
  ((v >> n) | (v << (32 - n))) & 4294967295;

/// fps_sb: store low byte into arena at offset o.
effect(mmap) fn fps_sb(b:int, o:int, v:int) -> int =
  buf_set_byte(b, o, v & 255);

/// fps_gb: load unsigned byte from arena at offset o.
effect(mmap) fn fps_gb(b:int, o:int) -> int =
  buf_byte(b, o) & 255;

/// fps_wr64: store 64-bit word into arena and return 0.
effect(mmap) fn fps_wr64(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

/// fps_rd64: load 64-bit word from arena at offset o.
effect(mmap) fn fps_rd64(b:int, o:int) -> int =
  buf_u64(b, o);

/// fps_set_k: store SHA-256 round constant k at index idx.
effect(mmap) fn fps_set_k(b:int, idx:int, k:int) -> int =
  fps_wr64(b, idx * 8, k & 4294967295);

/// fps_init_k0: populate SHA-256 constants K[0..15].
effect(mmap) fn fps_init_k0(b:int) -> int =
  let z0 = fps_set_k(b, 0, 1116352408) in
  let z1 = fps_set_k(b, 1, 1899447441) in
  let z2 = fps_set_k(b, 2, 3049323471) in
  let z3 = fps_set_k(b, 3, 3921009573) in
  let z4 = fps_set_k(b, 4, 961987163) in
  let z5 = fps_set_k(b, 5, 1508970993) in
  let z6 = fps_set_k(b, 6, 2453635748) in
  let z7 = fps_set_k(b, 7, 2870763221) in
  let z8 = fps_set_k(b, 8, 3624381080) in
  let z9 = fps_set_k(b, 9, 310598401) in
  let z10 = fps_set_k(b, 10, 607225278) in
  let z11 = fps_set_k(b, 11, 1426881987) in
  let z12 = fps_set_k(b, 12, 1925078388) in
  let z13 = fps_set_k(b, 13, 2162078206) in
  let z14 = fps_set_k(b, 14, 2614888103) in
  let z15 = fps_set_k(b, 15, 3248222580) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// fps_init_k1: populate SHA-256 constants K[16..31].
effect(mmap) fn fps_init_k1(b:int) -> int =
  let z0 = fps_set_k(b, 16, 3835390401) in
  let z1 = fps_set_k(b, 17, 4022224774) in
  let z2 = fps_set_k(b, 18, 264347078) in
  let z3 = fps_set_k(b, 19, 604807628) in
  let z4 = fps_set_k(b, 20, 770255983) in
  let z5 = fps_set_k(b, 21, 1249150122) in
  let z6 = fps_set_k(b, 22, 1555081692) in
  let z7 = fps_set_k(b, 23, 1996064986) in
  let z8 = fps_set_k(b, 24, 2554220882) in
  let z9 = fps_set_k(b, 25, 2821834349) in
  let z10 = fps_set_k(b, 26, 2952996808) in
  let z11 = fps_set_k(b, 27, 3210313671) in
  let z12 = fps_set_k(b, 28, 3336571891) in
  let z13 = fps_set_k(b, 29, 3584528711) in
  let z14 = fps_set_k(b, 30, 113926993) in
  let z15 = fps_set_k(b, 31, 338241895) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// fps_init_k2: populate SHA-256 constants K[32..47].
effect(mmap) fn fps_init_k2(b:int) -> int =
  let z0 = fps_set_k(b, 32, 666307205) in
  let z1 = fps_set_k(b, 33, 773529912) in
  let z2 = fps_set_k(b, 34, 1294757372) in
  let z3 = fps_set_k(b, 35, 1396182291) in
  let z4 = fps_set_k(b, 36, 1695183700) in
  let z5 = fps_set_k(b, 37, 1986661051) in
  let z6 = fps_set_k(b, 38, 2177026350) in
  let z7 = fps_set_k(b, 39, 2456956037) in
  let z8 = fps_set_k(b, 40, 2730485921) in
  let z9 = fps_set_k(b, 41, 2820302411) in
  let z10 = fps_set_k(b, 42, 3259730800) in
  let z11 = fps_set_k(b, 43, 3345764771) in
  let z12 = fps_set_k(b, 44, 3516065817) in
  let z13 = fps_set_k(b, 45, 3600352804) in
  let z14 = fps_set_k(b, 46, 4094571909) in
  let z15 = fps_set_k(b, 47, 275423344) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// fps_init_k3: populate SHA-256 constants K[48..63].
effect(mmap) fn fps_init_k3(b:int) -> int =
  let z0 = fps_set_k(b, 48, 430227734) in
  let z1 = fps_set_k(b, 49, 506948616) in
  let z2 = fps_set_k(b, 50, 659060556) in
  let z3 = fps_set_k(b, 51, 883997877) in
  let z4 = fps_set_k(b, 52, 958139571) in
  let z5 = fps_set_k(b, 53, 1322822218) in
  let z6 = fps_set_k(b, 54, 1537002063) in
  let z7 = fps_set_k(b, 55, 1747873779) in
  let z8 = fps_set_k(b, 56, 1955562222) in
  let z9 = fps_set_k(b, 57, 2024104815) in
  let z10 = fps_set_k(b, 58, 2227730452) in
  let z11 = fps_set_k(b, 59, 2361852424) in
  let z12 = fps_set_k(b, 60, 2428436474) in
  let z13 = fps_set_k(b, 61, 2756734187) in
  let z14 = fps_set_k(b, 62, 3204031479) in
  let z15 = fps_set_k(b, 63, 3329325298) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15) & 0;

/// fps_sha_init_h: initialize SHA-256 H[0..7] state registers in arena.
effect(mmap) fn fps_sha_init_h(b:int) -> int =
  let z0 = fps_wr64(b, 1024, 1779033703) in
  let z1 = fps_wr64(b, 1032, 3144134277) in
  let z2 = fps_wr64(b, 1040, 1013904242) in
  let z3 = fps_wr64(b, 1048, 2773480762) in
  let z4 = fps_wr64(b, 1056, 1359893119) in
  let z5 = fps_wr64(b, 1064, 2600822924) in
  let z6 = fps_wr64(b, 1072, 528734635) in
  let z7 = fps_wr64(b, 1080, 1541459225) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// fps_load_w_step: load big-endian 32-bit word i from block at 1152 into W[i].
effect(mmap) fn fps_load_w_step(b:int, i:int) -> int =
  let bo = 1152 + i * 4 in
  let w = (fps_gb(b, bo) << 24) | (fps_gb(b, bo + 1) << 16) | (fps_gb(b, bo + 2) << 8) | fps_gb(b, bo + 3) in
  let z = fps_wr64(b, 512 + i * 8, w & 4294967295) in
  b + z;

/// fps_expand_w_step: compute SHA-256 message schedule word W[i+16] for i in 0..47.
effect(mmap) fn fps_expand_w_step(b:int, i:int) -> int =
  let idx = i + 16 in
  let w15 = fps_rd64(b, 512 + (idx - 15) * 8) in
  let w2 = fps_rd64(b, 512 + (idx - 2) * 8) in
  let w16 = fps_rd64(b, 512 + (idx - 16) * 8) in
  let w7 = fps_rd64(b, 512 + (idx - 7) * 8) in
  let s0 = fps_rotr32(w15, 7) ^ fps_rotr32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = fps_rotr32(w2, 17) ^ fps_rotr32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  let wi = (w16 + s0 + w7 + s1) & 4294967295 in
  let z = fps_wr64(b, 512 + idx * 8, wi) in
  b + z;

/// fps_round_step: execute one SHA-256 compression round i on working vars at 1088.
effect(mmap) fn fps_round_step(b:int, i:int) -> int =
  let va = fps_rd64(b, 1088) in
  let vb = fps_rd64(b, 1096) in
  let vc = fps_rd64(b, 1104) in
  let vd = fps_rd64(b, 1112) in
  let ve = fps_rd64(b, 1120) in
  let vf = fps_rd64(b, 1128) in
  let vg = fps_rd64(b, 1136) in
  let vh = fps_rd64(b, 1144) in
  let s1 = fps_rotr32(ve, 6) ^ fps_rotr32(ve, 11) ^ fps_rotr32(ve, 25) in
  let ch = (ve & vf) ^ ((ve ^ 4294967295) & vg) in
  let ki = fps_rd64(b, i * 8) in
  let wi = fps_rd64(b, 512 + i * 8) in
  let t1 = (vh + s1 + ch + ki + wi) & 4294967295 in
  let s0 = fps_rotr32(va, 2) ^ fps_rotr32(va, 13) ^ fps_rotr32(va, 22) in
  let maj = (va & vb) ^ (va & vc) ^ (vb & vc) in
  let t2 = (s0 + maj) & 4294967295 in
  let z0 = fps_wr64(b, 1144, vg) in
  let z1 = fps_wr64(b, 1136, vf) in
  let z2 = fps_wr64(b, 1128, ve) in
  let z3 = fps_wr64(b, 1120, (vd + t1) & 4294967295) in
  let z4 = fps_wr64(b, 1112, vc) in
  let z5 = fps_wr64(b, 1104, vb) in
  let z6 = fps_wr64(b, 1096, va) in
  let z7 = fps_wr64(b, 1088, (t1 + t2) & 4294967295) in
  b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0);

/// fps_copy_h_to_v: copy H[i] into working var V[i].
effect(mmap) fn fps_copy_h_to_v(b:int, i:int) -> int =
  let z = fps_wr64(b, 1088 + i * 8, fps_rd64(b, 1024 + i * 8)) in
  b + z;

/// fps_add_v_to_h: accumulate working var V[i] back into H[i] mod 2^32.
effect(mmap) fn fps_add_v_to_h(b:int, i:int) -> int =
  let nv = (fps_rd64(b, 1024 + i * 8) + fps_rd64(b, 1088 + i * 8)) & 4294967295 in
  let z = fps_wr64(b, 1024 + i * 8, nv) in
  b + z;

/// fps_sha_compress: compress the 64-byte block at arena offset 1152.
effect(mmap) fn fps_sha_compress(b:int) -> int =
  let b1 = iterate(fps_load_w_step, 16, b) in
  let b2 = iterate(fps_expand_w_step, 48, b1) in
  let b3 = iterate(fps_copy_h_to_v, 8, b2) in
  let b4 = iterate(fps_round_step, 64, b3) in
  iterate(fps_add_v_to_h, 8, b4);

/// fps_zero_block_step: zero one byte of the 64-byte SHA-256 block at 1152.
effect(mmap) fn fps_zero_block_step(b:int, i:int) -> int =
  let z = fps_sb(b, 1152 + i, 0) in
  b + (z & 0);

/// fps_hex_nibble: convert 4-bit nibble to lowercase ASCII hex digit.
fn fps_hex_nibble(n:int) -> int =
  let v = n & 15 in
  v < 10 ? (48 + v) : (87 + v);

/// fps_write_hex_word: write 8 lowercase hex chars for H[i] into dst + i*8.
effect(mmap) fn fps_write_hex_word(b:int, dst:int, i:int) -> int =
  let w = fps_rd64(b, 1024 + i * 8) & 4294967295 in
  let o = dst + i * 8 in
  let z0 = fps_sb(b, o + 0, fps_hex_nibble((w >> 28) & 15)) in
  let z1 = fps_sb(b, o + 1, fps_hex_nibble((w >> 24) & 15)) in
  let z2 = fps_sb(b, o + 2, fps_hex_nibble((w >> 20) & 15)) in
  let z3 = fps_sb(b, o + 3, fps_hex_nibble((w >> 16) & 15)) in
  let z4 = fps_sb(b, o + 4, fps_hex_nibble((w >> 12) & 15)) in
  let z5 = fps_sb(b, o + 5, fps_hex_nibble((w >> 8) & 15)) in
  let z6 = fps_sb(b, o + 6, fps_hex_nibble((w >> 4) & 15)) in
  let z7 = fps_sb(b, o + 7, fps_hex_nibble(w & 15)) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// fps_write_hex_step: adapter for iterate() to format H[0..7] at arena offset 1216.
effect(mmap) fn fps_write_hex_step(b:int, i:int) -> int =
  let z = fps_write_hex_word(b, 1216, i) in
  b + z;

/// fps_sha_pad_short: hash short message already placed at 1152 with length mlen (<= 55).
effect(mmap) fn fps_sha_pad_short(b:int, mlen:int) -> int =
  let z0 = fps_init_k0(b) in
  let z1 = fps_init_k1(b) in
  let z2 = fps_init_k2(b) in
  let z3 = fps_init_k3(b) in
  let z4 = fps_sha_init_h(b) in
  let z5 = fps_sb(b, 1152 + mlen, 128) in
  let bits = mlen * 8 in
  let z6 = fps_sb(b, 1152 + 60, (bits >> 24) & 255) in
  let z7 = fps_sb(b, 1152 + 61, (bits >> 16) & 255) in
  let z8 = fps_sb(b, 1152 + 62, (bits >> 8) & 255) in
  let z9 = fps_sb(b, 1152 + 63, bits & 255) in
  let b2 = fps_sha_compress(b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9) & 0)) in
  iterate(fps_write_hex_step, 8, b2);

/// fps_copy64_step: copy 1 byte from src_off to dst_off within arena.
effect(mmap) fn fps_copy64_step(b:int, src_off:int, dst_off:int, i:int) -> int =
  let z = fps_sb(b, dst_off + i, fps_gb(b, src_off + i)) in
  z & 0;

/// fps_copy_hex_to: copy 64-byte digest from 1216 to target offset.
effect(mmap) fn fps_copy_hex_to(b:int, dst_off:int) -> int =
  let z0 = fps_wr64(b, dst_off + 0, fps_rd64(b, 1216 + 0)) in
  let z1 = fps_wr64(b, dst_off + 8, fps_rd64(b, 1216 + 8)) in
  let z2 = fps_wr64(b, dst_off + 16, fps_rd64(b, 1216 + 16)) in
  let z3 = fps_wr64(b, dst_off + 24, fps_rd64(b, 1216 + 24)) in
  let z4 = fps_wr64(b, dst_off + 32, fps_rd64(b, 1216 + 32)) in
  let z5 = fps_wr64(b, dst_off + 40, fps_rd64(b, 1216 + 40)) in
  let z6 = fps_wr64(b, dst_off + 48, fps_rd64(b, 1216 + 48)) in
  let z7 = fps_wr64(b, dst_off + 56, fps_rd64(b, 1216 + 56)) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0;

/// fps_eq64: compare two 64-byte digests at arena offsets off_a and off_b (returns 1 if equal).
effect(mmap) fn fps_eq64(b:int, off_a:int, off_b:int) -> int =
  let d0 = fps_rd64(b, off_a + 0) ^ fps_rd64(b, off_b + 0) in
  let d1 = fps_rd64(b, off_a + 8) ^ fps_rd64(b, off_b + 8) in
  let d2 = fps_rd64(b, off_a + 16) ^ fps_rd64(b, off_b + 16) in
  let d3 = fps_rd64(b, off_a + 24) ^ fps_rd64(b, off_b + 24) in
  let d4 = fps_rd64(b, off_a + 32) ^ fps_rd64(b, off_b + 32) in
  let d5 = fps_rd64(b, off_a + 40) ^ fps_rd64(b, off_b + 40) in
  let d6 = fps_rd64(b, off_a + 48) ^ fps_rd64(b, off_b + 48) in
  let d7 = fps_rd64(b, off_a + 56) ^ fps_rd64(b, off_b + 56) in
  (d0 | d1 | d2 | d3 | d4 | d5 | d6 | d7) == 0 ? 1 : 0;

/// fps_decide_action: 0=SKIP_MATCH, 1=PROMOTE_NEEDED, 2=REJECT_TAMPER.
effect(mmap) fn fps_decide_action(b:int, src_sz:int, dst_sz:int, exp_sz:int) -> int =
  let src_ok = (src_sz == exp_sz) ? fps_eq64(b, 1280, 1344) : 0 in
  src_ok == 0 ? 2 : (
    let dst_ok = (dst_sz == exp_sz) ? fps_eq64(b, 1280, 1408) : 0 in
    dst_ok == 1 ? 0 : 1
  );

/// fps_atomic_open_nofollow: open target path with O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW (131649).
effect(io) fn fps_atomic_open_nofollow(path_ptr:int) -> int =
  openat(-100, path_ptr, 131649, 493);

/// fps_check_abc_hex: verify digest at 1216 equals SHA-256("abc").
effect(mmap) fn fps_check_abc_hex(b:int) -> int =
  let ok0 = (fps_gb(b, 1216 + 0) == 98) && (fps_gb(b, 1216 + 1) == 97) && (fps_gb(b, 1216 + 2) == 55) && (fps_gb(b, 1216 + 3) == 56) in
  let ok1 = (fps_gb(b, 1216 + 4) == 49) && (fps_gb(b, 1216 + 5) == 54) && (fps_gb(b, 1216 + 6) == 98) && (fps_gb(b, 1216 + 7) == 102) in
  let ok2 = (fps_gb(b, 1216 + 60) == 49) && (fps_gb(b, 1216 + 61) == 53) && (fps_gb(b, 1216 + 62) == 97) && (fps_gb(b, 1216 + 63) == 100) in
  (ok0 && ok1 && ok2) ? 1 : 0;

/// fps_check_empty_hex: verify digest at 1216 equals SHA-256("").
effect(mmap) fn fps_check_empty_hex(b:int) -> int =
  let ok0 = (fps_gb(b, 1216 + 0) == 101) && (fps_gb(b, 1216 + 1) == 51) && (fps_gb(b, 1216 + 2) == 98) && (fps_gb(b, 1216 + 3) == 48) in
  let ok1 = (fps_gb(b, 1216 + 4) == 99) && (fps_gb(b, 1216 + 5) == 52) && (fps_gb(b, 1216 + 6) == 52) && (fps_gb(b, 1216 + 7) == 50) in
  let ok2 = (fps_gb(b, 1216 + 60) == 98) && (fps_gb(b, 1216 + 61) == 56) && (fps_gb(b, 1216 + 62) == 53) && (fps_gb(b, 1216 + 63) == 53) in
  (ok0 && ok1 && ok2) ? 1 : 0;

/// fps_emit_pass: write selftest PASS banner to stdout.
effect(mmap, write) fn fps_emit_pass(b:int) -> int =
  let z1 = fps_sb(b, 1536 + 0, 71) in
  let z2 = fps_sb(b, 1536 + 1, 83) in
  let z3 = fps_sb(b, 1536 + 2, 95) in
  let z4 = fps_sb(b, 1536 + 3, 70) in
  let z5 = fps_sb(b, 1536 + 4, 80) in
  let z6 = fps_sb(b, 1536 + 5, 83) in
  let z7 = fps_sb(b, 1536 + 6, 95) in
  let z8 = fps_sb(b, 1536 + 7, 79) in
  let z9 = fps_sb(b, 1536 + 8, 75) in
  let z10 = fps_sb(b, 1536 + 9, 10) in
  let w = sys_write(1, b + 1536, 10) in
  (z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + w) & 0;

/// fps_selftest: run 6-case SHA-256 + idempotent skip + tamper-reject selftest.
effect(mmap, write) fn fps_selftest(b:int) -> int =
  // Test 1: SHA-256("")
  let b0 = iterate(fps_zero_block_step, 64, b) in
  let b1 = fps_sha_pad_short(b0, 0) in
  let t1 = fps_check_empty_hex(b1) in
  // Test 2: SHA-256("abc")
  let b2 = iterate(fps_zero_block_step, 64, b1) in
  let za = fps_sb(b2, 1152 + 0, 97) in
  let zb = fps_sb(b2, 1152 + 1, 98) in
  let zc = fps_sb(b2, 1152 + 2, 99) in
  let b3 = fps_sha_pad_short(b2 + ((za + zb + zc) & 0), 3) in
  let t2 = fps_check_abc_hex(b3) in
  // Populate manifest (1280), src (1344), dst (1408) with SHA-256("abc")
  let zm = fps_copy_hex_to(b3, 1280) in
  let zs = fps_copy_hex_to(b3, 1344) in
  let zd = fps_copy_hex_to(b3, 1408) in
  let b4 = b3 + ((zm + zs + zd) & 0) in
  // Test 3: idempotent skip on match -> 0
  let t3 = fps_decide_action(b4, 3, 3, 3) == 0 ? 1 : 0 in
  // Test 4: dest mismatch -> promote needed (1)
  let zdm = fps_sb(b4, 1408, fps_gb(b4, 1408) ^ 1) in
  let t4 = fps_decide_action(b4 + (zdm & 0), 3, 3, 3) == 1 ? 1 : 0 in
  // Test 5: source tamper -> reject (2)
  let zst = fps_sb(b4, 1344, fps_gb(b4, 1344) ^ 1) in
  let t5 = fps_decide_action(b4 + (zst & 0), 3, 3, 3) == 2 ? 1 : 0 in
  // Test 6: source size mismatch -> reject (2)
  let zsr = fps_copy_hex_to(b4, 1344) in
  let t6 = fps_decide_action(b4 + (zsr & 0), 4, 3, 3) == 2 ? 1 : 0 in
  let ok = t1 + t2 + t3 + t4 + t5 + t6 in
  ok == 6 ? fps_emit_pass(b4) : (6 - ok);

/// main: allocate fixed 64 KiB mmap arena and execute fleet parity sync selftest.
effect(mmap, write) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  fps_selftest(b);
