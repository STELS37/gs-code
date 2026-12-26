// Pure-GS zero-libc W22 .rodata hash-interning & multi-chunk packer/verifier kernel.
// Standalone outside src/selfhost/*.gs; compiled with scripts/gs-selfhost-compile.sh
// (--cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0).
//
// O(in_len) single-pass byte scanner with running FNV-1a hash + 16,384-slot open-addressed
// hash table (bounded 64-slot linear probe) + multi-chunk 65,536 x 8 = 524,288 B .rodata pool
// + bit-exact round-trip verifier.
//
// Note: wr32/helpers always take the immutable mmap base pointer `b` and return a scalar flag
// (never threading `b` through duplicate let references), guaranteeing exact-once execution.
//
// Arena layout inside sys_mmap_rw(2097152) (2 MiB):
//   0x000000 (   104 B): control block (u32 LE fields)
//     +0   in_len      total input bytes (NUL-terminated string stream)
//     +4   str_start   offset of current string inside IN_OFF
//     +8   pool_len    deduped+NUL .rodata pool bytes written
//     +12  lit_count   total input strings seen
//     +16  uniq_count  unique strings interned
//     +20  dup_count   duplicate strings collapsed
//     +24  dup_bytes   bytes saved via dedup (including NUL)
//     +28  chunk_count 64 KiB chunks used: (pool_len + 65535) / 65536
//     +32  overflow    1 if pool_len > 524288 (8 * 65536 B), fail-closed
//     +36  rt_ok       1 if round-trip reconstruction matches input byte-for-byte
//     +40  out_len     reconstructed output bytes
//     +44  ht_full     1 if hash probe window (64) saturated (fail-closed)
//     +48  lit_ovf     1 if lit_count >= 32768 (fail-closed)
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
//   0x001000 (524288 B): IN_OFF   raw NUL-separated string stream (max 512 KiB)
//   0x081000 (524288 B): POOL_OFF deduped+NUL multi-chunk .rodata pool (65536 x 8)
//   0x101000 (131072 B): HASH_OFF open-addressed FNV-1a table (16384 slots x 8 B)
//   0x121000 (262144 B): OFFS_OFF per-literal index table (32768 entries x 8 B)
//   0x161000 (524288 B): OUT_OFF  round-trip reconstructed stream (max 512 KiB)
//
// CLI (env -i PATH=""):
//   gs_rodata_dedup.elf <nul_strings.bin>
// Prints:
//   RODATA_DEDUP raw=<N> pool=<M> sav=<S> lits=<L> uniq=<U> dup=<D> chnk=<C> rt=<0|1> ovf=<0|1>
// Exit codes: 0=OK, 1=argc, 2=io/mmap, 3=pool_overflow(>524288B/8chunks), 4=table_overflow, 5=rt_mismatch

effect(mmap)
fn rd32(b:int, off:int) -> int =
  (buf_byte(b, off) & 255)
  | ((buf_byte(b, off + 1) & 255) << 8)
  | ((buf_byte(b, off + 2) & 255) << 16)
  | ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
fn wr32(b:int, off:int, v:int) -> int =
  let a0 = buf_set_byte(b, off, v & 255) in
  let a1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let a2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let a3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  a0 + a1 + a2 + a3;

fn m32(x:int) -> int = x & 4294967295;

effect(mmap)
fn eq_step(b:int, i:int) -> int =
  rd32(b, 64) == 0 ? b :
  let c1 = buf_byte(b, rd32(b, 56) + i) & 255 in
  let c2 = buf_byte(b, rd32(b, 68) + i) & 255 in
  let z = c1 != c2 ? wr32(b, 64, 0) : 0 in
  z >= 0 ? b : b;

effect(mmap)
fn cp_step(b:int, i:int) -> int =
  let c = buf_byte(b, rd32(b, 76) + i) & 255 in
  let w = buf_set_byte(b, rd32(b, 72) + i, c) in
  w >= 0 ? b : b;

effect(mmap)
fn probe_step(b:int, i:int) -> int =
  rd32(b, 80) != 0 ? b :
  let slot = (rd32(b, 52) + i) & 16383 in
  let hoff = 1052672 + (slot * 8) in
  let tag = rd32(b, hoff) in
  tag == 0 ?
    let z0 = wr32(b, 84, slot) in
    let z1 = wr32(b, 80, 2) in
    (z0 + z1 >= 0) ? b : b :
  let e_len = rd32(b, hoff + 4) in
  let s_len = rd32(b, 60) in
  e_len != s_len ? b :
  let z2 = wr32(b, 68, 528384 + (tag - 1)) in
  let z3 = wr32(b, 64, 1) in
  let z4 = iterate(eq_step, s_len, b) in
  let m = rd32(b, 64) == 1 ?
    (wr32(b, 84, tag - 1) + wr32(b, 80, 1)) : 0 in
  (z2 + z3 + z4 + m >= 0) ? b : b;

effect(mmap)
fn intern_dup(b:int, lc:int, s_len:int) -> int =
  let p_off = rd32(b, 84) in
  let oo = 1183744 + (lc * 8) in
  let dc = rd32(b, 20) in
  let db = rd32(b, 24) in
  let z0 = wr32(b, 20, dc + 1) in
  let z1 = wr32(b, 24, db + s_len + 1) in
  let z2 = wr32(b, oo, p_off) in
  let z3 = wr32(b, oo + 4, s_len) in
  let z4 = wr32(b, 12, lc + 1) in
  z0 + z1 + z2 + z3 + z4;

effect(mmap)
fn intern_new(b:int, lc:int, s_off:int, s_len:int) -> int =
  let slot = rd32(b, 84) in
  let plen = rd32(b, 8) in
  let need = s_len + 1 in
  (plen + need > 524288) ? wr32(b, 32, 1) :
  let dst = 528384 + plen in
  let z0 = wr32(b, 72, dst) in
  let z1 = wr32(b, 76, s_off) in
  let z2 = iterate(cp_step, s_len, b) in
  let z3 = buf_set_byte(b, dst + s_len, 0) in
  let hoff = 1052672 + (slot * 8) in
  let z4 = wr32(b, hoff, plen + 1) in
  let z5 = wr32(b, hoff + 4, s_len) in
  let oo = 1183744 + (lc * 8) in
  let z6 = wr32(b, oo, plen) in
  let z7 = wr32(b, oo + 4, s_len) in
  let uc = rd32(b, 16) in
  let z8 = wr32(b, 8, plen + need) in
  let z9 = wr32(b, 12, lc + 1) in
  let z10 = wr32(b, 16, uc + 1) in
  z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10;

effect(mmap)
fn intern_one(b:int, s_off:int, s_len:int) -> int =
  let lc = rd32(b, 12) in
  lc >= 32768 ? wr32(b, 48, 1) :
  let z0 = wr32(b, 56, s_off) in
  let z1 = wr32(b, 60, s_len) in
  let z2 = wr32(b, 80, 0) in
  let z3 = iterate(probe_step, 64, b) in
  let st = rd32(b, 80) in
  let z4 = st == 0 ? wr32(b, 44, 1) :
    st == 1 ? intern_dup(b, lc, s_len) :
    intern_new(b, lc, s_off, s_len) in
  z0 + z1 + z2 + z3 + z4;

effect(mmap)
fn scan_step(b:int, i:int) -> int =
  let ov = rd32(b, 32) | rd32(b, 44) | rd32(b, 48) in
  ov != 0 ? b :
  let ch = buf_byte(b, 4096 + i) & 255 in
  ch != 0 ?
    let zh = wr32(b, 52, m32((rd32(b, 52) ^ ch) * 16777619)) in
    zh >= 0 ? b : b :
  let st = rd32(b, 4) in
  let z0 = intern_one(b, 4096 + st, i - st) in
  let z1 = wr32(b, 4, i + 1) in
  let z2 = wr32(b, 52, 2166136261) in
  (z0 + z1 + z2 >= 0) ? b : b;

effect(mmap)
fn rt_step(b:int, i:int) -> int =
  let oo = 1183744 + (i * 8) in
  let p_off = rd32(b, oo) in
  let s_len = rd32(b, oo + 4) in
  let oc = rd32(b, 88) in
  let z0 = wr32(b, 60, s_len) in
  let z1 = wr32(b, 72, 1445888 + oc) in
  let z2 = wr32(b, 76, 528384 + p_off) in
  let z3 = iterate(cp_step, s_len, b) in
  let z4 = buf_set_byte(b, 1445888 + oc + s_len, 0) in
  let z5 = wr32(b, 88, oc + s_len + 1) in
  (z0 + z1 + z2 + z3 + z4 + z5 >= 0) ? b : b;

effect(write)
fn emit_kv(k0:int, k1:int, k2:int, k3:int, klen:int, v:int) -> int =
  let w0 = sys_write_byte(1, 32) in
  let w1 = klen >= 1 ? sys_write_byte(1, k0) : 1 in
  let w2 = klen >= 2 ? sys_write_byte(1, k1) : 1 in
  let w3 = klen >= 3 ? sys_write_byte(1, k2) : 1 in
  let w4 = klen >= 4 ? sys_write_byte(1, k3) : 1 in
  let w5 = sys_write_byte(1, 61) in
  let w6 = sys_write_i64(1, v) in
  (w0 > 0 && w1 > 0 && w2 > 0 && w3 > 0 && w4 > 0 && w5 > 0 && w6 > 0) ? 1 : 0;

effect(write)
fn emit_report(raw:int, pool:int, saved:int, lits:int, uniq:int, dup:int, chunks:int, rt_ov:int) -> int =
  let rt = rt_ov & 1 in
  let ov = (rt_ov >> 1) & 1 in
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
  let k0 = emit_kv(114, 97, 119, 0, 3, raw) in
  let k1 = emit_kv(112, 111, 111, 108, 4, pool) in
  let k2 = emit_kv(115, 97, 118, 0, 3, saved) in
  let k3 = emit_kv(108, 105, 116, 115, 4, lits) in
  let k4 = emit_kv(117, 110, 105, 113, 4, uniq) in
  let k5 = emit_kv(100, 117, 112, 0, 3, dup) in
  let k6 = emit_kv(99, 104, 110, 107, 4, chunks) in
  let k7 = emit_kv(114, 116, 0, 0, 2, rt) in
  let k8 = emit_kv(111, 118, 102, 0, 3, ov) in
  let nl = sys_write_byte(1, 10) in
  h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9 + h10 + h11 + k0 + k1 + k2 + k3 + k4 + k5 + k6 + k7 + k8 + nl;

effect(openat, read, write, close, mmap)
fn run_dedup(b:int) -> int =
  b <= 0 ? 2 :
  let fd = sys_openat(0 - 100, cli_argv_ptr(1), 0, 0) in
  fd < 0 ? 2 :
  let in_len = sys_read(fd, b + 4096, 524288) in
  let extra = in_len == 524288 ? sys_read(fd, b + 96, 1) : 0 in
  let cl = sys_close(fd) in
  (in_len < 0 || extra < 0) ? 2 :
  let zo = extra > 0 ? wr32(b, 32, 1) : 0 in
  let z0 = wr32(b, 0, in_len) in
  let z1 = wr32(b, 4, 0) in
  let z2 = wr32(b, 52, 2166136261) in
  let p0 = iterate(scan_step, in_len, b) in
  let ov = rd32(b, 32) in
  let hf = rd32(b, 44) in
  let lo = rd32(b, 48) in
  let lc = rd32(b, 12) in
  let z3 = wr32(b, 88, 0) in
  let z4 = (ov | hf | lo) == 0 ? iterate(rt_step, lc, b) : b in
  let out_len = rd32(b, 88) in
  let z5 = wr32(b, 40, out_len) in
  let z6 = wr32(b, 56, 4096) in
  let z7 = wr32(b, 68, 1445888) in
  let z8 = wr32(b, 60, in_len) in
  let z9 = wr32(b, 64, 1) in
  let z10 = ((ov | hf | lo) == 0 && out_len == in_len) ? iterate(eq_step, in_len, b) : wr32(b, 64, 0) in
  let rt_ok = rd32(b, 64) in
  let z11 = wr32(b, 36, rt_ok) in
  let pool = rd32(b, 8) in
  let chunks = pool > 0 ? ((pool + 65535) / 65536) : 0 in
  let zc = wr32(b, 28, chunks) in
  let sav = rd32(b, 24) in
  let uniq = rd32(b, 16) in
  let dup = rd32(b, 20) in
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
fn main(x:int) -> int =
  cli_argc() < 2 ? sys_exit(1) :
  sys_exit(run_dedup(sys_mmap_rw(2097152)));
