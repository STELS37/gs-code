// tests/std/atlas_ref_index_wire_gate.gs — Strict W^X zero-libc gate for std/atlas_ref_index_wire.gs
// Prefix: ari1g_* + main | max_args=6 | iterate() nargs <= 6 | undoc=0 | debt=0.

import "std/atlas_ref_index_wire.gs"

/// Write a single byte into buf at off and return off+1.
fn ari1g_put(buf:int, off:int, b:int) -> int =
  let _0 = buf_set_byte(buf, off, b) in
  off + 1;

/// Write ASCII "std/a.gs" (8 bytes) at buf+off. Returns length (8).
fn ari1g_write_std_a(buf:int, off:int) -> int =
  let p = ari1g_put(buf, off, 115) in
  let p = ari1g_put(buf, p, 116) in
  let p = ari1g_put(buf, p, 100) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 97) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 103) in
  let _ = ari1g_put(buf, p, 115) in
  8;

/// Write ASCII "std/b.gs" (8 bytes) at buf+off. Returns length (8).
fn ari1g_write_std_b(buf:int, off:int) -> int =
  let p = ari1g_put(buf, off, 115) in
  let p = ari1g_put(buf, p, 116) in
  let p = ari1g_put(buf, p, 100) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 98) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 103) in
  let _ = ari1g_put(buf, p, 115) in
  8;

/// Write ASCII "benchmarks/gs-cli/missing.gs" (28 bytes) at buf+off. Returns length (28).
fn ari1g_write_missing(buf:int, off:int) -> int =
  let p = ari1g_put(buf, off, 98) in
  let p = ari1g_put(buf, p, 101) in
  let p = ari1g_put(buf, p, 110) in
  let p = ari1g_put(buf, p, 99) in
  let p = ari1g_put(buf, p, 104) in
  let p = ari1g_put(buf, p, 109) in
  let p = ari1g_put(buf, p, 97) in
  let p = ari1g_put(buf, p, 114) in
  let p = ari1g_put(buf, p, 107) in
  let p = ari1g_put(buf, p, 115) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 103) in
  let p = ari1g_put(buf, p, 115) in
  let p = ari1g_put(buf, p, 45) in
  let p = ari1g_put(buf, p, 99) in
  let p = ari1g_put(buf, p, 108) in
  let p = ari1g_put(buf, p, 105) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 109) in
  let p = ari1g_put(buf, p, 105) in
  let p = ari1g_put(buf, p, 115) in
  let p = ari1g_put(buf, p, 115) in
  let p = ari1g_put(buf, p, 105) in
  let p = ari1g_put(buf, p, 110) in
  let p = ari1g_put(buf, p, 103) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 103) in
  let _ = ari1g_put(buf, p, 115) in
  28;

/// Write invalid path "/abs/a.gs" (9 bytes) at buf+off. Returns length (9).
fn ari1g_write_bad_abs(buf:int, off:int) -> int =
  let p = ari1g_put(buf, off, 47) in
  let p = ari1g_put(buf, p, 97) in
  let p = ari1g_put(buf, p, 98) in
  let p = ari1g_put(buf, p, 115) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 97) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 103) in
  let _ = ari1g_put(buf, p, 115) in
  9;

/// Write invalid traversal path "std/../x" (8 bytes) at buf+off. Returns length (8).
fn ari1g_write_bad_dotdot(buf:int, off:int) -> int =
  let p = ari1g_put(buf, off, 115) in
  let p = ari1g_put(buf, p, 116) in
  let p = ari1g_put(buf, p, 100) in
  let p = ari1g_put(buf, p, 47) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 46) in
  let p = ari1g_put(buf, p, 47) in
  let _ = ari1g_put(buf, p, 120) in
  8;

/// Test header validation, capacity checks, and corrupt magic/version rejection. Returns 0 on pass.
fn ari1g_test_hdr(tbl:int) -> int =
  ari1_table_bytes(15) != -1 ? 1 :
  ari1_table_bytes(16) != 416 ? 2 :
  ari1_table_bytes(1024) != 24608 ? 3 :
  ari1_init(tbl, 15, 7) != ari1_err_cap() ? 4 :
  ari1_init(tbl, 64, 42) != ari1_ok() ? 5 :
  ari1_validate_hdr(tbl, 1568) != ari1_ok() ? 6 :
  ari1_validate_hdr(tbl, 1567) != ari1_err_bounds() ? 7 :
  ari1_validate_hdr(tbl, 10) != ari1_err_bounds() ? 8 :
  let _badm = ari1_wr_u32(tbl, 0, 12345) in
  ari1_validate_hdr(tbl, 1568) != ari1_err_magic() ? 9 :
  let _fixm = ari1_wr_u32(tbl, 0, ari1_magic()) in
  let _badv = ari1_wr_u32(tbl, 4, 99) in
  ari1_validate_hdr(tbl, 1568) != ari1_err_version() ? 10 :
  let _fixv = ari1_wr_u32(tbl, 4, ari1_version()) in
  0;

/// Test live path insertion, duplicate detection, valid ref check, dangling ref detection, and bad path rejection.
fn ari1g_test_refs(tbl:int, pbuf:int) -> int =
  let _i = ari1_init(tbl, 64, 1) in
  let la = ari1g_write_std_a(pbuf, 0) in
  let lb = ari1g_write_std_b(pbuf, 64) in
  let lm = ari1g_write_missing(pbuf, 128) in
  let lbad1 = ari1g_write_bad_abs(pbuf, 192) in
  let lbad2 = ari1g_write_bad_dotdot(pbuf, 256) in
  ari1_add_live_slice(tbl, 64, pbuf, 0, la) != ari1_ok() ? 20 :
  ari1_add_live_slice(tbl, 64, pbuf, 64, lb) != ari1_ok() ? 21 :
  ari1_add_live_slice(tbl, 64, pbuf, 0, la) != ari1_err_dup() ? 22 :
  ari1_add_live_slice(tbl, 64, pbuf, 192, lbad1) != ari1_err_path() ? 23 :
  ari1_add_live_slice(tbl, 64, pbuf, 256, lbad2) != ari1_err_path() ? 24 :
  ari1_validate_path(pbuf, 0, 0) != ari1_err_path() ? 25 :
  ari1_check_ref_slice(tbl, 64, pbuf, 0, la) != ari1_ok() ? 26 :
  ari1_check_ref_slice(tbl, 64, pbuf, 64, lb) != ari1_ok() ? 27 :
  ari1_check_ref_slice(tbl, 64, pbuf, 128, lm) != ari1_err_dangling() ? 28 :
  ari1_live_count(tbl) != 2 ? 29 :
  ari1_ref_count(tbl) != 3 ? 30 :
  ari1_dangling_count(tbl) != 1 ? 31 :
  ari1_dup_count(tbl) != 1 ? 32 :
  0;

/// Stress test inserting 16 distinct synthetic hashes and checking 16 live + 16 dangling.
fn ari1g_stress_ins(acc:int, i:int, tbl:int) -> int =
  acc != 0 ? acc :
  let h1 = (i * 2654435761 + 17) & 9223372036854775807 in
  let h2 = (i * 1140071481 + 31) & 9223372036854775807 in
  ari1_insert_live_hash(tbl, 64, h1, h2) == ari1_ok() ? 0 : 40;

/// Stress test checking 16 inserted hashes match and 16 shifted hashes are dangling.
fn ari1g_stress_chk(acc:int, i:int, tbl:int) -> int =
  acc != 0 ? acc :
  let h1 = (i * 2654435761 + 17) & 9223372036854775807 in
  let h2 = (i * 1140071481 + 31) & 9223372036854775807 in
  let r1 = ari1_check_ref_hash(tbl, 64, h1, h2) in
  let r2 = ari1_check_ref_hash(tbl, 64, h1, h2 + 1) in
  (r1 == ari1_ok() && r2 == ari1_err_dangling()) ? 0 : 41;

/// Run stress check verifying live count=16, ref count=32, dangling count=16.
fn ari1g_test_stress(tbl:int) -> int =
  let _i = ari1_init(tbl, 64, 9) in
  let e1 = iterate(ari1g_stress_ins, 16, 0, tbl) in
  e1 != 0 ? e1 :
  let e2 = iterate(ari1g_stress_chk, 16, 0, tbl) in
  e2 != 0 ? e2 :
  (ari1_live_count(tbl) == 16 && ari1_ref_count(tbl) == 32 && ari1_dangling_count(tbl) == 16) ? 0 : 42;

/// Gate entrypoint: allocate 4096-byte page via mmap, execute all ARI1 tests, return 0 on pass.
effect(mmap)
fn main() -> int =
  let mem = sys_mmap_rw(4096) in
  let r1 = mem <= 0 ? 90 : ari1g_test_hdr(mem) in
  let r2 = r1 != 0 ? r1 : ari1g_test_refs(mem, mem + 2048) in
  r2 != 0 ? r2 : ari1g_test_stress(mem);
