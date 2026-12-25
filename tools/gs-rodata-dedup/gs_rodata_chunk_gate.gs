// Pure-GS zero-libc W22 .rodata multi-chunk boundary & S4 disp32 encoding gate.
// Standalone outside src/selfhost/*.gs; compiled with scripts/gs-selfhost-compile.sh
// (--cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0).
//
// Tests:
//   1. Exact chunk boundary splits: 0, 1, 65535, 65536, 65537, 131072, 131073, 524288 B
//   2. Full 8-chunk capacity (524,288 B) accepted and rbase+plen <= 1,835,008 B enforced
//   3. Fail-closed rejection of chunk-9 overflow (524,289 B), negative plen, and rbase+plen > 1,835,008
//   4. Exact S4 rs_emit_rodata_lea disp32 RIP-relative encoding (src/selfhost/record-emitter.gs:211-214)
//      including (w0, w1) 4-byte packed lea rax,[rip+disp32] + push rax check across chunk 0..7.
//
// CLI (env -i PATH=""):
//   gs_rodata_chunk_gate.elf
// Prints:
//   RODATA_CHUNK_GATE pass=<N> fail=<F> max_pool=524288 chunks=8 seg_cap=1835008
// Exit code: 0=ALL_PASS, 1=FAIL

fn chunk_count(plen:int) -> int =
  plen < 0 ? (0 - 1) :
  plen == 0 ? 0 :
  (plen + 65535) / 65536;

fn chunk_idx(x:int) -> int =
  x >> 16;

fn chunk_off(x:int) -> int =
  x & 65535;

fn pool_ok(plen:int, rbase:int) -> int =
  (plen >= 0 && plen <= 524288 && rbase >= 0 && (rbase + plen) <= 1835008) ? 1 : 0;

fn rs_byte_val(d:int, idx:int) -> int =
  (d >> (idx * 8)) & 255;

fn s4_lea_disp32(p:int, x:int, rbase:int) -> int =
  (rbase + x) - (p + 7);

fn s4_lea_w0(d:int) -> int =
  let b0 = rs_byte_val(d, 0) in
  363848 + (b0 >= 128 ? (b0 - 256) : b0) * 16777216;

fn s4_lea_w1(d:int) -> int =
  rs_byte_val(d, 1) + rs_byte_val(d, 2) * 256 + rs_byte_val(d, 3) * 65536 + 1342177280;

fn check_disp_roundtrip(p:int, cidx:int, coff:int, rbase:int) -> int =
  let x = (cidx * 65536) + coff in
  let d = s4_lea_disp32(p, x, rbase) in
  let w0 = s4_lea_w0(d) in
  let w1 = s4_lea_w1(d) in
  let b0 = (w0 >> 24) & 255 in
  let b1 = w1 & 255 in
  let b2 = (w1 >> 8) & 255 in
  let b3 = (w1 >> 16) & 255 in
  let op_ok = ((w0 & 16777215) == 363848 && ((w1 >> 24) & 255) == 80) ? 1 : 0 in
  let recon = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) in
  let d_u32 = d & 4294967295 in
  (op_ok == 1 && recon == d_u32 && chunk_idx(x) == cidx && chunk_off(x) == coff && (p + 7 + d) == (rbase + x)) ? 1 : 0;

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

effect(write, exit_group)
fn main(x:int) -> int =
  // 1. Exact chunk boundary splits
  let t01 = chunk_count(0) == 0 ? 1 : 0 in
  let t02 = chunk_count(1) == 1 ? 1 : 0 in
  let t03 = chunk_count(65535) == 1 ? 1 : 0 in
  let t04 = chunk_count(65536) == 1 ? 1 : 0 in
  let t05 = chunk_count(65537) == 2 ? 1 : 0 in
  let t06 = chunk_count(131072) == 2 ? 1 : 0 in
  let t07 = chunk_count(131073) == 3 ? 1 : 0 in
  let t08 = chunk_count(524288) == 8 ? 1 : 0 in
  let t09 = chunk_count(524289) == 9 ? 1 : 0 in
  // 2. Full 8-chunk capacity & exact fail-closed rejections
  let t10 = pool_ok(524288, 1310720) == 1 ? 1 : 0 in
  let t11 = pool_ok(524289, 1000) == 0 ? 1 : 0 in
  let t12 = pool_ok(0 - 1, 1000) == 0 ? 1 : 0 in
  let t13 = pool_ok(524288, 1310721) == 0 ? 1 : 0 in
  let t14 = pool_ok(65536, 1769472) == 1 ? 1 : 0 in
  // 3. Real W22 targets chunk counts (evolution=51733, mcp-stdio=111009, cli=137948)
  let t15 = (chunk_count(51733) == 1 && pool_ok(51733, 65536) == 1) ? 1 : 0 in
  let t16 = (chunk_count(111009) == 2 && pool_ok(111009, 65536) == 1) ? 1 : 0 in
  let t17 = (chunk_count(137948) == 3 && pool_ok(137948, 65536) == 1) ? 1 : 0 in
  // 4. S4 rs_emit_rodata_lea disp32 RIP-relative encoding across chunks 0..7
  let t18 = check_disp_roundtrip(100, 0, 0, 4096) in
  let t19 = check_disp_roundtrip(1024, 0, 65535, 65536) in
  let t20 = check_disp_roundtrip(2048, 1, 0, 65536) in
  let t21 = check_disp_roundtrip(2048, 1, 1, 65536) in
  let t22 = check_disp_roundtrip(4096, 2, 6876, 131072) in
  let t23 = check_disp_roundtrip(8192, 7, 65535, 1310720) in
  // Negative disp32 (rodata placed before code site) check
  let t24 = check_disp_roundtrip(100000, 0, 128, 4096) in
  let passed = t01 + t02 + t03 + t04 + t05 + t06 + t07 + t08 + t09 + t10 + t11 + t12 + t13 + t14 + t15 + t16 + t17 + t18 + t19 + t20 + t21 + t22 + t23 + t24 in
  let failed = 24 - passed in
  let h0 = sys_write_byte(1, 82) in
  let h1 = sys_write_byte(1, 79) in
  let h2 = sys_write_byte(1, 68) in
  let h3 = sys_write_byte(1, 65) in
  let h4 = sys_write_byte(1, 84) in
  let h5 = sys_write_byte(1, 65) in
  let h6 = sys_write_byte(1, 95) in
  let h7 = sys_write_byte(1, 67) in
  let h8 = sys_write_byte(1, 72) in
  let h9 = sys_write_byte(1, 75) in
  let h10 = sys_write_byte(1, 95) in
  let h11 = sys_write_byte(1, 71) in
  let h12 = sys_write_byte(1, 65) in
  let h13 = sys_write_byte(1, 84) in
  let h14 = sys_write_byte(1, 69) in
  let k0 = emit_kv(112, 97, 115, 115, 4, passed) in
  let k1 = emit_kv(102, 97, 105, 108, 4, failed) in
  let k2 = emit_kv(109, 97, 120, 0, 3, 524288) in
  let k3 = emit_kv(99, 104, 110, 107, 4, 8) in
  let k4 = emit_kv(115, 101, 103, 0, 3, 1835008) in
  let nl = sys_write_byte(1, 10) in
  let rep = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9 + h10 + h11 + h12 + h13 + h14 + k0 + k1 + k2 + k3 + k4 + nl in
  sys_exit((rep > 0 && failed == 0) ? 0 : 1);
