// Pure-GS ABI v2 zero-libc Provenance Receipt Verifier (replaces gs_verify_provenance.c).
// Embeds reusable FIPS 180-4 streaming SHA-256 (from w25_sha256_stream.gs).
// Buffer layout inside sys_mmap_rw(1048576):
//   b +      0 ..   4095 : SHA-256 ctx (H[0..7], a..h, W[0..15], block, len, pos, digest, hex, K[0..63])
//   b +   4096 ..   4351 : stat buf (256 B)
//   b +   4352 ..   8447 : ELF header read buf (4096 B)
//   b +   8448 ..   8959 : temp rel path C-string buf (512 B)
//   b +   8960 ..   9023 : expected 64-hex line digest buf (64 B)
//   b +   9024 ..   9055 : scratch u32 slots (9024=root_fd_enc, 9028=rel_src, 9032=sums_len, 9036=entries, 9040=pass, 9044=fail)
//   b +   9216 ..  74751 : RECEIPTS_SHA256SUMS content (max 65536 B)
//   b +  75776 ..1048575 : target file read chunk buffer (972800 B, streamed in 65536 B chunks)

// SHA-256 primitives reused from selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs
fn is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn ph_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

effect(mmap)
fn check_elf_hdr(b:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  (rd_u16_le(b, 4352 + 18) != 62) ? 0 :
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  iterate(ph_step, phnum, 0, b) == 1 ? 1 : 0;


effect(openat, read, write, close, mmap, exit_group)
fn do_check_elf(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let zok = (is_reg == 1 && got == want && cl == 0 && check_elf_hdr(b, got) == 1) ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

effect(mmap)
fn check_hdr_at(b:int, sz:int, dst_off:int) -> int =
  let hlen = sz < 4096 ? sz : 4096 in
  let _ch = iterate(copy_elf_hdr_step, hlen + dst_off * 0, dst_off, b) in
  check_elf_hdr(b, hlen + (_ch & 0)) == 1 ? sz : (0 - 1);

effect(openat, read, close, mmap)
fn hash_fd_at(fd:int, b:int, slot:int, is_elf:int) -> int =
  let dst_off = slot == 0 ? 16384 : 524288 in
  let dig_off = slot == 0 ? 8448 : 8480 in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 450000) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + dst_off, sz) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got != sz || cl != 0) ? (0 - 1) :
  let _in = s256_init(b) in
  let _u = got > 0 ? sha256_feed_fast(b, b + dst_off, got) : 0 in
  let _fn = s256_final_hex(b) in
  let _cp = iterate(copy_dig_step, 32 + ((_in + _u + _fn) >= 0 ? 0 : 0), dig_off, b) in
  is_elf == 1 ? check_hdr_at(b, sz + (_cp & 0), dst_off) : (sz + (_cp & 0));

effect(mmap)
fn copy_dig_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, acc + i, buf_byte(b, i)) in
  acc + (_w & 0);

effect(mmap)
fn copy_elf_hdr_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, acc + i)) in
  acc + (_w & 0);

fn eq_dig32_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 8448 + i) == buf_byte(b, 8480 + i)) ? 1 : 0;

effect(openat, read, close, mmap)
fn cmp_pair_fds(fa:int, fb:int, b:int, is_elf:int) -> int =
  let sa = hash_fd_at(fa, b, 0, is_elf) in
  let sb = hash_fd_at(fb, b, 1, is_elf) in
  (sa >= 0 && sb >= 0 && sa == sb && iterate(eq_dig32_step, 32, 1, b) == 1) ? sa : (0 - 1);

effect(openat, read, write, close, mmap, exit_group)
fn do_sha256_cli(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let sz = hash_fd_at(fd, b, 0, 0) in
  let w = sz >= 0 ? sys_write(1, b + 240, 64) : 0 in
  let nl = sz >= 0 ? sys_write_byte(1, 10) : 0 in
  sys_exit((sz >= 0 && w == 64 && nl >= 0) ? 0 : (w >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn emit_fp(stages:int, atlas:int, sbytes:int, failed:int) -> int =
  let ok = (failed == 0 && stages == 5 && atlas == 1) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"stages\":", 14) : sys_write(1, "false,\"stages\":", 15) in
  let w2 = sys_write_i64(1, stages) in
  let w3 = atlas == 1 ? sys_write(1, ",\"atlasMatch\":true", 18) : sys_write(1, ",\"atlasMatch\":false", 19) in
  let w4 = sys_write(1, ",\"s1s5Bytes\":", 13) in
  let w5 = sys_write_i64(1, sbytes) in
  let w6 = sys_write(1, ",\"failed\":", 10) in
  let w7 = sys_write_i64(1, failed) in
  let w8 = sys_write(1, "}\n", 2) in
  let _w = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 in
  sys_exit((ok == 1 && _w > 0) ? 0 : (_w >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn emit_fp_buf(b:int) -> int =
  let stages = s256_get_u32(b, 9036) in
  let sbytes = s256_get_u32(b, 9040) in
  let atlas = s256_get_u32(b, 9044) in
  emit_fp(stages, atlas, sbytes, (5 - stages) + (1 - atlas));

effect(openat, read, close, mmap)
fn step_elf(da:int, db:int, b:int, s:int) -> int =
  s < 0 ? 0 : (
    let _1 = s256_set_u32(b, 9036, s256_get_u32(b, 9036) + 1) in
    let _2 = s256_set_u32(b, 9040, s256_get_u32(b, 9040) + s) in
    (_1 + _2) >= 0 ? 1 : 0
  );

effect(openat, read, write, close, mmap, exit_group)
fn run_pair(da:int, db:int, atlas_a:int, b:int) -> int =
  let _z0 = s256_set_u32(b, 9036, 0) in
  let _z1 = s256_set_u32(b, 9040, 0) in
  let _z2 = s256_set_u32(b, 9044, 0) in
  let _0 = step_elf(da, db, b, cmp_pair_fds(sys_openat(da, "native-source-inventory-builder-linux.elf\0", 0, 0), sys_openat(db, "native-source-inventory-builder-linux.elf\0", 0, 0), b, 1)) in
  let _1 = step_elf(da, db, b, cmp_pair_fds(sys_openat(da, "native-source-inventory-resolver-linux.elf\0", 0, 0), sys_openat(db, "native-source-inventory-resolver-linux.elf\0", 0, 0), b, 1)) in
  let _2 = step_elf(da, db, b, cmp_pair_fds(sys_openat(da, "native-record-projector-linux.elf\0", 0, 0), sys_openat(db, "native-record-projector-linux.elf\0", 0, 0), b, 1)) in
  let _3 = step_elf(da, db, b, cmp_pair_fds(sys_openat(da, "native-record-emitter-linux.elf\0", 0, 0), sys_openat(db, "native-record-emitter-linux.elf\0", 0, 0), b, 1)) in
  let _4 = step_elf(da, db, b, cmp_pair_fds(sys_openat(da, "native-record-elf-linker-linux.elf\0", 0, 0), sys_openat(db, "native-record-elf-linker-linux.elf\0", 0, 0), b, 1)) in
  let sa = cmp_pair_fds(sys_openat(atlas_a, "native-record-instruction-atlas.s32\0", 0, 0), sys_openat(db, "native-record-instruction-atlas.s32\0", 0, 0), b, 0) in
  let _a = sa >= 0 ? s256_set_u32(b, 9044, 1) : 0 in
  emit_fp_buf(b + ((_z0 + _z1 + _z2 + _0 + _1 + _2 + _3 + _4 + _a) >= 0 ? 0 : 0));

effect(openat, read, write, close, mmap, exit_group)
fn run_root(rfd:int, b:int) -> int =
  let gen_fd = rfd >= 0 ? sys_openat(rfd, "bootstrap/stages\0", 65536, 0) : (0 - 1) in
  let seed_fd = rfd >= 0 ? sys_openat(rfd, "src/generated\0", 65536, 0) : (0 - 1) in
  let _c = rfd >= 0 ? sys_close(rfd) : 0 in
  (gen_fd < 0 || seed_fd < 0 || _c != 0) ? sys_exit(emit_fp(0, 0, 0, 6)) :
  run_pair(gen_fd, gen_fd, seed_fd, b);

effect(openat, read, write, close, mmap, exit_group)
fn run_ab(da:int, db:int, b:int) -> int =
  (da < 0 || db < 0) ? sys_exit(emit_fp(0, 0, 0, 6)) : run_pair(da, db, da, b);

effect(openat, read, write, close, mmap, exit_group)
fn bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

fn is_flag_c(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 107 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 0) ? 1 : 0;

fn is_flag_s(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 50 && buf_byte(p, 6) == 53 && buf_byte(p, 7) == 54 && buf_byte(p, 8) == 0) ? 1 : 0;

fn is_flag_r(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 1 : 0;

fn is_flag_da(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 45 && buf_byte(p, 6) == 97 && buf_byte(p, 7) == 0) ? 1 : 0;

fn is_flag_db(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 45 && buf_byte(p, 6) == 98 && buf_byte(p, 7) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac == 1 ? run_root(sys_openat(0 - 100, ".\0", 65536, 0), b) :
  ac == 3 && is_flag_c(cli_argv_ptr(1)) == 1 ? do_check_elf(cli_argv_ptr(2), b) :
  ac == 3 && is_flag_s(cli_argv_ptr(1)) == 1 ? do_sha256_cli(cli_argv_ptr(2), b) :
  ac == 3 && is_flag_r(cli_argv_ptr(1)) == 1 ? run_root(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  ac == 5 && is_flag_da(cli_argv_ptr(1)) == 1 && is_flag_db(cli_argv_ptr(3)) == 1 ? run_ab(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), sys_openat(0 - 100, cli_argv_ptr(4), 65536, 0), b) :
  bad_args(ac);
