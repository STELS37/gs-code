import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
// tools/gs-canon/gs_sync_contracts.gs — Autonomous Zero-Drift Control Plane
// Pure-GS zero-libc contract synchronizer (DET=2/2, zero recursion, --dep shared_sha256_pure.gs).
// Scans apps/pure-gs/gs.projects.jsonl, verifies/recomputes source_bytes & source_sha256,
// counts import edges across source files, and cross-checks affected entries in ci/checks.tsv.
//
// CLI:
//   gs-sync-contracts.elf --selftest
//   gs-sync-contracts.elf [--check] [passport.jsonl] [ci/checks.tsv]
//   legacy --fix is disabled; use gs_sync_contracts_snapshot --propose ROOT (read-only)
//
// Exit codes:
//   0 = legacy bounded PASS or SELFTEST (not full modern snapshot)
//   1 = PASSPORT_DRIFT / missing path (fail-closed)
//   2 = I/O, bounds, or mmap error; 201 = disabled fix
//
// Buffer layout inside sys_mmap_rw(4194304) (4 MiB):
//   0       ..   4095 : SHA-256 ctx (hex64 at +240..+303)
//   4096    ..   4607 : path C-string (512 B)
//   4608    ..   4671 : expected hex64 (64 B)
//   4672    ..   5183 : literals / scratch strings
//   5184    ..   5695 : state slots (u64/u32)
//   6144    ..   6655 : temp fmt buffer
//   8192    .. 270335 : passport jsonl input (max 262144 B)
//   270336  .. 532479 : passport jsonl output (max 262144 B)
//   532480  ..1056767 : ci/checks.tsv input (max 524288 B)
//   1056768 ..1122303 : source file stream chunk (64 KiB)
//   4000000 ..4000399 : pre/post stable fstat and EOF probe

/// gs_sync_contracts: sc u8 [effect(mmap)] (b, o) -> int = buf_byte(b, o) & 255;.
effect(mmap) fn sc_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// gs_sync_contracts: sc sb [effect(mmap)] (b, o, v) -> int = buf_set_byte(b, o, v & 255) & 0;.
effect(mmap) fn sc_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// gs_sync_contracts: sc rd64 [effect(mmap)] (b, o) -> int =.
effect(mmap) fn sc_rd64(b:int, o:int) -> int =
  sc_u8(b, o) | (sc_u8(b, o + 1) << 8) | (sc_u8(b, o + 2) << 16) | (sc_u8(b, o + 3) << 24) |
  (sc_u8(b, o + 4) << 32) | (sc_u8(b, o + 5) << 40) | (sc_u8(b, o + 6) << 48) | (sc_u8(b, o + 7) << 56);

/// gs_sync_contracts: sc wr64 [effect(mmap)] (b, o, v) -> int =.
effect(mmap) fn sc_wr64(b:int, o:int, v:int) -> int =
  (sc_sb(b, o, v & 255) + sc_sb(b, o + 1, (v >> 8) & 255) +
   sc_sb(b, o + 2, (v >> 16) & 255) + sc_sb(b, o + 3, (v >> 24) & 255) +
   sc_sb(b, o + 4, (v >> 32) & 255) + sc_sb(b, o + 5, (v >> 40) & 255) +
   sc_sb(b, o + 6, (v >> 48) & 255) + sc_sb(b, o + 7, (v >> 56) & 255)) & 0;

/// gs_sync_contracts: sc get [effect(mmap)] (b, off) -> int = s256_get_u32(b, off);.
effect(mmap) fn sc_get(b:int, off:int) -> int = s256_get_u32(b, off);
/// gs_sync_contracts: sc set [effect(mmap)] (b, off, v) -> int = s256_set_u32(b, off, v);.
effect(mmap) fn sc_set(b:int, off:int, v:int) -> int = s256_set_u32(b, off, v);
/// gs_sync_contracts: sc inc [effect(mmap)] (b, off) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);.
effect(mmap) fn sc_inc(b:int, off:int) -> int = s256_set_u32(b, off, s256_get_u32(b, off) + 1);

// State slot layout (offsets inside b):
// 5184: pos_a, 5188: pos_b, 5192: len_a, 5196: len_b
// 5200: entries, 5204: single, 5208: drift, 5212: missing
// 5216: imports, 5220: checks_refs, 5224: affected_checks, 5228: fix_mode
// 5232: out_pos, 5236: checks_len, 5240: pass_len, 5244: fixed_cnt
// 5248: fd_tmp, 5252: read_cap, 5256: read_done, 5260: line_num
// 5264: ptr_tmp (u64), 5272: src_ptr (u64), 5280: dst_ptr (u64)

/// gs_sync_contracts: sc copy step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_copy_step(acc:int, i:int, b:int) -> int =
  let src = sc_rd64(b, 5272) in
  let dst = sc_rd64(b, 5280) in
  acc + sc_sb(dst, i, sc_u8(src, i));

/// gs_sync_contracts: sc copy [effect(mmap)] (b, dst, src, n) -> int =.
effect(mmap) fn sc_copy(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 :
  let _0 = sc_wr64(b, 5272, src) in
  let _1 = sc_wr64(b, 5280, dst) in
  let _2 = iterate(sc_copy_step, n, 0, b) in
  n + ((_0 + _1 + _2) & 0);

/// gs_sync_contracts: sc cstr eq step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_cstr_eq_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pa = sc_rd64(b, 5272) in
  let pb = sc_rd64(b, 5280) in
  sc_u8(pa, i) == sc_u8(pb, i) ? 1 : 0;

/// gs_sync_contracts: sc cstr eq [effect(mmap)] (b, a, s, slen) -> int =.
effect(mmap) fn sc_cstr_eq(b:int, a:int, s:int, slen:int) -> int =
  let _0 = sc_wr64(b, 5272, a) in
  let _1 = sc_wr64(b, 5280, s) in
  let ok = iterate(sc_cstr_eq_step, slen, 1, b) in
  (ok == 1 && sc_u8(a, slen) == 0 ? 1 : 0) + ((_0 + _1) & 0);

/// gs_sync_contracts: sc match lit step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_match_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let pos = sc_get(b, 5184) in
  let s = sc_rd64(b, 5264) in
  sc_u8(b, pos + i) == sc_u8(s, i) ? 1 : 0;

/// gs_sync_contracts: sc match lit [effect(mmap)] (b, pos, lim, s, ...) -> int =.
effect(mmap) fn sc_match_lit(b:int, pos:int, lim:int, s:int, slen:int) -> int =
  (pos + slen > lim) ? 0 :
  let _p = sc_set(b, 5184, pos) in
  let _s = sc_wr64(b, 5264, s) in
  iterate(sc_match_lit_step, slen, 1, b) + ((_p + _s) & 0);

/// gs_sync_contracts: sc find lit step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_find_lit_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = sc_get(b, 5188) in
  let end = sc_get(b, 5192) in
  let slen = sc_get(b, 5196) in
  let s = sc_rd64(b, 5264) in
  let pos = start + i in
  (pos + slen > end) ? (0 - 1) :
  sc_u8(b, pos) != sc_u8(s, 0) ? (0 - 1) :
  sc_match_lit(b, pos, end, s, slen) == 1 ? pos : (0 - 1);

/// gs_sync_contracts: sc find lit [effect(mmap)] (b, start, end, s, ...) -> int =.
effect(mmap) fn sc_find_lit(b:int, start:int, end:int, s:int, slen:int) -> int =
  let span = end - start - slen + 1 in
  span <= 0 ? (0 - 1) :
  let _a = sc_set(b, 5188, start) in
  let _e = sc_set(b, 5192, end) in
  let _l = sc_set(b, 5196, slen) in
  let _s = sc_wr64(b, 5264, s) in
  iterate(sc_find_lit_step, span, 0 - 1, b) + ((_a + _e + _l + _s) & 0);

/// gs_sync_contracts: sc find byte step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_find_byte_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let start = sc_get(b, 5188) in
  let ch = sc_get(b, 5196) in
  sc_u8(b, start + i) == ch ? (start + i) : (0 - 1);

/// gs_sync_contracts: sc find byte [effect(mmap)] (b, start, end, ch) -> int =.
effect(mmap) fn sc_find_byte(b:int, start:int, end:int, ch:int) -> int =
  let span = end - start in
  span <= 0 ? (0 - 1) :
  let _a = sc_set(b, 5188, start) in
  let _c = sc_set(b, 5196, ch) in
  iterate(sc_find_byte_step, span, 0 - 1, b) + ((_a + _c) & 0);

// Decimal formatter writing into b+dst, returns bytes written
/// gs_sync_contracts: sc dec step [effect(mmap)] (st, i, b) -> int =.
effect(mmap) fn sc_dec_step(st:int, i:int, b:int) -> int =
  let v = st >> 8 in
  let cnt = st & 255 in
  (v == 0 && cnt > 0) ? st :
  let d = v - (v / 10) * 10 in
  let _w = sc_sb(b, 6144 + cnt, 48 + d) in
  ((v / 10) << 8) | (cnt + 1) + (_w & 0);

/// gs_sync_contracts: sc dec rev step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_dec_rev_step(acc:int, i:int, b:int) -> int =
  let dst = sc_rd64(b, 5280) in
  let cnt = sc_get(b, 5196) in
  acc + sc_sb(dst, i, sc_u8(b, 6144 + cnt - 1 - i));

/// gs_sync_contracts: sc fmt u64 [effect(mmap)] (b, dst, val) -> int =.
effect(mmap) fn sc_fmt_u64(b:int, dst:int, val:int) -> int =
  let v = val < 0 ? 0 : val in
  let st = iterate(sc_dec_step, 18, v << 8, b) in
  let cnt = st & 255 in
  let _0 = sc_wr64(b, 5280, dst) in
  let _1 = sc_set(b, 5196, cnt) in
  let _2 = iterate(sc_dec_rev_step, cnt, 0, b) in
  cnt + ((_0 + _1 + _2) & 0);

/// gs_sync_contracts: sc write u64 [effect(mmap, write)] (b, val) -> int =.
effect(mmap, write) fn sc_write_u64(b:int, val:int) -> int =
  let n = sc_fmt_u64(b, b + 6200, val) in
  sys_write(1, b + 6200, n);

// Parse unsigned decimal starting at offset pos in b, up to lim. Returns value in acc.
/// gs_sync_contracts: sc parse u64 step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_parse_u64_step(acc:int, i:int, b:int) -> int =
  let start = sc_get(b, 5188) in
  let done = sc_get(b, 5196) in
  done != 0 ? acc :
  let c = sc_u8(b, start + i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) :
  (let _d = sc_set(b, 5196, 1) in acc + (_d & 0));

/// gs_sync_contracts: sc parse u64 [effect(mmap)] (b, start, lim) -> int =.
effect(mmap) fn sc_parse_u64(b:int, start:int, lim:int) -> int =
  let span = lim - start in
  let maxn = span > 18 ? 18 : span in
  maxn <= 0 ? 0 :
  let _a = sc_set(b, 5188, start) in
  let _d = sc_set(b, 5196, 0) in
  iterate(sc_parse_u64_step, maxn, 0, b) + ((_a + _d) & 0);

/// gs_sync_contracts: sc count digits step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_count_digits_step(acc:int, i:int, b:int) -> int =
  let start = sc_get(b, 5188) in
  let done = sc_get(b, 5196) in
  done != 0 ? acc :
  let c = sc_u8(b, start + i) in
  (c >= 48 && c <= 57) ? (acc + 1) :
  (let _d = sc_set(b, 5196, 1) in acc + (_d & 0));

/// gs_sync_contracts: sc count digits [effect(mmap)] (b, start, lim) -> int =.
effect(mmap) fn sc_count_digits(b:int, start:int, lim:int) -> int =
  let span = lim - start in
  let maxn = span > 18 ? 18 : span in
  maxn <= 0 ? 0 :
  let _a = sc_set(b, 5188, start) in
  let _d = sc_set(b, 5196, 0) in
  iterate(sc_count_digits_step, maxn, 0, b) + ((_a + _d) & 0);

// Read entire file into b + dst_off (up to cap bytes). Returns bytes read or < 0.
effect(mmap, fs_ro, read)
/// gs_sync_contracts: sc read step (acc, i, b) -> int =.
fn sc_read_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  sc_get(b, 5256) != 0 ? acc :
  let fd = sc_get(b, 5248) in
  let dst = sc_rd64(b, 5280) in
  let cap = sc_get(b, 5252) in
  let rem = cap - acc in
  rem <= 0 ? (let _d = sc_set(b, 5256, 1) in acc + (_d & 0)) :
  let chunk = rem > 65536 ? 65536 : rem in
  let r = sys_read(fd, dst + acc, chunk) in
  r < 0 ? (0 - 1) :
  r == 0 ? (let _d = sc_set(b, 5256, 1) in acc + (_d & 0)) :
  r > chunk ? (let _d = sc_set(b, 5256, 1) in acc + (_d & 0)) :
  acc + r;

/// Compare stable metadata/source observation excluding access time.
effect(mmap) fn sc_same_stat(a:int,b:int)->int =
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&(buf_u64(a,24)&4294967295)==(buf_u64(b,24)&4294967295)&&
  buf_u64(a,48)==buf_u64(b,48)&&buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;

/// Legacy bounded reader must consume the exact regular file or reject, never truncate.
effect(mmap, fs_ro, read, fstat) fn sc_read_file(b:int, path:int, dst_off:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 657408, 0) in fd < 0 ? (0 - 1) :
  let stat=b+4000000 in let sr=sys_fstat(fd,stat) in let sz=buf_u64(stat,48) in
  let ok=sr==0&&(buf_u64(stat,24)&61440)==32768&&sz>0&&sz<=cap?1:0 in
  let _0 = sc_set(b, 5248, fd) in let _1 = sc_wr64(b, 5280, b + dst_off) in
  let _2 = sc_set(b, 5252, sz) in let _3 = sc_set(b, 5256, 0) in
  let n = ok==1?iterate(sc_read_step,64+((_0+_1+_2+_3)&0),0,b):0-1 in
  let eof=n==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&n==sz&&eof==0&&sr2==0&&cl==0&&sc_same_stat(stat,stat+256)==1?n:0-1;

// No file-write action remains in the legacy CLI. Full snapshot/proposal is read-only.

// Initialize literal patterns inside b+4672..5183
/// gs_sync_contracts: sc init lits [effect(mmap)] (b) -> int =.
effect(mmap) fn sc_init_lits(b:int) -> int =
  // 4672: "path\":\"" (7)
  let _a = sc_sb(b, 4672, 112) + sc_sb(b, 4673, 97) + sc_sb(b, 4674, 116) + sc_sb(b, 4675, 104) +
           sc_sb(b, 4676, 34) + sc_sb(b, 4677, 58) + sc_sb(b, 4678, 34) in
  // 4688: "\"source_bytes\":" (15)
  let _b = sc_sb(b, 4688, 34) + sc_sb(b, 4689, 115) + sc_sb(b, 4690, 111) + sc_sb(b, 4691, 117) +
           sc_sb(b, 4692, 114) + sc_sb(b, 4693, 99) + sc_sb(b, 4694, 101) + sc_sb(b, 4695, 95) +
           sc_sb(b, 4696, 98) + sc_sb(b, 4697, 121) + sc_sb(b, 4698, 116) + sc_sb(b, 4699, 101) +
           sc_sb(b, 4700, 115) + sc_sb(b, 4701, 34) + sc_sb(b, 4702, 58) in
  // 4712: "\"source_sha256\":\"" (17)
  let _c = sc_sb(b, 4712, 34) + sc_sb(b, 4713, 115) + sc_sb(b, 4714, 111) + sc_sb(b, 4715, 117) +
           sc_sb(b, 4716, 114) + sc_sb(b, 4717, 99) + sc_sb(b, 4718, 101) + sc_sb(b, 4719, 95) +
           sc_sb(b, 4720, 115) + sc_sb(b, 4721, 104) + sc_sb(b, 4722, 97) + sc_sb(b, 4723, 50) +
           sc_sb(b, 4724, 53) + sc_sb(b, 4725, 54) + sc_sb(b, 4726, 34) + sc_sb(b, 4727, 58) +
           sc_sb(b, 4728, 34) in
  // 4736: "\nimport " (8)
  let _d = sc_sb(b, 4736, 10) + sc_sb(b, 4737, 105) + sc_sb(b, 4738, 109) + sc_sb(b, 4739, 112) +
           sc_sb(b, 4740, 111) + sc_sb(b, 4741, 114) + sc_sb(b, 4742, 116) + sc_sb(b, 4743, 32) in
  // 4752: default passport "apps/pure-gs/gs.projects.jsonl\0" (31)
  let _e = sc_sb(b, 4752, 97) + sc_sb(b, 4753, 112) + sc_sb(b, 4754, 112) + sc_sb(b, 4755, 115) +
           sc_sb(b, 4756, 47) + sc_sb(b, 4757, 112) + sc_sb(b, 4758, 117) + sc_sb(b, 4759, 114) +
           sc_sb(b, 4760, 101) + sc_sb(b, 4761, 45) + sc_sb(b, 4762, 103) + sc_sb(b, 4763, 115) +
           sc_sb(b, 4764, 47) + sc_sb(b, 4765, 103) + sc_sb(b, 4766, 115) + sc_sb(b, 4767, 46) +
           sc_sb(b, 4768, 112) + sc_sb(b, 4769, 114) + sc_sb(b, 4770, 111) + sc_sb(b, 4771, 106) +
           sc_sb(b, 4772, 101) + sc_sb(b, 4773, 99) + sc_sb(b, 4774, 116) + sc_sb(b, 4775, 115) +
           sc_sb(b, 4776, 46) + sc_sb(b, 4777, 106) + sc_sb(b, 4778, 115) + sc_sb(b, 4779, 111) +
           sc_sb(b, 4780, 110) + sc_sb(b, 4781, 108) + sc_sb(b, 4782, 0) in
  // 4800: default checks "ci/checks.tsv\0" (14)
  let _f = sc_sb(b, 4800, 99) + sc_sb(b, 4801, 105) + sc_sb(b, 4802, 47) + sc_sb(b, 4803, 99) +
           sc_sb(b, 4804, 104) + sc_sb(b, 4805, 101) + sc_sb(b, 4806, 99) + sc_sb(b, 4807, 107) +
           sc_sb(b, 4808, 115) + sc_sb(b, 4809, 46) + sc_sb(b, 4810, 116) + sc_sb(b, 4811, 115) +
           sc_sb(b, 4812, 118) + sc_sb(b, 4813, 0) in
  (_a + _b + _c + _d + _e + _f) & 0;

// Count occurrences of "\nimport " in b+src_off..b+src_off+slen (fast scan)
/// gs_sync_contracts: sc count imports step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_count_imports_step(acc:int, i:int, b:int) -> int =
  let base = sc_get(b, 5184) in
  let p = base + i in
  (buf_u64(b, p) == 2338619929465284874) ? (acc + 1) : acc;

/// gs_sync_contracts: sc count imports [effect(mmap)] (b, src_off, slen) -> int =.
effect(mmap) fn sc_count_imports(b:int, src_off:int, slen:int) -> int =
  slen < 10 ? 0 :
  let _0 = sc_set(b, 5184, src_off) in
  let lead = (sc_u8(b, src_off) == 105 && sc_u8(b, src_off + 1) == 109 &&
              sc_u8(b, src_off + 2) == 112 && sc_u8(b, src_off + 3) == 111 &&
              sc_u8(b, src_off + 4) == 114 && sc_u8(b, src_off + 5) == 116 &&
              sc_u8(b, src_off + 6) == 32) ? 1 : 0 in
  let lim = slen > 65536 ? 65536 : slen in
  lead + iterate(sc_count_imports_step, lim - 8, 0, b) + (_0 & 0);

// Compare 64 hex bytes at b+240 vs b+off
/// gs_sync_contracts: sc eq hex64 step [effect(mmap)] (acc, i, b) -> int =.
effect(mmap) fn sc_eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && sc_u8(b, 240 + i) == sc_u8(b, sc_get(b, 5184) + i)) ? 1 : 0;

/// gs_sync_contracts: sc eq hex64 [effect(mmap)] (b, off) -> int =.
effect(mmap) fn sc_eq_hex64(b:int, off:int) -> int =
  let _0 = sc_set(b, 5184, off) in
  iterate(sc_eq_hex64_step, 64, 1, b) + (_0 & 0);

// Check if path at b+4096 (len plen) occurs in ci/checks.tsv (b+532480..+checks_len)
/// gs_sync_contracts: sc in checks [effect(mmap)] (b, plen) -> int =.
effect(mmap) fn sc_in_checks(b:int, plen:int) -> int =
  let clen = sc_get(b, 5236) in
  clen <= 0 ? 0 :
  let found = sc_find_lit(b, 532480, 532480 + clen, b + 4096, plen) in
  found >= 0 ? 1 : 0;

// Append a line slice b+ls..b+le (including trailing \n if any) to output buffer b+270336+out_pos
/// gs_sync_contracts: sc out append [effect(mmap)] (b, src_off, n) -> int =.
effect(mmap) fn sc_out_append(b:int, src_off:int, n:int) -> int =
  let op = sc_get(b, 5232) in
  let _c = sc_copy(b, b + 270336 + op, b + src_off, n) in
  let _u = sc_set(b, 5232, op + n) in
  (_c + _u) & 0;

/// gs_sync_contracts: sc out fixed bs [effect(mmap)] (b, le, sb_vpos, sb_vlen, ...) -> int =.
effect(mmap) fn sc_out_fixed_bs(b:int, le:int, sb_vpos:int, sb_vlen:int, sh_vpos:int, actual_bytes:int) -> int =
  let op1 = sc_get(b, 5232) in
  let nw = sc_fmt_u64(b, b + 270336 + op1, actual_bytes) in
  let _u = sc_set(b, 5232, op1 + nw) in
  let mid_s = sb_vpos + sb_vlen in
  let _m = sc_out_append(b, mid_s, sh_vpos - mid_s) in
  let _h = sc_out_append(b, 240, 64) in
  let aft_s = sh_vpos + 64 in
  sc_out_append(b, aft_s, le - aft_s) + ((_u + _m + _h) & 0);

/// gs_sync_contracts: sc out fixed sb [effect(mmap)] (b, le, sb_vpos, sb_vlen, ...) -> int =.
effect(mmap) fn sc_out_fixed_sb(b:int, le:int, sb_vpos:int, sb_vlen:int, sh_vpos:int, actual_bytes:int) -> int =
  let _h = sc_out_append(b, 240, 64) in
  let mid_s = sh_vpos + 64 in
  let _m = sc_out_append(b, mid_s, sb_vpos - mid_s) in
  let op2 = sc_get(b, 5232) in
  let nw = sc_fmt_u64(b, b + 270336 + op2, actual_bytes) in
  let _u2 = sc_set(b, 5232, op2 + nw) in
  let aft_s = sb_vpos + sb_vlen in
  sc_out_append(b, aft_s, le - aft_s) + ((_h + _m + _u2) & 0);

// Rebuild line with updated source_bytes and source_sha256 into b+270336+out_pos
// Reads args from state slots: 5296=ls, 5300=le, 5304=sb_vpos, 5308=sb_vlen, 5312=sh_vpos, 5316=actual_bytes
/// gs_sync_contracts: sc out fixed line [effect(mmap)] (b) -> int =.
effect(mmap) fn sc_out_fixed_line(b:int) -> int =
  let ls = sc_get(b, 5296) in
  let le = sc_get(b, 5300) in
  let sb_vpos = sc_get(b, 5304) in
  let sb_vlen = sc_get(b, 5308) in
  let sh_vpos = sc_get(b, 5312) in
  let actual_bytes = sc_get(b, 5316) in
  let first_pos = sb_vpos < sh_vpos ? sb_vpos : sh_vpos in
  let _1 = sc_out_append(b, ls, first_pos - ls) in
  let _2 = sb_vpos < sh_vpos ?
    sc_out_fixed_bs(b, le, sb_vpos, sb_vlen, sh_vpos, actual_bytes) :
    sc_out_fixed_sb(b, le, sb_vpos, sb_vlen, sh_vpos, actual_bytes) in
  (_1 + _2) & 0;

// Emit a drift diagnostic line to stdout
effect(mmap, write)
/// gs_sync_contracts: sc emit drift (b, lnum, plen, exp_b, ...) -> int =.
fn sc_emit_drift(b:int, lnum:int, plen:int, exp_b:int, act_b:int) -> int =
  let _w1 = sys_write(1, "PASSPORT_DRIFT:", 15) in
  let _w2 = sc_write_u64(b, lnum) in
  let _w3 = sys_write(1, ":", 1) in
  let _w4 = sys_write(1, b + 4096, plen) in
  let _w5 = sys_write(1, ":exp=", 5) in
  let _w6 = sc_write_u64(b, exp_b) in
  let _w7 = sys_write(1, ":got=", 5) in
  let _w8 = sc_write_u64(b, act_b) in
  let _w9 = sys_write(1, "\n", 1) in
  (_w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9) & 0;

effect(mmap, write)
/// gs_sync_contracts: sc emit missing (b, lnum, plen) -> int =.
fn sc_emit_missing(b:int, lnum:int, plen:int) -> int =
  let _w1 = sys_write(1, "MISSING_PASSPORT_PATH:", 22) in
  let _w2 = sc_write_u64(b, lnum) in
  let _w3 = sys_write(1, ":", 1) in
  let _w4 = sys_write(1, b + 4096, plen) in
  let _w5 = sys_write(1, "\n", 1) in
  (_w1 + _w2 + _w3 + _w4 + _w5) & 0;

// Stream-hash file at path into SHA-256 context at b, counting imports on first chunk.
// Uses b+1056768 as 64 KiB chunk buffer, b+5248=fd, b+5256=done, b+5268=imports.
effect(mmap, fs_ro, read)
/// gs_sync_contracts: sc stream hash step (acc, i, b) -> int =.
fn sc_stream_hash_step(acc:int, i:int, b:int) -> int =
  acc < 0 ? acc :
  sc_get(b, 5256) != 0 ? acc :
  let fd = sc_get(b, 5248) in
  let r = sys_read(fd, b + 1056768, 65536) in
  r < 0 ? (0 - 1) :
  r == 0 ? (let _d = sc_set(b, 5256, 1) in acc + (_d & 0)) :
  let _ic = acc == 0 ? sc_set(b, 5268, sc_count_imports(b, 1056768, r)) : 0 in
  let _u = s256_update(b, b + 1056768, r) in
  acc + r + ((_ic + _u) & 0);

/// Legacy source stream now requires exact bounded stable size and EOF.
effect(mmap, fs_ro, read, fstat) fn sc_stream_hash_file(b:int, path:int) -> int =
  let fd=sys_openat(0-100,path,657408,0) in fd<0?0-1:
  let stat=b+4000000 in let sr=sys_fstat(fd,stat) in let sz=buf_u64(stat,48) in
  let ok=sr==0&&(buf_u64(stat,24)&61440)==32768&&sz>=0&&sz<=67108864?1:0 in
  let _i0=s256_init(b) in let _0=sc_set(b,5248,fd) in let _1=sc_set(b,5256,0) in let _2=sc_set(b,5268,0) in
  let tot=ok==1?iterate(sc_stream_hash_step,1024+((_i0+_0+_1+_2)&0),0,b):0-1 in
  let eof=tot==sz?sys_read(fd,stat+128,1):0-1 in let sr2=eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||tot!=sz||eof!=0||sr2!=0||cl!=0||sc_same_stat(stat,stat+256)!=1?0-1:
  tot+(s256_final_hex(b)&0);

// Process a single line [ls, le) in b+8192..
/// gs_sync_contracts: sc process line (b, ls, le) -> int =.
effect(mmap, fs_ro, read, fstat, write) fn sc_process_line(b:int, ls:int, le:int) -> int =
  let _ln = sc_inc(b, 5260) in
  let lnum = sc_get(b, 5260) in
  let line_len = le - ls in
  let fix_mode = sc_get(b, 5228) in
  line_len <= 1 ? (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) :
  let _e = sc_inc(b, 5200) in
  let pkey = sc_find_lit(b, ls, le, b + 4672, 7) in
  pkey < 0 ? (let _m = sc_inc(b, 5212) in (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) + (_m & 0)) :
  let pstart = pkey + 7 in
  let pend = sc_find_byte(b, pstart, le, 34) in
  pend <= pstart ? (let _m = sc_inc(b, 5212) in (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) + (_m & 0)) :
  let plen = pend - pstart in
  plen >= 500 ? (let _m = sc_inc(b, 5212) in (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) + (_m & 0)) :
  let _cp = sc_copy(b, b + 4096, b + pstart, plen) in
  let _z = sc_sb(b, 4096 + plen, 0) in
  let in_chk = sc_in_checks(b, plen) in
  let _cr = in_chk == 1 ? sc_inc(b, 5220) : 0 in
  let sb_key = sc_find_lit(b, ls, le, b + 4688, 15) in
  let sh_key = sc_find_lit(b, ls, le, b + 4712, 17) in
  (sb_key < 0 || sh_key < 0) ? (
    fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0
  ) :
  let _s = sc_inc(b, 5204) in
  let act_bytes = sc_stream_hash_file(b, b + 4096) in
  act_bytes < 0 ? (
    let _m = sc_inc(b, 5212) in
    let _em = sc_emit_missing(b, lnum, plen) in
    (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) + ((_m + _em) & 0)
  ) :
  let _ic = sc_set(b, 5216, sc_get(b, 5216) + sc_get(b, 5268)) in
  let sb_vpos = sb_key + 15 in
  let sb_vlen = sc_count_digits(b, sb_vpos, le) in
  let exp_bytes = sc_parse_u64(b, sb_vpos, le) in
  let sh_vpos = sh_key + 17 in
  let same_b = (act_bytes == exp_bytes) ? 1 : 0 in
  let same_h = (sh_vpos + 64 <= le) ? sc_eq_hex64(b, sh_vpos) : 0 in
  (same_b == 1 && same_h == 1) ? (
    (fix_mode == 1 ? sc_out_append(b, ls, line_len) : 0) + ((_e + _cp + _z + _cr + _s + _ic) & 0)
  ) : (
    let _dr = sc_inc(b, 5208) in
    let _ac = in_chk == 1 ? sc_inc(b, 5224) : 0 in
    fix_mode == 1 ? (
      let _fx = sc_inc(b, 5244) in
      let _sa = sc_set(b, 5296, ls) + sc_set(b, 5300, le) + sc_set(b, 5304, sb_vpos) +
                sc_set(b, 5308, sb_vlen) + sc_set(b, 5312, sh_vpos) + sc_set(b, 5316, act_bytes) in
      let _of = sc_out_fixed_line(b) in
      (_dr + _ac + _fx + _sa + _of + _e + _cp + _z + _cr + _s + _ic) & 0
    ) : (
      let _ed = sc_emit_drift(b, lnum, plen, exp_bytes, act_bytes) in
      (_dr + _ac + _ed + _e + _cp + _z + _cr + _s + _ic) & 0
    )
  );

// Iterate across lines in passport buffer [8192, 8192 + pass_len)
/// gs_sync_contracts: sc walk step (pos, i, b) -> int =.
effect(mmap, fs_ro, read, fstat, write) fn sc_walk_step(pos:int, i:int, b:int) -> int =
  let end = 8192 + sc_get(b, 5240) in
  pos >= end ? pos :
  let nl = sc_find_byte(b, pos, end, 10) in
  let le = nl >= 0 ? (nl + 1) : end in
  let _p = sc_process_line(b, pos, le) in
  le + (_p & 0);

// Self-test: verify SHA-256("abc") = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
effect(mmap, write)
/// gs_sync_contracts: sc selftest (b) -> int =.
fn sc_selftest(b:int) -> int =
  let _0 = sc_sb(b, 1056768, 97) + sc_sb(b, 1056769, 98) + sc_sb(b, 1056770, 99) in
  let _1 = s256_init(b) in
  let _2 = s256_update(b, b + 1056768, 3) in
  let _3 = s256_final_hex(b) in
  // Check first 8 chars "ba7816bf" and last 4 chars "15ad"
  let ok_h = (sc_u8(b, 240) == 98 && sc_u8(b, 241) == 97 && sc_u8(b, 242) == 55 && sc_u8(b, 243) == 56 &&
              sc_u8(b, 244) == 49 && sc_u8(b, 245) == 54 && sc_u8(b, 246) == 98 && sc_u8(b, 247) == 102 &&
              sc_u8(b, 300) == 49 && sc_u8(b, 301) == 53 && sc_u8(b, 302) == 97 && sc_u8(b, 303) == 100) ? 1 : 0 in
  let _d = sc_fmt_u64(b, b + 6200, 123456) in
  let ok_d = (_d == 6 && sc_u8(b, 6200) == 49 && sc_u8(b, 6205) == 54) ? 1 : 0 in
  let _p = sc_sb(b, 6220, 52) + sc_sb(b, 6221, 50) + sc_sb(b, 6222, 44) in
  let ok_p = sc_parse_u64(b, 6220, 6223) == 42 ? 1 : 0 in
  (ok_h == 1 && ok_d == 1 && ok_p == 1) ? (
    let _w = sys_write(1, "GS_SYNC_CONTRACTS_SELFTEST=PASS\n", 32) in
    (_w == 32 ? 0 : 2) + ((_0 + _1 + _2 + _3 + _p) & 0)
  ) : 1;

effect(mmap, write)
/// gs_sync_contracts: sc print summary (b, ok) -> int =.
fn sc_print_summary(b:int, ok:int) -> int =
  let _w0 = ok == 1 ? sys_write(1, "GS_SYNC_CONTRACTS=PASS", 22) : sys_write(1, "GS_SYNC_CONTRACTS=FAIL", 22) in
  let _w1 = sys_write(1, " entries=", 9) in
  let _w2 = sc_write_u64(b, sc_get(b, 5200)) in
  let _w3 = sys_write(1, " single=", 8) in
  let _w4 = sc_write_u64(b, sc_get(b, 5204)) in
  let _w5 = sys_write(1, " drift=", 7) in
  let _w6 = sc_write_u64(b, sc_get(b, 5208)) in
  let _w7 = sys_write(1, " missing=", 9) in
  let _w8 = sc_write_u64(b, sc_get(b, 5212)) in
  let _w9 = sys_write(1, " imports=", 9) in
  let _wa = sc_write_u64(b, sc_get(b, 5216)) in
  let _wb = sys_write(1, " checks_refs=", 13) in
  let _wc = sc_write_u64(b, sc_get(b, 5220)) in
  let _wd = sys_write(1, " affected_checks=", 17) in
  let _we = sc_write_u64(b, sc_get(b, 5224)) in
  let _wf = sys_write(1, "\n", 1) in
  (ok == 1 ? 0 : 1) + ((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _wa + _wb + _wc + _wd + _we + _wf) & 0);

/// Count all LF records before legacy processing; over1024 is unsupported.
effect(mmap) fn sc_lf_count(a:int,i:int,p:int)->int=a+(buf_byte(p,i)==10?1:0);
/// Diagnose legacy truncation/bound rejection and direct callers to exact snapshot.
effect(write) fn sc_legacy_reject()->int=
  let w=sys_write(2,"GS_SYNC_CONTRACTS_LEGACY_BOUND_OR_IO: use gs_sync_contracts_snapshot --check ROOT\n",82) in 2+(w&0);
/// Legacy bounded read-only check; full modern inventory uses the snapshot CLI.
effect(mmap, fs_ro, read, fstat, write) fn sc_run_mode(b:int,pass_path:int,chk_path:int)->int =
  let fm=sc_set(b,5228,0) in let plen=sc_read_file(b+(fm&0),pass_path,8192,262144) in
  plen<=0||buf_byte(b,8192+plen-1)!=10?sc_legacy_reject():
  let lines=iterate(sc_lf_count,plen,0,b+8192) in lines<=0||lines>1024?sc_legacy_reject():
  let clen=sc_read_file(b,chk_path,532480,524288) in clen<=0||buf_byte(b,532480+clen-1)!=10?sc_legacy_reject():
  let w=sc_set(b,5240,plen)+sc_set(b,5236,clen) in let end=iterate(sc_walk_step,lines+(w&0),8192,b) in
  end!=8192+plen?sc_legacy_reject():
  sc_print_summary(b,sc_get(b,5208)==0&&sc_get(b,5212)==0?1:0);

/// gs_sync_contracts: sc is selftest [effect(mmap)] (a) -> int =.
effect(mmap) fn sc_is_selftest(a:int) -> int =
  (buf_u64(a, 0) == 7310580710873705773 && buf_u64(a, 3) == 32777976880196709) ? 1 : 0;

/// gs_sync_contracts: sc is fix [effect(mmap)] (a) -> int =.
effect(mmap) fn sc_is_fix(a:int) -> int =
  (sc_u8(a, 0) == 45 && sc_u8(a, 1) == 45 && sc_u8(a, 2) == 102 && sc_u8(a, 3) == 105 &&
   sc_u8(a, 4) == 120 && sc_u8(a, 5) == 0) ? 1 : 0;

/// gs_sync_contracts: sc is check [effect(mmap)] (a) -> int =.
effect(mmap) fn sc_is_check(a:int) -> int =
  (buf_u64(a, 0) == 30227109702217005) ? 1 : 0;

/// Refuse historical mutating action; proposal mode never applies anything.
effect(write) fn sc_fix_disabled()->int=
  let w=sys_write(2,"GS_SYNC_CONTRACTS_FIX_DISABLED: use gs_sync_contracts_snapshot --propose ROOT (read-only)\n",90) in 201+(w&0);

/// gs_sync_contracts: sc run (b) -> int =.
effect(mmap, fs_ro, read, fstat, write) fn sc_run(b:int) -> int =
  let _li = sc_init_lits(b) in
  let argc = cli_argc() in
  let arg1 = argc >= 2 ? cli_argv_ptr(1) : 0 in
  (argc >= 2 && sc_is_selftest(arg1) == 1) ? (sc_selftest(b) + (_li & 0)) :
  (argc>=2&&sc_is_fix(arg1)==1)?sc_fix_disabled():
  let is_chk = (argc >= 2 && sc_is_check(arg1) == 1) ? 1 : 0 in
  let p_idx = (is_chk == 1) ? 2 : 1 in
  let pass_path = argc > p_idx ? cli_argv_ptr(p_idx) : (b + 4752) in
  let chk_path = argc > (p_idx + 1) ? cli_argv_ptr(p_idx + 1) : (b + 4800) in
  sc_run_mode(b, pass_path, chk_path) + (_li & 0);

/// gs_sync_contracts: main (unused) -> int =.
effect(mmap, fs_ro, read, fstat, write, exit_group) fn main(unused:int) -> int =
  let b = sys_mmap_rw(4194304) in
  sys_exit(b <= 0 ? 2 : sc_run(b));
