// Module: scripts/pure-gs/gs_semantic_lower.gs
// Role: Pure-GS zero-libc Pillar-5 Semantic Lowering & Static Verification Pass (replaces gs-semantic-lower.sh).
// Returns: Exit code 0 on passing lower/check/check-topology CLI verification; non-zero on semantic error.
// Effects: Uses 16 MB anonymous mmap arena (0 libc, 0 malloc, 0 <tmp>) and reads input/schema files.
// Safety: Bounds-checked little-endian byte/integer helpers via std/slice.gs and explicit schema checks.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"

/// Returns standard error file descriptor (2) for diagnostic output.
fn gs_semantic_lower_stderr_fd() -> int = 2;


// Pure-GS zero-libc Pillar-5 Semantic Lowering & Static Verification Pass
// Replaces awk analyzer in scripts/gs-semantic-lower.sh.
// CLI: gs_semantic_lower.elf <lower|check|check-topology> <in_file> [schema1 ...]
// Memory: 16 MB anonymous mmap arena (0 libc, 0 malloc, 0 <tmp>).

// --- Low-level byte & integer helpers (uses builtin buf_byte / buf_set_byte) ---



/// W22 gs semantic lower 619967 rd i32 (b, off) -> int.
fn w22_gs_semantic_lower_619967_rd_i32(b:int, off:int) -> int =
  let u = bslice_get_u32_le(b, off) in
  u >= 2147483648 ? (u - 4294967296) : u;


/// W21 619967 wr u64 (b, off, v) -> int.
fn w21_619967_wr_u64(b:int, off:int, v:int) -> int =
  let lo = v % 4294967296 in
  let hi = (v / 4294967296) % 4294967296 in
  bslice_put_u32_le(b, off, lo) + bslice_put_u32_le(b, off + 4, hi);

/// W21 619967 copy bb step (acc, i, b) -> int.
fn w21_619967_copy_bb_step(acc:int, i:int, b:int) -> int =
  let d = bslice_get_u32_le(b, 180) in
  let s = bslice_get_u32_le(b, 184) in
  acc + buf_set_byte(b, d + i, buf_byte(b, s + i));

/// W21 619967 copy bb u64 step (acc, i, b) -> int.
fn w21_619967_copy_bb_u64_step(acc:int, i:int, b:int) -> int =
  let d = bslice_get_u32_le(b, 180) in
  let s = bslice_get_u32_le(b, 184) in
  let o = i * 8 in
  acc + buf_set_u64(b, d + o, buf_u64(b, s + o));

/// W21 619967 copy bb (b, dst, src, len) -> int.
fn w21_619967_copy_bb(b:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 :
  dst == src ? 0 :
  (dst + len <= src || src + len <= dst) ? (
    let q = len / 8 in
    let r = len - q * 8 in
    let u0 = bslice_put_u32_le(b, 180, dst) in
    let u1 = bslice_put_u32_le(b, 184, src) in
    let c0 = q > 0 ? iterate(w21_619967_copy_bb_u64_step, q + (u0 + u1) * 0, 0, b) : (u0 + u1) * 0 in
    r > 0 ? (
      let v0 = bslice_put_u32_le(b, 180, dst + q * 8) in
      let v1 = bslice_put_u32_le(b, 184, src + q * 8) in
      c0 + iterate(w21_619967_copy_bb_step, r + (v0 + v1 + c0) * 0, 0, b)
    ) : c0
  ) : (
    let u0 = bslice_put_u32_le(b, 180, dst) in
    let u1 = bslice_put_u32_le(b, 184, src) in
    iterate(w21_619967_copy_bb_step, len + (u0 + u1) * 0, 0, b)
  );

/// W21 619967 copy ptr step (acc, i, b) -> int.
fn w21_619967_copy_ptr_step(acc:int, i:int, b:int) -> int =
  let d = bslice_get_u32_le(b, 180) in
  let p = buf_u64(b, 1040) in
  let c = buf_byte(p, i) in
  acc + buf_set_byte(b, d + i, c);

/// W21 619967 copy ptr u64 step (acc, i, b) -> int.
fn w21_619967_copy_ptr_u64_step(acc:int, i:int, b:int) -> int =
  let d = bslice_get_u32_le(b, 180) in
  let p = buf_u64(b, 1040) in
  let o = i * 8 in
  acc + buf_set_u64(b, d + o, buf_u64(p, o));

/// Copy ptr (b, dst, ptr, len) -> int.
fn copy_ptr(b:int, dst:int, ptr:int, len:int) -> int =
  len <= 0 ? 0 :
  let q = len / 8 in
  let r = len - q * 8 in
  let u0 = bslice_put_u32_le(b, 180, dst) in
  let u1 = w21_619967_wr_u64(b, 1040, ptr) in
  let c0 = q > 0 ? iterate(w21_619967_copy_ptr_u64_step, q + (u0 + u1) * 0, 0, b) : (u0 + u1) * 0 in
  r > 0 ? (
    let v0 = bslice_put_u32_le(b, 180, dst + q * 8) in
    let v1 = w21_619967_wr_u64(b, 1040, ptr + q * 8) in
    c0 + iterate(w21_619967_copy_ptr_step, r + (v0 + v1 + c0) * 0, 0, b)
  ) : c0;




// --- Output helpers ---
/// W22 gs semantic lower 619967 wr slice (fd, b, off, len) -> int.
effect(write)
fn w22_gs_semantic_lower_619967_wr_slice(fd:int, b:int, off:int, len:int) -> int =
  len <= 0 ? 0 : sys_write(fd, b + off, len);

/// Loop step helper accumulating i64 digits state.
effect(mmap) fn i64_digits_step(acc:int, i:int, b:int) -> int =
  let v = buf_u64(b, 1048) in
  v == 0 ? acc :
  let d = v % 10 in
  let q = v / 10 in
  let u0 = w21_619967_wr_u64(b, 1048, q) in
  let u1 = buf_set_byte(b, 1024 + (23 - i), 48 + d) in
  acc + 1 + (u0 + u1) * 0;

/// Write int (fd, b, val) -> int.
effect(write, mmap)
fn wr_int(fd:int, b:int, val:int) -> int =
  val == 0 ? sys_write(fd, "0", 1) :
  let neg = val < 0 ? 1 : 0 in
  let mag = neg == 1 ? (0 - val) : val in
  let u0 = w21_619967_wr_u64(b, 1048, mag) in
  let n = iterate(i64_digits_step, 24 + u0 * 0, 0, b) in
  let w0 = neg == 1 ? sys_write(fd, "-", 1) : 0 in
  let w1 = sys_write(fd, b + 1024 + (24 - n), n) in
  w0 + w1;

// Append decimal int to buffer @ out_pos (stored at 68)
/// Buffer app byte (b, cur_slot, ch) -> int.
fn buf_app_byte(b:int, cur_slot:int, ch:int) -> int =
  let p = bslice_get_u32_le(b, cur_slot) in
  let r0 = buf_set_byte(b, p, ch) in
  let r1 = bslice_put_u32_le(b, cur_slot, p + 1 + r0 * 0) in
  p + 1 + r1 * 0;

/// Buffer app slice (b, cur_slot, src, len) -> int.
fn buf_app_slice(b:int, cur_slot:int, src:int, len:int) -> int =
  len <= 0 ? bslice_get_u32_le(b, cur_slot) :
  let p = bslice_get_u32_le(b, cur_slot) in
  let c = w21_619967_copy_bb(b, p, src, len) in
  let u = bslice_put_u32_le(b, cur_slot, p + len + c * 0) in
  p + len + u * 0;

/// Buffer app ptr (b, cur_slot, ptr, len) -> int.
fn buf_app_ptr(b:int, cur_slot:int, ptr:int, len:int) -> int =
  len <= 0 ? bslice_get_u32_le(b, cur_slot) :
  let p = bslice_get_u32_le(b, cur_slot) in
  let c = copy_ptr(b, p, ptr, len) in
  let u = bslice_put_u32_le(b, cur_slot, p + len + c * 0) in
  p + len + u * 0;

/// Buffer app int (b, cur_slot, val) -> int.
fn buf_app_int(b:int, cur_slot:int, val:int) -> int =
  val == 0 ? buf_app_byte(b, cur_slot, 48) :
  let neg = val < 0 ? 1 : 0 in
  let mag = neg == 1 ? (0 - val) : val in
  let u0 = w21_619967_wr_u64(b, 1048, mag) in
  let n = iterate(i64_digits_step, 24 + u0 * 0, 0, b) in
  let w0 = neg == 1 ? buf_app_byte(b, cur_slot, 45) : 0 in
  let w1 = buf_app_slice(b, cur_slot, 1024 + (24 - n), n) in
  w0 + w1;

// --- Generated literal helpers ---
/// Compare equality for l0 (b, a, al) -> int.
fn eq_l0(b:int, a:int, al:int) -> int =
  (al == 7 && (buf_u64(b, a) & 72057594037927935) == 28556934527677545) ? 1 : 0;

/// Compare equality for l1 (b, a, al) -> int.
fn eq_l1(b:int, a:int, al:int) -> int =
  (al == 4 && (buf_u64(b, a) & 4294967295) == 1684828006) ? 1 : 0;

/// Compare equality for l2 (b, a, al) -> int.
fn eq_l2(b:int, a:int, al:int) -> int =
  (al == 3 && buf_byte(b, a + 0) == 109 && buf_byte(b, a + 1) == 97 && buf_byte(b, a + 2) == 112) ? 1 : 0;

/// Compare equality for l3 (b, a, al) -> int.
fn eq_l3(b:int, a:int, al:int) -> int =
  (al == 6 && (buf_u64(b, a) & 281474976710655) == 125780070525286) ? 1 : 0;

/// Compare equality for l4 (b, a, al) -> int.
fn eq_l4(b:int, a:int, al:int) -> int =
  (al == 6 && (buf_u64(b, a) & 281474976710655) == 111477845681522) ? 1 : 0;

/// Compare equality for l5 (b, a, al) -> int.
fn eq_l5(b:int, a:int, al:int) -> int =
  (al == 16 && buf_u64(b, a) == 8247321745307155002 && buf_u64(b, a + 8) == 7957695015293251169) ? 1 : 0;

/// Compare equality for l6 (b, a, al) -> int.
fn eq_l6(b:int, a:int, al:int) -> int =
  (al == 5 && (buf_u64(b, a) & 1099511627775) == 448345170285) ? 1 : 0;

/// St l7 (b, a, al) -> int.
fn st_l7(b:int, a:int, al:int) -> int =
  (al >= 6 && (buf_u64(b, a) & 281474976710655) == 35620116329587) ? 1 : 0;

/// St l8 (b, a, al) -> int.
fn st_l8(b:int, a:int, al:int) -> int =
  (al >= 6 && (buf_u64(b, a) & 281474976710655) == 10331348890739) ? 1 : 0;

/// St l9 (b, a, al) -> int.
fn st_l9(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_u64(b, a) == 2336349412250971753) ? 1 : 0;

/// St l10 (b, a, al) -> int.
fn st_l10(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_u64(b, a) == 679024749378629225) ? 1 : 0;

/// St l11 (b, a, al) -> int.
fn st_l11(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_u64(b, a) == 7809644627923985780 && buf_byte(b, a + 8) == 32) ? 1 : 0;

/// St l12 (b, a, al) -> int.
fn st_l12(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_u64(b, a) == 7809644627923985780 && buf_byte(b, a + 8) == 9) ? 1 : 0;

/// St l13 (b, a, al) -> int.
fn st_l13(b:int, a:int, al:int) -> int =
  (al >= 11 && buf_u64(b, a) == 7598814415774904948 && buf_byte(b, a + 8) == 111 && buf_byte(b, a + 9) == 110 && buf_byte(b, a + 10) == 32) ? 1 : 0;

/// St l14 (b, a, al) -> int.
fn st_l14(b:int, a:int, al:int) -> int =
  (al >= 11 && buf_u64(b, a) == 7598814415774904948 && buf_byte(b, a + 8) == 111 && buf_byte(b, a + 9) == 110 && buf_byte(b, a + 10) == 9) ? 1 : 0;

/// St l15 (b, a, al) -> int.
fn st_l15(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 139140034414) ? 1 : 0;

/// St l16 (b, a, al) -> int.
fn st_l16(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 40355786606) ? 1 : 0;

/// St l17 (b, a, al) -> int.
fn st_l17(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 139140228197) ? 1 : 0;

/// St l18 (b, a, al) -> int.
fn st_l18(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 40355980389) ? 1 : 0;

/// St l19 (b, a, al) -> int.
fn st_l19(b:int, a:int, al:int) -> int =
  (al >= 7 && (buf_u64(b, a) & 72057594037927935) == 9117603040751462) ? 1 : 0;

/// St l20 (b, a, al) -> int.
fn st_l20(b:int, a:int, al:int) -> int =
  (al >= 7 && (buf_u64(b, a) & 72057594037927935) == 2643678576406374) ? 1 : 0;

/// St l21 (b, a, al) -> int.
fn st_l21(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 139275365989) ? 1 : 0;

/// St l22 (b, a, al) -> int.
fn st_l22(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 40491118181) ? 1 : 0;

/// St l23 (b, a, al) -> int.
fn st_l23(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_u64(b, a) == 2334393380863435117) ? 1 : 0;

/// St l24 (b, a, al) -> int.
fn st_l24(b:int, a:int, al:int) -> int =
  (al >= 8 && buf_u64(b, a) == 677068717991092589) ? 1 : 0;

/// St l25 (b, a, al) -> int.
fn st_l25(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_u64(b, a) == 8748083312707268468 && buf_byte(b, a + 8) == 32) ? 1 : 0;

/// St l26 (b, a, al) -> int.
fn st_l26(b:int, a:int, al:int) -> int =
  (al >= 9 && buf_u64(b, a) == 8748083312707268468 && buf_byte(b, a + 8) == 9) ? 1 : 0;

/// St l27 (b, a, al) -> int.
fn st_l27(b:int, a:int, al:int) -> int =
  (al >= 4 && (buf_u64(b, a) & 4294967295) == 544694636) ? 1 : 0;

/// St l28 (b, a, al) -> int.
fn st_l28(b:int, a:int, al:int) -> int =
  (al >= 4 && (buf_u64(b, a) & 4294967295) == 158818668) ? 1 : 0;

/// St l29 (b, a, al) -> int.
fn st_l29(b:int, a:int, al:int) -> int =
  (al >= 5 && (buf_u64(b, a) & 1099511627775) == 173499772782) ? 1 : 0;

/// St l30 (b, a, al) -> int.
fn st_l30(b:int, a:int, al:int) -> int =
  (al >= 7 && (buf_u64(b, a) & 72057594037927935) == 11386969320220261) ? 1 : 0;

/// St l31 (b, a, al) -> int.
fn st_l31(b:int, a:int, al:int) -> int =
  (al >= 3 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 32) ? 1 : 0;

/// St l32 (b, a, al) -> int.
fn st_l32(b:int, a:int, al:int) -> int =
  (al >= 3 && buf_byte(b, a + 0) == 102 && buf_byte(b, a + 1) == 110 && buf_byte(b, a + 2) == 9) ? 1 : 0;

/// App kw enum (b, s) -> int.
fn app_kw_enum(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 101) in let x1 = buf_app_byte(b, s, 110) in let x2 = buf_app_byte(b, s, 117) in let x3 = buf_app_byte(b, s, 109) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3) * 0;
/// App kw mach (b, s) -> int.
fn app_kw_mach(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 109) in let x1 = buf_app_byte(b, s, 97) in let x2 = buf_app_byte(b, s, 99) in let x3 = buf_app_byte(b, s, 104) in
  let x4 = buf_app_byte(b, s, 105) in let x5 = buf_app_byte(b, s, 110) in let x6 = buf_app_byte(b, s, 101) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0;
/// App kw topo (b, s) -> int.
fn app_kw_topo(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 116) in let x1 = buf_app_byte(b, s, 111) in let x2 = buf_app_byte(b, s, 112) in let x3 = buf_app_byte(b, s, 111) in
  let x4 = buf_app_byte(b, s, 108) in let x5 = buf_app_byte(b, s, 111) in let x6 = buf_app_byte(b, s, 103) in let x7 = buf_app_byte(b, s, 121) in buf_app_byte(b, s, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7) * 0;
/// App kw law (b, s) -> int.
fn app_kw_law(b:int, s:int) -> int =
  let x0 = buf_app_byte(b, s, 108) in let x1 = buf_app_byte(b, s, 97) in let x2 = buf_app_byte(b, s, 119) in buf_app_byte(b, s, 32) + (x0 + x1 + x2) * 0;
/// App l0 (b, cur_slot) -> int.
fn app_l0(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 47) in
  let x1 = buf_app_byte(b, cur_slot, 47) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  let x3 = buf_app_byte(b, cur_slot, 91) in
  let x4 = buf_app_byte(b, cur_slot, 108) in
  let x5 = buf_app_byte(b, cur_slot, 111) in
  let x6 = buf_app_byte(b, cur_slot, 119) in
  let x7 = buf_app_byte(b, cur_slot, 101) in
  let x8 = buf_app_byte(b, cur_slot, 114) in
  let x9 = buf_app_byte(b, cur_slot, 101) in
  let x10 = buf_app_byte(b, cur_slot, 100) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8 + x9 + x10) * 0;

/// App l1 (b, cur_slot) -> int.
fn app_l1(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 93) in
  buf_app_byte(b, cur_slot, 10) + (x0) * 0;

/// App l2 (b, cur_slot) -> int.
fn app_l2(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 47) in
  let x1 = buf_app_byte(b, cur_slot, 47) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  let x3 = buf_app_byte(b, cur_slot, 91) in
  let x4 = buf_app_byte(b, cur_slot, 110) in
  let x5 = buf_app_byte(b, cur_slot, 111) in
  let x6 = buf_app_byte(b, cur_slot, 100) in
  let x7 = buf_app_byte(b, cur_slot, 101) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7) * 0;

/// App l3 (b, cur_slot) -> int.
fn app_l3(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 124) in
  let x2 = buf_app_byte(b, cur_slot, 124) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

/// App l4 (b, cur_slot) -> int.
fn app_l4(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  buf_app_byte(b, cur_slot, 40) + (x0) * 0;

/// App l5 (b, cur_slot) -> int.
fn app_l5(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 61) in
  let x3 = buf_app_byte(b, cur_slot, 61) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3) * 0;

/// App l6 (b, cur_slot) -> int.
fn app_l6(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 38) in
  let x2 = buf_app_byte(b, cur_slot, 38) in
  let x3 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2 + x3) * 0;

/// App l7 (b, cur_slot) -> int.
fn app_l7(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 63) in
  let x3 = buf_app_byte(b, cur_slot, 32) in
  let x4 = buf_app_byte(b, cur_slot, 49) in
  let x5 = buf_app_byte(b, cur_slot, 32) in
  let x6 = buf_app_byte(b, cur_slot, 58) in
  let x7 = buf_app_byte(b, cur_slot, 32) in
  let x8 = buf_app_byte(b, cur_slot, 48) in
  buf_app_byte(b, cur_slot, 41) + (x0 + x1 + x2 + x3 + x4 + x5 + x6 + x7 + x8) * 0;

/// App l8 (b, cur_slot) -> int.
fn app_l8(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  let x1 = buf_app_byte(b, cur_slot, 95) in
  let x2 = buf_app_byte(b, cur_slot, 95) in
  buf_app_byte(b, cur_slot, 109) + (x0 + x1 + x2) * 0;

/// App l9 (b, cur_slot) -> int.
fn app_l9(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 61) in
  let x2 = buf_app_byte(b, cur_slot, 61) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

/// App l10 (b, cur_slot) -> int.
fn app_l10(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 63) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2) * 0;

/// App l11 (b, cur_slot) -> int.
fn app_l11(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 58) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2) * 0;

/// App l12 (b, cur_slot) -> int.
fn app_l12(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 40) in
  let x1 = buf_app_byte(b, cur_slot, 108) in
  let x2 = buf_app_byte(b, cur_slot, 101) in
  let x3 = buf_app_byte(b, cur_slot, 116) in
  let x4 = buf_app_byte(b, cur_slot, 32) in
  let x5 = buf_app_byte(b, cur_slot, 95) in
  let x6 = buf_app_byte(b, cur_slot, 95) in
  buf_app_byte(b, cur_slot, 109) + (x0 + x1 + x2 + x3 + x4 + x5 + x6) * 0;

/// App l13 (b, cur_slot) -> int.
fn app_l13(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 32) in
  let x1 = buf_app_byte(b, cur_slot, 61) in
  let x2 = buf_app_byte(b, cur_slot, 32) in
  buf_app_byte(b, cur_slot, 40) + (x0 + x1 + x2) * 0;

/// App l14 (b, cur_slot) -> int.
fn app_l14(b:int, cur_slot:int) -> int =
  let x0 = buf_app_byte(b, cur_slot, 41) in
  let x1 = buf_app_byte(b, cur_slot, 32) in
  let x2 = buf_app_byte(b, cur_slot, 105) in
  let x3 = buf_app_byte(b, cur_slot, 110) in
  buf_app_byte(b, cur_slot, 32) + (x0 + x1 + x2 + x3) * 0;

/// Die s0 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s0(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "duplicate enum variant: ", 24) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s1 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s1(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "invalid enum value: ", 20) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s2 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s2(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "invalid enum variant name: ", 27) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s3 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s3(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "invalid machine state: ", 23) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s4 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s4(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "duplicate state: ", 17) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s5 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s5(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "malformed transition: ", 22) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s6 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s6(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown statement in machine: ", 30) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die t7 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_t7(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "invalid node name: ", 19) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die t8 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_t8(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "malformed edge: ", 16) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die t9 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_t9(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "malformed forbid: ", 18) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die t10 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_t10(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown statement in topology: ", 31) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s11 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s11(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine transition source undeclared: ", 38) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s12 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s12(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine transition target undeclared: ", 38) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s13 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s13(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine has unreachable state: ", 31) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s14 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s14(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine has deadlock non-terminal state: ", 41) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s15 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s15(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine missing initial state: ", 31) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s16 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s16(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "machine initial state undeclared: ", 34) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die t17 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_t17(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "fn assigned to undeclared node: ", 32) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s18 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s18(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "duplicate enum: ", 16) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s19 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s19(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "duplicate machine: ", 19) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s20 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s20(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown machine in can_transition: ", 35) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s21 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s21(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "malformed can_transition args: ", 31) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s22 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s22(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown enum variant: ", 22) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s23 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s23(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "non-exhaustive match missing variant: ", 38) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s24 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s24(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "malformed match arm (missing =>): ", 34) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s25 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s25(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "duplicate wildcard _ in match", 29) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s26 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s26(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown enum in match: ", 23) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s27 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s27(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unknown enum variant in match: ", 31) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s28 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s28(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "mixed enums in match: ", 22) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s29 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s29(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unsupported match pattern: ", 27) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s30 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s30(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "non-exhaustive match on enum, missing: ", 39) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s31 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s31(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unterminated match scrutinee", 28) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s32 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s32(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "expected { after match scrutinee", 32) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s33 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s33(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "unterminated match { ... } block", 32) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s34 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s34(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "empty match block", 17) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

/// Die s35 (b, s_off, s_len) -> int.
effect(write, exit_group)
fn die_s35(b:int, s_off:int, s_len:int) -> int =
  let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: ", 19) in
  let w1 = sys_write(gs_semantic_lower_stderr_fd(), "non-exhaustive integer match without _", 38) in
  let w2 = w22_gs_semantic_lower_619967_wr_slice(2, b, s_off, s_len) in
  let w3 = sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
  sys_exit(1 + (w0 + w1 + w2 + w3) * 0);

// --- String compare helpers ---
/// Loop step helper accumulating eq bb state.
effect(mmap) fn eq_bb_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u32_le(b, 172) in
  let c = bslice_get_u32_le(b, 176) in
  buf_byte(b, a + i) == buf_byte(b, c + i) ? 1 : 0;

/// Loop step helper comparing 8-byte eq bb chunks.
effect(mmap) fn eq_bb_u64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u32_le(b, 172) in
  let c = bslice_get_u32_le(b, 176) in
  let o = i * 8 in
  buf_u64(b, a + o) == buf_u64(b, c + o) ? 1 : 0;

/// W21 619967 eq bb (b, a, al, c, cl) -> int.
fn w21_619967_eq_bb(b:int, a:int, al:int, c:int, cl:int) -> int =
  al != cl ? 0 :
  al == 0 ? 1 :
  let q = al / 8 in
  let r = al - q * 8 in
  let u0 = bslice_put_u32_le(b, 172, a) in
  let u1 = bslice_put_u32_le(b, 176, c) in
  let ok = q > 0 ? iterate(eq_bb_u64_step, q + (u0 + u1) * 0, 1, b) : (1 + (u0 + u1) * 0) in
  ok == 0 ? 0 :
  r == 0 ? 1 :
  let v0 = bslice_put_u32_le(b, 172, a + q * 8) in
  let v1 = bslice_put_u32_le(b, 176, c + q * 8) in
  iterate(eq_bb_step, r + (v0 + v1 + ok) * 0, 1, b);

/// Compare equality for lit step (acc, i, b) -> int.
fn eq_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u32_le(b, 172) in
  let p = buf_u64(b, 1040) in
  let c = buf_byte(p, i) in
  buf_byte(b, a + i) == c ? 1 : 0;

/// Compare equality for lit 8-byte step (acc, i, b) -> int.
fn eq_lit_u64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = bslice_get_u32_le(b, 172) in
  let p = buf_u64(b, 1040) in
  let o = i * 8 in
  buf_u64(b, a + o) == buf_u64(p, o) ? 1 : 0;

/// Compare equality for lit (b, a, al, lit, ll) -> int.
fn eq_lit(b:int, a:int, al:int, lit:int, ll:int) -> int =
  al != ll ? 0 :
  ll == 0 ? 1 :
  let q = ll / 8 in
  let r = ll - q * 8 in
  let u0 = bslice_put_u32_le(b, 172, a) in
  let u1 = w21_619967_wr_u64(b, 1040, lit) in
  let ok = q > 0 ? iterate(eq_lit_u64_step, q + (u0 + u1) * 0, 1, b) : (1 + (u0 + u1) * 0) in
  ok == 0 ? 0 :
  r == 0 ? 1 :
  let v0 = bslice_put_u32_le(b, 172, a + q * 8) in
  let v1 = w21_619967_wr_u64(b, 1040, lit + q * 8) in
  iterate(eq_lit_step, r + (v0 + v1 + ok) * 0, 1, b);

/// Starts lit (b, a, al, lit, ll) -> int.
fn starts_lit(b:int, a:int, al:int, lit:int, ll:int) -> int =
  al < ll ? 0 : eq_lit(b, a, ll, lit, ll);

/// W21 619967 find char step (acc, i, b) -> int.
fn w21_619967_find_char_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = bslice_get_u32_le(b, 172) in
  let ch = bslice_get_u32_le(b, 176) in
  buf_byte(b, s + i) == ch ? i : -1;

/// W21 619967 find char (b, off, len, ch) -> int.
fn w21_619967_find_char(b:int, off:int, len:int, ch:int) -> int =
  len <= 0 ? -1 :
  let u0 = bslice_put_u32_le(b, 172, off) in
  let u1 = bslice_put_u32_le(b, 176, ch) in
  iterate(w21_619967_find_char_step, len + (u0 + u1) * 0, -1, b);

/// Find two step (acc, i, b) -> int.
fn find_two_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = bslice_get_u32_le(b, 172) in
  let c1 = bslice_get_u32_le(b, 176) in
  let c2 = bslice_get_u32_le(b, 188) in
  (buf_byte(b, s + i) == c1 && buf_byte(b, s + i + 1) == c2) ? i : -1;

/// Find two (b, off, len, c1, c2) -> int.
fn find_two(b:int, off:int, len:int, c1:int, c2:int) -> int =
  len < 2 ? -1 :
  let u0 = bslice_put_u32_le(b, 172, off) in
  let u1 = bslice_put_u32_le(b, 176, c1) in
  let u2 = bslice_put_u32_le(b, 188, c2) in
  iterate(find_two_step, (len - 1) + (u0 + u1 + u2) * 0, -1, b);

/// W21 619967 trim l step (acc, i, b) -> int.
fn w21_619967_trim_l_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let s = bslice_get_u32_le(b, 172) in
  bslice_is_ws(buf_byte(b, s + i)) == 0 ? i : -1;

/// W22 gs semantic lower 619967 trim l (b, off, len) -> int.
fn w22_gs_semantic_lower_619967_trim_l(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u = bslice_put_u32_le(b, 172, off) in
  let r = iterate(w21_619967_trim_l_step, len + u * 0, -1, b) in
  r < 0 ? len : r;

/// W21 619967 trim r step (acc, i, b) -> int.
fn w21_619967_trim_r_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let e = bslice_get_u32_le(b, 172) in
  bslice_is_ws(buf_byte(b, e - 1 - i)) == 0 ? (e - i) : -1;

/// Trim r (b, off, len) -> int.
fn trim_r(b:int, off:int, len:int) -> int =
  len <= 0 ? off :
  let u = bslice_put_u32_le(b, 172, off + len) in
  let r = iterate(w21_619967_trim_r_step, len + u * 0, -1, b) in
  r < 0 ? off : r;

/// Check whether valid ident step (acc, i, b) -> int.
fn is_valid_ident_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = bslice_get_u32_le(b, 172) in
  let c = buf_byte(b, s + i) in
  bslice_is_ident_char(c) == 1 ? 1 : 0;

/// Check whether valid ident (b, off, len) -> int.
fn is_valid_ident(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  bslice_is_alpha_us(buf_byte(b, off)) == 0 ? 0 :
  let u = bslice_put_u32_le(b, 172, off) in
  iterate(is_valid_ident_step, len + u * 0, 1, b);

/// Check whether int lit step (acc, i, b) -> int.
fn is_int_lit_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let s = bslice_get_u32_le(b, 172) in
  bslice_is_digit(buf_byte(b, s + i)) == 1 ? 1 : 0;

/// W22 gs semantic lower 619967 is int lit (b, off, len) -> int.
fn w22_gs_semantic_lower_619967_is_int_lit(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let neg = buf_byte(b, off) == 45 ? 1 : 0 in
  let st = off + neg in
  let sl = len - neg in
  sl <= 0 ? 0 :
  let u = bslice_put_u32_le(b, 172, st) in
  iterate(is_int_lit_step, sl + u * 0, 1, b);

/// W21 619967 parse int step (acc, i, b) -> int.
fn w21_619967_parse_int_step(acc:int, i:int, b:int) -> int =
  let s = bslice_get_u32_le(b, 172) in
  acc * 10 + (buf_byte(b, s + i) - 48);

/// Parse int (b, off, len) -> int.
fn parse_int(b:int, off:int, len:int) -> int =
  let neg = buf_byte(b, off) == 45 ? 1 : 0 in
  let st = off + neg in
  let sl = len - neg in
  let u = bslice_put_u32_le(b, 172, st) in
  let m = iterate(w21_619967_parse_int_step, sl + u * 0, 0, b) in
  neg == 1 ? (0 - m) : m;

/// W22 gs semantic lower 619967 str intern (b, src, len) -> int.
fn w22_gs_semantic_lower_619967_str_intern(b:int, src:int, len:int) -> int =
  let pos = bslice_get_u32_le(b, 64) in
  let dst = 262144 + pos in
  let c = w21_619967_copy_bb(b, dst, src, len) in
  let z = buf_set_byte(b, dst + len, 0) in
  let u = bslice_put_u32_le(b, 64, pos + len + 1 + (c + z) * 0) in
  dst + u * 0;



// --- Table accessors ---
/// Enum addr (i) -> int.
fn enum_addr(i:int) -> int = 4096 + i * 24;
/// Evar addr (i) -> int.
fn evar_addr(i:int) -> int = 8192 + i * 20;
/// Mach addr (i) -> int.
fn mach_addr(i:int) -> int = 32768 + i * 28;
/// Mstate addr (i) -> int.
fn mstate_addr(i:int) -> int = 36864 + i * 24;
/// Mtrans addr (i) -> int.
fn mtrans_addr(i:int) -> int = 53248 + i * 20;
/// Tnode addr (i) -> int.
fn tnode_addr(i:int) -> int = 65536 + i * 8;
/// Tedge addr (i) -> int.
fn tedge_addr(i:int) -> int = 66560 + i * 16;
/// Tforb addr (i) -> int.
fn tforb_addr(i:int) -> int = 70656 + i * 16;
/// W22 gs semantic lower 619967 fn addr (i) -> int.
fn w22_gs_semantic_lower_619967_fn_addr(i:int) -> int = 81920 + i * 24;

// --- Lookup helpers ---
/// W22 gs semantic lower 619967 find enum step (acc, i, b) -> int.
fn w22_gs_semantic_lower_619967_find_enum_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = enum_addr(i) in
  w21_619967_eq_bb(b, bslice_get_u32_le(b, a), bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 ? i : -1;

/// Find enum (b, off, len) -> int.
fn find_enum(b:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, off) in
  let u1 = bslice_put_u32_le(b, 220, len) in
  iterate(w22_gs_semantic_lower_619967_find_enum_step, bslice_get_u32_le(b, 16) + (u0 + u1) * 0, -1, b);

/// Find evar step (acc, i, b) -> int.
fn find_evar_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = evar_addr(i) in
  bslice_get_u32_le(b, a) != bslice_get_u32_le(b, 164) ? -1 :
  w21_619967_eq_bb(b, bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, a + 8), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 ? i : -1;

/// Find evar (b, ei, off, len) -> int.
fn find_evar(b:int, ei:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 164, ei) in
  let u1 = bslice_put_u32_le(b, 216, off) in
  let u2 = bslice_put_u32_le(b, 220, len) in
  iterate(find_evar_step, bslice_get_u32_le(b, 36) + (u0 + u1 + u2) * 0, -1, b);

/// Find mach step (acc, i, b) -> int.
fn find_mach_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = mach_addr(i) in
  w21_619967_eq_bb(b, bslice_get_u32_le(b, a), bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 ? i : -1;

/// Find mach (b, off, len) -> int.
fn find_mach(b:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, off) in
  let u1 = bslice_put_u32_le(b, 220, len) in
  iterate(find_mach_step, bslice_get_u32_le(b, 20) + (u0 + u1) * 0, -1, b);

/// Find mstate step (acc, i, b) -> int.
fn find_mstate_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = mstate_addr(i) in
  bslice_get_u32_le(b, a) != bslice_get_u32_le(b, 164) ? -1 :
  w21_619967_eq_bb(b, bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, a + 8), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 ? i : -1;

/// Find mstate (b, mi, off, len) -> int.
fn find_mstate(b:int, mi:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 164, mi) in
  let u1 = bslice_put_u32_le(b, 216, off) in
  let u2 = bslice_put_u32_le(b, 220, len) in
  iterate(find_mstate_step, bslice_get_u32_le(b, 40) + (u0 + u1 + u2) * 0, -1, b);

/// Find tnode step (acc, i, b) -> int.
fn find_tnode_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = tnode_addr(i) in
  w21_619967_eq_bb(b, bslice_get_u32_le(b, a), bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 ? i : -1;

/// Find tnode (b, off, len) -> int.
fn find_tnode(b:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, off) in
  let u1 = bslice_put_u32_le(b, 220, len) in
  iterate(find_tnode_step, bslice_get_u32_le(b, 48) + (u0 + u1) * 0, -1, b);

/// Check if tedge step (acc, i, b) -> int.
fn has_tedge_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let a = tedge_addr(i) in
  (w21_619967_eq_bb(b, bslice_get_u32_le(b, a), bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 &&
   w21_619967_eq_bb(b, bslice_get_u32_le(b, a + 8), bslice_get_u32_le(b, a + 12), bslice_get_u32_le(b, 164), bslice_get_u32_le(b, 168)) == 1) ? 1 : 0;

/// Check if tedge (b, lo, ll, ro, rl) -> int.
fn has_tedge(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, lo) in
  let u1 = bslice_put_u32_le(b, 220, ll) in
  let u2 = bslice_put_u32_le(b, 164, ro) in
  let u3 = bslice_put_u32_le(b, 168, rl) in
  iterate(has_tedge_step, bslice_get_u32_le(b, 52) + (u0 + u1 + u2 + u3) * 0, 0, b);

/// Check if tforb step (acc, i, b) -> int.
fn has_tforb_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  let a = tforb_addr(i) in
  (w21_619967_eq_bb(b, bslice_get_u32_le(b, a), bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, 216), bslice_get_u32_le(b, 220)) == 1 &&
   w21_619967_eq_bb(b, bslice_get_u32_le(b, a + 8), bslice_get_u32_le(b, a + 12), bslice_get_u32_le(b, 164), bslice_get_u32_le(b, 168)) == 1) ? 1 : 0;

/// Check if tforb (b, lo, ll, ro, rl) -> int.
fn has_tforb(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, lo) in
  let u1 = bslice_put_u32_le(b, 220, ll) in
  let u2 = bslice_put_u32_le(b, 164, ro) in
  let u3 = bslice_put_u32_le(b, 168, rl) in
  iterate(has_tforb_step, bslice_get_u32_le(b, 56) + (u0 + u1 + u2 + u3) * 0, 0, b);

/// W21 619967 find fn step (acc, i, b) -> int.
fn w21_619967_find_fn_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let a = w22_gs_semantic_lower_619967_fn_addr(i) in
  let fl = bslice_get_u32_le(b, a + 4) in
  let ql = bslice_get_u32_le(b, 220) in
  fl != ql ? -1 :
  let fo = bslice_get_u32_le(b, a) in
  let qo = bslice_get_u32_le(b, 216) in
  (fl > 0 && buf_byte(b, fo) != buf_byte(b, qo)) ? -1 :
  w21_619967_eq_bb(b, fo, fl, qo, ql) == 1 ? i : -1;

/// W21 619967 find fn (b, off, len) -> int.
fn w21_619967_find_fn(b:int, off:int, len:int) -> int =
  let u0 = bslice_put_u32_le(b, 216, off) in
  let u1 = bslice_put_u32_le(b, 220, len) in
  iterate(w21_619967_find_fn_step, bslice_get_u32_le(b, 60) + (u0 + u1) * 0, -1, b);

// --- Add helpers ---
/// W22 gs semantic lower 619967 add enum (b, off, len) -> int.
fn w22_gs_semantic_lower_619967_add_enum(b:int, off:int, len:int) -> int =
  let idx = bslice_get_u32_le(b, 16) in
  let io = w22_gs_semantic_lower_619967_str_intern(b, off, len) in
  let a = enum_addr(idx) in
  let r0 = bslice_put_u32_le(b, a, io) in
  let r1 = bslice_put_u32_le(b, a + 4, len) in
  let r2 = buf_set_u64(b, a + 8, 0) in
  let r3 = 0 in
  let r4 = bslice_put_u32_le(b, 16, idx + 1) in
  idx + (r0 + r1 + r2 + r3 + r4) * 0;

/// Add evar (b, ei, off, len, val) -> int.
effect(write, exit_group, mmap)
fn add_evar(b:int, ei:int, off:int, len:int, val:int) -> int =
  let dup = find_evar(b, ei, off, len) in
  dup >= 0 ? die_s0(b, off, len) :
  let vi = bslice_get_u32_le(b, 36) in
  let io = w22_gs_semantic_lower_619967_str_intern(b, off, len) in
  let a = evar_addr(vi) in
  let r0 = bslice_put_u32_le(b, a, ei) in
  let r1 = bslice_put_u32_le(b, a + 4, io) in
  let r2 = bslice_put_u32_le(b, a + 8, len) in
  let r3 = bslice_put_u32_le(b, a + 12, val) in
  let ea = enum_addr(ei) in
  let r4 = bslice_put_u32_le(b, ea + 12, bslice_get_u32_le(b, ea + 12) + 1) in
  let r5 = bslice_put_u32_le(b, 36, vi + 1) in
  vi + (r0 + r1 + r2 + r3 + r4 + r5) * 0;

/// Ensure tnode (b, off, len) -> int.
fn ensure_tnode(b:int, off:int, len:int) -> int =
  let f = find_tnode(b, off, len) in
  f >= 0 ? f :
  let idx = bslice_get_u32_le(b, 48) in
  let io = w22_gs_semantic_lower_619967_str_intern(b, off, len) in
  let a = tnode_addr(idx) in
  let r0 = bslice_put_u32_le(b, a, io) in
  let r1 = bslice_put_u32_le(b, a + 4, len) in
  let r2 = bslice_put_u32_le(b, 48, idx + 1) in
  idx + (r0 + r1 + r2) * 0;

/// Add tedge (b, lo, ll, ro, rl) -> int.
fn add_tedge(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  let n0 = ensure_tnode(b, lo, ll) in
  let n1 = ensure_tnode(b, ro, rl) in
  has_tedge(b, lo, ll, ro, rl) == 1 ? 0 :
  let idx = bslice_get_u32_le(b, 52) in
  let lio = w22_gs_semantic_lower_619967_str_intern(b, lo, ll) in
  let rio = w22_gs_semantic_lower_619967_str_intern(b, ro, rl) in
  let a = tedge_addr(idx) in
  let r0 = bslice_put_u32_le(b, a, lio) in
  let r1 = bslice_put_u32_le(b, a + 4, ll) in
  let r2 = bslice_put_u32_le(b, a + 8, rio) in
  let r3 = bslice_put_u32_le(b, a + 12, rl) in
  let r4 = bslice_put_u32_le(b, 52, idx + 1) in
  n0 + n1 + r0 + r1 + r2 + r3 + r4;

/// Add tforb (b, lo, ll, ro, rl) -> int.
fn add_tforb(b:int, lo:int, ll:int, ro:int, rl:int) -> int =
  has_tforb(b, lo, ll, ro, rl) == 1 ? 0 :
  let idx = bslice_get_u32_le(b, 56) in
  let lio = w22_gs_semantic_lower_619967_str_intern(b, lo, ll) in
  let rio = w22_gs_semantic_lower_619967_str_intern(b, ro, rl) in
  let a = tforb_addr(idx) in
  let r0 = bslice_put_u32_le(b, a, lio) in
  let r1 = bslice_put_u32_le(b, a + 4, ll) in
  let r2 = bslice_put_u32_le(b, a + 8, rio) in
  let r3 = bslice_put_u32_le(b, a + 12, rl) in
  let r4 = bslice_put_u32_le(b, 56, idx + 1) in
  r0 + r1 + r2 + r3 + r4;

/// Add fn edge dup step (acc, i, b) -> int.
fn add_fn_edge_dup_step(acc:int, i:int, b:int) -> int =
  acc == 1 ? 1 :
  (bslice_get_u16_le(b, 114688 + i * 2) == bslice_get_u32_le(b, 164) && bslice_get_u16_le(b, 147456 + i * 2) == bslice_get_u32_le(b, 168)) ? 1 : 0;

/// Add fn edge (b, u, v) -> int.
fn add_fn_edge(b:int, u:int, v:int) -> int =
  u == v ? 0 :
  let ec = bslice_get_u32_le(b, 76) in
  let s0 = bslice_put_u32_le(b, 164, u) in
  let s1 = bslice_put_u32_le(b, 168, v) in
  let dup = iterate(add_fn_edge_dup_step, ec + (s0 + s1) * 0, 0, b) in
  dup == 1 ? 0 :
  ec >= 16384 ? 0 :
  let r0 = bslice_put_u16_le(b, 114688 + ec * 2, u) in
  let r1 = bslice_put_u16_le(b, 147456 + ec * 2, v) in
  let r2 = bslice_put_u32_le(b, 76, ec + 1) in
  r0 + r1 + r2;

// --- Block body parsers ---
/// W22 gs semantic lower 619967 parse enum item (b, ei, off, len) -> int.
effect(write, exit_group, mmap)
fn w22_gs_semantic_lower_619967_parse_enum_item(b:int, ei:int, off:int, len:int) -> int =
  let l0 = w22_gs_semantic_lower_619967_trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  let eq = w21_619967_find_char(b, s, l, 61) in
  let ea = enum_addr(ei) in
  eq >= 0 ? (
    let nl0 = w22_gs_semantic_lower_619967_trim_l(b, s, eq) in
    let ns = s + nl0 in
    let ne = trim_r(b, ns, eq - nl0) in
    let nl = ne - ns in
    let vs0 = s + eq + 1 in
    let vl0 = l - eq - 1 in
    let vl1 = w22_gs_semantic_lower_619967_trim_l(b, vs0, vl0) in
    let vs = vs0 + vl1 in
    let ve = trim_r(b, vs, vl0 - vl1) in
    let vl = ve - vs in
    w22_gs_semantic_lower_619967_is_int_lit(b, vs, vl) == 0 ? die_s1(b, vs, vl) :
    is_valid_ident(b, ns, nl) == 0 ? die_s2(b, ns, nl) :
    let val = parse_int(b, vs, vl) in
    let r0 = add_evar(b, ei, ns, nl, val) in
    let r1 = bslice_put_u32_le(b, ea + 8, val + 1) in
    r0 + r1
  ) : (
    is_valid_ident(b, s, l) == 0 ? die_s2(b, s, l) :
    let val = w22_gs_semantic_lower_619967_rd_i32(b, ea + 8) in
    let r0 = add_evar(b, ei, s, l, val) in
    let r1 = bslice_put_u32_le(b, ea + 8, val + 1) in
    r0 + r1
  );

// Split on ',' or ';' iterating through body
/// Parse enum body step (pos, i, b) -> int.
effect(write, exit_group, mmap)
fn parse_enum_body_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  let ei = bslice_get_u32_le(b, 156) in
  i == blen ? (w22_gs_semantic_lower_619967_parse_enum_item(b, ei, base + pos, i - pos) * 0 + blen) :
  let c = buf_byte(b, base + i) in
  (c == 44 || c == 59) ? (let r = w22_gs_semantic_lower_619967_parse_enum_item(b, ei, base + pos, i - pos) in i + 1 + r * 0) : pos;

/// Parse enum body (b, ei, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_enum_body(b:int, ei:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = bslice_put_u32_le(b, 204, off) in
  let u1 = bslice_put_u32_le(b, 208, len) in
  let u2 = bslice_put_u32_le(b, 156, ei) in
  iterate(parse_enum_body_step, len + 1 + (u0 + u1 + u2) * 0, 0, b);

// Machine state list parser (comma separated)
/// Parse mstate item (b, mi, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_mstate_item(b:int, mi:int, off:int, len:int) -> int =
  let l0 = w22_gs_semantic_lower_619967_trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  is_valid_ident(b, s, l) == 0 ? die_s3(b, s, l) :
  find_mstate(b, mi, s, l) >= 0 ? die_s4(b, s, l) :
  let ma = mach_addr(mi) in
  let sid = bslice_get_u32_le(b, ma + 16) in
  let si = bslice_get_u32_le(b, 40) in
  let io = w22_gs_semantic_lower_619967_str_intern(b, s, l) in
  let sa = mstate_addr(si) in
  let r0 = bslice_put_u32_le(b, sa, mi) in
  let r1 = bslice_put_u32_le(b, sa + 4, io) in
  let r2 = bslice_put_u32_le(b, sa + 8, l) in
  let r3 = bslice_put_u32_le(b, sa + 12, sid) in
  let r4 = bslice_put_u32_le(b, sa + 16, 0) in
  let r5 = bslice_put_u32_le(b, ma + 16, sid + 1) in
  let r6 = bslice_put_u32_le(b, 40, si + 1) in
  // Also register as enum variant Name::State
  let mno = bslice_get_u32_le(b, ma) in
  let mnl = bslice_get_u32_le(b, ma + 4) in
  let ei0 = find_enum(b, mno, mnl) in
  let ei = ei0 >= 0 ? ei0 : w22_gs_semantic_lower_619967_add_enum(b, mno, mnl) in
  let r7 = add_evar(b, ei, s, l, sid) in
  r0 + r1 + r2 + r3 + r4 + r5 + r6 + r7;

/// Parse mterm item (b, mi, off, len) -> int.
fn parse_mterm_item(b:int, mi:int, off:int, len:int) -> int =
  let l0 = w22_gs_semantic_lower_619967_trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  let si = find_mstate(b, mi, s, l) in
  si < 0 ? 0 : bslice_put_u32_le(b, mstate_addr(si) + 16, 1);

/// Parse mlist step (pos, i, b) -> int.
effect(write, exit_group, mmap)
fn parse_mlist_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 300) in
  let blen = bslice_get_u32_le(b, 304) in
  let mi = bslice_get_u32_le(b, 156) in
  let kind = bslice_get_u32_le(b, 308) in
  i == blen ? (
    (kind == 0 ? parse_mstate_item(b, mi, base + pos, i - pos) : parse_mterm_item(b, mi, base + pos, i - pos)) * 0 + blen
  ) :
  buf_byte(b, base + i) == 44 ? (
    let r = kind == 0 ? parse_mstate_item(b, mi, base + pos, i - pos) : parse_mterm_item(b, mi, base + pos, i - pos) in
    i + 1 + r * 0
  ) : pos;

/// Parse mach stmt (b, mi, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_mach_stmt(b:int, mi:int, off:int, len:int) -> int =
  let l0 = w22_gs_semantic_lower_619967_trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  (st_l7(b, s, l) == 1 || st_l8(b, s, l) == 1) ? (
    let u0 = bslice_put_u32_le(b, 300, s + 6) in
    let u1 = bslice_put_u32_le(b, 304, l - 6) in
    let u2 = bslice_put_u32_le(b, 156, mi) in
    let u3 = bslice_put_u32_le(b, 308, 0) in
    iterate(parse_mlist_step, (l - 6) + 1 + (u0 + u1 + u2 + u3) * 0, 0, b)
  ) :
  (st_l9(b, s, l) == 1 || st_l10(b, s, l) == 1) ? (
    let rs0 = s + 8 in let rl0 = l - 8 in
    let rl1 = w22_gs_semantic_lower_619967_trim_l(b, rs0, rl0) in
    let rs = rs0 + rl1 in
    let re = trim_r(b, rs, rl0 - rl1) in
    let rl = re - rs in
    let io = w22_gs_semantic_lower_619967_str_intern(b, rs, rl) in
    let ma = mach_addr(mi) in
    bslice_put_u32_le(b, ma + 8, io) + bslice_put_u32_le(b, ma + 12, rl)
  ) :
  (st_l11(b, s, l) == 1 || st_l12(b, s, l) == 1) ? (
    let u0 = bslice_put_u32_le(b, 300, s + 9) in
    let u1 = bslice_put_u32_le(b, 304, l - 9) in
    let u2 = bslice_put_u32_le(b, 156, mi) in
    let u3 = bslice_put_u32_le(b, 308, 1) in
    iterate(parse_mlist_step, (l - 9) + 1 + (u0 + u1 + u2 + u3) * 0, 0, b)
  ) :
  (st_l13(b, s, l) == 1 || st_l14(b, s, l) == 1) ? (
    let rs0 = s + 11 in let rl0 = l - 11 in
    let ar = find_two(b, rs0, rl0, 45, 62) in
    ar < 0 ? die_s5(b, s, l) :
    let ll0 = w22_gs_semantic_lower_619967_trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in
    let le = trim_r(b, ls, ar - ll0) in
    let ll = le - ls in
    let rbase = rs0 + ar + 2 in
    let rmax = rl0 - ar - 2 in
    let onp = find_two(b, rbase, rmax, 111, 110) in
    let rcut = (onp > 0 && buf_byte(b, rbase + onp - 1) == 32 && (onp + 2 < rmax && buf_byte(b, rbase + onp + 2) == 32)) ? (onp - 1) : rmax in
    let rl1 = w22_gs_semantic_lower_619967_trim_l(b, rbase, rcut) in
    let rs = rbase + rl1 in
    let re = trim_r(b, rs, rcut - rl1) in
    let rl = re - rs in
    let ti = bslice_get_u32_le(b, 44) in
    let lio = w22_gs_semantic_lower_619967_str_intern(b, ls, ll) in
    let rio = w22_gs_semantic_lower_619967_str_intern(b, rs, rl) in
    let ta = mtrans_addr(ti) in
    let r0 = bslice_put_u32_le(b, ta, mi) in
    let r1 = bslice_put_u32_le(b, ta + 4, lio) in
    let r2 = bslice_put_u32_le(b, ta + 8, ll) in
    let r3 = bslice_put_u32_le(b, ta + 12, rio) in
    let r4 = bslice_put_u32_le(b, ta + 16, rl) in
    let ma = mach_addr(mi) in
    let r5 = bslice_put_u32_le(b, ma + 20, bslice_get_u32_le(b, ma + 20) + 1) in
    let r6 = bslice_put_u32_le(b, 44, ti + 1) in
    r0 + r1 + r2 + r3 + r4 + r5 + r6
  ) : die_s6(b, s, l);

/// Parse mach body step (pos, i, b) -> int.
effect(write, exit_group, mmap)
fn parse_mach_body_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  let mi = bslice_get_u32_le(b, 156) in
  i == blen ? (parse_mach_stmt(b, mi, base + pos, i - pos) * 0 + blen) :
  buf_byte(b, base + i) == 59 ? (let r = parse_mach_stmt(b, mi, base + pos, i - pos) in i + 1 + r * 0) : pos;

/// Parse mach body (b, mi, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_mach_body(b:int, mi:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = bslice_put_u32_le(b, 204, off) in
  let u1 = bslice_put_u32_le(b, 208, len) in
  let u2 = bslice_put_u32_le(b, 156, mi) in
  iterate(parse_mach_body_step, len + 1 + (u0 + u1 + u2) * 0, 0, b);

// Topology statements parser
/// Parse topo stmt (b, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_topo_stmt(b:int, off:int, len:int) -> int =
  let l0 = w22_gs_semantic_lower_619967_trim_l(b, off, len) in
  let s = off + l0 in
  let e = trim_r(b, s, len - l0) in
  let l = e - s in
  l <= 0 ? 0 :
  (st_l15(b, s, l) == 1 || st_l16(b, s, l) == 1) ? (
    let rs0 = s + 5 in let rl0 = l - 5 in
    let brk = w21_619967_find_char(b, rs0, rl0, 91) in
    let rcut = brk >= 0 ? brk : rl0 in
    let rl1 = w22_gs_semantic_lower_619967_trim_l(b, rs0, rcut) in
    let rs = rs0 + rl1 in
    let re = trim_r(b, rs, rcut - rl1) in
    let rl = re - rs in
    is_valid_ident(b, rs, rl) == 0 ? die_t7(b, rs, rl) :
    ensure_tnode(b, rs, rl)
  ) :
  (st_l17(b, s, l) == 1 || st_l18(b, s, l) == 1) ? (
    let rs0 = s + 5 in let rl0 = l - 5 in
    let brk = w21_619967_find_char(b, rs0, rl0, 91) in
    let rcut = brk >= 0 ? brk : rl0 in
    let ar = find_two(b, rs0, rcut, 45, 62) in
    ar < 0 ? die_t8(b, s, l) :
    let ll0 = w22_gs_semantic_lower_619967_trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in let le = trim_r(b, ls, ar - ll0) in let ll = le - ls in
    let rb = rs0 + ar + 2 in let rm = rcut - ar - 2 in
    let rl1 = w22_gs_semantic_lower_619967_trim_l(b, rb, rm) in
    let rs = rb + rl1 in let re = trim_r(b, rs, rm - rl1) in let rl = re - rs in
    add_tedge(b, ls, ll, rs, rl)
  ) :
  (st_l19(b, s, l) == 1 || st_l20(b, s, l) == 1) ? (
    let rs0 = s + 7 in let rl0 = l - 7 in
    let ar = find_two(b, rs0, rl0, 45, 62) in
    ar < 0 ? die_t9(b, s, l) :
    let ll0 = w22_gs_semantic_lower_619967_trim_l(b, rs0, ar) in
    let ls = rs0 + ll0 in let le = trim_r(b, ls, ar - ll0) in let ll = le - ls in
    let rb = rs0 + ar + 2 in let rm = rl0 - ar - 2 in
    let rl1 = w22_gs_semantic_lower_619967_trim_l(b, rb, rm) in
    let rs = rb + rl1 in let re = trim_r(b, rs, rm - rl1) in let rl = re - rs in
    add_tforb(b, ls, ll, rs, rl)
  ) : die_t10(b, s, l);

/// Parse topo body step (pos, i, b) -> int.
effect(write, exit_group, mmap)
fn parse_topo_body_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  i == blen ? (parse_topo_stmt(b, base + pos, i - pos) * 0 + blen) :
  buf_byte(b, base + i) == 59 ? (let r = parse_topo_stmt(b, base + pos, i - pos) in i + 1 + r * 0) : pos;

/// Parse topo body (b, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_topo_body(b:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let u0 = bslice_put_u32_le(b, 204, off) in
  let u1 = bslice_put_u32_le(b, 208, len) in
  iterate(parse_topo_body_step, len + 1 + (u0 + u1) * 0, 0, b);

// Dispatch body according to block_kind (1=enum, 2=machine, 3=topology, 4=law)
/// Parse block body (b, kind, bidx, off, len) -> int.
effect(write, exit_group, mmap)
fn parse_block_body(b:int, kind:int, bidx:int, off:int, len:int) -> int =
  kind == 1 ? parse_enum_body(b, bidx, off, len) :
  kind == 2 ? parse_mach_body(b, bidx, off, len) :
  kind == 3 ? parse_topo_body(b, off, len) : 0;

// --- Verify machines ---
/// Vm clear step (acc, i, b) -> int.
fn vm_clear_step(acc:int, i:int, b:int) -> int =
  acc + buf_set_byte(b, 49152 + i, 0) + bslice_put_u16_le(b, 50176 + i * 2, 0);

/// Vm check trans step (acc, ti, b) -> int.
effect(write, exit_group, mmap)
fn vm_check_trans_step(acc:int, ti:int, b:int) -> int =
  let mi = bslice_get_u32_le(b, 156) in
  let ta = mtrans_addr(ti) in
  bslice_get_u32_le(b, ta) != mi ? acc :
  let fo = bslice_get_u32_le(b, ta + 4) in let fl = bslice_get_u32_le(b, ta + 8) in
  let to = bslice_get_u32_le(b, ta + 12) in let tl = bslice_get_u32_le(b, ta + 16) in
  let fs = find_mstate(b, mi, fo, fl) in
  let ts = find_mstate(b, mi, to, tl) in
  fs < 0 ? die_s11(b, fo, fl) :
  ts < 0 ? die_s12(b, to, tl) :
  let fid = bslice_get_u32_le(b, mstate_addr(fs) + 12) in
  acc + bslice_put_u16_le(b, 50176 + fid * 2, bslice_get_u16_le(b, 50176 + fid * 2) + 1);

/// Vm relax step (acc, ti, b) -> int.
fn vm_relax_step(acc:int, ti:int, b:int) -> int =
  let mi = bslice_get_u32_le(b, 156) in
  let ta = mtrans_addr(ti) in
  bslice_get_u32_le(b, ta) != mi ? acc :
  let fs = find_mstate(b, mi, bslice_get_u32_le(b, ta + 4), bslice_get_u32_le(b, ta + 8)) in
  let ts = find_mstate(b, mi, bslice_get_u32_le(b, ta + 12), bslice_get_u32_le(b, ta + 16)) in
  let fid = bslice_get_u32_le(b, mstate_addr(fs) + 12) in
  let tid = bslice_get_u32_le(b, mstate_addr(ts) + 12) in
  (buf_byte(b, 49152 + fid) == 1 && buf_byte(b, 49152 + tid) == 0) ? (buf_set_byte(b, 49152 + tid, 1) * 0 + acc + 1) : acc;

/// Vm reach iter (acc, k, b) -> int.
fn vm_reach_iter(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 : iterate(vm_relax_step, bslice_get_u32_le(b, 44), 0, b);

/// Vm check state step (acc, si, b) -> int.
effect(write, exit_group, mmap)
fn vm_check_state_step(acc:int, si:int, b:int) -> int =
  let mi = bslice_get_u32_le(b, 156) in
  let sa = mstate_addr(si) in
  bslice_get_u32_le(b, sa) != mi ? acc :
  let sid = bslice_get_u32_le(b, sa + 12) in
  let no = bslice_get_u32_le(b, sa + 4) in
  let nl = bslice_get_u32_le(b, sa + 8) in
  buf_byte(b, 49152 + sid) == 0 ? die_s13(b, no, nl) :
  (bslice_get_u16_le(b, 50176 + sid * 2) == 0 && bslice_get_u32_le(b, sa + 16) == 0) ? die_s14(b, no, nl) : acc;

/// Verify one mach (acc, mi, b) -> int.
effect(write, exit_group, mmap)
fn verify_one_mach(acc:int, mi:int, b:int) -> int =
  let ma = mach_addr(mi) in
  let il = bslice_get_u32_le(b, ma + 12) in
  let io = bslice_get_u32_le(b, ma + 8) in
  il <= 0 ? die_s15(b, bslice_get_u32_le(b, ma), bslice_get_u32_le(b, ma + 4)) :
  let isi = find_mstate(b, mi, io, il) in
  isi < 0 ? die_s16(b, io, il) :
  let u0 = bslice_put_u32_le(b, 156, mi) in
  let r0 = iterate(vm_clear_step, 256 + u0 * 0, 0, b) in
  let r1 = iterate(vm_check_trans_step, bslice_get_u32_le(b, 44) + r0 * 0, 0, b) in
  let isid = bslice_get_u32_le(b, mstate_addr(isi) + 12) in
  let r2 = buf_set_byte(b, 49152 + isid, 1) in
  let r3 = iterate(vm_reach_iter, 64 + (r1 + r2) * 0, 1, b) in
  let r4 = iterate(vm_check_state_step, bslice_get_u32_le(b, 40) + r3 * 0, 0, b) in
  acc + r4;

/// Verify machines (b) -> int.
effect(write, exit_group, mmap)
fn verify_machines(b:int) -> int =
  iterate(verify_one_mach, bslice_get_u32_le(b, 20), 0, b);

// --- Verify topology ---
/// Topo check node step (acc, fi, b) -> int.
effect(write, exit_group, mmap)
fn topo_check_node_step(acc:int, fi:int, b:int) -> int =
  let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
  let nl = bslice_get_u32_le(b, fa + 12) in
  nl <= 0 ? acc :
  find_tnode(b, bslice_get_u32_le(b, fa + 8), nl) < 0 ? die_t17(b, bslice_get_u32_le(b, fa + 8), nl) : acc;

/// W22 gs semantic lower 619967 find body eq step (acc, p, b) -> int.
fn w22_gs_semantic_lower_619967_find_body_eq_step(acc:int, p:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = bslice_get_u32_le(b, 172) in
  buf_byte(b, off + p) != 61 ? -1 :
  let prev = p > 0 ? buf_byte(b, off + p - 1) : 0 in
  let nxt = buf_byte(b, off + p + 1) in
  (prev != 60 && prev != 62 && prev != 61 && prev != 33 && nxt != 61) ? p : -1;

/// W22 gs semantic lower 619967 scan calls step (pos, i, b) -> int.
fn w22_gs_semantic_lower_619967_scan_calls_step(pos:int, i:int, b:int) -> int =
  let off = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  let fi = bslice_get_u32_le(b, 156) in
  i < pos ? pos :
  let c = buf_byte(b, off + i) in
  bslice_is_alpha_us(c) == 0 ? pos :
  // Find end of ident starting at i
  let j = i in
  let e = (i + 1 < blen && bslice_is_ident_char(buf_byte(b, off + i + 1)) == 1) ? (i + 1) : i in
  // Use inner helper via iterate
  pos;

/// Ident end step (acc, k, b) -> int.
fn ident_end_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = bslice_get_u32_le(b, 172) in
  let maxl = bslice_get_u32_le(b, 176) in
  k >= maxl ? k :
  bslice_is_ident_char(buf_byte(b, off + k)) == 0 ? k : -1;

/// Ident end (b, off, maxl) -> int.
fn ident_end(b:int, off:int, maxl:int) -> int =
  let u0 = bslice_put_u32_le(b, 172, off) in
  let u1 = bslice_put_u32_le(b, 176, maxl) in
  let cap = maxl < 64 ? (maxl + 1) : 64 in
  let r0 = iterate(ident_end_step, cap + (u0 + u1) * 0, -1, b) in
  r0 >= 0 ? r0 :
  maxl + 1 <= cap ? maxl :
  let r = iterate(ident_end_step, maxl + 1, -1, b) in
  r < 0 ? maxl : r;

/// W21 619967 skip ws step (acc, k, b) -> int.
fn w21_619967_skip_ws_step(acc:int, k:int, b:int) -> int =
  acc >= 0 ? acc :
  let off = bslice_get_u32_le(b, 172) in
  let maxl = bslice_get_u32_le(b, 176) in
  k >= maxl ? k :
  bslice_is_ws(buf_byte(b, off + k)) == 0 ? k : -1;

/// W21 619967 skip ws (b, off, maxl) -> int.
fn w21_619967_skip_ws(b:int, off:int, maxl:int) -> int =
  let u0 = bslice_put_u32_le(b, 172, off) in
  let u1 = bslice_put_u32_le(b, 176, maxl) in
  let cap = maxl < 32 ? (maxl + 1) : 32 in
  let r0 = iterate(w21_619967_skip_ws_step, cap + (u0 + u1) * 0, -1, b) in
  r0 >= 0 ? r0 :
  maxl + 1 <= cap ? maxl :
  let r = iterate(w21_619967_skip_ws_step, maxl + 1, -1, b) in
  r < 0 ? maxl : r;

/// Check whether hof name (b, off, len) -> int.
fn is_hof_name(b:int, off:int, len:int) -> int =
  (eq_l0(b, off, len) == 1 ||
   eq_l1(b, off, len) == 1 ||
   eq_l2(b, off, len) == 1 ||
   eq_l3(b, off, len) == 1 ||
   eq_l4(b, off, len) == 1) ? 1 : 0;

/// Build edges tok step (pos, k, b) -> int.
fn build_edges_tok_step(pos:int, k:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  let fi = bslice_get_u32_le(b, 156) in
  pos >= blen ? blen :
  let c = buf_byte(b, base + pos) in
  bslice_is_alpha_us(c) == 0 ? (pos + 1) :
  let elen = ident_end(b, base + pos, blen - pos) in
  let after = pos + elen in
  let ws = w21_619967_skip_ws(b, base + after, blen - after) in
  let ppos = after + ws in
  (ppos < blen && buf_byte(b, base + ppos) == 40) ? (
    let tf = w21_619967_find_fn(b, base + pos, elen) in
    let r0 = tf >= 0 ? add_fn_edge(b, fi, tf) : 0 in
    let r1 = is_hof_name(b, base + pos, elen) == 1 ? (
      let a0 = ppos + 1 + w21_619967_skip_ws(b, base + ppos + 1, blen - ppos - 1) in
      (a0 < blen && bslice_is_alpha_us(buf_byte(b, base + a0)) == 1) ? (
        let cbl = ident_end(b, base + a0, blen - a0) in
        let cbf = w21_619967_find_fn(b, base + a0, cbl) in
        cbf >= 0 ? add_fn_edge(b, fi, cbf) : 0
      ) : 0
    ) : 0 in
    after + (r0 + r1) * 0
  ) : (after);

/// Build edges one fn (acc, fi, b) -> int.
fn build_edges_one_fn(acc:int, fi:int, b:int) -> int =
  let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
  let bo = bslice_get_u32_le(b, fa + 16) in
  let bl = bslice_get_u32_le(b, fa + 20) in
  bl <= 0 ? acc :
  let u0 = bslice_put_u32_le(b, 172, bo) in
  let eq = iterate(w22_gs_semantic_lower_619967_find_body_eq_step, bl + u0 * 0, -1, b) in
  eq < 0 ? acc :
  let u1 = bslice_put_u32_le(b, 204, bo + eq + 1) in
  let u2 = bslice_put_u32_le(b, 208, bl - eq - 1) in
  let u3 = bslice_put_u32_le(b, 156, fi) in
  let r = iterate(build_edges_tok_step, (bl - eq) + (u1 + u2 + u3) * 0, 0, b) in
  acc + r * 0;

/// Bfs clear step (acc, i, b) -> int.
fn bfs_clear_step(acc:int, i:int, b:int) -> int =
  acc + buf_set_byte(b, 180224 + i, 0) + bslice_put_u16_le(b, 181248 + i * 2, 65535);

/// Bfs push init step (acc, ei, b) -> int.
fn bfs_push_init_step(acc:int, ei:int, b:int) -> int =
  let src = bslice_get_u32_le(b, 136) in
  bslice_get_u16_le(b, 114688 + ei * 2) != src ? acc :
  let nxt = bslice_get_u16_le(b, 147456 + ei * 2) in
  buf_byte(b, 180224 + nxt) != 0 ? acc :
  let qt = bslice_get_u32_le(b, 148) in
  let r0 = buf_set_byte(b, 180224 + nxt, 1) in
  let r1 = bslice_put_u16_le(b, 181248 + nxt * 2, src) in
  let r2 = bslice_put_u16_le(b, 183296 + qt * 2, nxt) in
  let r3 = bslice_put_u32_le(b, 148, qt + 1) in
  acc + (r0 + r1 + r2 + r3) * 0;

/// Bfs push cur step (acc, ei, b) -> int.
fn bfs_push_cur_step(acc:int, ei:int, b:int) -> int =
  let cur = bslice_get_u32_le(b, 152) in
  bslice_get_u16_le(b, 114688 + ei * 2) != cur ? acc :
  let nxt = bslice_get_u16_le(b, 147456 + ei * 2) in
  buf_byte(b, 180224 + nxt) != 0 ? acc :
  let qt = bslice_get_u32_le(b, 148) in
  let r0 = buf_set_byte(b, 180224 + nxt, 1) in
  let r1 = bslice_put_u16_le(b, 181248 + nxt * 2, cur) in
  let r2 = bslice_put_u16_le(b, 183296 + qt * 2, nxt) in
  let r3 = bslice_put_u32_le(b, 148, qt + 1) in
  acc + (r0 + r1 + r2 + r3) * 0;

/// W22 gs semantic lower 619967 bfs pop step (acc, k, b) -> int.
effect(write, exit_group, mmap)
fn w22_gs_semantic_lower_619967_bfs_pop_step(acc:int, k:int, b:int) -> int =
  let qh = bslice_get_u32_le(b, 144) in
  let qt = bslice_get_u32_le(b, 148) in
  qh >= qt ? acc :
  let cur = bslice_get_u16_le(b, 183296 + qh * 2) in
  let u0 = bslice_put_u32_le(b, 144, qh + 1) in
  let src = bslice_get_u32_le(b, 136) in
  let sfa = w22_gs_semantic_lower_619967_fn_addr(src) in
  let cfa = w22_gs_semantic_lower_619967_fn_addr(cur) in
  let n2l = bslice_get_u32_le(b, cfa + 12) in
  n2l > 0 ? (
    let n1o = bslice_get_u32_le(b, sfa + 8) in let n1l = bslice_get_u32_le(b, sfa + 12) in
    let n2o = bslice_get_u32_le(b, cfa + 8) in
    w21_619967_eq_bb(b, n1o, n1l, n2o, n2l) == 1 ? (acc + u0 * 0) :
    has_tforb(b, n1o, n1l, n2o, n2l) == 1 ? (
      let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: forbidden call from node ", 44) in
      let w1 = w22_gs_semantic_lower_619967_wr_slice(2, b, n1o, n1l) in
      let w2 = sys_write(gs_semantic_lower_stderr_fd(), " (fn ", 5) + w22_gs_semantic_lower_619967_wr_slice(2, b, bslice_get_u32_le(b, sfa), bslice_get_u32_le(b, sfa + 4)) + sys_write(gs_semantic_lower_stderr_fd(), ") to node ", 10) in
      let w3 = w22_gs_semantic_lower_619967_wr_slice(2, b, n2o, n2l) + sys_write(gs_semantic_lower_stderr_fd(), " (fn ", 5) + w22_gs_semantic_lower_619967_wr_slice(2, b, bslice_get_u32_le(b, cfa), bslice_get_u32_le(b, cfa + 4)) + sys_write(gs_semantic_lower_stderr_fd(), ")\n", 2) in
      sys_exit(1 + (w0 + w1 + w2 + w3) * 0)
    ) :
    has_tedge(b, n1o, n1l, n2o, n2l) == 0 ? (
      let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_TOPOLOGY_ERROR: undeclared cross-node call from node ", 56) in
      let w1 = w22_gs_semantic_lower_619967_wr_slice(2, b, n1o, n1l) in
      let w2 = sys_write(gs_semantic_lower_stderr_fd(), " (fn ", 5) + w22_gs_semantic_lower_619967_wr_slice(2, b, bslice_get_u32_le(b, sfa), bslice_get_u32_le(b, sfa + 4)) + sys_write(gs_semantic_lower_stderr_fd(), ") to node ", 10) in
      let w3 = w22_gs_semantic_lower_619967_wr_slice(2, b, n2o, n2l) + sys_write(gs_semantic_lower_stderr_fd(), " (fn ", 5) + w22_gs_semantic_lower_619967_wr_slice(2, b, bslice_get_u32_le(b, cfa), bslice_get_u32_le(b, cfa + 4)) + sys_write(gs_semantic_lower_stderr_fd(), "); add edge ", 12) in
      let w4 = w22_gs_semantic_lower_619967_wr_slice(2, b, n1o, n1l) + sys_write(gs_semantic_lower_stderr_fd(), " -> ", 4) + w22_gs_semantic_lower_619967_wr_slice(2, b, n2o, n2l) + sys_write(gs_semantic_lower_stderr_fd(), "\n", 1) in
      sys_exit(1 + (w0 + w1 + w2 + w3 + w4) * 0)
    ) : (acc + u0 * 0)
  ) : (
    let u1 = bslice_put_u32_le(b, 152, cur) in
    let r = iterate(bfs_push_cur_step, bslice_get_u32_le(b, 76) + (u0 + u1) * 0, 0, b) in
    acc + r * 0
  );

/// Topo bfs one fn (acc, fi, b) -> int.
effect(write, exit_group, mmap)
fn topo_bfs_one_fn(acc:int, fi:int, b:int) -> int =
  let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
  bslice_get_u32_le(b, fa + 12) <= 0 ? acc :
  let u0 = bslice_put_u32_le(b, 136, fi) in
  let u1 = buf_set_u64(b, 144, 0) in
  let r0 = iterate(bfs_clear_step, bslice_get_u32_le(b, 60) + (u0 + u1) * 0, 0, b) in
  let r1 = buf_set_byte(b, 180224 + fi, 1) in
  let r2 = iterate(bfs_push_init_step, bslice_get_u32_le(b, 76) + (r0 + r1) * 0, 0, b) in
  let r3 = iterate(w22_gs_semantic_lower_619967_bfs_pop_step, bslice_get_u32_le(b, 60) + r2 * 0, 0, b) in
  acc + r3 * 0;

/// Verify topology (b) -> int.
effect(write, exit_group, mmap)
fn verify_topology(b:int) -> int =
  bslice_get_u32_le(b, 28) == 0 ? 0 :
  let r0 = iterate(topo_check_node_step, bslice_get_u32_le(b, 60), 0, b) in
  let r1 = iterate(build_edges_one_fn, bslice_get_u32_le(b, 60) + r0 * 0, 0, b) in
  iterate(topo_bfs_one_fn, bslice_get_u32_le(b, 60) + r1 * 0, 0, b);

// --- Line parser ---
/// Strip comment (b, off, len) -> int.
fn strip_comment(b:int, off:int, len:int) -> int =
  let p = find_two(b, off, len, 47, 47) in
  p >= 0 ? p : len;

/// Match kw block (b, off, len) -> int.
fn match_kw_block(b:int, off:int, len:int) -> int =
  (st_l21(b, off, len) == 1 || st_l22(b, off, len) == 1) ? 1 :
  (st_l23(b, off, len) == 1 || st_l24(b, off, len) == 1) ? 2 :
  (st_l25(b, off, len) == 1 || st_l26(b, off, len) == 1) ? 3 :
  (st_l27(b, off, len) == 1 || st_l28(b, off, len) == 1) ? 4 : 0;

/// Kw len (k) -> int.
fn kw_len(k:int) -> int = k == 1 ? 5 : k == 2 ? 8 : k == 3 ? 9 : 4;

/// Emit src line (b, off, len) -> int.
fn emit_src_line(b:int, off:int, len:int) -> int =
  let r0 = buf_app_slice(b, 72, off, len) in
  let r1 = buf_app_byte(b, 72, 10) in
  r0 + r1;

/// Append fn body (b, fi, off, len) -> int.
fn append_fn_body(b:int, fi:int, off:int, len:int) -> int =
  len <= 0 ? 0 :
  let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
  let cur_o = bslice_get_u32_le(b, fa + 16) in
  let cur_l = bslice_get_u32_le(b, fa + 20) in
  let pos = bslice_get_u32_le(b, 84) in
  let dst = cur_l == 0 ? (1310720 + pos) : cur_o in
  let s = cur_l > 0 ? buf_set_byte(b, dst + cur_l, 32) : 0 in
  let pad = cur_l > 0 ? 1 : 0 in
  let c = w21_619967_copy_bb(b, dst + cur_l + pad, off, len) in
  let nl = cur_l + pad + len in
  let u0 = bslice_put_u32_le(b, fa + 16, dst) in
  let u1 = bslice_put_u32_le(b, fa + 20, nl) in
  let u2 = bslice_put_u32_le(b, 84, (dst - 1310720) + nl + (s + c) * 0) in
  u0 + u1 + u2;

/// W21 619967 process line (b, raw_off, raw_len0, is_prim) -> int.
effect(write, exit_group, mmap)
fn w21_619967_process_line(b:int, raw_off:int, raw_len0:int, is_prim:int) -> int =
  let raw_len = (raw_len0 > 0 && buf_byte(b, raw_off + raw_len0 - 1) == 13) ? (raw_len0 - 1) : raw_len0 in
  let no_cmt = strip_comment(b, raw_off, raw_len) in
  let tl = w22_gs_semantic_lower_619967_trim_l(b, raw_off, no_cmt) in
  let co = raw_off + tl in
  let ce = trim_r(b, co, no_cmt - tl) in
  let cl = ce - co in
  let bk = bslice_get_u32_le(b, 104) in
  bk != 0 ? (
    let bidx = bslice_get_u32_le(b, 108) in
    let rbrace = w21_619967_find_char(b, co, cl, 125) in
    let r = rbrace >= 0 ? (
      let p0 = parse_block_body(b, bk, bidx, co, rbrace) in
      let u0 = bslice_put_u32_le(b, 104, 0) in
      p0 + u0
    ) : parse_block_body(b, bk, bidx, co, cl) in
    (is_prim == 1 ? buf_app_byte(b, 72, 10) : 0) + r * 0
  ) :
  let kw = match_kw_block(b, co, cl) in
  (kw != 0 && w21_619967_find_char(b, co, cl, 123) >= 0) ? (
    let lbrace = w21_619967_find_char(b, co, cl, 123) in
    let kl = kw_len(kw) in
    let ns0 = co + kl in
    let nl0 = lbrace - kl in
    let ntl = w22_gs_semantic_lower_619967_trim_l(b, ns0, nl0) in
    let ns = ns0 + ntl in
    let ne = trim_r(b, ns, nl0 - ntl) in
    let nl = ne - ns in
    let bidx = kw == 1 ? (
      let f = find_enum(b, ns, nl) in
      f >= 0 ? (is_prim == 1 ? die_s18(b, ns, nl) : f) : (bslice_put_u32_le(b, 88, bslice_get_u32_le(b, 88) + 1) * 0 + w22_gs_semantic_lower_619967_add_enum(b, ns, nl))
    ) : kw == 2 ? (
      let f = find_mach(b, ns, nl) in
      f >= 0 ? (is_prim == 1 ? die_s19(b, ns, nl) : f) : (
        let mi = bslice_get_u32_le(b, 20) in
        let io = w22_gs_semantic_lower_619967_str_intern(b, ns, nl) in
        let ma = mach_addr(mi) in
        let r0 = bslice_put_u32_le(b, ma, io) + bslice_put_u32_le(b, ma + 4, nl) + bslice_put_u32_le(b, ma + 8, 0) + bslice_put_u32_le(b, ma + 12, 0) + bslice_put_u32_le(b, ma + 16, 0) + bslice_put_u32_le(b, ma + 20, 0) in
        let r1 = bslice_put_u32_le(b, 20, mi + 1) in
        mi + (r0 + r1) * 0
      )
    ) : kw == 3 ? (
      let r0 = bslice_put_u32_le(b, 28, 1) + bslice_put_u32_le(b, 24, bslice_get_u32_le(b, 24) + 1) in
      r0 * 0
    ) : (
      let r0 = bslice_put_u32_le(b, 32, bslice_get_u32_le(b, 32) + 1) in
      r0 * 0
    ) in
    let bo = co + lbrace + 1 in
    let bl = cl - lbrace - 1 in
    let rbrace = w21_619967_find_char(b, bo, bl, 125) in
    let rb = rbrace >= 0 ? (
      parse_block_body(b, kw, bidx, bo, rbrace) * 0 + bslice_put_u32_le(b, 104, 0)
    ) : (
      parse_block_body(b, kw, bidx, bo, bl) * 0 + bslice_put_u32_le(b, 104, kw) + bslice_put_u32_le(b, 108, bidx)
    ) in
    (is_prim == 1 ? (
      let w0 = app_l0(b, 72) in
      let w1 = kw == 1 ? app_kw_enum(b, 72) : (kw == 2 ? app_kw_mach(b, 72) : (kw == 3 ? app_kw_topo(b, 72) : app_kw_law(b, 72))) in
      let w2 = buf_app_slice(b, 72, ns, nl) in
      let w3 = app_l1(b, 72) in
      w0 + w1 + w2 + w3
    ) : 0) + rb * 0
  ) :
  // Standalone or inline node(NodeName)
  (st_l29(b, co, cl) == 1 || st_l15(b, co, cl) == 1) ? (
    let lp = w21_619967_find_char(b, co, cl, 40) in
    let rp = w21_619967_find_char(b, co, cl, 41) in
    (lp >= 0 && rp > lp) ? (
      let nso = co + lp + 1 in
      let nsl = rp - lp - 1 in
      let nt = w22_gs_semantic_lower_619967_trim_l(b, nso, nsl) in
      let no = nso + nt in
      let ne = trim_r(b, no, nsl - nt) in
      let nl = ne - no in
      let io = w22_gs_semantic_lower_619967_str_intern(b, no, nl) in
      let u0 = bslice_put_u32_le(b, 96, io) in
      let u1 = bslice_put_u32_le(b, 100, nl) in
      let rest_o = co + rp + 1 in
      let rest_l = cl - rp - 1 in
      let rt = w22_gs_semantic_lower_619967_trim_l(b, rest_o, rest_l) in
      rt >= rest_l ? (
        (is_prim == 1 ? (app_l2(b, 72) + buf_app_slice(b, 72, io, nl) + app_l1(b, 72)) : 0) + (u0 + u1) * 0
      ) : (
        // Inline node(X) [effect(...)] fn foo(...)
        let fco = rest_o + rt in
        let fcl = rest_l - rt in
        let fn_start = (st_l30(b, fco, fcl) == 1) ? (
          let erp = w21_619967_find_char(b, fco, fcl, 41) in
          let ao = fco + erp + 1 in
          let al = fcl - erp - 1 in
          ao + w21_619967_skip_ws(b, ao, al)
        ) : fco in
        let fn_len = (fco + fcl) - fn_start in
        let ufn = st_l31(b, fn_start, fn_len) == 1 ? (
          let no0 = fn_start + 3 + w21_619967_skip_ws(b, fn_start + 3, fn_len - 3) in
          let nl0 = ident_end(b, no0, (fn_start + fn_len) - no0) in
          let fi = bslice_get_u32_le(b, 60) in
          let fio = w22_gs_semantic_lower_619967_str_intern(b, no0, nl0) in
          let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
          let r0 = bslice_put_u32_le(b, fa, fio) + bslice_put_u32_le(b, fa + 4, nl0) + bslice_put_u32_le(b, fa + 8, io) + bslice_put_u32_le(b, fa + 12, nl) + bslice_put_u32_le(b, fa + 16, 0) + bslice_put_u32_le(b, fa + 20, 0) in
          let r1 = bslice_put_u32_le(b, 60, fi + 1) + bslice_put_u32_le(b, 92, fi) + bslice_put_u32_le(b, 96, 0) + bslice_put_u32_le(b, 100, 0) in
          let r2 = append_fn_body(b, fi, fco, fcl) in
          r0 + r1 + r2
        ) : 0 in
        (is_prim == 1 ? emit_src_line(b, fco, (raw_off + raw_len) - fco) : 0) + (u0 + u1 + ufn) * 0
      )
    ) : (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0)
  ) :
  // Track [effect(...)] fn declarations & bodies
  let fn_off = st_l30(b, co, cl) == 1 ? (
    let erp = w21_619967_find_char(b, co, cl, 41) in
    erp >= 0 ? (let ao = co + erp + 1 in ao + w21_619967_skip_ws(b, ao, cl - erp - 1)) : co
  ) : co in
  let fn_l = (co + cl) - fn_off in
  (st_l31(b, fn_off, fn_l) == 1 || st_l32(b, fn_off, fn_l) == 1) ? (
    let no0 = fn_off + 3 + w21_619967_skip_ws(b, fn_off + 3, fn_l - 3) in
    let nl0 = ident_end(b, no0, (fn_off + fn_l) - no0) in
    let fi = bslice_get_u32_le(b, 60) in
    let fio = w22_gs_semantic_lower_619967_str_intern(b, no0, nl0) in
    let fa = w22_gs_semantic_lower_619967_fn_addr(fi) in
    let pno = bslice_get_u32_le(b, 96) in
    let pnl = bslice_get_u32_le(b, 100) in
    let r0 = bslice_put_u32_le(b, fa, fio) + bslice_put_u32_le(b, fa + 4, nl0) + bslice_put_u32_le(b, fa + 8, pno) + bslice_put_u32_le(b, fa + 12, pnl) + bslice_put_u32_le(b, fa + 16, 0) + bslice_put_u32_le(b, fa + 20, 0) in
    let r1 = bslice_put_u32_le(b, 60, fi + 1) + bslice_put_u32_le(b, 92, fi) + bslice_put_u32_le(b, 96, 0) + bslice_put_u32_le(b, 100, 0) in
    let r2 = append_fn_body(b, fi, co, cl) in
    (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0) + (r0 + r1 + r2) * 0
  ) : (
    let cur_fi = bslice_get_u32_le(b, 92) in
    let r = (cur_fi != 65535 && cl > 0) ? append_fn_body(b, cur_fi, co, cl) : 0 in
    (is_prim == 1 ? emit_src_line(b, raw_off, raw_len) : 0) + r * 0
  );

/// W22 gs semantic lower 619967 parse file lines step (pos, i, b) -> int.
effect(write, exit_group, mmap)
fn w22_gs_semantic_lower_619967_parse_file_lines_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 192) in
  let flen = bslice_get_u32_le(b, 124) in
  let isp = bslice_get_u32_le(b, 212) in
  i == flen ? (
    (i > pos ? w21_619967_process_line(b, base + pos, i - pos, isp) : 0) * 0 + flen
  ) :
  buf_byte(b, base + i) == 10 ? (
    let r = w21_619967_process_line(b, base + pos, i - pos, isp) in
    i + 1 + r * 0
  ) : pos;

/// W21 619967 parse file (b, path_ptr, is_prim) -> int.
effect(openat, read, write, close, exit_group, mmap)
fn w21_619967_parse_file(b:int, path_ptr:int, is_prim:int) -> int =
  let fd = sys_openat(-100, path_ptr, 655360, 0) in
  fd < 0 ? (
    let w0 = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: missing input file\n", 38) in
    sys_exit(1 + w0 * 0)
  ) :
  let n = sys_read(fd, b + 3407872, 2097150) in
  let cl = sys_close(fd) in
  let u0 = bslice_put_u32_le(b, 192, 3407872) in
  let u1 = bslice_put_u32_le(b, 124, n + cl * 0) in
  let u2 = bslice_put_u32_le(b, 212, is_prim) in
  let u3 = bslice_put_u32_le(b, 104, 0) in
  let u4 = bslice_put_u32_le(b, 92, 65535) in
  let u5 = buf_set_u64(b, 96, 0) in
  let r = iterate(w22_gs_semantic_lower_619967_parse_file_lines_step, n + 1 + (u0 + u1 + u2 + u3 + u4 + u5) * 0, 0, b) in
  r * 0;

// --- Pass 1: expand Machine can-transition calls ---
/// Find matching paren step (depth, i, b) -> int.
fn find_matching_paren_step(depth:int, i:int, b:int) -> int =
  depth <= 0 ? depth :
  let s = bslice_get_u32_le(b, 172) in
  let c = buf_byte(b, s + i) in
  c == 40 ? (depth + 1) :
  c == 41 ? (depth == 1 ? (0 - i) : (depth - 1)) :
  (c == 44 && depth == 1 && bslice_get_u32_le(b, 168) == 0) ? (bslice_put_u32_le(b, 168, i) * 0 + depth) : depth;

/// Emit mtrans cond step (acc, ti, b) -> int.
fn emit_mtrans_cond_step(acc:int, ti:int, b:int) -> int =
  let mi = bslice_get_u32_le(b, 156) in
  let ta = mtrans_addr(ti) in
  bslice_get_u32_le(b, ta) != mi ? acc :
  let a1o = bslice_get_u32_le(b, 216) in let a1l = bslice_get_u32_le(b, 220) in
  let a2o = bslice_get_u32_le(b, 224) in let a2l = bslice_get_u32_le(b, 228) in
  let fs = find_mstate(b, mi, bslice_get_u32_le(b, ta + 4), bslice_get_u32_le(b, ta + 8)) in
  let ts = find_mstate(b, mi, bslice_get_u32_le(b, ta + 12), bslice_get_u32_le(b, ta + 16)) in
  let fid = bslice_get_u32_le(b, mstate_addr(fs) + 12) in
  let tid = bslice_get_u32_le(b, mstate_addr(ts) + 12) in
  let sep = acc > 0 ? app_l3(b, 68) : 0 in
  let w0 = app_l4(b, 68) + buf_app_slice(b, 68, a1o, a1l) + app_l5(b, 68) + buf_app_int(b, 68, fid) in
  let w1 = app_l6(b, 68) + buf_app_slice(b, 68, a2o, a2l) + app_l5(b, 68) + buf_app_int(b, 68, tid) + buf_app_byte(b, 68, 41) in
  acc + 1 + (sep + w0 + w1) * 0;

// Expand from src_off/src_len (at 204/208) into work_buf_a (7602176, cursor @ 68)
/// Expand mcalls step (pos, k, b) -> int.
effect(write, exit_group, mmap)
fn expand_mcalls_step(pos:int, k:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let slen = bslice_get_u32_le(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  bslice_is_alpha_us(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (ap + 16 <= slen && eq_l5(b, base + ap, 16) == 1) ? (
    let wp = ap + 16 + w21_619967_skip_ws(b, base + ap + 16, slen - ap - 16) in
    (wp < slen && buf_byte(b, base + wp) == 40) ? (
      let mi = find_mach(b, base + pos, elen) in
      mi < 0 ? die_s20(b, base + pos, elen) :
      let args_s = base + wp + 1 in
      let args_max = slen - wp - 1 in
      let u0 = bslice_put_u32_le(b, 172, args_s) in
      let u1 = bslice_put_u32_le(b, 168, 0) in
      let rp_raw = iterate(find_matching_paren_step, args_max + (u0 + u1) * 0, 1, b) in
      rp_raw > 0 ? die_s21(b, base + pos, elen) :
      let rp = 0 - rp_raw in
      let cm = bslice_get_u32_le(b, 168) in
      cm == 0 ? die_s21(b, base + pos, elen) :
      let a1t = w22_gs_semantic_lower_619967_trim_l(b, args_s, cm) in
      let a1o = args_s + a1t in let a1e = trim_r(b, a1o, cm - a1t) in let a1l = a1e - a1o in
      let a2b = args_s + cm + 1 in let a2m = rp - cm - 1 in
      let a2t = w22_gs_semantic_lower_619967_trim_l(b, a2b, a2m) in
      let a2o = a2b + a2t in let a2e = trim_r(b, a2o, a2m - a2t) in let a2l = a2e - a2o in
      let s0 = bslice_put_u32_le(b, 156, mi) + bslice_put_u32_le(b, 216, a1o) + bslice_put_u32_le(b, 220, a1l) + bslice_put_u32_le(b, 224, a2o) + bslice_put_u32_le(b, 228, a2l) in
      let o0 = app_l4(b, 68) in
      let cnt = iterate(emit_mtrans_cond_step, bslice_get_u32_le(b, 44) + (s0 + o0) * 0, 0, b) in
      let o1 = cnt == 0 ? (bslice_put_u32_le(b, 68, bslice_get_u32_le(b, 68) - 2) * 0 + buf_app_byte(b, 68, 48)) : app_l7(b, 68) in
      wp + 1 + rp + 1 + o1 * 0
    ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap)
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- Pass 2: expand Enum::Variant (ignoring record/view :: projections) ---
/// Expand enums step (pos, k, b) -> int.
effect(write, exit_group, mmap)
fn expand_enums_step(pos:int, k:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let slen = bslice_get_u32_le(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  bslice_is_alpha_us(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (ap + 2 < slen && buf_byte(b, base + ap) == 58 && buf_byte(b, base + ap + 1) == 58 && bslice_is_alpha_us(buf_byte(b, base + ap + 2)) == 1) ? (
    let vlen = ident_end(b, base + ap + 2, slen - ap - 2) in
    let ei = find_enum(b, base + pos, elen) in
    ei >= 0 ? (
      let vi = find_evar(b, ei, base + ap + 2, vlen) in
      vi < 0 ? die_s22(b, base + ap + 2, vlen) :
      let val = w22_gs_semantic_lower_619967_rd_i32(b, evar_addr(vi) + 12) in
      buf_app_int(b, 68, val) * 0 + (ap + 2 + vlen)
    ) : (
      buf_app_slice(b, 68, base + pos, elen + 2 + vlen) * 0 + (ap + 2 + vlen)
    )
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- Pass 2 (before enums): expand match-expr blocks ---
/// Find match close brace step (depth, i, b) -> int.
fn find_match_close_brace_step(depth:int, i:int, b:int) -> int =
  depth <= 0 ? depth :
  let s = bslice_get_u32_le(b, 172) in
  let c = buf_byte(b, s + i) in
  c == 123 ? (depth + 1) :
  c == 125 ? (depth == 1 ? (0 - i) : (depth - 1)) : depth;

/// Split match arms step (pos, i, b) -> int.
fn split_match_arms_step(pos:int, i:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let blen = bslice_get_u32_le(b, 208) in
  let depth = bslice_get_u32_le(b, 168) in
  i == blen ? (
    let ao = base + pos in let al = i - pos in
    let tl = w22_gs_semantic_lower_619967_trim_l(b, ao, al) in
    let s = ao + tl in let e = trim_r(b, s, al - tl) in let l = e - s in
    l > 0 ? (
      let n = bslice_get_u32_le(b, 240) in
      let r = bslice_put_u32_le(b, 191744 + n * 8, s) + bslice_put_u32_le(b, 191744 + n * 8 + 4, l) + bslice_put_u32_le(b, 240, n + 1) in
      blen + r * 0
    ) : blen
  ) :
  let c = buf_byte(b, base + i) in
  (c == 40 || c == 123) ? (bslice_put_u32_le(b, 168, depth + 1) * 0 + pos) :
  (c == 41 || c == 125) ? (bslice_put_u32_le(b, 168, depth - 1) * 0 + pos) :
  (c == 44 && depth == 0) ? (
    let ao = base + pos in let al = i - pos in
    let tl = w22_gs_semantic_lower_619967_trim_l(b, ao, al) in
    let s = ao + tl in let e = trim_r(b, s, al - tl) in let l = e - s in
    let r = l > 0 ? (
      let n = bslice_get_u32_le(b, 240) in
      bslice_put_u32_le(b, 191744 + n * 8, s) + bslice_put_u32_le(b, 191744 + n * 8 + 4, l) + bslice_put_u32_le(b, 240, n + 1)
    ) : 0 in
    i + 1 + r * 0
  ) : pos;

/// Clear seen step (acc, i, b) -> int.
fn clear_seen_step(acc:int, i:int, b:int) -> int = acc + buf_set_byte(b, 190464 + i, 0);

/// Check enum seen step (acc, vi, b) -> int.
effect(write, exit_group, mmap)
fn check_enum_seen_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  bslice_get_u32_le(b, a) != bslice_get_u32_le(b, 224) ? acc :
  buf_byte(b, 190464 + acc) == 0 ? die_s23(b, bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, a + 8)) : (acc + 1);

/// Process match arm step (acc, k, b) -> int.
effect(write, exit_group, mmap)
fn process_match_arm_step(acc:int, k:int, b:int) -> int =
  let ao = bslice_get_u32_le(b, 191744 + k * 8) in
  let al = bslice_get_u32_le(b, 191744 + k * 8 + 4) in
  let ar = find_two(b, ao, al, 61, 62) in
  ar < 0 ? die_s24(b, ao, al) :
  let ptl = w22_gs_semantic_lower_619967_trim_l(b, ao, ar) in
  let po = ao + ptl in let pe = trim_r(b, po, ar - ptl) in let pl = pe - po in
  let eb = ao + ar + 2 in let em = al - ar - 2 in
  let etl = w22_gs_semantic_lower_619967_trim_l(b, eb, em) in
  let eo = eb + etl in let ee = trim_r(b, eo, em - etl) in let el = ee - eo in
  (pl == 1 && buf_byte(b, po) == 95) ? (
    bslice_get_u32_le(b, 228) == 1 ? die_s25(b, po, 0) :
    let r = bslice_put_u32_le(b, 228, 1) + bslice_put_u32_le(b, 232, eo) + bslice_put_u32_le(b, 236, el) in
    acc + r * 0
  ) :
  let cc = find_two(b, po, pl, 58, 58) in
  cc > 0 ? (
    let ei = find_enum(b, po, cc) in
    ei < 0 ? die_s26(b, po, cc) :
    let vo = po + cc + 2 in let vl = pl - cc - 2 in
    let vi = find_evar(b, ei, vo, vl) in
    vi < 0 ? die_s27(b, po, pl) :
    let cur_ei = bslice_get_u32_le(b, 224) in
    let u0 = cur_ei == 65535 ? bslice_put_u32_le(b, 224, ei) : (cur_ei != ei ? die_s28(b, po, pl) : 0) in
    let val = w22_gs_semantic_lower_619967_rd_i32(b, evar_addr(vi) + 12) in
    let voff = buf_app_byte(b, 68, 0) in
    // Store integer string in str_pool via str_intern trick
    let r0 = bslice_put_u32_le(b, 68, voff - 1) in
    let vstart = 262144 + bslice_get_u32_le(b, 64) in
    let dummy = w21_619967_wr_u64(b, 1048, val < 0 ? (0 - val) : val) in
    let nd = val == 0 ? 1 : iterate(i64_digits_step, 24 + dummy * 0, 0, b) in
    let ns0 = val < 0 ? buf_set_byte(b, vstart, 45) : 0 in
    let neg_l = val < 0 ? 1 : 0 in
    let cpy = val == 0 ? buf_set_byte(b, vstart, 48) : w21_619967_copy_bb(b, vstart + neg_l, 1024 + (24 - nd), nd) in
    let vlen = neg_l + nd in
    let u1 = bslice_put_u32_le(b, 64, bslice_get_u32_le(b, 64) + vlen + 1 + (u0 + r0 + ns0 + cpy) * 0) in
    let r1 = bslice_put_u32_le(b, 188416 + acc * 8, vstart) + bslice_put_u32_le(b, 188416 + acc * 8 + 4, vlen) in
    let r2 = bslice_put_u32_le(b, 189440 + acc * 8, eo) + bslice_put_u32_le(b, 189440 + acc * 8 + 4, el) in
    // Mark variant ordinal seen in enum
    let r3 = buf_set_byte(b, 190464 + (vi % 256), 1) in
    acc + 1 + (u1 + r1 + r2 + r3) * 0
  ) :
  w22_gs_semantic_lower_619967_is_int_lit(b, po, pl) == 1 ? (
    let r1 = bslice_put_u32_le(b, 188416 + acc * 8, po) + bslice_put_u32_le(b, 188416 + acc * 8 + 4, pl) in
    let r2 = bslice_put_u32_le(b, 189440 + acc * 8, eo) + bslice_put_u32_le(b, 189440 + acc * 8 + 4, el) in
    acc + 1 + (r1 + r2) * 0
  ) : die_s29(b, po, pl);

/// Emit match open step (acc, k, b) -> int.
fn emit_match_open_step(acc:int, k:int, b:int) -> int =
  let has_w = bslice_get_u32_le(b, 228) in
  let acnt = bslice_get_u32_le(b, 240) in
  (has_w == 0 && k == acnt - 1) ? acc :
  let mv = bslice_get_u32_le(b, 252) in
  let po = bslice_get_u32_le(b, 188416 + k * 8) in let pl = bslice_get_u32_le(b, 188416 + k * 8 + 4) in
  let eo = bslice_get_u32_le(b, 189440 + k * 8) in let el = bslice_get_u32_le(b, 189440 + k * 8 + 4) in
  let w = app_l8(b, 68) + buf_app_int(b, 68, mv) + app_l9(b, 68) +
          buf_app_slice(b, 68, po, pl) + app_l10(b, 68) + buf_app_slice(b, 68, eo, el) + app_l11(b, 68) in
  acc + 1 + w * 0;

/// Emit match close step (acc, k, b) -> int.
fn emit_match_close_step(acc:int, k:int, b:int) -> int =
  acc + buf_app_byte(b, 68, 41);

/// Mark enum var seen step (acc, vi, b) -> int.
fn mark_enum_var_seen_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  bslice_get_u32_le(b, a) != bslice_get_u32_le(b, 224) ? acc :
  acc + 1;

/// Check match exhaust step (acc, vi, b) -> int.
effect(write, exit_group, mmap)
fn check_match_exhaust_step(acc:int, vi:int, b:int) -> int =
  let a = evar_addr(vi) in
  bslice_get_u32_le(b, a) != bslice_get_u32_le(b, 224) ? acc :
  buf_byte(b, 190464 + (vi % 256)) == 0 ? die_s30(b, bslice_get_u32_le(b, a + 4), bslice_get_u32_le(b, a + 8)) : acc;

/// Expand matches step (pos, k, b) -> int.
effect(write, exit_group, mmap)
fn expand_matches_step(pos:int, k:int, b:int) -> int =
  let base = bslice_get_u32_le(b, 204) in
  let slen = bslice_get_u32_le(b, 208) in
  pos >= slen ? slen :
  let c = buf_byte(b, base + pos) in
  bslice_is_alpha_us(c) == 0 ? (buf_app_byte(b, 68, c) * 0 + pos + 1) :
  let elen = ident_end(b, base + pos, slen - pos) in
  let ap = pos + elen in
  (elen == 5 && eq_l6(b, base + pos, 5) == 1) ? (
    let ws = w21_619967_skip_ws(b, base + ap, slen - ap) in
    let lp = ap + ws in
    (lp < slen && buf_byte(b, base + lp) == 40) ? (
      let u0 = bslice_put_u32_le(b, 172, base + lp + 1) + bslice_put_u32_le(b, 168, 1) in
      let rp_raw = iterate(find_matching_paren_step, (slen - lp - 1) + u0 * 0, 1, b) in
      rp_raw > 0 ? die_s31(b, base + pos, 0) :
      let rp = 0 - rp_raw in
      let scrs = base + lp + 1 in
      let st0 = w22_gs_semantic_lower_619967_trim_l(b, scrs, rp) in
      let scro = scrs + st0 in let scre = trim_r(b, scro, rp - st0) in let scrl = scre - scro in
      let after = lp + 1 + rp + 1 in
      let bp = after + w21_619967_skip_ws(b, base + after, slen - after) in
      (bp >= slen || buf_byte(b, base + bp) != 123) ? die_s32(b, base + pos, 0) :
      let u1 = bslice_put_u32_le(b, 172, base + bp + 1) in
      let cb_raw = iterate(find_match_close_brace_step, (slen - bp - 1) + u1 * 0, 1, b) in
      cb_raw > 0 ? die_s33(b, base + pos, 0) :
      let cb = 0 - cb_raw in
      let body_s = base + bp + 1 in
      // Save outer 204/208
      let saved_b = base in let saved_l = slen in
      let u2 = bslice_put_u32_le(b, 204, body_s) + bslice_put_u32_le(b, 208, cb) + bslice_put_u32_le(b, 168, 0) + bslice_put_u32_le(b, 240, 0) in
      let sp = iterate(split_match_arms_step, cb + 1 + u2 * 0, 0, b) in
      let narm = bslice_get_u32_le(b, 240) in
      narm < 1 ? die_s34(b, base + pos, 0) :
      let u3 = iterate(clear_seen_step, 256 + sp * 0, 0, b) + bslice_put_u32_le(b, 224, 65535) + bslice_put_u32_le(b, 228, 0) in
      let acnt = iterate(process_match_arm_step, narm + u3 * 0, 0, b) in
      let mei = bslice_get_u32_le(b, 224) in
      let has_w = bslice_get_u32_le(b, 228) in
      let ex = (mei != 65535 && has_w == 0) ? iterate(check_match_exhaust_step, bslice_get_u32_le(b, 36), 0, b) :
               (mei == 65535 && has_w == 0) ? die_s35(b, scro, scrl) : 0 in
      let mid = bslice_get_u32_le(b, 80) + 1 in
      let u4 = bslice_put_u32_le(b, 80, mid) + bslice_put_u32_le(b, 252, mid) + bslice_put_u32_le(b, 240, acnt) + ex * 0 in
      let o0 = app_l12(b, 68) + buf_app_int(b, 68, mid) + app_l13(b, 68) + buf_app_slice(b, 68, scro, scrl) + app_l14(b, 68) in
      let opens = iterate(emit_match_open_step, acnt + (u4 + o0) * 0, 0, b) in
      let def_w = has_w == 1 ? (buf_app_byte(b, 68, 40) + buf_app_slice(b, 68, bslice_get_u32_le(b, 232), bslice_get_u32_le(b, 236)) + buf_app_byte(b, 68, 41)) :
                               (buf_app_byte(b, 68, 40) + buf_app_slice(b, 68, bslice_get_u32_le(b, 189440 + (acnt - 1) * 8), bslice_get_u32_le(b, 189440 + (acnt - 1) * 8 + 4)) + buf_app_byte(b, 68, 41)) in
      let closes = iterate(emit_match_close_step, opens + 1 + def_w * 0, 0, b) in
      let u5 = bslice_put_u32_le(b, 204, saved_b) + bslice_put_u32_le(b, 208, saved_l) in
      bp + 1 + cb + 1 + (closes + u5) * 0
    ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap)
  ) : (buf_app_slice(b, 68, base + pos, elen) * 0 + ap);

// --- CLI schema parser ---
/// W22 gs semantic lower 619967 parse schemas step (acc, i, b) -> int.
effect(openat, read, write, close, exit_group, mmap)
fn w22_gs_semantic_lower_619967_parse_schemas_step(acc:int, i:int, b:int) -> int =
  let ptr = cli_argv_ptr(3 + i) in
  acc + w21_619967_parse_file(b, ptr, 0);

// --- Init & Output helpers ---
/// Initialize arena (b, mode) -> int.
fn init_arena(b:int, mode:int) -> int =
  let u1 = bslice_put_u32_le(b, 0, mode) + bslice_put_u32_le(b, 72, 5505024) + bslice_put_u32_le(b, 64, 0) + bslice_put_u32_le(b, 84, 0) + bslice_put_u32_le(b, 80, 0) in
  let u2 = bslice_put_u32_le(b, 16, 0) + bslice_put_u32_le(b, 20, 0) + bslice_put_u32_le(b, 24, 0) + bslice_put_u32_le(b, 28, 0) + bslice_put_u32_le(b, 32, 0) in
  let u3 = bslice_put_u32_le(b, 36, 0) + bslice_put_u32_le(b, 40, 0) + bslice_put_u32_le(b, 44, 0) + bslice_put_u32_le(b, 48, 0) + bslice_put_u32_le(b, 52, 0) in
  let u4 = bslice_put_u32_le(b, 56, 0) + bslice_put_u32_le(b, 60, 0) + bslice_put_u32_le(b, 76, 0) + bslice_put_u32_le(b, 88, 0) in
  u1 + u2 + u3 + u4;

/// W21 619967 emit result (b, mode, in_ptr, in_len, len3) -> int.
effect(write, mmap)
fn w21_619967_emit_result(b:int, mode:int, in_ptr:int, in_len:int, len3:int) -> int =
  mode == 1 ? (
    let o0 = sys_write(1, "GS_SEMANTIC_CHECK=PASS enums=", 29) + wr_int(1, b, bslice_get_u32_le(b, 88)) in
    let o1 = sys_write(1, " machines=", 10) + wr_int(1, b, bslice_get_u32_le(b, 20)) in
    let o2 = sys_write(1, " topologies=", 12) + wr_int(1, b, bslice_get_u32_le(b, 24)) in
    let o3 = sys_write(1, " laws=", 6) + wr_int(1, b, bslice_get_u32_le(b, 32)) in
    let o4 = sys_write(1, " file=", 6) + sys_write(1, in_ptr, in_len) + sys_write(1, "\n", 1) in
    o0 + o1 + o2 + o3 + o4
  ) :
  mode == 2 ? (
    let o0 = sys_write(1, "GS_TOPOLOGY_CHECK=PASS topologies=", 34) + wr_int(1, b, bslice_get_u32_le(b, 24)) in
    let o1 = sys_write(1, " file=", 6) + sys_write(1, in_ptr, in_len) + sys_write(1, "\n", 1) in
    o0 + o1
  ) : w22_gs_semantic_lower_619967_wr_slice(1, b, 7602176, len3);

/// Run passes (b, src_len) -> int.
effect(write, exit_group, mmap)
fn run_passes(b:int, src_len:int) -> int =
  let p1u = bslice_put_u32_le(b, 204, 5505024) + bslice_put_u32_le(b, 208, src_len) + bslice_put_u32_le(b, 68, 7602176) in
  let p1r = iterate(expand_mcalls_step, src_len + 1 + p1u * 0, 0, b) in
  let len1 = bslice_get_u32_le(b, 68) - 7602176 in
  let p2u = bslice_put_u32_le(b, 204, 7602176) + bslice_put_u32_le(b, 208, len1) + bslice_put_u32_le(b, 68, 10747904) + p1r * 0 in
  let p2r = iterate(expand_matches_step, len1 + 1 + p2u * 0, 0, b) in
  let len2 = bslice_get_u32_le(b, 68) - 10747904 in
  let p3u = bslice_put_u32_le(b, 204, 10747904) + bslice_put_u32_le(b, 208, len2) + bslice_put_u32_le(b, 68, 7602176) + p2r * 0 in
  let p3r = iterate(expand_enums_step, len2 + 1 + p3u * 0, 0, b) in
  (bslice_get_u32_le(b, 68) - 7602176) + p3r * 0;

/// Run sem (b, argc, mode, in_ptr, in_len) -> int.
effect(openat, read, write, close, exit_group, mmap)
fn run_sem(b:int, argc:int, mode:int, in_ptr:int, in_len:int) -> int =
  let ini = init_arena(b, mode) in
  let nsch = argc > 3 ? (argc - 3) : 0 in
  let ps = iterate(w22_gs_semantic_lower_619967_parse_schemas_step, nsch + ini * 0, 0, b) in
  let pp = w21_619967_parse_file(b, in_ptr, 1) in
  let vm = verify_machines(b + (ps + pp) * 0) in
  let vt = verify_topology(b + vm * 0) in
  let src_len = bslice_get_u32_le(b, 72) - 5505024 in
  let len3 = run_passes(b + vt * 0, src_len) in
  let out = w21_619967_emit_result(b, mode, in_ptr, in_len, len3) in
  sys_exit(out * 0);

// --- Main ---
/// Entry point for gs_semantic_lower.
effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let argc = cli_argc() + x * 0 in
  argc < 3 ? (
    let e = sys_write(gs_semantic_lower_stderr_fd(), "GS_SEMANTIC_ERROR: usage\n", 25) in
    sys_exit(2 + e * 0)
  ) :
  let b = sys_mmap_rw(16777216) in
  let mptr = cli_argv_ptr(1) in
  let mlen = bslice_cstr_len(mptr, 64) in
  let mc0 = buf_byte(mptr, 0) in
  let mode = (mlen == 5 && mc0 == 99) ? 1 : ((mlen > 5 && mc0 == 99) ? 2 : 0) in
  let in_ptr = cli_argv_ptr(2) in
  let in_len = bslice_cstr_len(in_ptr, 4096) in
  run_sem(b, argc, mode, in_ptr, in_len);
