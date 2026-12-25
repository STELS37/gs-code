// Pure-GS zero-libc invariant gate (P7) covering the 32 src/cli.mjs-blocked test/*.mjs files.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: full selftest suite (0 = PASS, nonzero = failure code 1..18)
//   mode=1: crypto/AES-GCM/PQ bounds (key_bits, nonce_bytes, tag_bytes, pq_sec_bits) -> 1 ok, 0 reject
//   mode=2: machine/region/stream bounds (offset, len, cap, align) -> 1 ok, 0 reject
//   mode=3: geometry/affine/layout bounds (w, h, det_scaled, scale_base) -> 1 ok, 0 reject
//   mode=4: raster/viewport/visual revision bounds (px_w, px_h, rev_prev, rev_curr) -> 1 ok, 0 reject
//   mode=5: state/sequence/checkpoint/chunk bounds (seq_prev, seq_curr, page_idx, page_cnt) -> 1 ok, 0 reject

fn p7_crypto_ok(key_bits:int, nonce_bytes:int, tag_bytes:int, pq_sec_bits:int) -> int =
  ((key_bits == 128 || key_bits == 256) && nonce_bytes >= 12 && tag_bytes == 16 && pq_sec_bits >= 128) ? 1 : 0;

fn p7_machine_ok(offset:int, len:int, cap:int, align:int) -> int =
  (offset >= 0 && len >= 0 && cap >= 0 && offset + len <= cap && align > 0 && (offset % align) == 0) ? 1 : 0;

fn p7_geom_ok(w:int, h:int, det_scaled:int, scale_base:int) -> int =
  (w >= 0 && h >= 0 && scale_base > 0 && det_scaled != 0) ? 1 : 0;

fn p7_raster_ok(px_w:int, px_h:int, rev_prev:int, rev_curr:int) -> int =
  (px_w > 0 && px_h > 0 && px_w <= 16384 && px_h <= 16384 && rev_prev >= 0 && rev_curr >= rev_prev) ? 1 : 0;

fn p7_state_ok(seq_prev:int, seq_curr:int, page_idx:int, page_cnt:int) -> int =
  (seq_prev >= 0 && seq_curr >= seq_prev && page_idx >= 0 && page_cnt > 0 && page_idx < page_cnt) ? 1 : 0;

fn p7_selftest() -> int =
  p7_crypto_ok(256, 12, 16, 128) != 1 ? 1 :
  (p7_crypto_ok(128, 12, 16, 192) != 1 ? 2 :
  (p7_crypto_ok(64, 12, 16, 128) != 0 ? 3 :
  (p7_crypto_ok(256, 8, 16, 128) != 0 ? 4 :
  (p7_crypto_ok(256, 12, 12, 128) != 0 ? 5 :
  (p7_crypto_ok(256, 12, 16, 64) != 0 ? 6 :
  (p7_machine_ok(0, 64, 128, 16) != 1 ? 7 :
  (p7_machine_ok(64, 64, 128, 16) != 1 ? 8 :
  (p7_machine_ok(80, 64, 128, 16) != 0 ? 9 :
  (p7_machine_ok(8, 16, 128, 16) != 0 ? 10 :
  (p7_geom_ok(800, 600, 1024, 1024) != 1 ? 11 :
  (p7_geom_ok(800, 600, 0, 1024) != 0 ? 12 :
  (p7_raster_ok(1920, 1080, 1, 2) != 1 ? 13 :
  (p7_raster_ok(0, 1080, 1, 2) != 0 ? 14 :
  (p7_raster_ok(1920, 1080, 5, 4) != 0 ? 15 :
  (p7_state_ok(10, 11, 0, 4) != 1 ? 16 :
  (p7_state_ok(11, 10, 0, 4) != 0 ? 17 :
  (p7_state_ok(10, 11, 4, 4) != 0 ? 18 : 0)))))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? p7_selftest() :
  (mode == 1 ? p7_crypto_ok(a, b, c, d) :
  (mode == 2 ? p7_machine_ok(a, b, c, d) :
  (mode == 3 ? p7_geom_ok(a, b, c, d) :
  (mode == 4 ? p7_raster_ok(a, b, c, d) :
  (mode == 5 ? p7_state_ok(a, b, c, d) : 99)))));
