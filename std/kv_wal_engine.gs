// Canonical GS Standard Library: std/kv_wal_engine (ABI v1)
// Composable Pure-GS zero-libc append-only WAL record codec with real
// CRC-32C (Castagnoli, poly 0x82F63B78) checksum and deterministic
// mmap-ready crash-recovery scanner reusing std/wal_frame & std/crc32c.
//
// Binary WAL Record Format (LE, suitable for mmap append-only log):
//   [0..3]   magic     = "WAL1" (0x57414C31 = 1463897137, LE bytes 0x31,0x4C,0x41,0x57)
//   [4..5]   version   = 1 (u16 LE)
//   [6]      op        = 1 (PUT), 2 (DEL), 3 (CHECKPOINT)
//   [7]      flags     = 0
//   [8..11]  epoch     (u32 LE)
//   [12..15] seq       (u32 LE)
//   [16..17] key_len   (u16 LE)
//   [18..19] val_len   (u16 LE)
//   [20..]   key bytes (key_len) + value bytes (val_len)
//   [tail 4] crc32c    (u32 LE) over [0..20+key_len+val_len-1]
//
// Note on Pure-GS linear `ints`: CRC-32C is computed and stored as two
// unsigned 16-bit halves (lo16, hi16) in [0..65535] to avoid bit-31
// overflow in signed 32-bit `ints_set` cells.
//
// Recovery summary state at wal_st = 1120 (16 words):
//   +0  ok (1=clean or clean torn-tail stop, 0=invalid mid-log corruption/error)
//   +1  stop_err (0=clean EOF, -1=bad magic, -2=non-monotonic seq, -3=epoch regress,
//                 -4=len/bounds, -5=crc mismatch, -6=bad version/op, -7=torn tail)
//   +2  recovered_count
//   +3  valid_tail_offset (safe ftruncate offset for mmap crash recovery)
//   +4  last_epoch
//   +5  last_seq
//   +6  put_count
//   +7  del_count
//   +8  ckpt_count
//   +9  truncated_flag (1 if stopped at torn tail)
//   +10 scan_pos
//   +11 done_flag
//   +12 crc_lo16 (scratch)
//   +13 out_written (for wal_append_record)
//   +14 crc_hi16 (scratch)
//   +15 reserved
import std/crc32c
import std/wal_frame

fn kw_rd(s:ints, i:int) -> int = ints_get(s, i, 0);
fn kw_wr(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn kw_rb(s:ints, i:int) -> int = kw_rd(s, i) & 255;

fn kw_zero_step(s:ints, i:int, base:int) -> ints = kw_wr(s, base + i, 0);
fn kw_zero_range(s:ints, base:int, n:int) -> ints = iterate(kw_zero_step, n, s, base);

fn kw_put_u16_le(s:ints, dst:int, v:int) -> ints =
  kw_wr(kw_wr(s, dst, v & 255), dst + 1, (v >> 8) & 255);

fn kw_put_u32_le(s:ints, dst:int, v:int) -> ints =
  let s1 = kw_wr(kw_wr(s, dst, v & 255), dst + 1, (v >> 8) & 255) in
  kw_wr(kw_wr(s1, dst + 2, (v >> 16) & 255), dst + 3, (v >> 24) & 255);

fn kw_put_u32_halves_le(s:ints, dst:int, lo16:int, hi16:int) -> ints =
  kw_put_u16_le(kw_put_u16_le(s, dst, lo16), dst + 2, hi16);

fn kw_get_u16_le(s:ints, off:int) -> int =
  kw_rb(s, off) | (kw_rb(s, off + 1) << 8);

fn kw_get_u32_le(s:ints, off:int) -> int =
  kw_rb(s, off) | (kw_rb(s, off + 1) << 8) | (kw_rb(s, off + 2) << 16) | (kw_rb(s, off + 3) << 24);

// Split-16-bit Castagnoli CRC-32C using std_crc32c_poly_reflected() (0x82F63B78)
fn kw_crc_poly_lo() -> int = std_crc32c_poly_reflected() & 65535;
fn kw_crc_poly_hi() -> int = (std_crc32c_poly_reflected() >> 16) & 65535;

fn kw_crc_bit_lo(lo:int, hi:int) -> int =
  let nlo = (lo >> 1) | ((hi & 1) << 15) in
  ((lo & 1) != 0) ? (nlo ^ kw_crc_poly_lo()) : nlo;

fn kw_crc_bit_hi(lo:int, hi:int) -> int =
  let nhi = hi >> 1 in
  ((lo & 1) != 0) ? (nhi ^ kw_crc_poly_hi()) : nhi;

fn kw_crc_step_bit(s:ints, i:int, dst_lo:int, dst_hi:int) -> ints =
  let lo = kw_rd(s, dst_lo) in
  let hi = kw_rd(s, dst_hi) in
  kw_wr(kw_wr(s, dst_lo, kw_crc_bit_lo(lo, hi)), dst_hi, kw_crc_bit_hi(lo, hi));

fn kw_crc_step_byte(s:ints, i:int, base:int, dst_lo:int, dst_hi:int) -> ints =
  let b = kw_rb(s, base + i) in
  let s1 = kw_wr(s, dst_lo, kw_rd(s, dst_lo) ^ b) in
  iterate(kw_crc_step_bit, 8, s1, dst_lo, dst_hi);

// Computes CRC-32C over s[base..base+n-1], writes lo16 to s[dst_lo] and hi16 to s[dst_hi].
fn wal_crc32c(s:ints, base:int, n:int, dst_lo:int, dst_hi:int) -> ints =
  let s0 = kw_wr(kw_wr(s, dst_lo, 65535), dst_hi, 65535) in
  let s1 = iterate(kw_crc_step_byte, n, s0, base, dst_lo, dst_hi) in
  let lo = kw_rd(s1, dst_lo) ^ 65535 in
  let hi = kw_rd(s1, dst_hi) ^ 65535 in
  kw_wr(kw_wr(s1, dst_lo, lo), dst_hi, hi);

fn kw_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  kw_wr(s, dst + i, kw_rb(s, src + i));

fn wal_hdr_bytes() -> int = 20;
fn wal_trailer_bytes() -> int = 4;

fn wal_append_after_crc(s:ints, dst:int, body_len:int) -> ints =
  let lo = kw_rd(s, 1132) in
  let hi = kw_rd(s, 1134) in
  kw_wr(kw_put_u32_halves_le(s, dst + body_len, lo, hi), 1133, body_len + 4);

fn wal_append_record(s:ints, dst:int, cap:int, op:int, epoch:int, seq:int,
                     k_off:int, k_len:int, v_off:int, v_len:int) -> ints =
  let total = wal_hdr_bytes() + k_len + v_len + wal_trailer_bytes() in
  (k_len < 0 || v_len < 0 || op < 1 || op > 3 || total > cap) ?
    kw_wr(s, 1133, -1) :
  let s1 = kw_put_u32_le(s, dst, wal_magic()) in
  let s2 = kw_wr(kw_wr(kw_put_u16_le(s1, dst + 4, 1), dst + 6, op & 255), dst + 7, 0) in
  let s3 = kw_put_u32_le(kw_put_u32_le(s2, dst + 8, epoch), dst + 12, seq) in
  let s4 = kw_put_u16_le(kw_put_u16_le(s3, dst + 16, k_len), dst + 18, v_len) in
  let s5 = k_len > 0 ? iterate(kw_copy_step, k_len, s4, k_off, dst + 20) : s4 in
  let s6 = v_len > 0 ? iterate(kw_copy_step, v_len, s5, v_off, dst + 20 + k_len) : s5 in
  let body_len = wal_hdr_bytes() + k_len + v_len in
  wal_append_after_crc(wal_crc32c(s6, dst, body_len, 1132, 1134), dst, body_len);

// Recovery scanner: verifies magic, version, op, monotonic (epoch, seq), CRC-32C
fn kw_stop(s:ints, err:int, is_trunc:int) -> ints =
  kw_wr(kw_wr(kw_wr(kw_wr(s, 1121, err), 1129, is_trunc), 1131, 1), 1120, is_trunc);

fn kw_inc_slot(s:ints, slot:int) -> ints =
  kw_wr(s, slot, kw_rd(s, slot) + 1);

fn kw_commit_rec(s:ints, rec_total:int, op:int, epoch:int, seq:int) -> ints =
  let pos = kw_rd(s, 1130) + rec_total in
  let cnt = kw_rd(s, 1122) + 1 in
  let s1 = kw_wr(kw_wr(kw_wr(kw_wr(kw_wr(s,
    1122, cnt),
    1123, pos),
    1124, epoch),
    1125, seq),
    1130, pos) in
  op == 1 ? kw_inc_slot(s1, 1126) :
  op == 2 ? kw_inc_slot(s1, 1127) :
  kw_inc_slot(s1, 1128);

fn kw_check_rec(s:ints, off:int, magic:int, op:int, epoch:int, seq:int,
                plen:int, rec_total:int, stored_lo:int, stored_hi:int) -> ints =
  let exp_lo = kw_rd(s, 1132) in
  let exp_hi = kw_rd(s, 1134) in
  let prev_ep = kw_rd(s, 1124) in
  let prev_sq = kw_rd(s, 1125) in
  let crc_bad = (exp_lo != stored_lo || exp_hi != stored_hi) ? 1 : 0 in
  let v = wal_validate_header(magic, prev_ep, epoch, prev_sq, seq, plen, 0, crc_bad) in
  crc_bad != 0 ? kw_stop(s, -5, 0) :
  v != 0 ? kw_stop(s, v, 0) :
  (epoch == prev_ep && seq <= prev_sq) ? kw_stop(s, -2, 0) :
  kw_commit_rec(s, rec_total, op, epoch, seq);

fn kw_scan_body(s:ints, base:int, buf_len:int, pos:int) -> ints =
  let rem = buf_len - pos in
  rem == 0 ? kw_wr(kw_wr(s, 1131, 1), 1120, 1) :
  rem < wal_hdr_bytes() + wal_trailer_bytes() ? kw_stop(s, -7, 1) :
  let off = base + pos in
  let magic = kw_get_u32_le(s, off) in
  let ver = kw_get_u16_le(s, off + 4) in
  let op = kw_rb(s, off + 6) in
  let epoch = kw_get_u32_le(s, off + 8) in
  let seq = kw_get_u32_le(s, off + 12) in
  let klen = kw_get_u16_le(s, off + 16) in
  let vlen = kw_get_u16_le(s, off + 18) in
  magic != wal_magic() ? kw_stop(s, -1, 0) :
  (ver != 1 || op < 1 || op > 3) ? kw_stop(s, -6, 0) :
  let plen = klen + vlen in
  let body_len = wal_hdr_bytes() + plen in
  let rec_total = body_len + wal_trailer_bytes() in
  rec_total > rem ? kw_stop(s, -7, 1) :
  let stored_lo = kw_get_u16_le(s, off + body_len) in
  let stored_hi = kw_get_u16_le(s, off + body_len + 2) in
  kw_check_rec(wal_crc32c(s, off, body_len, 1132, 1134), off, magic, op, epoch, seq, plen, rec_total, stored_lo, stored_hi);

fn kw_scan_step(s:ints, i:int, base:int, buf_len:int) -> ints =
  kw_rd(s, 1131) != 0 ? s :
  kw_scan_body(s, base, buf_len, kw_rd(s, 1130));

fn wal_recover_scan(s:ints, base:int, buf_len:int, max_records:int) -> ints =
  let s0 = kw_zero_range(s, 1120, 16) in
  buf_len == 0 ? kw_wr(kw_wr(s0, 1120, 1), 1131, 1) :
  iterate(kw_scan_step, max_records, s0, base, buf_len);
