import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/hash_io.gs"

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
fn w22_gs_verify_all_trees_master_91294f_is_hex_lower(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0;

effect(mmap)
fn w22_gs_verify_all_trees_master_91294f_ph_step(acc:int, i:int, b:int) -> int =
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let pt = rd_u32_le(b, 4352 + phoff + i * phent) in
  let hl = (acc % 2 == 1 || pt == 1) ? 1 : 0 in
  let hi = (((acc / 2) % 2) == 1 || pt == 3) ? 2 : 0 in
  let hd = (((acc / 4) % 2) == 1 || pt == 2) ? 4 : 0 in
  hl + hi + hd;

effect(mmap)
fn w22_gs_verify_all_trees_master_91294f_check_elf_hdr(b:int, got:int) -> int =
  (got < 64) ? 0 :
  (buf_byte(b, 4352) != 127 || buf_byte(b, 4353) != 69 || buf_byte(b, 4354) != 76 || buf_byte(b, 4355) != 70) ? 0 :
  (buf_byte(b, 4356) != 2 || buf_byte(b, 4357) != 1) ? 0 :
  (rd_u16_le(b, 4352 + 18) != 62) ? 0 :
  let phoff = rd_u64_le(b, 4352 + 32) in
  let phent = rd_u16_le(b, 4352 + 54) in
  let phnum = rd_u16_le(b, 4352 + 56) in
  (phent < 56 || phnum == 0 || phoff + phent * phnum > got) ? 0 :
  iterate(w22_gs_verify_all_trees_master_91294f_ph_step, phnum, 0, b) == 1 ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_verify_all_trees_master_91294f_do_check_elf(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz >= 64) ? 1 : 0 in
  let want = sz < 4096 ? sz : 4096 in
  let got = is_reg == 1 ? sys_read(fd, b + 4352, want) : 0 in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  let zok = (is_reg == 1 && got == want && cl == 0 && w22_gs_verify_all_trees_master_91294f_check_elf_hdr(b, got) == 1) ? 1 : 0 in
  let w = zok == 1
    ? sys_write(1, "{\"ok\":true,\"zeroDep\":true}\n", 27)
    : sys_write(1, "{\"ok\":false,\"zeroDep\":false}\n", 29) in
  sys_exit((zok == 1 && w > 0) ? 0 : (w >= 0 ? 1 : 1));

effect(openat, read, close, mmap)
fn w22_gs_verify_all_trees_master_91294f_hash_fd_stream(fd:int, b:int) -> int =
  let _in = s256_init(b) in
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fst == 0 && (mode / 4096) % 16 == 8 && sz <= 972800) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 75776, sz) : (0 - 1) in
  let cl = sys_close(fd) in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let _u = got > 0 ? sha256_feed_fast(b, b + 75776, got) : 0 in
  let _fn = s256_final_hex(b) in
  (_in + _u + _fn) >= 0 ? 1 : 1;

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_verify_all_trees_master_91294f_do_sha256_cli(path:int, b:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  let ok = fd >= 0 ? w22_gs_verify_all_trees_master_91294f_hash_fd_stream(fd, b) : 0 in
  let w = ok == 1 ? sys_write(1, b + 240, 64) : 0 in
  let nl = ok == 1 ? sys_write_byte(1, 10) : 0 in
  sys_exit((ok == 1 && w == 64 && nl >= 0) ? 0 : (w >= 0 ? 1 : 1));

fn w22_gs_verify_all_trees_master_91294f_eq_hex64_step(acc:int, i:int, b:int) -> int =
  (acc == 1 && buf_byte(b, 240 + i) == buf_byte(b, 8960 + i)) ? 1 : 0;

effect(mmap)
fn w22_gs_verify_all_trees_master_91294f_copy_rel_step(acc:int, i:int, b:int) -> int =
  let src = s256_get_u32(b, 9028) in
  let c = buf_byte(b, src + i) in
  let _w = buf_set_byte(b, 8448 + i, c) in
  acc + (_w & 0);

effect(mmap)
fn w22_gs_verify_all_trees_master_91294f_has_dotdot_step(acc:int, i:int, b:int) -> int =
  let rlen = s256_get_u32(b, 9024) in
  let c0 = buf_byte(b, 8448 + i) in
  let c1 = i + 1 < rlen ? buf_byte(b, 8448 + i + 1) : 0 in
  let prev = i == 0 ? 47 : buf_byte(b, 8448 + i - 1) in
  let next = i + 2 == rlen ? 47 : buf_byte(b, 8448 + i + 2) in
  (acc == 1 || (prev == 47 && c0 == 46 && c1 == 46 && next == 47)) ? 1 : 0;

effect(mmap)
fn w22_gs_verify_all_trees_master_91294f_check_hex_step(acc:int, i:int, b:int) -> int =
  let c = buf_byte(b, s256_get_u32(b, 9028) + i) in
  let _w = buf_set_byte(b, 8960 + i, c) in
  (acc == 1 && (((c >= 48 && c <= 57) || (c >= 97 && c <= 102)) ? 1 : 0) == 1 && _w >= 0) ? 1 : 0;

fn w22_gs_verify_all_trees_master_91294f_ends_with_elf(b:int, rlen:int) -> int =
  (rlen >= 4 &&
   buf_byte(b, 8448 + rlen - 4) == 46 &&
   buf_byte(b, 8448 + rlen - 3) == 101 &&
   buf_byte(b, 8448 + rlen - 2) == 108 &&
   buf_byte(b, 8448 + rlen - 1) == 102) ? 1 : 0;

effect(mmap)
fn copy_hdr_step(acc:int, i:int, b:int) -> int =
  let _w = buf_set_byte(b, 4352 + i, buf_byte(b, 75776 + i)) in
  acc + (_w & 0);

effect(mmap)
fn verify_elf_extra(b:int, mode:int, sz:int, rlen:int) -> int =
  let is_elf = w22_gs_verify_all_trees_master_91294f_ends_with_elf(b, rlen) in
  is_elf == 0 ? 0 :
  let _ec = s256_set_u32(b, 9048, s256_get_u32(b, 9048) + 1) in
  let xok = (mode & 73) != 0 ? 1 : 0 in
  let _ex = xok == 1 ? s256_set_u32(b, 9056, s256_get_u32(b, 9056) + 1) : 0 in
  let hlen = sz < 4096 ? sz : 4096 in
  let _ch = iterate(copy_hdr_step, hlen, 0, b) in
  let zok = w22_gs_verify_all_trees_master_91294f_check_elf_hdr(b, hlen + (_ch & 0)) == 1 ? 1 : 0 in
  let _zl = zok == 1 ? s256_set_u32(b, 9060, s256_get_u32(b, 9060) + 1) : 0 in
  let ef = (xok == 0 ? 1 : 0) + (zok == 0 ? 1 : 0) in
  let _ef = ef > 0 ? s256_set_u32(b, 9044, s256_get_u32(b, 9044) + ef) : 0 in
  (_ec + _ex + _zl + _ef) >= 0 ? 1 : 0;

effect(openat, read, close, mmap)
fn w22_gs_verify_all_trees_master_91294f_verify_one_entry(b:int, lstart:int, llen:int, dir_fd:int) -> int =
  (llen < 67 || buf_byte(b, lstart + 64) != 32) ? 0 :
  let sp2 = buf_byte(b, lstart + 65) in
  (sp2 != 32 && sp2 != 42) ? 0 :
  let _u0 = s256_set_u32(b, 9028, lstart) in
  let hex_ok = iterate(w22_gs_verify_all_trees_master_91294f_check_hex_step, 64 + (_u0 & 0), 1, b) in
  hex_ok == 0 ? 0 :
  let rlen = llen - 66 in
  (rlen <= 0 || rlen >= 500) ? 0 :
  let _u1 = s256_set_u32(b, 9028, lstart + 66) in
  let _c0 = iterate(w22_gs_verify_all_trees_master_91294f_copy_rel_step, rlen + (_u1 & 0), 0, b) in
  let _z0 = buf_set_byte(b, 8448 + rlen, 0) in
  let _u2 = s256_set_u32(b, 9024, rlen) in
  let bad_rel = (buf_byte(b, 8448) == 47 || iterate(w22_gs_verify_all_trees_master_91294f_has_dotdot_step, rlen + (_c0 + _z0 + _u2) * 0, 0, b) == 1) ? 1 : 0 in
  bad_rel == 1 ? 0 :
  let fd = sys_openat(dir_fd, b + 8448, 0, 0) in
  let fst = fd >= 0 ? sys_fstat(fd, b + 4096) : (0 - 1) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let is_reg = (fd >= 0 && fst == 0 && (mode / 4096) % 16 == 8 && sz <= 972800) ? 1 : 0 in
  let got = is_reg == 1 ? sys_read(fd, b + 75776, sz) : (0 - 1) in
  let cl = fd >= 0 ? sys_close(fd) : 0 in
  (is_reg == 0 || got != sz || cl != 0) ? 0 :
  let _in = s256_init(b) in
  let _u = got > 0 ? sha256_feed_fast(b, b + 75776, got) : 0 in
  let _fn = s256_final_hex(b) in
  let heq = iterate(w22_gs_verify_all_trees_master_91294f_eq_hex64_step, 64 + ((_in + _u + _fn) >= 0 ? 0 : 0), 1, b) in
  let _ex = verify_elf_extra(b, mode, sz, rlen) in
  (heq == 1 && _ex >= 0) ? 1 : (_ex >= 0 ? 0 : 0);

effect(openat, read, close, mmap)
fn w22_gs_verify_all_trees_master_91294f_scan_line_step(acc:int, i:int, b:int) -> int =
  let sums_len = s256_get_u32(b, 9032) in
  let lstart = acc in
  let is_eol = (i == sums_len || buf_byte(b, 9216 + i) == 10) ? 1 : 0 in
  is_eol == 0 ? lstart :
  let raw_len = i - lstart in
  let llen = (raw_len > 0 && buf_byte(b, 9216 + i - 1) == 13) ? raw_len - 1 : raw_len in
  let skip = (llen == 0 || buf_byte(b, 9216 + lstart) == 35) ? 1 : 0 in
  let raw_rfd = s256_get_u32(b, 9052) in
  let dir_fd = raw_rfd == 999999 ? (0 - 100) : raw_rfd in
  let _e = skip == 0 ? s256_set_u32(b, 9036, s256_get_u32(b, 9036) + 1) : 0 in
  let vok = skip == 0 ? w22_gs_verify_all_trees_master_91294f_verify_one_entry(b, 9216 + lstart, llen, dir_fd) : 0 in
  let _p = (skip == 0 && vok == 1) ? s256_set_u32(b, 9040, s256_get_u32(b, 9040) + 1) : 0 in
  let _f = (skip == 0 && vok == 0) ? s256_set_u32(b, 9044, s256_get_u32(b, 9044) + 1) : 0 in
  (i + 1) + ((_e + _p + _f) >= 0 ? 0 : 0);

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_verify_all_trees_master_91294f_emit_result(b:int, cd:int) -> int =
  let entries = s256_get_u32(b, 9036) in
  let pass = s256_get_u32(b, 9040) in
  let ec = s256_get_u32(b, 9048) in
  let ex = s256_get_u32(b, 9056) in
  let zl = s256_get_u32(b, 9060) in
  let failed = s256_get_u32(b, 9044) + (cd == 0 ? 0 : 1) in
  let ok = (entries > 0 && failed == 0 && pass == entries && ex == ec && zl == ec) ? 1 : 0 in
  let w0 = sys_write(1, "{\"ok\":", 6) in
  let w1 = ok == 1 ? sys_write(1, "true,\"entries\":", 15) : sys_write(1, "false,\"entries\":", 16) in
  let w2 = sys_write_i64(1, entries) in
  let w3 = sys_write(1, ",\"pass\":", 8) in
  let w4 = sys_write_i64(1, pass) in
  let w5 = sys_write(1, ",\"elfChecked\":", 14) in
  let w6 = sys_write_i64(1, ec) in
  let w7 = sys_write(1, ",\"execOk\":", 10) in
  let w8 = sys_write_i64(1, ex) in
  let w9 = sys_write(1, ",\"zeroLibc\":", 12) in
  let wa = sys_write_i64(1, zl) in
  let wb = sys_write(1, ",\"failed\":", 10) in
  let wc = sys_write_i64(1, failed) in
  let wd = sys_write(1, "}\n", 2) in
  let wok = (w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + wa + wb + wc + wd) > 0 ? 1 : 0 in
  sys_exit((ok == 1 && wok == 1) ? 0 : (wok >= 0 ? 1 : 1));

effect(openat, read, write, close, mmap, exit_group)
fn run_verify_dir(dir_fd:int, b:int) -> int =
  let mfd = dir_fd >= 0 ? sys_openat(dir_fd, "SHA256SUMS\0", 0, 0) : (0 - 1) in
  let fst = mfd >= 0 ? sys_fstat(mfd, b + 4096) : (0 - 1) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let ok = (mfd >= 0 && fst == 0 && sz > 0 && sz <= 65536) ? 1 : 0 in
  let got = ok == 1 ? sys_read(mfd, b + 9216, sz) : 0 in
  let cl = mfd >= 0 ? sys_close(mfd) : 0 in
  (ok == 0 || got != sz || cl != 0) ? (
    let cd = dir_fd >= 0 ? sys_close(dir_fd) : 0 in
    let w = sys_write(1, "{\"ok\":false,\"entries\":0,\"pass\":0,\"elfChecked\":0,\"execOk\":0,\"zeroLibc\":0,\"failed\":1}\n", 84) in
    sys_exit((w + cd) >= 0 ? 1 : 1)
  ) :
  let _r = s256_set_u32(b, 9052, dir_fd < 0 ? 999999 : dir_fd) in
  let _l = s256_set_u32(b, 9032, got) in
  let _e = s256_set_u32(b, 9036, 0) in
  let _p = s256_set_u32(b, 9040, 0) in
  let _f = s256_set_u32(b, 9044, 0) in
  let _ec = s256_set_u32(b, 9048, 0) in
  let _ex = s256_set_u32(b, 9056, 0) in
  let _zl = s256_set_u32(b, 9060, 0) in
  let _s = iterate(w22_gs_verify_all_trees_master_91294f_scan_line_step, got + 1 + ((_r + _l + _e + _p + _f + _ec + _ex + _zl) >= 0 ? 0 : 0), 0, b) in
  let cd = dir_fd >= 0 ? sys_close(dir_fd) : 0 in
  w22_gs_verify_all_trees_master_91294f_emit_result(b, cd + ((_s >= 0) ? 0 : 0));

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_verify_all_trees_master_91294f_bad_args(x:int) -> int =
  let w = sys_write(2, "{\"ok\":false,\"error\":\"bad args\"}\n", 32) in
  sys_exit(w >= 0 ? 2 : 2);

fn w22_gs_verify_all_trees_master_91294f_is_flag_c(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 99 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 101 && buf_byte(p, 5) == 99 && buf_byte(p, 6) == 107 && buf_byte(p, 7) == 45 && buf_byte(p, 8) == 101 && buf_byte(p, 9) == 108 && buf_byte(p, 10) == 102 && buf_byte(p, 11) == 0) ? 1 : 0;

fn w22_gs_verify_all_trees_master_91294f_is_flag_s(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 115 && buf_byte(p, 3) == 104 && buf_byte(p, 4) == 97 && buf_byte(p, 5) == 50 && buf_byte(p, 6) == 53 && buf_byte(p, 7) == 54 && buf_byte(p, 8) == 0) ? 1 : 0;

fn w22_gs_verify_all_trees_master_91294f_is_flag_r(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 114 && buf_byte(p, 3) == 111 && buf_byte(p, 4) == 111 && buf_byte(p, 5) == 116 && buf_byte(p, 6) == 0) ? 1 : 0;

fn w22_gs_verify_all_trees_master_91294f_is_flag_d(p:int) -> int =
  (buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 100 && buf_byte(p, 3) == 105 && buf_byte(p, 4) == 114 && buf_byte(p, 5) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
fn close_and_verify(rfd:int, dfd:int, b:int) -> int =
  let cr = rfd >= 0 ? sys_close(rfd) : 0 in
  run_verify_dir(cr == 0 ? dfd : (0 - 1), b);

effect(openat, read, write, close, mmap, exit_group)
fn w22_gs_verify_all_trees_master_91294f_run_root(rfd:int, b:int) -> int =
  close_and_verify(rfd, rfd >= 0 ? sys_openat(rfd, "integration/all-trees-master-gate\0", 65536, 0) : (0 - 1), b);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let b = sys_mmap_rw(1048576) in
  let ac = cli_argc() in
  ac == 1 ? w22_gs_verify_all_trees_master_91294f_run_root(sys_openat(0 - 100, ".\0", 65536, 0), b) :
  ac == 3 && w22_gs_verify_all_trees_master_91294f_is_flag_c(cli_argv_ptr(1)) == 1 ? w22_gs_verify_all_trees_master_91294f_do_check_elf(cli_argv_ptr(2), b) :
  ac == 3 && w22_gs_verify_all_trees_master_91294f_is_flag_s(cli_argv_ptr(1)) == 1 ? w22_gs_verify_all_trees_master_91294f_do_sha256_cli(cli_argv_ptr(2), b) :
  ac == 3 && w22_gs_verify_all_trees_master_91294f_is_flag_d(cli_argv_ptr(1)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  ac == 3 && w22_gs_verify_all_trees_master_91294f_is_flag_r(cli_argv_ptr(1)) == 1 ? w22_gs_verify_all_trees_master_91294f_run_root(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  ac == 5 && w22_gs_verify_all_trees_master_91294f_is_flag_r(cli_argv_ptr(1)) == 1 && w22_gs_verify_all_trees_master_91294f_is_flag_d(cli_argv_ptr(3)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(4), 65536, 0), b) :
  ac == 5 && w22_gs_verify_all_trees_master_91294f_is_flag_d(cli_argv_ptr(1)) == 1 && w22_gs_verify_all_trees_master_91294f_is_flag_r(cli_argv_ptr(3)) == 1 ? run_verify_dir(sys_openat(0 - 100, cli_argv_ptr(2), 65536, 0), b) :
  w22_gs_verify_all_trees_master_91294f_bad_args(ac);
