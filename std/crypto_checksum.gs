// Consolidated pure-GS domain module: std/crypto_checksum.gs
// Members: std/adler32.gs, std/blake2b.gs, std/blake2s.gs, std/crc16_ccitt.gs, std/crc32_ieee.gs, std/crc32c.gs, std/crc64.gs, std/crc8.gs

// === begin std/adler32.gs ===
// Canonical GS Standard Library: std/adler32 (ABI v1)
// RFC 1950 Adler-32 checksum contract (mod 65521, KAT "Wikipedia" -> 0x11E60398).
import "std/bits.gs"

/// [crypto checksum] std adler32 mod. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_adler32_mod() -> int = 65521;
/// [crypto checksum] std adler32 init. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_adler32_init() -> int = 1;
// === end std/adler32.gs ===

// === begin std/blake2b.gs ===
// std/blake2b.gs — RFC 7693 BLAKE2b-512 cryptographic hash contract (S1-native pure GS)
// block=128 bytes, digest=64 bytes, key_max=64 bytes, 12 rounds, msg_max=1048576 bytes.

/// [crypto checksum] blake2b block bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2b_block_bytes() -> int = 128;
/// [crypto checksum] blake2b digest bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2b_digest_bytes() -> int = 64;
/// [crypto checksum] blake2b rounds. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2b_rounds() -> int = 12;
/// [crypto checksum] blake2b max msg. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2b_max_msg() -> int = 1048576;

/// [crypto checksum] blake2b out len ok. Params: (out_len). Returns: int (negative/non-zero signals contract error).
fn blake2b_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2b_digest_bytes()) ? 1 : 0;

/// [crypto checksum] blake2b key len ok. Params: (key_len). Returns: int (negative/non-zero signals contract error).
fn blake2b_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= 64) ? 1 : 0;

/// [crypto checksum] blake2b contract ok. Params: (out_len, key_len, msg_len). Returns: int (negative/non-zero signals contract error).
fn blake2b_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2b_out_len_ok(out_len) == 0 ? -3 :
  (blake2b_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > blake2b_max_msg()) ? -1 : 0));
// === end std/blake2b.gs ===

// === begin std/blake2s.gs ===
// std/blake2s.gs — RFC 7693 BLAKE2s-256 cryptographic hash contract (S1-native pure GS)
// block=64 bytes, digest=32 bytes, key_max=32 bytes, 10 rounds, msg_max=1048576 bytes.

/// [crypto checksum] blake2s digest bytes. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2s_digest_bytes() -> int = 32;
/// [crypto checksum] blake2s rounds. Params: (none). Returns: int (negative/non-zero signals contract error).
fn blake2s_rounds() -> int = 10;

/// [crypto checksum] blake2s out len ok. Params: (out_len). Returns: int (negative/non-zero signals contract error).
fn blake2s_out_len_ok(out_len: int) -> int =
  (out_len >= 1 && out_len <= blake2s_digest_bytes()) ? 1 : 0;

/// [crypto checksum] blake2s key len ok. Params: (key_len). Returns: int (negative/non-zero signals contract error).
fn blake2s_key_len_ok(key_len: int) -> int =
  (key_len >= 0 && key_len <= 32) ? 1 : 0;

/// [crypto checksum] blake2s contract ok. Params: (out_len, key_len, msg_len). Returns: int (negative/non-zero signals contract error).
fn blake2s_contract_ok(out_len: int, key_len: int, msg_len: int) -> int =
  blake2s_out_len_ok(out_len) == 0 ? -3 :
  (blake2s_key_len_ok(key_len) == 0 ? -2 :
  ((msg_len < 0 || msg_len > 1048576) ? -1 : 0));
// === end std/blake2s.gs ===

// === begin std/crc16_ccitt.gs ===
// std/crc16_ccitt.gs — CRC-16/CCITT-FALSE checksum contract (S1-native pure GS)
// poly=0x1021, init=0xFFFF, refin=false, refout=false, xorout=0x0000, KAT("123456789")=0x29B1.

/// [crypto checksum] crc16 ccitt poly. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc16_ccitt_poly() -> int = 4129;
/// [crypto checksum] crc16 ccitt init. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc16_ccitt_init() -> int = 65535;
/// [crypto checksum] crc16 ccitt kat 1 9. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc16_ccitt_kat_1_9() -> int = 10673;
/// [crypto checksum] crc16 max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc16_max_len() -> int = 16777216;

/// [crypto checksum] crc16 ccitt len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn crc16_ccitt_len_ok(n: int) -> int =
  (n >= 0 && n <= crc16_max_len()) ? 1 : 0;
// === end std/crc16_ccitt.gs ===

// === begin std/crc32_ieee.gs ===
// std/crc32_ieee.gs — IEEE 802.3 CRC-32 checksum contract (Pure-GS, S1-native)
// Reflected polynomial 0xEDB88320, init/xorout 0xFFFFFFFF, KAT 0xCBF43926.
import "std/math.gs"

/// [crypto checksum] crc32 ieee poly. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc32_ieee_poly() -> int = 3988292384;     // 0xEDB88320
/// [crypto checksum] crc32 ieee kat 1 9. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc32_ieee_kat_1_9() -> int = 3421780262;  // 0xCBF43926
/// [crypto checksum] crc32 err len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc32_err_len() -> int = -1;

/// [crypto checksum] crc32 ieee len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn crc32_ieee_len_ok(n:int) -> int =
  (n >= 0 && n <= 16777216) ? 1 : 0;
// === end std/crc32_ieee.gs ===

// === begin std/crc32c.gs ===
// Canonical GS Standard Library: std/crc32c (ABI v1)
// Castagnoli CRC-32C checksum contract (reflected poly 0x82F63B78, KAT "123456789" -> 0xE3069283).

/// [crypto checksum] std crc32c poly reflected. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_crc32c_poly_reflected() -> int = 2197175160;
/// [crypto checksum] std crc32c init. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_crc32c_init() -> int = 4294967295;
/// [crypto checksum] std crc32c kat 123456789. Params: (none). Returns: int (negative/non-zero signals contract error).
fn std_crc32c_kat_123456789() -> int = 3808858755;
/// [crypto checksum] std crc32c step bit. Params: (crc). Returns: int (negative/non-zero signals contract error).
fn std_crc32c_step_bit(crc:int) -> int =
  ((crc & 1) != 0) ? ((crc >> 1) ^ 2197175160) : (crc >> 1);

/// [crypto checksum] std crc32c t16. Params: (i). Returns: int (4-bit reflected Castagnoli table entry).
fn std_crc32c_t16(i:int) -> int =
  let k = i & 15 in
  k == 0 ? 0 : k == 1 ? 274646895 : k == 2 ? 549293790 : k == 3 ? 820201905 :
  k == 4 ? 1098587580 : k == 5 ? 1361435347 : k == 6 ? 1640403810 : k == 7 ? 1905808397 :
  k == 8 ? 2197175160 : k == 9 ? 2460548119 : k == 10 ? 2722870694 : k == 11 ? 2987750089 :
  k == 12 ? 3280807620 : k == 13 ? 3553878443 : k == 14 ? 3811616794 : 4084100981;

/// [crypto checksum] std crc32c step u32. Params: (crc, b). Returns: int (updated u32 Castagnoli CRC-32C using 2 nibble lookups).
fn std_crc32c_step_u32(crc:int, b:int) -> int =
  let c0 = (crc ^ (b & 255)) & 4294967295 in
  let c1 = (c0 >> 4) ^ std_crc32c_t16(c0 & 15) in
  ((c1 >> 4) ^ std_crc32c_t16(c1 & 15)) & 4294967295;

/// [crypto checksum] std crc32 step bit poly. Params: (crc, poly). Returns: int (1 reflected bit step).
fn std_crc32_step_bit_poly(crc:int, poly:int) -> int =
  ((crc & 1) != 0) ? ((crc >> 1) ^ poly) : (crc >> 1);

/// [crypto checksum] std crc32 step poly. Params: (crc, b, poly). Returns: int (updated u32 reflected CRC for arbitrary poly).
fn std_crc32_step_poly(crc:int, b:int, poly:int) -> int =
  let c0 = (crc ^ (b & 255)) & 4294967295 in
  let c1 = std_crc32_step_bit_poly(std_crc32_step_bit_poly(std_crc32_step_bit_poly(std_crc32_step_bit_poly(c0, poly), poly), poly), poly) in
  std_crc32_step_bit_poly(std_crc32_step_bit_poly(std_crc32_step_bit_poly(std_crc32_step_bit_poly(c1, poly), poly), poly), poly) & 4294967295;

effect(mmap)
/// [crypto checksum] std crc32c s8 put u32. Params: (b, o, v). Returns: int (0).
fn std_crc32c_s8_put_u32(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, (buf_u64(b, o) & -4294967296) | (v & 4294967295)) & 0;

effect(mmap)
/// [crypto checksum] std crc32 s8 t0 poly s. Params: (tbl, i, poly). Returns: int (tbl; fills T0[0..255] for poly).
fn std_crc32_s8_t0_poly_s(tbl:int, i:int, poly:int) -> int =
  let vw = std_crc32c_s8_put_u32(tbl, i << 2, std_crc32_step_poly(0, i, poly)) in
  tbl + (vw & 0);

effect(mmap)
/// [crypto checksum] std crc32 s8 tn poly s. Params: (tbl, i, ctx). Returns: int (tbl; fills T[t][0..255] from T[t-1]).
fn std_crc32_s8_tn_poly_s(tbl:int, i:int, ctx:int) -> int =
  let t = buf_u64(ctx, 0) in
  let poly = buf_u64(ctx, 8) in
  let prev = buf_u64(tbl, ((t - 1) << 10) + (i << 2)) & 4294967295 in
  let vw = std_crc32c_s8_put_u32(tbl, (t << 10) + (i << 2), std_crc32_step_poly(prev, 0, poly)) in
  tbl + (vw & 0);

effect(mmap)
/// [crypto checksum] std crc32 s8 slice poly s. Params: (tbl, k, ctx). Returns: int (tbl; builds slices T1..T7).
fn std_crc32_s8_slice_poly_s(tbl:int, k:int, ctx:int) -> int =
  let _w = buf_set_u64(ctx, 0, k + 1) in
  iterate(std_crc32_s8_tn_poly_s, 256, tbl, ctx + (_w & 0));

effect(mmap)
/// [crypto checksum] std crc32 s8 init poly. Params: (tbl, poly, ctx). Returns: int (0; initializes 8192 B Slice-by-8 table for poly; ctx needs 16 B).
fn std_crc32_s8_init_poly(tbl:int, poly:int, ctx:int) -> int =
  let _p = buf_set_u64(ctx, 8, poly & 4294967295) in
  let t0 = iterate(std_crc32_s8_t0_poly_s, 256, tbl, poly & 4294967295) in
  iterate(std_crc32_s8_slice_poly_s, 7, t0, ctx + (_p & 0)) & 0;

effect(mmap)
/// [crypto checksum] std crc32c s8 t0 s. Params: (tbl, i, u). Returns: int (tbl; fills T0[0..255]).
fn std_crc32c_s8_t0_s(tbl:int, i:int, u:int) -> int =
  let v = std_crc32c_step_u32(0, i) in
  let vw = std_crc32c_s8_put_u32(tbl, i << 2, v) in
  tbl + ((vw + u) & 0);

effect(mmap)
/// [crypto checksum] std crc32c s8 tn s. Params: (tbl, i, t). Returns: int (tbl; fills T[t][0..255] from T[t-1]).
fn std_crc32c_s8_tn_s(tbl:int, i:int, t:int) -> int =
  let prev = buf_u64(tbl, ((t - 1) << 10) + (i << 2)) & 4294967295 in
  let v = std_crc32c_step_u32(prev, 0) in
  let vw = std_crc32c_s8_put_u32(tbl, (t << 10) + (i << 2), v) in
  tbl + (vw & 0);

effect(mmap)
/// [crypto checksum] std crc32c s8 slice s. Params: (tbl, k, u). Returns: int (tbl; builds slices T1..T7).
fn std_crc32c_s8_slice_s(tbl:int, k:int, u:int) -> int =
  iterate(std_crc32c_s8_tn_s, 256, tbl + (u & 0), k + 1);

effect(mmap)
/// [crypto checksum] std crc32c s8 init. Params: (tbl). Returns: int (0; initializes 8192 B Slice-by-8 table).
fn std_crc32c_s8_init(tbl:int) -> int =
  let t0 = iterate(std_crc32c_s8_t0_s, 256, tbl, 0) in
  iterate(std_crc32c_s8_slice_s, 7, t0, 0) & 0;

effect(mmap)
/// [crypto checksum] std crc32 ieee s8 init. Params: (tbl, ctx). Returns: int (0; initializes 8192 B IEEE 802.3 Slice-by-8 table; ctx needs 16 B).
fn std_crc32_ieee_s8_init(tbl:int, ctx:int) -> int =
  std_crc32_s8_init_poly(tbl, 3988292384, ctx);

effect(mmap)
/// [crypto checksum] std crc32 ieee s8 b s. Params: (crc, i, ptr). Returns: int (IEEE 802.3 byte tail update).
fn std_crc32_ieee_s8_b_s(crc:int, i:int, ptr:int) -> int =
  std_crc32_step_poly(crc, buf_byte(ptr, i) & 255, 3988292384);

effect(mmap)
/// [crypto checksum] std crc32 ieee s8 buf. Params: (tbl, ctx, ptr, len). Returns: int (u32 IEEE 802.3 CRC-32; reuses shared Slice-by-8 qword loop).
fn std_crc32_ieee_s8_buf(tbl:int, ctx:int, ptr:int, len:int) -> int =
  let nq = len <= 0 ? 0 : (len >> 3) in
  let _0 = buf_set_u64(ctx, 0, tbl) in
  let _1 = buf_set_u64(ctx, 8, ptr) in
  let c0 = 4294967295 in
  let c1 = nq > 0 ? iterate(std_crc32c_s8_q_s, nq, c0, ctx + ((_0 + _1) & 0)) : c0 in
  let pos = nq << 3 in
  let rem = len - pos in
  let c2 = rem > 0 ? iterate(std_crc32_ieee_s8_b_s, rem, c1, ptr + pos) : c1 in
  (c2 ^ 4294967295) & 4294967295;

effect(mmap)
/// [crypto checksum] std crc32c s8 q s. Params: (crc, i, ctx). Returns: int (Slice-by-8 update over 8-byte word i).
fn std_crc32c_s8_q_s(crc:int, i:int, ctx:int) -> int =
  let tbl = buf_u64(ctx, 0) in
  let ptr = buf_u64(ctx, 8) in
  let w = buf_u64(ptr, i << 3) ^ (crc & 4294967295) in
  let r7 = buf_u64(tbl, 7168 + ((w & 255) << 2)) in
  let r6 = buf_u64(tbl, 6144 + (((w >> 8) & 255) << 2)) in
  let r5 = buf_u64(tbl, 5120 + (((w >> 16) & 255) << 2)) in
  let r4 = buf_u64(tbl, 4096 + (((w >> 24) & 255) << 2)) in
  let r3 = buf_u64(tbl, 3072 + (((w >> 32) & 255) << 2)) in
  let r2 = buf_u64(tbl, 2048 + (((w >> 40) & 255) << 2)) in
  let r1 = buf_u64(tbl, 1024 + (((w >> 48) & 255) << 2)) in
  let r0 = buf_u64(tbl, ((w >> 56) & 255) << 2) in
  (r7 ^ r6 ^ r5 ^ r4 ^ r3 ^ r2 ^ r1 ^ r0) & 4294967295;

effect(mmap)
/// [crypto checksum] std crc32c s8 b s. Params: (crc, i, ptr). Returns: int (byte tail update).
fn std_crc32c_s8_b_s(crc:int, i:int, ptr:int) -> int =
  std_crc32c_step_u32(crc, buf_byte(ptr, i) & 255);

effect(mmap)
/// [crypto checksum] std crc32c s8 buf. Params: (tbl, ctx, ptr, len). Returns: int (u32 Castagnoli CRC-32C; ctx needs 16 B scratch).
fn std_crc32c_s8_buf(tbl:int, ctx:int, ptr:int, len:int) -> int =
  let nq = len <= 0 ? 0 : (len >> 3) in
  let _0 = buf_set_u64(ctx, 0, tbl) in
  let _1 = buf_set_u64(ctx, 8, ptr) in
  let c0 = 4294967295 in
  let c1 = nq > 0 ? iterate(std_crc32c_s8_q_s, nq, c0, ctx + ((_0 + _1) & 0)) : c0 in
  let pos = nq << 3 in
  let rem = len - pos in
  let c2 = rem > 0 ? iterate(std_crc32c_s8_b_s, rem, c1, ptr + pos) : c1 in
  (c2 ^ 4294967295) & 4294967295;
// === end std/crc32c.gs ===

// === begin std/crc64.gs ===
// Canonical GS Standard Library: std/crc64 (ABI v1)
// CRC-64/ECMA-182 XZ checksum contract (reflected poly 0xC96C5795D7870F42, KAT "123456789" -> 0x995DC9BBDF1939FA).

/// [crypto checksum] std crc64 len ok. Params: (msg_len). Returns: int (negative/non-zero signals contract error).
fn std_crc64_len_ok(msg_len:int) -> int = msg_len >= 0 ? 1 : 0;
// === end std/crc64.gs ===

// === begin std/crc8.gs ===
// std/crc8.gs — CRC-8/SMBUS checksum contract & byte-step kernel (S1-native pure GS)
// poly=0x07, init=0x00, refin=false, refout=false, xorout=0x00, KAT("123456789")=0xF4 (244).

/// [crypto checksum] crc8 poly. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc8_poly() -> int = 7;
/// [crypto checksum] crc8 init. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc8_init() -> int = 0;
/// [crypto checksum] crc8 kat 1 9. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc8_kat_1_9() -> int = 244;
/// [crypto checksum] crc8 max len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn crc8_max_len() -> int = 16777216;

/// [crypto checksum] crc8 len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn crc8_len_ok(n: int) -> int =
  (n >= 0 && n <= crc8_max_len()) ? 1 : 0;

/// [crypto checksum] crc8 bit. Params: (c). Returns: int (negative/non-zero signals contract error).
fn crc8_bit(c: int) -> int =
  ((c & 128) != 0) ? (((c << 1) ^ 7) & 255) : ((c << 1) & 255);

/// [crypto checksum] crc8 step. Params: (crc, byte_val). Returns: int (negative/non-zero signals contract error).
fn crc8_step(crc: int, byte_val: int) -> int =
  let c0 = (crc ^ (byte_val & 255)) & 255 in
  crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(crc8_bit(c0))))))));
// === end std/crc8.gs ===
