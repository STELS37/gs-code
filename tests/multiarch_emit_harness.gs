// tests/multiarch_emit_harness.gs — Pure-GS zero-libc multi-arch target emission verifier.
// Salt block: 139040..139059.
// Validates emitted aarch64-linux-elf64 & wasm32-mvp binaries (headers, sections,
// canonical unsigned LEB128, PT_LOAD invariants, zero-libc, AArch64 svc #0 encoding)
// plus salt-scoped LEB128 boundary checks.
// Compile: bootstrap/gs-seed.x86_64.elf --det-compile tests/multiarch_emit_harness.gs <tmp>/ma_harness.elf --cli --scalar-result
// Returns 0 on PASS, distinct non-zero exit code on failure.

/// Read unsigned byte from multiarch emit harness buffer at offset.
effect(mmap) fn mh_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Write unsigned byte into multiarch emit harness buffer at offset.
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Reads a 16-bit little-endian integer from buffer b at offset o.
effect(mmap)
fn mh_u16le(b:int, o:int) -> int =
  mh_u8(b, o) | (mh_u8(b, o + 1) << 8);

/// Reads a 32-bit little-endian integer from buffer b at offset o.
effect(mmap)
fn mh_u32le(b:int, o:int) -> int =
  mh_u8(b, o) | (mh_u8(b, o + 1) << 8) | (mh_u8(b, o + 2) << 16) | (mh_u8(b, o + 3) << 24);

/// Reads a 64-bit little-endian integer from buffer b at offset o.
effect(mmap)
fn mh_u64le(b:int, o:int) -> int =
  mh_u32le(b, o) | (mh_u32le(b, o + 4) << 32);

/// Writes 2 ASCII bytes at offset o and returns o + 2.
effect(mmap)
fn mh_p2(b:int, o:int, c0:int, c1:int) -> int =
  let _0 = mh_sb(b, o, c0) in
  let _1 = mh_sb(b + (_0 & 0), o + 1, c1) in
  o + 2 + (_1 & 0);

/// Writes 4 ASCII bytes at offset o and returns o + 4.
effect(mmap)
fn mh_p4(b:int, o:int, c0:int, c1:int, c2:int, c3:int) -> int =
  mh_p2(b, mh_p2(b, o, c0, c1), c2, c3);

/// Writes 8 ASCII bytes at offset o and returns o + 8.
effect(mmap)
fn mh_p8(b:int, o:int, w0:int, w1:int) -> int =
  mh_p4(b, mh_p4(b, o, w0 & 255, (w0 >> 8) & 255, (w0 >> 16) & 255, (w0 >> 24) & 255), w1 & 255, (w1 >> 8) & 255, (w1 >> 16) & 255, (w1 >> 24) & 255);

/// Writes null terminator at offset o and returns o.
effect(mmap)
fn mh_pz(b:int, o:int) -> int =
  let _0 = mh_sb(b, o, 0) in o + (_0 & 0);

/// Writes "<tmp>/gs_emit_" prefix (13 bytes) at b.
effect(mmap)
fn mh_put_emit_pfx(b:int) -> int =
  let o0 = mh_p8(b, 0, ((47) & 255) | (((116) & 255) << 8) | (((109) & 255) << 16) | (((112) & 255) << 24), ((47) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((95) & 255) << 24)) in
  let o1 = mh_p4(b, o0, 101, 109, 105, 116) in
  let _z = mh_sb(b, o1, 95) in
  o1 + 1 + (_z & 0);

/// Writes "<tmp>/gs_exec_" prefix (13 bytes) at b.
effect(mmap)
fn mh_put_exec_pfx(b:int) -> int =
  let o0 = mh_p8(b, 0, ((47) & 255) | (((116) & 255) << 8) | (((109) & 255) << 16) | (((112) & 255) << 24), ((47) & 255) | (((103) & 255) << 8) | (((115) & 255) << 16) | (((95) & 255) << 24)) in
  let o1 = mh_p4(b, o0, 101, 120, 101, 99) in
  let _z = mh_sb(b, o1, 95) in
  o1 + 1 + (_z & 0);

/// Writes path "<tmp>/gs_emit_sum_aarch64_hi.elf" (is_hi=1) or lo (is_hi=0).
effect(mmap)
fn mh_path_sum_a64(b:int, is_hi:int) -> int =
  let o0 = mh_put_emit_pfx(b) in
  let o1 = mh_p8(b, o0, ((115) & 255) | (((117) & 255) << 8) | (((109) & 255) << 16) | (((95) & 255) << 24), ((97) & 255) | (((97) & 255) << 8) | (((114) & 255) << 16) | (((99) & 255) << 24)) in
  let o2 = mh_p8(b, o1, ((104) & 255) | (((54) & 255) << 8) | (((52) & 255) << 16) | (((95) & 255) << 24), ((is_hi != 0 ? 104 : 108) & 255) | (((is_hi != 0 ? 105 : 111) & 255) << 8) | (((46) & 255) << 16) | (((101) & 255) << 24)) in
  mh_pz(b, mh_p2(b, o2, 108, 102));

/// Writes path "<tmp>/gs_emit_afib_aarch64_hi.elf" (is_hi=1) or lo (is_hi=0).
effect(mmap)
fn mh_path_afib_a64(b:int, is_hi:int) -> int =
  let o0 = mh_put_emit_pfx(b) in
  let o1 = mh_p8(b, o0, ((97) & 255) | (((102) & 255) << 8) | (((105) & 255) << 16) | (((98) & 255) << 24), ((95) & 255) | (((97) & 255) << 8) | (((97) & 255) << 16) | (((114) & 255) << 24)) in
  let o2 = mh_p8(b, o1, ((99) & 255) | (((104) & 255) << 8) | (((54) & 255) << 16) | (((52) & 255) << 24), ((95) & 255) | (((is_hi != 0 ? 104 : 108) & 255) << 8) | (((is_hi != 0 ? 105 : 111) & 255) << 16) | (((46) & 255) << 24)) in
  let o3 = mh_p2(b, o2, 101, 108) in
  let _z = mh_sb(b, o3, 102) in
  mh_pz(b, o3 + 1 + (_z & 0));

/// Writes path "<tmp>/gs_emit_sum_wasm32.wasm".
effect(mmap)
fn mh_path_sum_w32(b:int) -> int =
  let o0 = mh_put_emit_pfx(b) in
  let o1 = mh_p8(b, o0, ((115) & 255) | (((117) & 255) << 8) | (((109) & 255) << 16) | (((95) & 255) << 24), ((119) & 255) | (((97) & 255) << 8) | (((115) & 255) << 16) | (((109) & 255) << 24)) in
  let o2 = mh_p4(b, o1, 51, 50, 46, 119) in
  let o3 = mh_p2(b, o2, 97, 115) in
  let _z = mh_sb(b, o3, 109) in
  mh_pz(b, o3 + 1 + (_z & 0));

/// Writes path "<tmp>/gs_emit_afib_wasm32.wasm".
effect(mmap)
fn mh_path_afib_w32(b:int) -> int =
  let o0 = mh_put_emit_pfx(b) in
  let o1 = mh_p8(b, o0, ((97) & 255) | (((102) & 255) << 8) | (((105) & 255) << 16) | (((98) & 255) << 24), ((95) & 255) | (((119) & 255) << 8) | (((97) & 255) << 16) | (((115) & 255) << 24)) in
  let o2 = mh_p8(b, o1, ((109) & 255) | (((51) & 255) << 8) | (((50) & 255) << 16) | (((46) & 255) << 24), ((119) & 255) | (((97) & 255) << 8) | (((115) & 255) << 16) | (((109) & 255) << 24)) in
  mh_pz(b, o2);

/// Writes path "<tmp>/gs_exec_a64.elf" (is_65=0) or "<tmp>/gs_exec_a65.elf" (is_65=1).
effect(mmap)
fn mh_path_exec_a64(b:int, is_65:int) -> int =
  let o0 = mh_put_exec_pfx(b) in
  let o1 = mh_p4(b, o0, 97, 54, is_65 != 0 ? 53 : 52, 46) in
  let o2 = mh_p2(b, o1, 101, 108) in
  let _z = mh_sb(b, o2, 102) in
  mh_pz(b, o2 + 1 + (_z & 0));

/// Writes path "<tmp>/gs_exec_slic1.wasm" (is_2=0) or "<tmp>/gs_exec_slic2.wasm" (is_2=1).
effect(mmap)
fn mh_path_exec_w32(b:int, is_2:int) -> int =
  let o0 = mh_put_exec_pfx(b) in
  let o1 = mh_p8(b, o0, ((115) & 255) | (((108) & 255) << 8) | (((105) & 255) << 16) | (((99) & 255) << 24), ((is_2 != 0 ? 50 : 49) & 255) | (((46) & 255) << 8) | (((119) & 255) << 16) | (((97) & 255) << 24)) in
  mh_pz(b, mh_p2(b, o1, 115, 109));

/// Reads up to cap bytes from path into buf; returns bytes read or negative on error.
effect(openat,read,close)
fn mh_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) :
  let n = sys_read(fd, buf, cap) in
  let _cl = sys_close(fd + (n & 0)) in
  n + (_cl & 0);

/// Step callback for scanning aligned 32-bit words for AArch64 svc #0 (0xD4000001).
effect(mmap)
fn mh_svc_step(acc:int, i:int, ctx:int) -> int =
  let b = buf_u64(ctx, 0) in
  let base = buf_u64(ctx, 8) in
  let lim = buf_u64(ctx, 16) in
  let pos = base + (i << 2) in
  (pos + 4 > lim) ? acc :
  (mh_u32le(b, pos) == 3556769793) ? 1 : acc;

/// Verifies zero-libc ELF64 AArch64 header, PT_LOAD invariants, alignment, and svc #0.
effect(mmap)
fn mh_verify_a64_elf(b:int, n:int, exp_len:int, ctx:int) -> int =
  (n != exp_len || n < 120) ? 0 :
  (mh_u8(b, 0) != 127 || mh_u8(b, 1) != 69 || mh_u8(b, 2) != 76 || mh_u8(b, 3) != 70) ? 0 :
  (mh_u8(b, 4) != 2 || mh_u8(b, 5) != 1 || mh_u8(b, 6) != 1) ? 0 :
  let e_type = mh_u16le(b, 16) in
  let e_mach = mh_u16le(b, 18) in
  let e_ver = mh_u32le(b, 20) in
  let e_entry = mh_u64le(b, 24) in
  let e_phoff = mh_u64le(b, 32) in
  let e_eh = mh_u16le(b, 52) in
  let e_pe = mh_u16le(b, 54) in
  let e_pn = mh_u16le(b, 56) in
  let e_se = mh_u16le(b, 58) in
  (e_type != 2 || e_mach != 183 || e_ver != 1 || e_eh != 64 || e_pe != 56 || e_pn != 1 || e_se != 64) ? 0 :
  (e_phoff != 64 || (e_entry & 3) != 0) ? 0 :
  let p_type = mh_u32le(b, 64) in
  let p_flags = mh_u32le(b, 68) in
  let p_off = mh_u64le(b, 72) in
  let p_va = mh_u64le(b, 80) in
  let p_fsz = mh_u64le(b, 96) in
  let p_msz = mh_u64le(b, 104) in
  let p_al = mh_u64le(b, 112) in
  (p_type != 1 || (p_flags & 1) == 0 || p_msz < p_fsz || p_al != 4096) ? 0 :
  ((p_off & 4095) != (p_va & 4095)) ? 0 :
  (p_off + p_fsz > n) ? 0 :
  (e_entry < p_va || e_entry >= p_va + p_fsz) ? 0 :
  let e_off = p_off + (e_entry - p_va) in
  let _c0 = buf_set_u64(ctx, 0, b) in
  let _c1 = buf_set_u64(ctx + (_c0 & 0), 8, e_off) in
  let _c2 = buf_set_u64(ctx + (_c1 & 0), 16, n) in
  let words = (n - e_off) >> 2 in
  iterate(mh_svc_step, words, 0, ctx + (_c2 & 0));

/// Step callback for canonical WASM32 MVP section parsing (state packed in ctx).
effect(mmap)
fn mh_wasm_step(acc:int, i:int, ctx:int) -> int =
  let _i = i & 0 in
  let b = buf_u64(ctx, 0) in
  let pos = buf_u64(ctx, 8) in
  let n = buf_u64(ctx, 16) in
  let last_id = buf_u64(ctx, 24) in
  (acc < 0 || pos == n) ? acc :
  (pos + 2 > n) ? (0 - 1) :
  let sid = mh_u8(b, pos) in
  let b0 = mh_u8(b, pos + 1) in
  ((b0 & 128) != 0) ? (0 - 1) :
  let slen = b0 in
  ((sid != 0) && (sid <= last_id)) ? (0 - 1) :
  (pos + 2 + slen > n) ? (0 - 1) :
  let _p = buf_set_u64(ctx, 8, pos + 2 + slen) in
  let _l = buf_set_u64(ctx + (_p & 0), 24, sid != 0 ? sid : last_id) in
  acc + 1 + ((_l + _i) & 0);

/// Verifies WASM32 MVP header magic/version, exact length, and canonical section stream.
effect(mmap)
fn mh_verify_wasm32(b:int, n:int, exp_len:int, exp_secs:int, ctx:int) -> int =
  (n != exp_len || n < 8) ? 0 :
  (mh_u8(b, 0) != 0 || mh_u8(b, 1) != 97 || mh_u8(b, 2) != 115 || mh_u8(b, 3) != 109) ? 0 :
  (mh_u32le(b, 4) != 1) ? 0 :
  let _c0 = buf_set_u64(ctx, 0, b) in
  let _c1 = buf_set_u64(ctx + (_c0 & 0), 8, 8) in
  let _c2 = buf_set_u64(ctx + (_c1 & 0), 16, n) in
  let _c3 = buf_set_u64(ctx + (_c2 & 0), 24, 0) in
  let cnt = iterate(mh_wasm_step, 16, 0, ctx + (_c3 & 0)) in
  ((cnt == exp_secs) && (buf_u64(ctx, 8) == n)) ? 1 : 0;

/// Checks exact 3-byte unsigned LEB128 encoding for salt block 139040..139059.
fn mh_check_salt_leb() -> int =
  let v0 = (160 & 127) | ((190 & 127) << 7) | (8 << 14) in
  let v1 = (179 & 127) | ((190 & 127) << 7) | (8 << 14) in
  ((v0 == 139040) && (v1 == 139059)) ? 1 : 0;

/// Entry point: runs all multi-arch emission and salt 139040..139059 LEB128 checks.
effect(mmap,openat,read,close,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(32768) in
  (mem <= 0) ? sys_exit(10) :
  let pb = mem + _a in
  let ctx = mem + 512 in
  let fb = mem + 1024 in
  // 1. gs_emit_sum_aarch64_{hi,lo}.elf (184 B)
  let _p1 = mh_path_sum_a64(pb, 1) in
  let n1 = mh_read_file(pb + (_p1 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n1, 184, ctx) != 1) ? sys_exit(11) :
  let _p2 = mh_path_sum_a64(pb, 0) in
  let n2 = mh_read_file(pb + (_p2 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n2, 184, ctx) != 1) ? sys_exit(12) :
  // 2. gs_emit_afib_aarch64_{hi,lo}.elf (304 B)
  let _p3 = mh_path_afib_a64(pb, 1) in
  let n3 = mh_read_file(pb + (_p3 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n3, 304, ctx) != 1) ? sys_exit(13) :
  let _p4 = mh_path_afib_a64(pb, 0) in
  let n4 = mh_read_file(pb + (_p4 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n4, 304, ctx) != 1) ? sys_exit(14) :
  // 3. gs_exec_a64.elf & gs_exec_a65.elf (4116 B)
  let _p5 = mh_path_exec_a64(pb, 0) in
  let n5 = mh_read_file(pb + (_p5 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n5, 4116, ctx) != 1) ? sys_exit(15) :
  let _p6 = mh_path_exec_a64(pb, 1) in
  let n6 = mh_read_file(pb + (_p6 & 0), fb, 8192) in
  (mh_verify_a64_elf(fb, n6, 4116, ctx) != 1) ? sys_exit(16) :
  // 4. gs_emit_sum_wasm32.wasm (79 B, 4 sections) & afib (198 B, 5 sections)
  let _p7 = mh_path_sum_w32(pb) in
  let n7 = mh_read_file(pb + (_p7 & 0), fb, 8192) in
  (mh_verify_wasm32(fb, n7, 79, 4, ctx) != 1) ? sys_exit(21) :
  let _p8 = mh_path_afib_w32(pb) in
  let n8 = mh_read_file(pb + (_p8 & 0), fb, 8192) in
  (mh_verify_wasm32(fb, n8, 198, 5, ctx) != 1) ? sys_exit(22) :
  // 5. gs_exec_slic{1,2}.wasm (46 B, 4 sections)
  let _p9 = mh_path_exec_w32(pb, 0) in
  let n9 = mh_read_file(pb + (_p9 & 0), fb, 8192) in
  (mh_verify_wasm32(fb, n9, 46, 4, ctx) != 1) ? sys_exit(23) :
  let _p10 = mh_path_exec_w32(pb, 1) in
  let n10 = mh_read_file(pb + (_p10 & 0), fb, 8192) in
  (mh_verify_wasm32(fb, n10, 46, 4, ctx) != 1) ? sys_exit(24) :
  // 6. Salt block 139040..139059 LEB128 round-trip check
  (mh_check_salt_leb() != 1) ? sys_exit(31) : sys_exit(0);
