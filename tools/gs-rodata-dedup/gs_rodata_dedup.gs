// Pure-GS zero-libc W22 .rodata hash-interning & multi-chunk packer/verifier kernel (1 MiB / 16-chunk scale).
// Standalone outside src/selfhost/*.gs; compiled with bootstrap/gs-seed.x86_64.elf --det-compile
// (--cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0).
//
// O(in_len) single-pass byte scanner with running FNV-1a hash + 32,768-slot open-addressed
// hash table (bounded 64-slot linear probe) + multi-chunk 65,536 x 16 = 1,048,576 B .rodata pool
// + bit-exact round-trip verifier + 1-byte overflow sentinel probe.
//
// Note: wr32/helpers always take the immutable mmap base pointer `b` and return a scalar flag
// (never threading `b` through duplicate let references), guaranteeing exact-once execution.
//
// Arena layout inside sys_mmap_rw(4194304) (4 MiB):
//   0x000000 (    104 B): control block (u32 LE fields)
//     +0   in_len      total input bytes (NUL-terminated string stream)
//     +4   str_start   offset of current string inside IN_OFF
//     +8   pool_len    deduped+NUL .rodata pool bytes written
//     +12  lit_count   total input strings seen
//     +16  uniq_count  unique strings interned
//     +20  dup_count   duplicate strings collapsed
//     +24  dup_bytes   bytes saved via dedup (including NUL)
//     +28  chunk_count 64 KiB chunks used: (pool_len + 65535) / 65536
//     +32  overflow    1 if input or pool_len > 1048576 (16 * 65536 B), fail-closed
//     +36  rt_ok       1 if round-trip reconstruction matches input byte-for-byte
//     +40  out_len     reconstructed output bytes
//     +44  ht_full     1 if hash probe window (64) saturated (fail-closed)
//     +48  lit_ovf     1 if lit_count >= 65536 (fail-closed)
//     +52  run_h       running FNV-1a 32-bit hash
//     +56  tmp_off     scratch string offset
//     +60  tmp_len     scratch string length
//     +64  tmp_eq      scratch equality flag
//     +68  tmp_o2      scratch compare offset 2
//     +72  tmp_dst     scratch copy dst
//     +76  tmp_src     scratch copy src
//     +80  tmp_found   scratch probe result (0=searching, 1=dup, 2=empty)
//     +84  tmp_slot    scratch hash slot / matched pool offset
//     +88  rt_cur      scratch round-trip output cursor
//     +96  sentinel    1-byte EOF overflow probe slot
//   0x001000 (1048576 B): IN_OFF   raw NUL-separated string stream (max 1 MiB)
//   0x101000 (1048576 B): POOL_OFF deduped+NUL multi-chunk .rodata pool (65536 x 16)
//   0x201000 ( 262144 B): HASH_OFF open-addressed FNV-1a table (32768 slots x 8 B)
//   0x241000 ( 524288 B): OFFS_OFF per-literal index table (65536 entries x 8 B)
//   0x2C1000 (1048576 B): OUT_OFF  round-trip reconstructed stream (max 1 MiB)
//
// CLI (env -i PATH=""):
//   gs_rodata_dedup.elf <nul_strings.bin>
// Prints:
//   RODATA_DEDUP raw=<N> pool=<M> sav=<S> lits=<L> uniq=<U> dup=<D> chnk=<C> rt=<0|1> ovf=<0|1>
// Exit codes: 0=OK, 1=argc, 2=io/mmap, 3=pool_overflow(>1048576B/16chunks), 4=table_overflow, 5=rt_mismatch

import "std/slice.gs"
/// Masks integer x to an unsigned 32-bit value.
fn m32(x:int) -> int = x & 4294967295;

effect(mmap)
/// Compares byte i of two staged strings during intern lookup.
fn eq_step(b:int, i:int) -> int =
  bslice_get_u32_le(b, 64) == 0 ? b :
  let c1 = buf_byte(b, bslice_get_u32_le(b, 56) + i) & 255 in
  let c2 = buf_byte(b, bslice_get_u32_le(b, 68) + i) & 255 in
  let z = c1 != c2 ? bslice_put_u32_le_ret(b, 64, 0) : 0 in
  z >= 0 ? b : b;

effect(mmap)
/// Copies byte i of a string into the deduplicated rodata buffer.
fn grdw16_cp_step(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u32_le(b, 76) + i) & 255 in
  let w = buf_set_byte(b, bslice_get_u32_le(b, 72) + i, c) in
  w >= 0 ? b : b;

effect(mmap)
/// Performs one linear-probing step in the rodata intern hash table.
fn probe_step(b:int, i:int) -> int =
  bslice_get_u32_le(b, 80) != 0 ? b :
  let slot = (bslice_get_u32_le(b, 52) + i) & 32767 in
  let hoff = 2101248 + (slot * 8) in
  let tag = bslice_get_u32_le(b, hoff) in
  tag == 0 ?
    let z0 = bslice_put_u32_le_ret(b, 84, slot) in
    let z1 = bslice_put_u32_le_ret(b, 80, 2) in
    (z0 + z1 >= 0) ? b : b :
  let e_len = bslice_get_u32_le(b, hoff + 4) in
  let s_len = bslice_get_u32_le(b, 60) in
  e_len != s_len ? b :
  let z2 = bslice_put_u32_le_ret(b, 68, 1052672 + (tag - 1)) in
  let z3 = bslice_put_u32_le_ret(b, 64, 1) in
  let z4 = iterate(eq_step, s_len, b) in
  let m = bslice_get_u32_le(b, 64) == 1 ?
    (bslice_put_u32_le_ret(b, 84, tag - 1) + bslice_put_u32_le_ret(b, 80, 1)) : 0 in
  (z2 + z3 + z4 + m >= 0) ? b : b;

effect(mmap)
/// Updates statistics and returns the existing offset for a duplicate string.
fn intern_dup(b:int, lc:int, s_len:int) -> int =
  let p_off = bslice_get_u32_le(b, 84) in
  let oo = 2363392 + (lc * 8) in
  let dc = bslice_get_u32_le(b, 20) in
  let db = bslice_get_u32_le(b, 24) in
  let z0 = bslice_put_u32_le_ret(b, 20, dc + 1) in
  let z1 = bslice_put_u32_le_ret(b, 24, db + s_len + 1) in
  let z2 = bslice_put_u32_le_ret(b, oo, p_off) in
  let z3 = bslice_put_u32_le_ret(b, oo + 4, s_len) in
  let z4 = bslice_put_u32_le_ret(b, 12, lc + 1) in
  z0 + z1 + z2 + z3 + z4;

effect(mmap)
/// Appends a new string slice into the rodata buffer and records its slot.
fn intern_new(b:int, lc:int, s_off:int, s_len:int) -> int =
  let slot = bslice_get_u32_le(b, 84) in
  let plen = bslice_get_u32_le(b, 8) in
  let need = s_len + 1 in
  (plen + need > 1048576) ? bslice_put_u32_le_ret(b, 32, 1) :
  let dst = 1052672 + plen in
  let z0 = bslice_put_u32_le_ret(b, 72, dst) in
  let z1 = bslice_put_u32_le_ret(b, 76, s_off) in
  let z2 = iterate(grdw16_cp_step, s_len, b) in
  let z3 = buf_set_byte(b, dst + s_len, 0) in
  let hoff = 2101248 + (slot * 8) in
  let z4 = bslice_put_u32_le_ret(b, hoff, plen + 1) in
  let z5 = bslice_put_u32_le_ret(b, hoff + 4, s_len) in
  let oo = 2363392 + (lc * 8) in
  let z6 = bslice_put_u32_le_ret(b, oo, plen) in
  let z7 = bslice_put_u32_le_ret(b, oo + 4, s_len) in
  let uc = bslice_get_u32_le(b, 16) in
  let z8 = bslice_put_u32_le_ret(b, 8, plen + need) in
  let z9 = bslice_put_u32_le_ret(b, 12, lc + 1) in
  let z10 = bslice_put_u32_le_ret(b, 16, uc + 1) in
  z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10;

effect(mmap)
/// Interns string b[s_off..s_off+s_len) into the deduplicated rodata table.
fn intern_one(b:int, s_off:int, s_len:int) -> int =
  let lc = bslice_get_u32_le(b, 12) in
  lc >= 65536 ? bslice_put_u32_le_ret(b, 48, 1) :
  let z0 = bslice_put_u32_le_ret(b, 56, s_off) in
  let z1 = bslice_put_u32_le_ret(b, 60, s_len) in
  let z2 = bslice_put_u32_le_ret(b, 80, 0) in
  let z3 = iterate(probe_step, 64, b) in
  let st = bslice_get_u32_le(b, 80) in
  let z4 = st == 0 ? bslice_put_u32_le_ret(b, 44, 1) :
    st == 1 ? intern_dup(b, lc, s_len) :
    intern_new(b, lc, s_off, s_len) in
  z0 + z1 + z2 + z3 + z4;

effect(mmap)
/// Scans input byte i to delimit and intern string literal runs.
fn scan_step(b:int, i:int) -> int =
  let ov = bslice_get_u32_le(b, 32) | bslice_get_u32_le(b, 44) | bslice_get_u32_le(b, 48) in
  ov != 0 ? b :
  let ch = buf_byte(b, 4096 + i) & 255 in
  ch != 0 ?
    let zh = bslice_put_u32_le_ret(b, 52, m32((bslice_get_u32_le(b, 52) ^ ch) * 16777619)) in
    zh >= 0 ? b : b :
  let st = bslice_get_u32_le(b, 4) in
  let z0 = intern_one(b, 4096 + st, i - st) in
  let z1 = bslice_put_u32_le_ret(b, 4, i + 1) in
  let z2 = bslice_put_u32_le_ret(b, 52, 2166136261) in
  (z0 + z1 + z2 >= 0) ? b : b;

effect(mmap)
/// Verifies round-trip equality for one interned string entry.
fn rt_step(b:int, i:int) -> int =
  let oo = 2363392 + (i * 8) in
  let p_off = bslice_get_u32_le(b, oo) in
  let s_len = bslice_get_u32_le(b, oo + 4) in
  let oc = bslice_get_u32_le(b, 88) in
  let z0 = bslice_put_u32_le_ret(b, 60, s_len) in
  let z1 = bslice_put_u32_le_ret(b, 72, 2887680 + oc) in
  let z2 = bslice_put_u32_le_ret(b, 76, 1052672 + p_off) in
  let z3 = iterate(grdw16_cp_step, s_len, b) in
  let z4 = buf_set_byte(b, 2887680 + oc + s_len, 0) in
  let z5 = bslice_put_u32_le_ret(b, 88, oc + s_len + 1) in
  (z0 + z1 + z2 + z3 + z4 + z5 >= 0) ? b : b;

effect(write)
/// Formats and writes a key=value integer telemetry line to stdout.
fn emit_kv(k0:int, k1:int, k2:int, k3:int, klen:int, v:int) -> int =
  let w0 = sys_write_byte(1, 32) in
  let w1 = klen >= 1 ? sys_write_byte(1, k0) : 1 in
  let w2 = klen >= 2 ? sys_write_byte(1, k1) : 1 in
  let w3 = klen >= 3 ? sys_write_byte(1, k2) : 1 in
  let w4 = klen >= 4 ? sys_write_byte(1, k3) : 1 in
  let w5 = sys_write_byte(1, 61) in
  let w6 = sys_write_i64(1, v) in
  (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0) ? 1 : 0;

effect(openat, read, write, close, mmap)
/// Runs full rodata deduplication, round-trip check, and emits summary metrics.
fn run_dedup(b:int) -> int =
  b <= 0 ? 2 :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 131072, 0) in
  fd < 0 ? 2 :
  let in_len = sys_read(fd, b + 4096, 1048576) in
  let extra = in_len == 1048576 ? sys_read(fd, b + 96, 1) : 0 in
  let cl = sys_close(fd) in
  (in_len < 0 || extra < 0) ? 2 :
  let zo = extra > 0 ? bslice_put_u32_le_ret(b, 32, 1) : 0 in
  let z0 = bslice_put_u32_le_ret(b, 0, in_len) in
  let z1 = bslice_put_u32_le_ret(b, 4, 0) in
  let z2 = bslice_put_u32_le_ret(b, 52, 2166136261) in
  let p0 = iterate(scan_step, in_len, b) in
  let ov = bslice_get_u32_le(b, 32) in
  let hf = bslice_get_u32_le(b, 44) in
  let lo = bslice_get_u32_le(b, 48) in
  let lc = bslice_get_u32_le(b, 12) in
  let z3 = bslice_put_u32_le_ret(b, 88, 0) in
  let z4 = (ov | hf | lo) == 0 ? iterate(rt_step, lc, b) : b in
  let out_len = bslice_get_u32_le(b, 88) in
  let z5 = bslice_put_u32_le_ret(b, 40, out_len) in
  let z6 = bslice_put_u32_le_ret(b, 56, 4096) in
  let z7 = bslice_put_u32_le_ret(b, 68, 2887680) in
  let z8 = bslice_put_u32_le_ret(b, 60, in_len) in
  let z9 = bslice_put_u32_le_ret(b, 64, 1) in
  let z10 = ((ov | hf | lo) == 0 && out_len == in_len) ? iterate(eq_step, in_len, b) : bslice_put_u32_le_ret(b, 64, 0) in
  let rt_ok = bslice_get_u32_le(b, 64) in
  let z11 = bslice_put_u32_le_ret(b, 36, rt_ok) in
  let pool = bslice_get_u32_le(b, 8) in
  let chunks = pool > 0 ? ((pool + 65535) / 65536) : 0 in
  let zc = bslice_put_u32_le_ret(b, 28, chunks) in
  let sav = bslice_get_u32_le(b, 24) in
  let uniq = bslice_get_u32_le(b, 16) in
  let dup = bslice_get_u32_le(b, 20) in
  let done = z0 + z1 + z2 + p0 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + zc in
  done < 0 ? 2 :
  let h0 = sys_write_byte(1, 82) in
  let h1 = sys_write_byte(1, 79) in
  let h2 = sys_write_byte(1, 68) in
  let h3 = sys_write_byte(1, 65) in
  let h4 = sys_write_byte(1, 84) in
  let h5 = sys_write_byte(1, 65) in
  let h6 = sys_write_byte(1, 95) in
  let h7 = sys_write_byte(1, 68) in
  let h8 = sys_write_byte(1, 69) in
  let h9 = sys_write_byte(1, 68) in
  let h10 = sys_write_byte(1, 85) in
  let h11 = sys_write_byte(1, 80) in
  let k0 = emit_kv(114, 97, 119, 0, 3, in_len) in
  let k1 = emit_kv(112, 111, 111, 108, 4, pool) in
  let k2 = emit_kv(115, 97, 118, 0, 3, sav) in
  let k3 = emit_kv(108, 105, 116, 115, 4, lc) in
  let k4 = emit_kv(117, 110, 105, 113, 4, uniq) in
  let k5 = emit_kv(100, 117, 112, 0, 3, dup) in
  let k6 = emit_kv(99, 104, 110, 107, 4, chunks) in
  let k7 = emit_kv(114, 116, 0, 0, 2, rt_ok) in
  let k8 = emit_kv(111, 118, 102, 0, 3, ov) in
  let nl = sys_write_byte(1, 10) in
  let rep = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9 + h10 + h11 + k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + nl in
  (cl == 0 && rep > 0) ?
    (ov != 0 ? 3 : (hf != 0 || lo != 0) ? 4 : rt_ok != 1 ? 5 : 0) :
    2;

effect(openat, read, write, close, mmap, exit_group)
/// Allocates the arena and executes the gs_rodata_dedup tool.
fn main(x:int) -> int =
  cli_argc() < 2 ? sys_exit(1) :
  sys_exit(run_dedup(sys_mmap_rw(4194304)));
