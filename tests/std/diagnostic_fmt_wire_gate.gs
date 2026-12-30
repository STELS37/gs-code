// Standalone deterministic gate for std/diagnostic_fmt_wire.gs (dfm1_*).
import "std/diagnostic_fmt_wire.gs"

/// Verifies DFM1 encode/validate/corruption rejection and exact 33-byte ASCII formatting.
effect(mmap) fn main() -> int =
  let b = sys_mmap_rw(16384) in
  let meta = dfm1_pack_meta(3, 45, 12) in
  let span = dfm1_pack_span(8, 4, 7) in
  dfm1_encode(b, 256, meta, 140, span, 270) != -1 ? 11 :
  (dfm1_encode(b, 256, dfm1_pack_meta(9, 1, 1), 1, span, 1024) != -2 ? 12 :
  (dfm1_encode(b, 256, meta, 0, span, 1024) != -3 ? 13 :
  (dfm1_encode(b, 256, meta, 140, span, 1024) != 0 ? 14 :
  (dfm1_validate(b, 256, 1024) != 0 ? 15 :
  let n = dfm1_format(b, 256, 512, 1024) in
  (n != 33 ? 16 :
  (buf_byte(b, 512) != 69 || buf_byte(b, 515) != 52 || buf_byte(b, 516) != 53 ? 17 :
  (buf_byte(b, 544) != 10 ? 18 :
  let _corrupt = buf_set_byte(b, 268, 255) in
  (dfm1_validate(b, 256, 1024) != 6 ? 19 :
  (dfm1_format(b, 256, 512, 1024) != -1 ? 20 :
  let _badmagic = buf_set_byte(b, 256, 88) in
  (dfm1_validate(b, 256, 1024) != 2 ? 21 : 0))))))))));
