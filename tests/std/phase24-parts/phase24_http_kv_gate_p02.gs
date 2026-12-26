fn c109_done(a:ints) -> ints =
  wal_chk_scan(wal_recover_scan(a, 5600, 56, 8), 109, 1, 0, 2, 56, 0);
fn c109(s:ints) -> ints =
  let s1 = p24_p4(s, 5580, 99, 107, 118, 49) in
  let s2 = wal_append_record(s1, 5600, 128, 1, 2, 10, 5580, 2, 5582, 2) in
  let s3 = p24_p4(s2, 5584, 118, 50, 118, 51) in
  c109_done(wal_append_record(s3, 5628, 128, 1, 2, 11, 5580, 2, 5584, 2));

// 110: Append 3rd record (seq=12) at s[5656..] -> 84B clean recovery
fn c110(s:ints) -> ints =
  let s1 = wal_append_record(s, 5656, 128, 1, 2, 12, 5580, 2, 5586, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5600, 84, 8), 110, 1, 0, 3, 84, 0);

// 111: Mid-compaction torn tail (truncate at 70B inside rec#3) -> preserve seq=10..11 (56B)
fn c111(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 70, 8), 111, 1, -7, 2, 56, 1);

// 112: Mid-compaction bad magic on rec#3 (restore byte) -> fail-closed -1, preserve 56B
fn c112_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -1 &&
            he_rd(a, 1122) == 2 && he_rd(a, 1123) == 56 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5656, old_b), 112, ok);
fn c112(s:ints) -> ints =
  let old_b = he_rb(s, 5656) in
  c112_done(wal_recover_scan(he_wr(s, 5656, 0), 5600, 84, 8), old_b);

// 113: Mid-compaction CRC corruption on rec#2 (restore byte) -> fail-closed -5, preserve rec#1 (28B)
fn c113_done(a:ints, old_b:int) -> ints =
  let ok = (he_rd(a, 1120) == 0 && he_rd(a, 1121) == -5 &&
            he_rd(a, 1122) == 1 && he_rd(a, 1123) == 28 && he_rd(a, 1129) == 0) ? 1 : 0 in
  rec(he_wr(a, 5655, old_b), 113, ok);
fn c113(s:ints) -> ints =
  let old_b = he_rb(s, 5655) in
  c113_done(wal_recover_scan(he_wr(s, 5655, old_b ^ 1), 5600, 84, 8), old_b);

// 114: Full compacted WAL recovers cleanly after corruption tests (84B, 3 records)
fn c114(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5600, 84, 8), 114, 1, 0, 3, 84, 0);

// Group B: Multi-Reader Concurrent Snapshot Pinning Across rev8/rev9 During Write Bursts
fn kv_chk_pin_slot(a:ints, id:int, slot_off:int, exp_cnt:int) -> ints =
  rec(a, id, (he_rd(a, 4375) == 0 && he_rd(a, slot_off) == exp_cnt) ? 1 : 0);

// 115: Double-pin rev9 (slot 0 already has 1 inherited pin from c69 -> 4369 = 3)
fn c115(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 9), 9), 115, 4369, 3);

// 116: Double-pin rev8 (slot 1 -> 4374 = 2)
fn c116(s:ints) -> ints =
  kv_chk_pin_slot(kv_snap_pin(kv_snap_pin(s, 8), 8), 116, 4374, 2);

// 117: Burst PUT #1 X-Req-Id: 801 on rev9 -> 200, dup=0, seq=4, wal=4, dupc=4, active=9
fn c117(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 56, 48, 49), 0, 44), 117, 801, 0, 4, 4, 4, 9);

// 118: Burst PUT #2 X-Req-Id: 802 on rev9 -> 200, dup=0, seq=5, wal=5, dupc=4, active=9
fn c118(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 56, 48, 50), 0, 44), 118, 802, 0, 5, 5, 4, 9);

// 119: Pinned reader rev8 still sees immutable "REV8LIVE" during write burst (4374=2)
fn c119_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4374) == 2 &&
            snap_eq8(a, 5500, 82, 69, 86, 56, 76, 73, 86, 69) == 1) ? 1 : 0 in
  rec(a, 119, ok);
fn c119(s:ints) -> ints =
  c119_done(kv_snap_read(s, 8, 5500));

// 120: Pinned reader rev9 still sees immutable "REV9PROD" during write burst (4369=3)
fn c120_done(a:ints) -> ints =
  let ok = (he_rd(a, 4375) == 0 && he_rd(a, 4369) == 3 &&
            snap_eq8(a, 5510, 82, 69, 86, 57, 80, 82, 79, 68) == 1) ? 1 : 0 in
  rec(a, 120, ok);
fn c120(s:ints) -> ints =
  c120_done(kv_snap_read(s, 9, 5510));

// 121: Unpin both rev8 and rev9 twice -> rev8 returns to 0, rev9 returns to pre-burst 1
fn c121_done(a:ints) -> ints =
  rec(a, 121, (he_rd(a, 4369) == 1 && he_rd(a, 4374) == 0) ? 1 : 0);
fn c121(s:ints) -> ints =
  let s1 = kv_snap_unpin(kv_snap_unpin(s, 8), 8) in
  c121_done(kv_snap_unpin(kv_snap_unpin(s1, 9), 9));

// Group C: Adversarial HTTP/1.1 Chunked Transfer-Encoding Smuggling Rejections
// 122: Valid single chunk "5\r\nhello\r\n0\r\n\r\n" (15B) -> 0
fn c122(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 13, 10, 48, 13) in
  let s2 = p24_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 122, 0);

// 123: Valid multi-chunk "2\r\nhi\r\n3\r\nbye\r\n0\r\n\r\n" (20B) -> 0
fn c123(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 50, 13, 10, 104), 5524, 105, 13, 10, 51), 5528, 13, 10, 98, 121) in
  let s2 = p24_p4(p24_p4(s1, 5532, 101, 13, 10, 48), 5536, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 20), 123, 0);

// 124: Negative chunk size "-5\r\nhello\r\n0\r\n\r\n" (16B) -> -3
fn c124(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 45, 53, 13, 10), 5524, 104, 101, 108, 108), 5528, 111, 13, 10, 48) in
  let s2 = p24_p4(s1, 5532, 13, 10, 13, 10) in
  chk_rc(chk_chunk_body(s2, 5520, 16), 124, -3);

// 125: Overflow chunk size "10000000\r\nx\r\n0\r\n\r\n" (18B) -> -3
fn c125(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 49, 48, 48, 48), 5524, 48, 48, 48, 48), 5528, 13, 10, 120, 13) in
  let s2 = p24_p4(p24_p4(s1, 5532, 10, 48, 13, 10), 5536, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 18), 125, -3);

// 126: Missing trailing CRLF after chunk payload "5\r\nhelloXX0\r\n\r\n" (15B) -> -4
fn c126(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111), 5528, 88, 88, 48, 13) in
  let s2 = p24_p4(s1, 5532, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 15), 126, -4);

// 127: Missing terminating 0\r\n\r\n "5\r\nhello\r\n" (10B) -> -5
fn c127(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 5520, 53, 13, 10, 104), 5524, 101, 108, 108, 111) in
  let s2 = p24_p4(s1, 5528, 13, 10, 0, 0) in
  chk_rc(chk_chunk_body(s2, 5520, 10), 127, -5);

// 128: Duplicate Transfer-Encoding header -> -2 (smuggling guard)
fn c128(s:ints) -> ints =
  // "Transfer-Encoding: x\r\nTransfer-Encoding: y\r\n" (44B)
  let s1 = p24_p4(p24_p4(p24_p4(s, 5520, 84, 114, 97, 110), 5524, 115, 102, 101, 114), 5528, 45, 69, 110, 99) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 5532, 111, 100, 105, 110), 5536, 103, 58, 32, 120), 5540, 13, 10, 84, 114) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 5544, 97, 110, 115, 102), 5548, 101, 114, 45, 69), 5552, 110, 99, 111, 100) in
  let s4 = p24_p4(p24_p4(s3, 5556, 105, 110, 103, 58), 5560, 32, 121, 13, 10) in
  chk_rc(chk_dup_te(s4, 5520, 44), 128, -2);

// ---------------------------------------------------------------------------
// MP-KV5: Tombstone/Overwrite Compaction, HTTP Trailer Smuggling &
// Bounded X-Req-Id Ring-Window Idempotency (checks 129..148)
// ---------------------------------------------------------------------------

// Pure-GS HTTP/1.1 chunk trailer guard (s[6060..6063]: pos, line_len, err, done)
fn tr_is_prefix_cl(s:ints, p:int, end:int) -> int =
  (p + 15 <= end &&
   he_rb(s, p) == 67 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 110 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 101 && he_rb(s, p + 5) == 110 &&
   he_rb(s, p + 6) == 116 && he_rb(s, p + 7) == 45 && he_rb(s, p + 8) == 76 &&
   he_rb(s, p + 9) == 101 && he_rb(s, p + 10) == 110 && he_rb(s, p + 11) == 103 &&
   he_rb(s, p + 12) == 116 && he_rb(s, p + 13) == 104 && he_rb(s, p + 14) == 58) ? 1 : 0;

fn tr_is_prefix_host(s:ints, p:int, end:int) -> int =
  (p + 5 <= end &&
   he_rb(s, p) == 72 && he_rb(s, p + 1) == 111 && he_rb(s, p + 2) == 115 &&
   he_rb(s, p + 3) == 116 && he_rb(s, p + 4) == 58) ? 1 : 0;

fn tr_line_step(s:ints, i:int, end:int) -> ints =
  let err = he_rd(s, 6062) in
  let done = he_rd(s, 6063) in
  (err != 0 || done != 0) ? s :
  let pos = he_rd(s, 6060) in
  pos >= end ? he_wr(s, 6062, -5) :
  // End of trailers: empty CRLF line
  (pos + 1 < end && he_rb(s, pos) == 13 && he_rb(s, pos + 1) == 10) ?
    he_wr(s, 6063, 1) :
  // Forbidden smuggling headers at start of trailer line
  (tr_is_prefix_cl(s, pos, end) != 0 || chk_te_match_at(s, pos, end) != 0 || tr_is_prefix_host(s, pos, end) != 0) ?
    he_wr(s, 6062, -6) :
  tr_scan_crlf(s, pos, end);

fn tr_find_crlf_step(s:ints, i:int, base:int, end:int) -> ints =
  let found = he_rd(s, 6061) in
  let pos = base + i in
  (found != 0 || pos >= end) ? s :
  (pos + 1 < end && he_rb(s, pos) == 13 && he_rb(s, pos + 1) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6060, pos + 2) :
  (he_rb(s, pos) == 10) ?
    he_wr(he_wr(s, 6061, 1), 6062, -5) : s;

fn tr_scan_crlf(s:ints, start:int, end:int) -> ints =
  let rem = end - start in
  let cap = rem > 66 ? 66 : rem in
  let s0 = he_wr(s, 6061, 0) in
  let s1 = iterate(tr_find_crlf_step, cap, s0, start, end) in
  let err = he_rd(s1, 6062) in
  let found = he_rd(s1, 6061) in
  err != 0 ? s1 :
  found == 0 ? he_wr(s1, 6062, rem > 66 ? -7 : -5) : s1;

fn chk_trailer_guard(s:ints, off:int, len:int) -> ints =
  let s0 = he_wr(he_wr(he_wr(he_wr(s, 6060, off), 6061, 0), 6062, 0), 6063, 0) in
  let s1 = iterate(tr_line_step, 8, s0, off + len) in
  let err = he_rd(s1, 6062) in
  let done = he_rd(s1, 6063) in
  err != 0 ? s1 : (done != 0 ? s1 : he_wr(s1, 6062, -5));

fn tr_chk_rc(a:ints, id:int, exp_err:int) -> ints =
  rec(a, id, he_rd(a, 6062) == exp_err ? 1 : 0);

// Group A: WAL Key-Overwrite & Tombstone Compaction
// Keys/vals at s[5780..]: k1="k1"(5780), k2="k2"(5782), k3="k3"(5784), a1(5786), b1(5788), a2(5790), c1(5792)
// Pre-compaction WAL at s[5800..]: PUT k1=a1 (28B), PUT k2=b1 (28B), PUT k1=a2 (28B), DEL k2 (26B) = 110B
// 129: Pre-compaction recovery -> ok=1, count=4, valid_bytes=110
fn c129_done(a:ints) -> ints =
  wal_chk_scan(wal_recover_scan(a, 5800, 110, 8), 129, 1, 0, 4, 110, 0);
fn c129(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5780, 107, 49, 107, 50), 5784, 107, 51, 97, 49), 5788, 98, 49, 97, 50) in
  let s2 = he_wr(he_wr(s1, 5792, 99), 5793, 49) in
  let s3 = wal_append_record(s2, 5800, 160, 1, 2, 1, 5780, 2, 5786, 2) in
  let s4 = wal_append_record(s3, 5828, 160, 1, 2, 2, 5782, 2, 5788, 2) in
  let s5 = wal_append_record(s4, 5856, 160, 1, 2, 3, 5780, 2, 5790, 2) in
  c129_done(wal_append_record(s5, 5884, 160, 2, 2, 4, 5782, 2, 5790, 0));

// 130: Compacted WAL at s[5960..] with epoch bump (epoch=3, seq=1): only live PUT k1=a2 (28B)
fn c130(s:ints) -> ints =
  let s1 = wal_append_record(s, 5960, 128, 1, 3, 1, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 28, 8), 130, 1, 0, 1, 28, 0);

// 131: Append live PUT k3=c1 (epoch=3, seq=2) -> 56B, count=2
fn c131(s:ints) -> ints =
  let s1 = wal_append_record(s, 5988, 128, 1, 3, 2, 5784, 2, 5792, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 56, 8), 131, 1, 0, 2, 56, 0);

// 132: Non-monotonic sequence regression (epoch=3, seq=2 repeated) -> fail-closed -2
fn c132(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 3, 2, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 132, 0, -2, 2, 56, 0);

// 133: Epoch regression (epoch=2 after epoch=3) -> fail-closed -3
fn c133(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 2, 9, 5780, 2, 5790, 2) in
  wal_chk_scan(wal_recover_scan(s1, 5960, 84, 8), 133, 0, -3, 2, 56, 0);

// 134: Invalid op=9 in WAL record header -> fail-closed -6
fn c134(s:ints) -> ints =
  let s1 = wal_append_record(s, 6016, 128, 1, 3, 3, 5780, 2, 5790, 2) in
  let s2 = he_wr(s1, 6016 + 6, 9) in
  wal_chk_scan(wal_recover_scan(s2, 5960, 84, 8), 134, 0, -6, 2, 56, 0);

// 135: Clean compacted WAL (56B, 2 live entries) still intact after negative tests
fn c135(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 5960, 56, 8), 135, 1, 0, 2, 56, 0);

// Group B: Adversarial HTTP/1.1 Chunked Trailer Smuggling Rejections
// 136: Empty trailer "\r\n" (2B) -> valid (0)
fn c136(s:ints) -> ints =
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s, 5900, 13), 5901, 10), 5900, 2), 136, 0);

// 137: Safe trailer "X-Sum: ok\r\n\r\n" (13B) -> valid (0)
fn c137(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 88, 45, 83, 117), 5904, 109, 58, 32, 111), 5908, 107, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5912, 10), 5900, 13), 137, 0);

// 138: Forbidden "Content-Length: 5\r\n\r\n" (21B) -> -6
fn c138(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 67, 111, 110, 116), 5904, 101, 110, 116, 45), 5908, 76, 101, 110, 103) in
  let s2 = p24_p4(p24_p4(s1, 5912, 116, 104, 58, 32), 5916, 53, 13, 10, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s2, 5920, 10), 5900, 21), 138, -6);

// 139: Forbidden "Transfer-Encoding: x\r\n\r\n" (24B) -> -6
fn c139(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 84, 114, 97, 110), 5904, 115, 102, 101, 114), 5908, 45, 69, 110, 99) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 5912, 111, 100, 105, 110), 5916, 103, 58, 32, 120), 5920, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 24), 139, -6);

// 140: Forbidden "Host: evil\r\n\r\n" (14B) -> -6
fn c140(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 5900, 72, 111, 115, 116), 5904, 58, 32, 101, 118), 5908, 105, 108, 13, 10) in
  tr_chk_rc(chk_trailer_guard(he_wr(he_wr(s1, 5912, 13), 5913, 10), 5900, 14), 140, -6);

// 141: Oversized trailer line (70 'a' bytes + CRLFCRLF = 74B) -> -7
fn tr_fill_a(s:ints, i:int, base:int) -> ints = he_wr(s, base + i, 97);
fn c141(s:ints) -> ints =
  let s1 = iterate(tr_fill_a, 70, s, 5900) in
  let s2 = p24_p4(s1, 5970, 13, 10, 13, 10) in
  tr_chk_rc(chk_trailer_guard(s2, 5900, 74), 141, -7);

// 142: Missing terminating CRLFCRLF ("X-Ok: 1\r\n", 9B) -> -5
fn c142(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 5900, 88, 45, 79, 107), 5904, 58, 32, 49, 13) in
  tr_chk_rc(chk_trailer_guard(he_wr(s1, 5908, 10), 5900, 9), 142, -5);

// Group C: Bounded X-Req-Id Ring-Window Idempotency Across rev8/rev9
// 143: Replay X-Req-Id: 701 (from rev8) after burst writes -> dup=1, seq=1, wal=5, dupc=5, active=9
fn c143(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 55, 48, 49), 0, 44), 143, 701, 1, 1, 5, 5, 9);

// 144: New PUT X-Req-Id: 901 -> dup=0, seq=6, wal=6, dupc=5, active=9
fn c144(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 49), 0, 44), 144, 901, 0, 6, 6, 5, 9);

// 145: New PUT X-Req-Id: 902 -> dup=0, seq=7, wal=7, dupc=5, active=9
fn c145(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3182, 2), 57, 48, 50), 0, 44), 145, 902, 0, 7, 7, 5, 9);

// 146: New PUT X-Req-Id: 903 -> dup=0, seq=8, wal=8, dupc=5, active=9
fn c146(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(kv_idemp_set_kv(s, 3180, 2, 3184, 2), 57, 48, 51), 0, 44), 146, 903, 0, 8, 8, 5, 9);

// 147: Replay X-Req-Id: 902 -> dup=1, seq=7, wal=8, dupc=6, active=9
fn c147(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 57, 48, 50), 0, 44), 147, 902, 1, 7, 8, 6, 9);

// 148: Replay X-Req-Id: 802 (from MP-KV4 burst) -> dup=1, seq=5, wal=8, dupc=7, active=9
fn c148(s:ints) -> ints =
  hkr_chk_put(http_kv_dispatch(put_kv_req(s, 56, 48, 50), 0, 44), 148, 802, 1, 5, 8, 7, 9);

// ---------------------------------------------------------------------------
// MP-KV6: HTTP Smuggling Matrix, Torn-Header Compaction & Snapshot Rollback
// Scratch: s[6100..6599]
// ---------------------------------------------------------------------------

// Helper: write raw ASCII string bytes via p24_p4 blocks or he_wr
fn v6_h1_chk(a:ints, id:int, e_ok:int, e_err:int, e_cl:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok &&
              (e_ok == 0 ? he_rd(a, 1025) == e_err : he_rd(a, 1032) == e_cl)) ? 1 : 0);

// 149: TE before CL -> err=-3
fn c149(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 84, 114, 97), 6120, 110, 115, 102, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 114, 45, 69, 110), 6128, 99, 111, 100, 105), 6132, 110, 103, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 99, 104, 117, 110), 6140, 107, 101, 100, 13), 6144, 10, 67, 111, 110) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 101, 110, 116), 6152, 45, 76, 101, 110), 6156, 103, 116, 104, 58) in
  let s6 = p24_p4(p24_p4(s5, 6160, 32, 52, 13, 10), 6164, 13, 10, 0, 0) in
  v6_h1_chk(http1_parse(s6, 6100, 66), 149, 0, -3, 0);

// 150: Duplicate conflicting Content-Length (5 vs 9) -> err=-6
fn c150(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 104, 58, 32), 6152, 57, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 150, 0, -6, 0);

// 151: Obfuscated case/OWS TE (tRaNsFeR-eNcOdInG:   ChUnKeD) + CL -> err=-3
fn c151(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 116, 82, 97), 6120, 78, 115, 70, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 82, 45, 101, 78), 6128, 99, 79, 100, 73), 6132, 110, 71, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 32, 32, 67, 104), 6140, 85, 110, 75, 101), 6144, 68, 13, 10, 67) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 111, 110, 116, 101), 6152, 110, 116, 45, 76), 6156, 101, 110, 103, 116) in
  let s6 = p24_p4(p24_p4(s5, 6160, 104, 58, 32, 51), 6164, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s6, 6100, 68), 151, 0, -3, 0);

// 152: Duplicate identical Content-Length (5 and 5) -> ok=1, cl=5
fn c152(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6100, 80, 79, 83, 84), 6104, 32, 47, 32, 72), 6108, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6112, 49, 46, 49, 13), 6116, 10, 67, 111, 110), 6120, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6124, 45, 76, 101, 110), 6128, 103, 116, 104, 58), 6132, 32, 53, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6136, 67, 111, 110, 116), 6140, 101, 110, 116, 45), 6144, 76, 101, 110, 103) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6148, 116, 104, 58, 32), 6152, 53, 13, 10, 13), 6156, 10, 0, 0, 0) in
  v6_h1_chk(http1_parse(s5, 6100, 57), 152, 1, 0, 5);

// 153: std_http1_framing_conflict 6-case truth table
fn c153(s:ints) -> ints =
  rec(s, 153,
    (std_http1_framing_conflict(1, 2, 0, 0) == 1 &&
     std_http1_framing_conflict(1, 1, 1, 1) == 1 &&
     std_http1_framing_conflict(1, 1, 1, 0) == 1 &&
     std_http1_framing_conflict(1, 1, 0, 0) == 0 &&
     std_http1_framing_conflict(0, 0, 1, 1) == 0 &&
     std_http1_framing_conflict(0, 0, 0, 0) == 0) ? 1 : 0);

// 154: Oversized chunk-size hex overflow 100000000
// -> err=-3
fn c154(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6170, 49, 48, 48, 48), 6174, 48, 48, 48, 48), 6178, 48, 13, 10, 0) in
  chk_rc(chk_chunk_body(s1, 6170, 11), 154, -3);

// 155: Premature EOF before terminator 3
// abc
// -> err=-5
fn c155(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10) in
  chk_rc(chk_chunk_body(s1, 6170, 8), 155, -5);

// 156: Clean single-chunk body 3
// abc
// 0

// -> err=0
fn c156(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6170, 51, 13, 10, 97), 6174, 98, 99, 13, 10), 6178, 48, 13, 10, 13) in
  let a = chk_chunk_body(he_wr(s1, 6182, 10), 6170, 13) in
  rec(a, 156, (he_rd(a, 5762) == 0 && he_rd(a, 5761) == 2) ? 1 : 0);

// Group B: WAL Compaction Torn-Header Recovery (s[6200..6399])
fn v6_wal_step(s:ints, dst:int, op:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 6200), op, 3, seq, 3072, klen, 3074, vlen);

// 157: Append 3 records at s[6200..] (28B + 28B + 24B = 80B) & clean scan
fn c157(s:ints) -> ints =
  let s0 = v6_wal_step(s, 6200, 1, 1, 2, 2) in
  let p1 = 6200 + he_rd(s0, 1133) in
  let s1 = v6_wal_step(s0, p1, 1, 2, 2, 2) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = he_wr(s1, 6391, p2) in
  let s3 = v6_wal_step(s2, p2, 3, 3, 0, 0) in
  let tot = (p2 + he_rd(s3, 1133)) - 6200 in
  let s4 = he_wr(s3, 6390, tot) in
  wal_chk_scan(wal_recover_scan(s4, 6200, tot, 8), 157, 1, 0, 3, tot, 0);

// 158: Corrupted length prefix (klen += 100) in rec 3 -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
fn c158(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_k = he_rb(s, p2 + 16) in
  let a = wal_recover_scan(he_wr(s, p2 + 16, old_k + 100), 6200, tot, 8) in
  let r = wal_chk_scan(a, 158, 1, -7, 2, p2 - 6200, 1) in
  he_wr(r, p2 + 16, old_k);

// 159: Truncated CRC trailer (tot - 2) -> torn stop at rec 2 (err=-7, cnt=2, torn=1)
fn c159(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  wal_chk_scan(wal_recover_scan(s, 6200, tot - 2, 8), 159, 1, -7, 2, p2 - 6200, 1);

// 160: Bit-flip in rec 3 CRC trailer -> fail-closed (ok=0, err=-5, cnt=2, torn=0)
fn c160(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let tail = 6200 + tot - 1 in
  let old_b = he_rb(s, tail) in
  let a = wal_recover_scan(he_wr(s, tail, old_b ^ 1), 6200, tot, 8) in
  let r = wal_chk_scan(a, 160, 0, -5, 2, p2 - 6200, 0) in
  he_wr(r, tail, old_b);

// 161: Partial checkpoint swap (invalid op=9 in rec 3) -> fail-closed (ok=0, err=-6, cnt=2, torn=0)
fn c161(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_op = he_rb(s, p2 + 6) in
  let a = wal_recover_scan(he_wr(s, p2 + 6, 9), 6200, tot, 8) in
  let r = wal_chk_scan(a, 161, 0, -6, 2, p2 - 6200, 0) in
  he_wr(r, p2 + 6, old_op);

// 162: Corrupted magic byte in rec 3 -> fail-closed (ok=0, err=-1, cnt=2, torn=0)
fn c162(s:ints) -> ints =
  let p2 = he_rd(s, 6391) in
  let tot = he_rd(s, 6390) in
  let old_m = he_rb(s, p2) in
  let a = wal_recover_scan(he_wr(s, p2, old_m ^ 255), 6200, tot, 8) in
  let r = wal_chk_scan(a, 162, 0, -1, 2, p2 - 6200, 0) in
  he_wr(r, p2, old_m);

// Group C: Multi-Epoch rev8 -> rev9 -> rollback Snapshot Isolation (s[6400..6499])
// 163: Reset snap, store rev8=v8! (slot 0) & rev9=v9! (slot 1), set active=8
fn c163(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 6400, 118, 56, 33, 0), 6404, 118, 57, 33, 0) in
  let s1 = kv_snap_init(s0) in
  let s2 = kv_snap_store_slot(s1, 0, 8, 6400, 3) in
  let s3 = kv_snap_store_slot(s2, 1, 9, 6404, 3) in
  let a = kv_snap_set_active(s3, 8) in
  rec(a, 163, (he_rd(a, 4364) == 8 && he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);

fn v6_snap_done(a:ints, id:int, e_act:int, e_p0:int, e_p1:int) -> ints =
  rec(a, id, (he_rd(a, 4364) == e_act && he_rd(a, 4369) == e_p0 && he_rd(a, 4374) == e_p1) ? 1 : 0);

// 164: Pin 2 concurrent readers on rev8, switch active -> rev9
fn c164(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(kv_snap_pin(s, 8), 8), 9), 164, 9, 2, 0);

// 165: Pin 1 reader on rev9; pinned rev8 reads v8!, active reads v9!
fn c165_done(a:ints) -> ints =
  rec(a, 165, (he_rd(a, 4374) == 1 &&
               he_rb(a, 6410) == 118 && he_rb(a, 6411) == 56 && he_rb(a, 6412) == 33 &&
               he_rb(a, 6420) == 118 && he_rb(a, 6421) == 57 && he_rb(a, 6422) == 33) ? 1 : 0);
fn c165(s:ints) -> ints =
  c165_done(kv_snap_read_active(kv_snap_read(kv_snap_pin(s, 9), 8, 6410), 6420));

// 166: Rollback active -> rev8; active reads v8!, rev9 pin preserved (1)
fn c166_done(a:ints) -> ints =
  rec(a, 166, (he_rd(a, 4364) == 8 && he_rd(a, 4374) == 1 &&
               he_rb(a, 6430) == 118 && he_rb(a, 6431) == 56 && he_rb(a, 6432) == 33) ? 1 : 0);
fn c166(s:ints) -> ints =
  c166_done(kv_snap_read_active(kv_snap_set_active(s, 8), 6430));

// 167: Unpin both rev8 readers & rev9 reader -> pin0=0, pin1=0
fn c167(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(kv_snap_unpin(s, 8), 8), 9), 167, 8, 0, 0);

// 168: Unpin underflow guard on rev8 & rev9 -> clamped at 0, active=8
fn c168(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(kv_snap_unpin(s, 8), 9), 168, 8, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV7: HTTP/1.1 Keep-Alive Pipeline, Header Limits & Multi-Shard WAL
// Scratch: s[6600..7499]
// ---------------------------------------------------------------------------

fn v7_hdr_fill_step(s:ints, i:int, base:int) -> ints =
  p24_p4(he_wr(s, base + i * 5 + 4, 10), base + i * 5, 88, 58, 49, 13);

fn v7_h1_err(a:ints, id:int, e_ok:int, e_err:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1025) == e_err) ? 1 : 0);

fn v7_h1_ka(a:ints, id:int, e_ok:int, e_ver:int, e_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == e_ok && he_rd(a, 1027) == e_ver && he_rd(a, 1034) == e_ka) ? 1 : 0);

// 169: Pipelined 2x HTTP/1.1 keep-alive GET requests back-to-back (2x26B = 52B)
fn c169_done2(a:ints, end1:int) -> ints =
  rec(a, 169, (end1 == 6626 && he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 6652) ? 1 : 0);
fn c169_after1(a:ints) -> ints =
  let ok1 = he_rd(a, 1024) in
  let ka1 = he_rd(a, 1034) in
  let end1 = he_rd(a, 1037) in
  (ok1 == 1 && ka1 == 1 && end1 == 6626) ? c169_done2(http1_parse(a, end1, 26), end1) : rec(a, 169, 0);
fn c169(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 13, 10) in
  let s3 = he_wr(he_wr(s2, 6624, 13), 6625, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 6626, 71, 69, 84, 32), 6630, 47, 32, 72, 84), 6634, 84, 80, 47, 49) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 6638, 46, 49, 13, 10), 6642, 72, 111, 115, 116), 6646, 58, 98, 13, 10) in
  let s6 = he_wr(he_wr(s5, 6650, 13), 6651, 10) in
  c169_after1(http1_parse(s6, 6600, 52));

// 170: Pipeline termination via Connection: close -> ok=1, ver=1, ka=0
fn c170(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 67, 111, 110, 110), 6620, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 6624, 111, 110, 58, 32), 6628, 99, 108, 111, 115), 6632, 101, 13, 10, 13) in
  v7_h1_ka(http1_parse(he_wr(s3, 6636, 10), 6600, 37), 170, 1, 1, 0);

// 171: HTTP/1.0 default keep-alive=0
fn c171(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(s1, 6612, 46, 48, 13, 10), 6616, 13, 10, 0, 0) in
  v7_h1_ka(http1_parse(s2, 6600, 18), 171, 1, 0, 0);

// 172: Unterminated header block (missing CRLFCRLF) -> err=-8
fn c172(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 97, 0, 0) in
  v7_h1_err(http1_parse(s2, 6600, 22), 172, 0, -8);

// 173: Empty Host header value -> err=-4
fn c173(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 72, 111, 115, 116), 6620, 58, 32, 13, 10) in
  v7_h1_err(http1_parse(he_wr(he_wr(s2, 6624, 13), 6625, 10), 6600, 26), 173, 0, -4);

// 174: Control byte (0x01) in header name -> err=-4
fn c174(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 1, 58, 97), 6620, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s2, 6600, 24), 174, 0, -4);

// 175: DEL byte (0x7F) in header value -> err=-4
fn c175(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 88, 58, 127, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 175, 0, -4);

// 176: Missing colon in header line -> err=-4
fn c176(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 66, 97, 100, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 176, 0, -4);

// 177: Empty header name (: val) -> err=-4
fn c177(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 6612, 46, 49, 13, 10), 6616, 58, 32, 97, 13), 6620, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s2, 6600, 23), 177, 0, -4);

// 178: Header count cap overflow (129 X:1 headers) -> err=-5
fn c178(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 6600, 71, 69, 84, 32), 6604, 47, 32, 72, 84), 6608, 84, 80, 47, 49) in
  let s2 = p24_p4(s1, 6612, 46, 49, 13, 10) in
  let s3 = iterate(v7_hdr_fill_step, 129, s2, 6616) in
  let s4 = he_wr(he_wr(s3, 6616 + 129 * 5, 13), 6616 + 129 * 5 + 1, 10) in
  v7_h1_err(http1_parse(s4, 6600, 16 + 129 * 5 + 2), 178, 0, -5);

// Group B: Multi-Epoch WAL Compaction, Interleaved Tombstone+Reinsert & Zero-Orphan Pins
fn v7_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 7000), op, ep, seq, 3072, klen, 3074, vlen);

// 179: Interleaved PUT + DEL + PUT reinsert at s[7000..] -> 3 recs (put=2, del=1)
fn c179_done(a:ints) -> ints =
  rec(a, 179, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 3 &&
               he_rd(a, 1126) == 2 && he_rd(a, 1127) == 1 && he_rd(a, 1129) == 0) ? 1 : 0);
fn c179(s:ints) -> ints =
  let s0 = v7_wal_op(s, 7000, 1, 4, 1, 2, 2) in
  let p1 = 7000 + he_rd(s0, 1133) in
  let s1 = v7_wal_op(s0, p1, 2, 4, 2, 2, 0) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v7_wal_op(s1, p2, 1, 4, 3, 2, 2) in
  let tot = (p2 + he_rd(s2, 1133)) - 7000 in
  c179_done(wal_recover_scan(s2, 7000, tot, 8));

fn v7_idemp_chk(a:ints, id:int, e_req:int, e_wal:int, e_dupc:int, e_rev:int) -> ints =
  rec(a, id, (he_rd(a, 4273) == e_req && he_rd(a, 4266) == e_wal &&
              he_rd(a, 4270) == e_dupc && he_rd(a, 4260) == e_rev) ? 1 : 0);

// 180: Fresh kv_idemp_init + PUT tx_id=1001 -> wal=1, dupc=0, rev=8
fn c180(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(s0, 7200, 1001, 5, 8), 180, 1001, 1, 0, 8);

// 181: Duplicate tx_id=1001 replay -> wal=1, dupc=1, rev=8
fn c181(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(s, 7200, 1001, 5, 8), 181, 1001, 1, 1, 8);

// 182: New tx_id=1002 + immediate replay -> wal=2, dupc=2, rev=8
fn c182(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(kv_idemp_put(s, 7200, 1002, 5, 8), 7200, 1002, 5, 8), 182, 1002, 2, 2, 8);

// 183: Interleaved replay of tx_id=1001 after 1002 -> wal=2, dupc=3, rev=8
fn c183(s:ints) -> ints =
  v7_idemp_chk(kv_idemp_put(s, 7200, 1001, 5, 8), 183, 1001, 2, 3, 8);

// 184: Compacted surviving record PUT (ep=6, seq=1, 28B) at s[7300..] -> clean scan
fn c184(s:ints) -> ints =
  let s0 = wal_append_record(s, 7300, 200, 1, 6, 1, 3072, 2, 3074, 2) in
  let l = he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(he_wr(s0, 7490, l), 7300, l, 8), 184, 1, 0, 1, l, 0);

// 185: Partial-page flush (truncate 5B off 1-record WAL) -> torn stop (ok=1, err=-7, cnt=0, torn=1)
fn c185(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7300, he_rd(s, 7490) - 5, 8), 185, 1, -7, 0, 0, 1);

// 186: Append CHECKPOINT (ep=6, seq=2, 24B) after surviving PUT -> cnt=2
fn c186(s:ints) -> ints =
  let p1 = 7300 + he_rd(s, 7490) in
  let s0 = wal_append_record(s, p1, 100, 3, 6, 2, 3072, 0, 3074, 0) in
  let tot = he_rd(s, 7490) + he_rd(s0, 1133) in
  wal_chk_scan(wal_recover_scan(s0, 7300, tot, 8), 186, 1, 0, 2, tot, 0);

// 187: Zero-orphan snapshot refcount lifecycle (rev7 & rev8) -> pin0=0, pin1=0
fn c187(s:ints) -> ints =
  let s0 = kv_snap_init(s) in
  let s1 = kv_snap_store_slot(s0, 0, 7, 3072, 4) in
  let s2 = kv_snap_store_slot(s1, 1, 8, 3072, 4) in
  let s3 = kv_snap_pin(kv_snap_pin(s2, 7), 8) in
  let s4 = kv_snap_unpin(kv_snap_unpin(s3, 7), 8) in
  v6_snap_done(kv_snap_set_active(s4, 8), 187, 8, 0, 0);

// 188: Unpin unknown rev=99 fails closed (st=-1), pin0=0, pin1=0, active=8
fn c188_done(a:ints) -> ints =
  rec(a, 188, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 8 &&
               he_rd(a, 4369) == 0 && he_rd(a, 4374) == 0) ? 1 : 0);
fn c188(s:ints) -> ints =
  c188_done(kv_snap_unpin(s, 99));

// ---------------------------------------------------------------------------
// MP-KV8: WAL Crash-Recovery, HTTP Pipeline/Expect & Snapshot Atomicity
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: WAL Truncated-Tail / Corrupt-CRC Crash Recovery & Replay Idempotency
fn v8_wal_op(s:ints, dst:int, op:int, ep:int, seq:int, klen:int, vlen:int) -> ints =
  wal_append_record(s, dst, 200 - (dst - 7500), op, ep, seq, 3072, klen, 3074, vlen);

// 189: Append 4 records (PUT ep=7 seq=1..3, CHECKPOINT ep=7 seq=4) at s[7500..]
fn c189(s:ints) -> ints =
  let s0 = v8_wal_op(s, 7500, 1, 7, 1, 2, 2) in
  let p1 = 7500 + he_rd(s0, 1133) in
  let s1 = v8_wal_op(he_wr(s0, 7690, p1), p1, 1, 7, 2, 2, 2) in
  let p2 = p1 + he_rd(s1, 1133) in
  let s2 = v8_wal_op(he_wr(s1, 7691, p2), p2, 1, 7, 3, 2, 2) in
  let p3 = p2 + he_rd(s2, 1133) in
  let s3 = v8_wal_op(he_wr(s2, 7692, p3), p3, 3, 7, 4, 0, 0) in
  let tot = (p3 + he_rd(s3, 1133)) - 7500 in
  let s4 = he_wr(s3, 7693, tot) in
  wal_chk_scan(wal_recover_scan(s4, 7500, tot, 8), 189, 1, 0, 4, tot, 0);

// 190: Truncate 3B from rec 4 -> clean torn stop at rec 3 (err=-7, cnt=3, torn=1)
fn c190(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7500, he_rd(s, 7693) - 3, 8), 190, 1, -7, 3, he_rd(s, 7692) - 7500, 1);

// 191: Truncate rec 4 + 1B of rec 3 -> clean torn stop at rec 2 (err=-7, cnt=2, torn=1)
fn c191(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7500, (he_rd(s, 7692) - 7500) - 1, 8), 191, 1, -7, 2, he_rd(s, 7691) - 7500, 1);

// 192: Flip 1 bit in rec 2 CRC trailer -> fail-closed (ok=0, err=-5, cnt=1, torn=0)
fn c192(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let tail2 = he_rd(s, 7691) - 1 in
  let old_b = he_rb(s, tail2) in
  let a = wal_recover_scan(he_wr(s, tail2, old_b ^ 1), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 192, 0, -5, 1, p1 - 7500, 0) in
  he_wr(r, tail2, old_b);

// 193: Tamper rec 2 version byte (ver=2) -> bad version fail-closed before CRC (ok=0, err=-6, cnt=1, torn=0)
fn c193(s:ints) -> ints =
  let p1 = he_rd(s, 7690) in
  let old_v = he_rb(s, p1 + 4) in
  let a = wal_recover_scan(he_wr(s, p1 + 4, 2), 7500, he_rd(s, 7693), 8) in
  let r = wal_chk_scan(a, 193, 0, -6, 1, p1 - 7500, 0) in
  he_wr(r, p1 + 4, old_v);

// 194: Fresh idempotent PUT tx_id=2001 + replay -> wal=1, dupc=1, rev=9
fn c194(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 3072, 2, 3074, 2) in
  v7_idemp_chk(kv_idemp_put(kv_idemp_put(s0, 7500, 2001, 8, 9), 7500, 2001, 8, 9), 194, 2001, 1, 1, 9);

// 195: Add tx_id=2002, 2003 & replay 2002 -> wal=3, dupc=2, rev=9
fn c195(s:ints) -> ints =
  let s1 = kv_idemp_put(kv_idemp_put(s, 7500, 2002, 8, 9), 7500, 2003, 8, 9) in
  v7_idemp_chk(kv_idemp_put(s1, 7500, 2002, 8, 9), 195, 2002, 3, 2, 9);

// Group B: HTTP/1.1 Pipelining, Expect: 100-continue & Oversized Guardrails
fn v8_get_req(s:ints, off:int, h:int) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, off, 71, 69, 84, 32), off + 4, 47, 32, 72, 84), off + 8, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, off + 12, 46, 49, 13, 10), off + 16, 72, 111, 115, 116), off + 20, 58, h, 13, 10) in
  he_wr(he_wr(s2, off + 24, 13), off + 25, 10);

// 196: 3x pipelined HTTP/1.1 GET requests (3x26B = 78B)
fn c196_d3(a:ints) -> ints =
  rec(a, 196, (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7778) ? 1 : 0);
fn c196_d2(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7752) ?
    c196_d3(http1_parse(a, 7752, 26)) : rec(a, 196, 0);
fn c196_d1(a:ints) -> ints =
  (he_rd(a, 1024) == 1 && he_rd(a, 1034) == 1 && he_rd(a, 1037) == 7726) ?
    c196_d2(http1_parse(a, 7726, 26)) : rec(a, 196, 0);
fn c196(s:ints) -> ints =
  c196_d1(http1_parse(v8_get_req(v8_get_req(v8_get_req(s, 7700, 97), 7726, 98), 7752, 99), 7700, 78));

// 197: Expect: 100-continue with Content-Length: 4 -> ok=1, cl=4
fn c197(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 13, 10) in
  v6_h1_chk(http1_parse(s5, 7700, 60), 197, 1, 0, 4);

// 198: Expect: 100-continue + CL + TE smuggling conflict -> err=-3
fn c198(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 69, 120, 112), 7720, 101, 99, 116, 58) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 32, 49, 48, 48), 7728, 45, 99, 111, 110), 7732, 116, 105, 110, 117) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 101, 13, 10, 67), 7740, 111, 110, 116, 101), 7744, 110, 116, 45, 76) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 101, 110, 103, 116), 7752, 104, 58, 32, 52), 7756, 13, 10, 84, 114) in
  let s6 = p24_p4(p24_p4(p24_p4(s5, 7760, 97, 110, 115, 102), 7764, 101, 114, 45, 69), 7768, 110, 99, 111, 100) in
  let s7 = p24_p4(p24_p4(p24_p4(s6, 7772, 105, 110, 103, 58), 7776, 32, 99, 104, 117), 7780, 110, 107, 101, 100) in
  let s8 = p24_p4(s7, 7784, 13, 10, 13, 10) in
  v7_h1_err(http1_parse(s8, 7700, 88), 198, 0, -3);

// 199: Content-Length u32 overflow (999999999999) -> err=-6
fn c199(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 57, 57, 57) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 57, 57, 57, 57), 7740, 57, 57, 57, 57), 7744, 57, 13, 10, 13) in
  v7_h1_err(http1_parse(he_wr(s4, 7748, 10), 7700, 49), 199, 0, -6);

// 200: Content-Length non-digit (12a) -> err=-6
fn c200(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 49, 50, 97) in
  v7_h1_err(http1_parse(p24_p4(s3, 7736, 13, 10, 13, 10), 7700, 40), 200, 0, -6);

// 201: Oversized truncated chunk header (1000000 CRLF with no body) -> err=-5
fn c201(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7800, 49, 48, 48, 48), 7804, 48, 48, 48, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7808, 10), 7800, 9), 201, -5);

// 202: Malformed request line (BAD CRLF CRLF) -> err=-1
fn c202(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7800, 66, 65, 68, 13), 7804, 10, 13, 10, 0) in
  v7_h1_err(http1_parse(s1, 7800, 7), 202, 0, -1);

// Group C: Snapshot Compaction Atomicity & Key-Ordering Parity (s[7840..7919])
// 203: Init snap, store rev8=abcd (slot 0) & rev9=wxyz (slot 1), set active=8
fn c203(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7840, 97, 98, 99, 100), 7844, 119, 120, 121, 122) in
  let s1 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s0), 0, 8, 7840, 4), 1, 9, 7844, 4) in
  v6_snap_done(kv_snap_set_active(s1, 8), 203, 8, 0, 0);

// 204: Parity between kv_snap_read(8) and kv_snap_read_active -> exact abcd
fn c204_done(a:ints) -> ints =
  rec(a, 204, (he_rb(a, 7850) == he_rb(a, 7860) && he_rb(a, 7851) == he_rb(a, 7861) &&
               he_rb(a, 7852) == he_rb(a, 7862) && he_rb(a, 7853) == he_rb(a, 7863) &&
               he_rb(a, 7850) == 97) ? 1 : 0);
fn c204(s:ints) -> ints =
  c204_done(kv_snap_read_active(kv_snap_read(s, 8, 7850), 7860));

// 205: Pin rev8, switch active -> rev9; pinned reads abcd, active reads wxyz
fn c205_done(a:ints) -> ints =
  rec(a, 205, (he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1 &&
               he_rb(a, 7850) == 97 && he_rb(a, 7853) == 100 &&
               he_rb(a, 7860) == 119 && he_rb(a, 7863) == 122) ? 1 : 0);
fn c205(s:ints) -> ints =
  c205_done(kv_snap_read_active(kv_snap_read(kv_snap_set_active(kv_snap_pin(s, 8), 9), 8, 7850), 7860));

// 206: Read nonexistent snapshot rev=42 -> st=-1, active=9, pin0=1
fn c206_done(a:ints) -> ints =
  rec(a, 206, (he_rd(a, 4375) == -1 && he_rd(a, 4364) == 9 && he_rd(a, 4369) == 1) ? 1 : 0);
fn c206(s:ints) -> ints =
  c206_done(kv_snap_read(s, 42, 7870));

// 207: Compacted WAL key-ordering parity (key a < key b)
fn c207_done(a:ints, p1:int) -> ints =
  rec(a, 207, (he_rd(a, 1120) == 1 && he_rd(a, 1121) == 0 && he_rd(a, 1122) == 2 &&
               he_rd(a, 1126) == 2 && he_rb(a, 7880 + 20) < he_rb(a, p1 + 20)) ? 1 : 0);
fn c207(s:ints) -> ints =
  let s0 = p24_p4(s, 7876, 97, 98, 49, 50) in
  let s1 = wal_append_record(s0, 7880, 100, 1, 8, 1, 7876, 1, 7878, 1) in
  let p1 = 7880 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, p1, 100, 1, 8, 2, 7877, 1, 7879, 1) in
  let tot = (p1 + he_rd(s2, 1133)) - 7880 in
  c207_done(wal_recover_scan(s2, 7880, tot, 8), p1);

// 208: Unpin rev8 -> zero-orphan final state (active=9, pin0=0, pin1=0)
fn c208(s:ints) -> ints =
  v6_snap_done(kv_snap_unpin(s, 8), 208, 9, 0, 0);

// ---------------------------------------------------------------------------
// MP-KV9: Universal WAL Snapshot/Replay for Servers & Games (209..228)
// Scratch: s[7500..7919]
// ---------------------------------------------------------------------------

// Group A: Snapshot Version-Tag Check & Fail-Closed Migration Guard (209..215)
fn v9_mig_done(a:ints, id:int, ok_zero:int, exp_active:int) -> ints =
  let err = he_rd(a, 4920) in
  let ok = (ok_zero != 0 ? (err == 0) : (err != 0)) && he_rd(a, 4364) == exp_active ? 1 : 0 in
  rec(a, id, ok);

// 209: Store valid server/game save snapshot rev=10 (slot 0, 8B: "GS01"+100,200,0,0), active=10
fn c209(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7520, 71, 83, 48, 49), 7524, 100, 200, 0, 0) in
  let s1 = kv_snap_store_slot(kv_snap_init(s0), 0, 10, 7520, 8) in
  v6_snap_done(kv_snap_set_active(s1, 10), 209, 10, 0, 0);

// 210: Prepare candidate rev=11 (valid payload "GS02"+120,250,1,0 at 7530, bad-ver copy "GS09" at 7540)
// Set manifest to valid rev=11 CRC/FNV/len=8, attempt migrate with bad-ver snapshot -> fail-closed, active=10
fn c210_after_mig(a:ints) -> ints =
  v9_mig_done(a, 210, 0, 10);
fn c210_after_hash(s:ints) -> ints =
  let s1 = kv_mig_set_manifest(s, 8, he_rd(s, 7550), he_rd(s, 7551), he_rd(s, 7552), he_rd(s, 7553)) in
  c210_after_mig(kv_migrate_activate(s1, 1, 11, 7540, 8));
fn c210(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7530, 71, 83, 48, 50), 7534, 120, 250, 1, 0) in
  let s1 = p24_p4(p24_p4(s0, 7540, 71, 83, 48, 57), 7544, 120, 250, 1, 0) in
  let s2 = wal_crc32c(s1, 7530, 8, 7550, 7551) in
  c210_after_hash(wal_fnv1a(s2, 7530, 8, 7552, 7553));

// 211: Live state after rejected incompatible migration is completely uncorrupted (rev=10 "GS01"+100,200)
fn c211_done(a:ints) -> ints =
  rec(a, 211, (he_rd(a, 4364) == 10 && he_rb(a, 7560) == 71 && he_rb(a, 7563) == 49 &&
               he_rb(a, 7564) == 100 && he_rb(a, 7565) == 200) ? 1 : 0);
fn c211(s:ints) -> ints =
  c211_done(kv_snap_read_active(s, 7560));

// 212: Game-state save with wrong length (cand_len=6 != exp_len=8) -> rejected, active=10
fn c212(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 6), 212, 0, 10);

// 213: Game-state save with 1-bit payload corruption (wrong CRC) -> rejected, active=10
fn c213_restore(a:ints, old_b:int) -> ints =
  he_wr(v9_mig_done(a, 213, 0, 10), 7534, old_b);
fn c213(s:ints) -> ints =
  let old_b = he_rb(s, 7534) in
  c213_restore(kv_migrate_activate(he_wr(s, 7534, old_b ^ 1), 1, 11, 7530, 8), old_b);

// 214: Valid compatible migration rev=10 -> rev=11 (matching manifest) -> active=11, err=0
fn c214(s:ints) -> ints =
  v9_mig_done(kv_migrate_activate(s, 1, 11, 7530, 8), 214, 1, 11);

// 215: Read back active migrated save rev=11 -> exact "GS02"+120,250,1,0
fn c215_done(a:ints) -> ints =
  rec(a, 215, (he_rd(a, 4364) == 11 && he_rb(a, 7570) == 71 && he_rb(a, 7573) == 50 &&
               he_rb(a, 7574) == 120 && he_rb(a, 7575) == 250 && he_rb(a, 7576) == 1) ? 1 : 0);
fn c215(s:ints) -> ints =
  c215_done(kv_snap_read_active(s, 7570));

// Group B: Monotonic Sequence Replay Gap Detection & Idempotency (216..222)
// Returns code in s[7890]: 1=applied, 2=duplicate-noop, -1=gap-rejected; next_seq in s[7891]
fn v9_replay_step(s:ints, incoming_seq:int) -> ints =
  let exp_seq = he_rd(s, 7891) in
  let code = incoming_seq == exp_seq ? 1 : (incoming_seq < exp_seq ? 2 : -1) in
  let nxt = incoming_seq == exp_seq ? exp_seq + 1 : exp_seq in
  he_wr(he_wr(s, 7890, code), 7891, nxt);

fn v9_replay_chk(a:ints, id:int, exp_code:int, exp_next:int) -> ints =
  rec(a, id, (he_rd(a, 7890) == exp_code && he_rd(a, 7891) == exp_next) ? 1 : 0);

// 216: Append 3 monotonic game/KV WAL records (ep=10, seq=1..3) & scan -> ok=1, err=0, cnt=3
fn c216(s:ints) -> ints =
  let s0 = p24_p4(s, 7600, 103, 49, 118, 49) in
  let s1 = wal_append_record(s0, 7604, 160, 1, 10, 1, 7600, 2, 7602, 2) in
  let p1 = 7604 + he_rd(s1, 1133) in
  let s2 = wal_append_record(s1, p1, 160 - (p1 - 7604), 1, 10, 2, 7600, 2, 7602, 2) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(s2, p2, 160 - (p2 - 7604), 1, 10, 3, 7600, 2, 7602, 2) in
  let tot = (p2 + he_rd(s3, 1133)) - 7604 in
  let s4 = he_wr(s3, 7891, 1) in
  wal_chk_scan(wal_recover_scan(s4, 7604, tot, 8), 216, 1, 0, 3, tot, 0);

// 217: Replay seq=1 on exp=1 -> applied (code=1, next=2)
fn c217(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 217, 1, 2);

// 218: Replay seq=2 on exp=2 -> applied (code=1, next=3)
fn c218(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 218, 1, 3);

// 219: Duplicate replay seq=1 on exp=3 -> idempotent noop (code=2, next=3)
fn c219(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 1), 219, 2, 3);

// 220: Duplicate replay seq=2 on exp=3 -> idempotent noop (code=2, next=3)
fn c220(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 2), 220, 2, 3);

// 221: Gap replay seq=5 on exp=3 (missing seq=3,4) -> fail-closed rejected (code=-1, next=3)
fn c221(s:ints) -> ints = v9_replay_chk(v9_replay_step(s, 5), 221, -1, 3);

// 222: WAL idempotent PUT req_id=3001 replayed 3x -> wal=1, dupc=2, seq=1, rev=11
fn c222(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7600, 2, 7602, 2) in
  let s1 = kv_idemp_put(kv_idemp_put(s0, 7604, 3001, 10, 11), 7604, 3001, 10, 11) in
  v7_idemp_chk(kv_idemp_put(s1, 7604, 3001, 10, 11), 222, 3001, 1, 2, 11);

// Group C: HTTP/1.1 Connection close/keep-alive Reset & CL/TE Conflict 400 (223..228)
fn v9_h1_ka_chk(a:ints, id:int, exp_ok:int, exp_ka:int) -> ints =
  rec(a, id, (he_rd(a, 1024) == exp_ok && he_rd(a, 1034) == exp_ka) ? 1 : 0);

// 223: GET / HTTP/1.1 with Connection: close -> ok=1, keepalive=0
fn c223(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 223, 1, 0);

// 224: GET / HTTP/1.1 with Connection: keep-alive after close -> state resets to ok=1, ka=1
fn c224(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 107, 101, 101, 112), 7732, 45, 97, 108, 105) in
  let s4 = p24_p4(p24_p4(s3, 7736, 118, 101, 13, 10), 7740, 13, 10, 0, 0) in
  v9_h1_ka_chk(http1_parse(s4, 7700, 42), 224, 1, 1);

// 225: GET / HTTP/1.1 with Connection: close after keep-alive -> ok=1, ka=0
fn c225(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 71, 69, 84, 32), 7704, 47, 32, 72, 84), 7708, 84, 80, 47, 49) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 46, 49, 13, 10), 7716, 67, 111, 110, 110), 7720, 101, 99, 116, 105) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 111, 110, 58, 32), 7728, 99, 108, 111, 115), 7732, 101, 13, 10, 13) in
  v9_h1_ka_chk(http1_parse(he_wr(s3, 7736, 10), 7700, 37), 225, 1, 0);

// 226: POST / HTTP/1.1 CL: 4 + TE: chunked -> framing conflict err=-3 (HTTP 400)
fn c226(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 84, 114, 97, 110), 7740, 115, 102, 101, 114), 7744, 45, 69, 110, 99) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 111, 100, 105, 110), 7752, 103, 58, 32, 99), 7756, 104, 117, 110, 107) in
  let s6 = p24_p4(p24_p4(s5, 7760, 101, 100, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 226, 0, -3);

// 227: POST / HTTP/1.1 TE: chunked + CL: 4 (reversed order) -> framing conflict err=-3 (HTTP 400)
fn c227(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 84, 114, 97), 7720, 110, 115, 102, 101) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 114, 45, 69, 110), 7728, 99, 111, 100, 105), 7732, 110, 103, 58, 32) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 99, 104, 117, 110), 7740, 107, 101, 100, 13), 7744, 10, 67, 111, 110) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 116, 101, 110, 116), 7752, 45, 76, 101, 110), 7756, 103, 116, 104, 58) in
  let s6 = p24_p4(p24_p4(s5, 7760, 32, 52, 13, 10), 7764, 13, 10, 0, 0) in
  v7_h1_err(http1_parse(s6, 7700, 66), 227, 0, -3);

// 228: Clean POST / HTTP/1.1 CL: 4 + Connection: keep-alive after conflict -> ok=1, ka=1, cl=4
fn c228_done(a:ints) -> ints =
  rec(a, 228, (he_rd(a, 1024) == 1 && he_rd(a, 1025) == 0 && he_rd(a, 1034) == 1 && he_rd(a, 1032) == 4) ? 1 : 0);
fn c228(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7700, 80, 79, 83, 84), 7704, 32, 47, 32, 72), 7708, 84, 84, 80, 47) in
  let s2 = p24_p4(p24_p4(p24_p4(s1, 7712, 49, 46, 49, 13), 7716, 10, 67, 111, 110), 7720, 116, 101, 110, 116) in
  let s3 = p24_p4(p24_p4(p24_p4(s2, 7724, 45, 76, 101, 110), 7728, 103, 116, 104, 58), 7732, 32, 52, 13, 10) in
  let s4 = p24_p4(p24_p4(p24_p4(s3, 7736, 67, 111, 110, 110), 7740, 101, 99, 116, 105), 7744, 111, 110, 58, 32) in
  let s5 = p24_p4(p24_p4(p24_p4(s4, 7748, 107, 101, 101, 112), 7752, 45, 97, 108, 105), 7756, 118, 101, 13, 10) in
  c228_done(http1_parse(p24_p4(s5, 7760, 13, 10, 0, 0), 7700, 62));

// ---------------------------------------------------------------------------
// MP-KV10: Chunked Transfer, Multi-Segment WAL Rollover & Replay Isolation (229..248)
// Scratch: s[7500..7899]
// ---------------------------------------------------------------------------

// Group A: Chunked Transfer-Encoding Boundary & Fail-Closed Rejections (229..235)
// 229: Valid empty chunked body "0\r\n\r\n" (5B) -> err=0
fn c229(s:ints) -> ints =
  let s1 = p24_p4(s, 7500, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7504, 10), 7500, 5), 229, 0);

// 230: Valid 2-chunk body "3\r\nabc\r\n1\r\nz\r\n0\r\n\r\n" (19B) -> err=0
fn c230(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 49, 13, 10, 122) in
  let s2 = p24_p4(p24_p4(s1, 7512, 13, 10, 48, 13), 7516, 10, 13, 10, 0) in
  chk_rc(chk_chunk_body(s2, 7500, 19), 230, 0);

// 231: Malformed hex size "Z\r\nabc\r\n0\r\n\r\n" (13B) -> err=-3
fn c231(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 90, 13, 10, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 231, -3);

// 232: Missing LF after size "3\rXabc\r\n0\r\n\r\n" (13B) -> err=-3
fn c232(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 88, 97), 7504, 98, 99, 13, 10), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 232, -3);

// 233: Missing CRLF after chunk payload "3\r\nabcXX0\r\n\r\n" (13B) -> err=-4
fn c233(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(p24_p4(s, 7500, 51, 13, 10, 97), 7504, 98, 99, 88, 88), 7508, 48, 13, 10, 13) in
  chk_rc(chk_chunk_body(he_wr(s1, 7512, 10), 7500, 13), 233, -4);

// 234: Oversized hex chunk size "10000000\r\n" (10B, >16777215) -> err=-3
fn c234(s:ints) -> ints =
  let s1 = p24_p4(p24_p4(s, 7500, 49, 48, 48, 48), 7504, 48, 48, 48, 48) in
  chk_rc(chk_chunk_body(he_wr(he_wr(s1, 7508, 13), 7509, 10), 7500, 10), 234, -3);

// 235: Truncated terminator "0\r\n" (3B, missing final CRLF) -> err=-5
fn c235(s:ints) -> ints =
  let s1 = he_wr(he_wr(he_wr(s, 7500, 48), 7501, 13), 7502, 10) in
  chk_rc(chk_chunk_body(s1, 7500, 3), 235, -5);

// Group B: Multi-Segment WAL Rollover & Checkpoint Truncation Safety (236..242)
// Seg 1 at s[7600..], metadata at 7580..7583 (p1, p2, tot1, tot2)
fn c236(s:ints) -> ints =
  let s0 = p24_p4(s, 7590, 107, 49, 118, 49) in
  let s1 = wal_append_record(s0, 7600, 96, 1, 1, 1, 7590, 2, 7592, 2) in
  let p1 = 7600 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7580, p1), p1, 96 - (p1 - 7600), 1, 1, 2, 7590, 2, 7592, 2) in
  let p2 = p1 + he_rd(s2, 1133) in
  let s3 = wal_append_record(he_wr(s2, 7581, p2), p2, 96 - (p2 - 7600), 3, 1, 3, 0, 0, 0, 0) in
  let tot1 = (p2 + he_rd(s3, 1133)) - 7600 in
  wal_chk_scan(wal_recover_scan(he_wr(s3, 7582, tot1), 7600, tot1, 8), 236, 1, 0, 3, tot1, 0);

// 237: Seg 2 (post-rollover) at s[7700..]: append 2 uncheckpointed tail PUTs (ep=2, seq=4..5)
fn c237(s:ints) -> ints =
  let s1 = wal_append_record(s, 7700, 96, 1, 2, 4, 7590, 2, 7592, 2) in
  let q1 = 7700 + he_rd(s1, 1133) in
  let s2 = wal_append_record(he_wr(s1, 7584, q1), q1, 96 - (q1 - 7700), 1, 2, 5, 7590, 2, 7592, 2) in
  let tot2 = (q1 + he_rd(s2, 1133)) - 7700 in
  wal_chk_scan(wal_recover_scan(he_wr(s2, 7583, tot2), 7700, tot2, 8), 237, 1, 0, 2, tot2, 0);

// 238: After dropping seg 1 post-checkpoint, seg 2 uncheckpointed tail (seq=4,5) survives
fn c238(s:ints) -> ints =
  let tot2 = he_rd(s, 7583) in
  wal_chk_scan(wal_recover_scan(s, 7700, tot2, 8), 238, 1, 0, 2, tot2, 0);

// 239: Corrupt last byte of seg 1 checkpoint record -> fail-closed (ok=0, err=-5, cnt=2)
fn c239_done(a:ints, off:int, old_b:int) -> ints =
  he_wr(wal_chk_scan(a, 239, 0, -5, 2, he_rd(a, 7581) - 7600, 0), off, old_b);
fn c239(s:ints) -> ints =
  let off = 7600 + he_rd(s, 7582) - 1 in
  let old_b = he_rb(s, off) in
  c239_done(wal_recover_scan(he_wr(s, off, old_b ^ 1), 7600, he_rd(s, 7582), 8), off, old_b);

// 240: Seg 2 with 4B torn tail on record 5 -> clean torn stop keeps record 4 (err=-7, cnt=1, torn=1)
fn c240(s:ints) -> ints =
  wal_chk_scan(wal_recover_scan(s, 7700, he_rd(s, 7583) - 4, 8), 240, 1, -7, 1, he_rd(s, 7584) - 7700, 1);

// 241: Rollover idempotent PUT req_id=4001 (seg1) & req_id=4002 (seg2) -> wal=2, dupc=0
fn c241(s:ints) -> ints =
  let s0 = kv_idemp_set_kv(kv_idemp_init(s, 200), 7590, 2, 7592, 2) in
  let s1 = kv_idemp_put(s0, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 241, 4002, 2, 0, 12);

// 242: Replay req_id=4001 + req_id=4002 post-rollover -> wal=2, dupc=2 (zero duplicate replay)
fn c242(s:ints) -> ints =
  let s1 = kv_idemp_put(s, 7600, 4001, 1, 12) in
  v7_idemp_chk(kv_idemp_put(s1, 7600, 4002, 2, 12), 242, 4002, 2, 2, 12);

// Group C: Cross-Namespace / Dual-Consumer KV Key-Prefix Isolation (243..248)
// 243: Store Namespace A (rev=20, "A:k=100\0") in slot 0 & Namespace B (rev=21, "B:k=250\0") in slot 1
fn c243(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7800, 65, 58, 107, 61), 7804, 100, 0, 0, 0) in
  let s1 = p24_p4(p24_p4(s0, 7810, 66, 58, 107, 61), 7814, 250, 0, 0, 0) in
  let s2 = kv_snap_store_slot(kv_snap_store_slot(kv_snap_init(s1), 0, 20, 7800, 8), 1, 21, 7810, 8) in
  v6_snap_done(kv_snap_set_active(s2, 20), 243, 20, 0, 0);

// 244: Overwrite Namespace A (slot 0 -> "A:k=199\0") -> Namespace B (slot 1) remains "B:k=250\0"
fn c244_done(a:ints) -> ints =
  rec(a, 244, (he_rb(a, 7830) == 66 && he_rb(a, 7834) == 250) ? 1 : 0);
fn c244(s:ints) -> ints =
  let s0 = p24_p4(p24_p4(s, 7820, 65, 58, 107, 61), 7824, 199, 0, 0, 0) in
  c244_done(kv_snap_read(kv_snap_store_slot(s0, 0, 20, 7820, 8), 21, 7830));

// 245: Pin Namespace A (rev=20) while switching active to Namespace B (rev=21)
fn c245(s:ints) -> ints =
  v6_snap_done(kv_snap_set_active(kv_snap_pin(s, 20), 21), 245, 21, 1, 0);

// 246: Read pinned A (rev=20) and active B (rev=21) -> exact isolation ('A'/199 vs 'B'/250)
fn c246_done(a:ints) -> ints =
  rec(a, 246, (he_rb(a, 7840) == 65 && he_rb(a, 7844) == 199 &&
               he_rb(a, 7850) == 66 && he_rb(a, 7854) == 250) ? 1 : 0);
