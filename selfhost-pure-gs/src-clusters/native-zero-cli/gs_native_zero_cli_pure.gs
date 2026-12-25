// Pure-GS Zero-Libc Deterministic Core for native-zero-cli cluster
// Mirrors all deterministic validators/parsers/classifiers/ELF-audit/SHA-256 primitives
// of gs_native_zero_cli.c (without modifying the C reference).
//   op  0: validate_nonneg_int_digit(c) -> 1/0
//   op  1: parse_nonneg_int_step(acc, c) -> next acc or -1 on invalid/overflow (>9007199254740991)
//   op  2: is_ident_char(c) -> 1/0 ([a-zA-Z0-9_])
//   op  3: is_blank_char(c) -> 1/0 (' ', '\t', '\n', '\r')
//   op  4: is_escaped_nul_pair(c0, c1) -> 1/0 ("\\0")
//   op  5: rotr32(x, n) -> 32-bit right rotate
//   op  6: sha256_ch(x, y, z) -> Ch(x,y,z) mod 2^32
//   op  7: sha256_maj(x, y, z) -> Maj(x,y,z) mod 2^32
//   op  8: sha256_bsig0(x) -> Sigma0(x) mod 2^32
//   op  9: sha256_bsig1(x) -> Sigma1(x) mod 2^32
//   op 10: sha256_ssig0(x) -> sigma0(x) mod 2^32
//   op 11: sha256_ssig1(x) -> sigma1(x) mod 2^32
//   op 12: check_elf_magic(b0, b1, b2, b3) -> 1/0 (0x7f 'E' 'L' 'F')
//   op 13: check_elf_zero_dep(ei_class, e_machine, has_interp, has_dyn, needed_cnt) -> 1/0
//   op 14: classify_elf_class(ei_class) -> 64 / 32 / 0
//   op 15: check_elf_machine(e_machine) -> 1 iff 62 (x86-64)
//   op 16: extract_pkg_target_slashes(first_byte) -> 2 if '@' else 1
//   op 17: extract_pkg_is_excluded(len, c0, c1, c2, c3, c4) -> 1/0 (empty, ./, /, node:, file:)
//   op 18: check_pkg_len(p, cap) -> 1 iff p > 0 && p < cap
//   op 19: audit_zero_dep(st_cnt) -> 1 iff st_cnt == 0
//   op 20: audit_strict_zero_dep(st_cnt, dy_cnt, rq_cnt) -> 1 iff all 0
//   op 21: check_flag_arg_ok(flag_kind, has_next, val_is_nonneg_int) -> 1/0
//          flag_kind: 0=bool, 1=string, 2=nonneg_int, 3=positional
//   op 22: check_dispatch_argc(cmd_id, npos) -> 1/0
//          cmd_id: 0=help/mcp/dep-audit/audit, 1=elf-audit/pack-zero-dist/outline/diagnose/repair,
//                  2=compile-elf/compile-http-elf/slice
//   op 23: check_dist_out_code(is_blank, has_nul, is_abs, is_root, is_forbidden,
//                              is_top_child, eq_src, eq_repo, is_anc_src, is_in_src) -> 0..10
//   op 24: check_dist_out_ok(...) -> 1 iff code == 0 (safe)
//   op 25: check_pct1_tenths(num, den) -> (den == 0) ? 0 : (num * 1000) / den
//   op 26: check_dyn_tag_needed(tag) -> -1 (DT_NULL), 1 (DT_NEEDED), 0 (other)
//   op 27: check_phdr_type(p_type) -> 1 (PT_INTERP=3), 2 (PT_DYNAMIC=2), 0 (other)
//   op 28: check_shdr_type(sh_type) -> 1 (SHT_DYNAMIC=6), 0 (other)
//   op 29: check_json_escape_kind(c) -> 1='"', 2='\\', 3='\n', 4='\r', 5='\t', 6=ctrl(<32), 0=plain
//   op 30: check_pos_limit(npos) -> 1 iff npos >= 0 && npos < 64
//   op 31: check_file_buf_cap(sz) -> 1 iff 64 <= sz <= 2097152
//   op 32: parse_nonneg_int_seq4(d0, d1, d2, d3) -> parsed 4-digit nonneg int or -1
//   op 33: check_o_nofollow_flag() -> 131072 (0400000)
//   op 34: check_max_seen_closure(cnt) -> 1 iff 0 <= cnt < 1024
//   op 35: check_max_file_pkgs(cnt) -> 1 iff 0 <= cnt < 32
//   op 99: selftest() -> returns 36 iff all 36/36 checks pass
// Compiler: gs_driver_p3.elf --det-compile <in.gs> <out.elf> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.

fn nz_is_digit(c:int) -> int =
  (c < 48) ? 0 : (c > 57) ? 0 : 1;

fn nz_parse_int_step(acc:int, c:int) -> int =
  (acc < 0) ? (0 - 1) :
  (nz_is_digit(c) == 0) ? (0 - 1) :
  (acc > (9007199254740991 - (c - 48)) / 10) ? (0 - 1) :
  (acc * 10 + (c - 48));

fn nz_is_ident(c:int) -> int =
  (c >= 97 && c <= 122) ? 1 :
  (c >= 65 && c <= 90) ? 1 :
  (c >= 48 && c <= 57) ? 1 :
  (c == 95) ? 1 : 0;

fn nz_is_blank(c:int) -> int =
  (c == 32) ? 1 :
  (c == 9) ? 1 :
  (c == 10) ? 1 :
  (c == 13) ? 1 : 0;

fn nz_is_esc_nul(c0:int, c1:int) -> int =
  (c0 == 92 && c1 == 48) ? 1 : 0;

fn nz_u32(x:int) -> int = x & 4294967295;

fn nz_rotr32(x:int, n:int) -> int =
  let u = nz_u32(x) in
  let s = n & 31 in
  (s == 0) ? u : nz_u32((u >> s) | (u << (32 - s)));

fn nz_sha_ch(x:int, y:int, z:int) -> int =
  let ux = nz_u32(x) in
  nz_u32((ux & nz_u32(y)) ^ ((ux ^ 4294967295) & nz_u32(z)));

fn nz_sha_maj(x:int, y:int, z:int) -> int =
  let ux = nz_u32(x) in
  let uy = nz_u32(y) in
  let uz = nz_u32(z) in
  nz_u32((ux & uy) ^ (ux & uz) ^ (uy & uz));

fn nz_sha_bsig0(x:int) -> int =
  nz_u32(nz_rotr32(x, 2) ^ nz_rotr32(x, 13) ^ nz_rotr32(x, 22));

fn nz_sha_bsig1(x:int) -> int =
  nz_u32(nz_rotr32(x, 6) ^ nz_rotr32(x, 11) ^ nz_rotr32(x, 25));

fn nz_sha_ssig0(x:int) -> int =
  nz_u32(nz_rotr32(x, 7) ^ nz_rotr32(x, 18) ^ (nz_u32(x) >> 3));

fn nz_sha_ssig1(x:int) -> int =
  nz_u32(nz_rotr32(x, 17) ^ nz_rotr32(x, 19) ^ (nz_u32(x) >> 10));

fn nz_check_elf_magic(b0:int, b1:int, b2:int, b3:int) -> int =
  (b0 == 127 && b1 == 69 && b2 == 76 && b3 == 70) ? 1 : 0;

fn nz_check_elf_zero_dep(ei_class:int, e_machine:int, has_interp:int, has_dyn:int, needed_cnt:int) -> int =
  (ei_class == 2 && e_machine == 62 && has_interp == 0 && has_dyn == 0 && needed_cnt == 0) ? 1 : 0;

fn nz_classify_elf_class(ei_class:int) -> int =
  (ei_class == 2) ? 64 : (ei_class == 1) ? 32 : 0;

fn nz_check_elf_machine(e_machine:int) -> int =
  (e_machine == 62) ? 1 : 0;

fn nz_pkg_target_slashes(c0:int) -> int =
  (c0 == 64) ? 2 : 1;

fn nz_pkg_is_excluded(len:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (len <= 0) ? 1 :
  (c0 == 46 || c0 == 47) ? 1 :
  (len >= 5 && c0 == 110 && c1 == 111 && c2 == 100 && c3 == 101 && c4 == 58) ? 1 :
  (len >= 5 && c0 == 102 && c1 == 105 && c2 == 108 && c3 == 101 && c4 == 58) ? 1 :
  0;

fn nz_check_pkg_len(p:int, cap:int) -> int =
  (p > 0 && p < cap) ? 1 : 0;

fn nz_audit_zero_dep(st_cnt:int) -> int =
  (st_cnt == 0) ? 1 : 0;

fn nz_audit_strict_zero_dep(st_cnt:int, dy_cnt:int, rq_cnt:int) -> int =
  (st_cnt == 0 && dy_cnt == 0 && rq_cnt == 0) ? 1 : 0;

fn nz_check_flag_arg(flag_kind:int, has_next:int, val_ok:int) -> int =
  (flag_kind == 0) ? 1 :
  (flag_kind == 1) ? ((has_next != 0) ? 1 : 0) :
  (flag_kind == 2) ? ((has_next != 0 && val_ok != 0) ? 1 : 0) :
  (flag_kind == 3) ? 1 : 0;

fn nz_check_dispatch_argc(cmd_id:int, npos:int) -> int =
  (cmd_id == 0) ? 1 :
  (cmd_id == 1) ? ((npos >= 1) ? 1 : 0) :
  (cmd_id == 2) ? ((npos >= 2) ? 1 : 0) : 0;

fn nz_dist_out_code(is_blank:int, has_nul:int, is_abs:int, is_root:int, is_forb:int,
                    is_top:int, eq_src:int, eq_repo:int, anc_src:int, in_src:int) -> int =
  (is_blank != 0) ? 1 :
  (has_nul != 0) ? 2 :
  (is_abs == 0) ? 3 :
  (is_root != 0) ? 4 :
  (is_forb != 0) ? 5 :
  (is_top != 0) ? 6 :
  (eq_src != 0) ? 7 :
  (eq_repo != 0) ? 8 :
  (anc_src != 0) ? 9 :
  (in_src != 0) ? 10 : 0;

fn nz_dist_out_ok(is_blank:int, has_nul:int, is_abs:int, is_root:int, is_forb:int,
                  is_top:int, eq_src:int, eq_repo:int, anc_src:int, in_src:int) -> int =
  (nz_dist_out_code(is_blank, has_nul, is_abs, is_root, is_forb, is_top, eq_src, eq_repo, anc_src, in_src) == 0) ? 1 : 0;

fn nz_pct1_tenths(num:int, den:int) -> int =
  (den <= 0) ? 0 : (num * 1000) / den;

fn nz_dyn_tag_needed(tag:int) -> int =
  (tag == 0) ? (0 - 1) : (tag == 1) ? 1 : 0;

fn nz_phdr_type(p_type:int) -> int =
  (p_type == 3) ? 1 : (p_type == 2) ? 2 : 0;

fn nz_shdr_type(sh_type:int) -> int =
  (sh_type == 6) ? 1 : 0;

fn nz_json_esc_kind(c:int) -> int =
  (c == 34) ? 1 :
  (c == 92) ? 2 :
  (c == 10) ? 3 :
  (c == 13) ? 4 :
  (c == 9) ? 5 :
  (c >= 0 && c < 32) ? 6 : 0;

fn nz_pos_limit(npos:int) -> int =
  (npos >= 0 && npos < 64) ? 1 : 0;

fn nz_file_buf_cap(sz:int) -> int =
  (sz >= 64 && sz <= 2097152) ? 1 : 0;

fn nz_parse_seq4(d0:int, d1:int, d2:int, d3:int) -> int =
  let a1 = nz_parse_int_step(0, d0) in
  let a2 = nz_parse_int_step(a1, d1) in
  let a3 = nz_parse_int_step(a2, d2) in
  nz_parse_int_step(a3, d3);

fn nz_o_nofollow() -> int = 131072;

fn nz_max_seen_closure(cnt:int) -> int =
  (cnt >= 0 && cnt < 1024) ? 1 : 0;

fn nz_max_file_pkgs(cnt:int) -> int =
  (cnt >= 0 && cnt < 32) ? 1 : 0;

// --- Selftest (36 checks) ---
fn nz_st_a() -> int =
  ((nz_is_digit(48) == 1) ? 1 : 0) +
  ((nz_is_digit(58) == 0) ? 1 : 0) +
  ((nz_parse_int_step(12, 51) == 123) ? 1 : 0) +
  ((nz_parse_int_step(0, 45) == (0 - 1)) ? 1 : 0) +
  ((nz_is_ident(95) == 1) ? 1 : 0) +
  ((nz_is_ident(45) == 0) ? 1 : 0);

fn nz_st_b() -> int =
  ((nz_is_blank(32) == 1) ? 1 : 0) +
  ((nz_is_blank(97) == 0) ? 1 : 0) +
  ((nz_is_esc_nul(92, 48) == 1) ? 1 : 0) +
  ((nz_rotr32(1, 1) == 2147483648) ? 1 : 0) +
  ((nz_sha_ch(1, 1, 0) == 1) ? 1 : 0) +
  ((nz_sha_maj(1, 1, 0) == 1) ? 1 : 0);

fn nz_st_c() -> int =
  ((nz_sha_bsig0(0) == 0) ? 1 : 0) +
  ((nz_sha_bsig1(0) == 0) ? 1 : 0) +
  ((nz_sha_ssig0(0) == 0) ? 1 : 0) +
  ((nz_sha_ssig1(0) == 0) ? 1 : 0) +
  ((nz_check_elf_magic(127, 69, 76, 70) == 1) ? 1 : 0) +
  ((nz_check_elf_zero_dep(2, 62, 0, 0, 0) == 1) ? 1 : 0);

fn nz_st_d() -> int =
  ((nz_classify_elf_class(2) == 64) ? 1 : 0) +
  ((nz_check_elf_machine(62) == 1) ? 1 : 0) +
  ((nz_pkg_target_slashes(64) == 2) ? 1 : 0) +
  ((nz_pkg_is_excluded(7, 110, 111, 100, 101, 58) == 1) ? 1 : 0) +
  ((nz_check_pkg_len(10, 256) == 1) ? 1 : 0) +
  ((nz_audit_zero_dep(0) == 1) ? 1 : 0);

fn nz_st_e() -> int =
  ((nz_audit_strict_zero_dep(0, 0, 0) == 1) ? 1 : 0) +
  ((nz_check_flag_arg(2, 1, 1) == 1) ? 1 : 0) +
  ((nz_check_dispatch_argc(2, 2) == 1) ? 1 : 0) +
  ((nz_dist_out_code(0, 0, 1, 0, 0, 0, 0, 0, 0, 0) == 0) ? 1 : 0) +
  ((nz_dist_out_ok(0, 0, 1, 0, 1, 0, 0, 0, 0, 0) == 0) ? 1 : 0) +
  ((nz_pct1_tenths(1, 2) == 500) ? 1 : 0);

fn nz_st_f() -> int =
  ((nz_dyn_tag_needed(1) == 1) ? 1 : 0) +
  ((nz_phdr_type(3) == 1) ? 1 : 0) +
  ((nz_shdr_type(6) == 1) ? 1 : 0) +
  ((nz_json_esc_kind(34) == 1) ? 1 : 0) +
  ((nz_parse_seq4(56, 48, 56, 48) == 8080) ? 1 : 0) +
  ((nz_o_nofollow() == 131072) ? 1 : 0);

fn nz_selftest() -> int =
  ((nz_st_a() + nz_st_b()) + (nz_st_c() + nz_st_d())) + (nz_st_e() + nz_st_f());

// --- Dispatchers ---
fn nz_disp_0_11(s0:int, s1:int, s2:int, s3:int) -> int =
  (s0 == 0) ? nz_is_digit(s1) :
  (s0 == 1) ? nz_parse_int_step(s1, s2) :
  (s0 == 2) ? nz_is_ident(s1) :
  (s0 == 3) ? nz_is_blank(s1) :
  (s0 == 4) ? nz_is_esc_nul(s1, s2) :
  (s0 == 5) ? nz_rotr32(s1, s2) :
  (s0 == 6) ? nz_sha_ch(s1, s2, s3) :
  (s0 == 7) ? nz_sha_maj(s1, s2, s3) :
  (s0 == 8) ? nz_sha_bsig0(s1) :
  (s0 == 9) ? nz_sha_bsig1(s1) :
  (s0 == 10) ? nz_sha_ssig0(s1) :
  nz_sha_ssig1(s1);

fn nz_disp_12_22(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int) -> int =
  (s0 == 12) ? nz_check_elf_magic(s1, s2, s3, s4) :
  (s0 == 13) ? nz_check_elf_zero_dep(s1, s2, s3, s4, s5) :
  (s0 == 14) ? nz_classify_elf_class(s1) :
  (s0 == 15) ? nz_check_elf_machine(s1) :
  (s0 == 16) ? nz_pkg_target_slashes(s1) :
  (s0 == 17) ? nz_pkg_is_excluded(s1, s2, s3, s4, s5, s6) :
  (s0 == 18) ? nz_check_pkg_len(s1, s2) :
  (s0 == 19) ? nz_audit_zero_dep(s1) :
  (s0 == 20) ? nz_audit_strict_zero_dep(s1, s2, s3) :
  (s0 == 21) ? nz_check_flag_arg(s1, s2, s3) :
  nz_check_dispatch_argc(s1, s2);

fn nz_disp_23_35(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int) -> int =
  (s0 == 23) ? nz_dist_out_code(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10) :
  (s0 == 24) ? nz_dist_out_ok(s1, s2, s3, s4, s5, s6, s7, s8, s9, s10) :
  (s0 == 25) ? nz_pct1_tenths(s1, s2) :
  (s0 == 26) ? nz_dyn_tag_needed(s1) :
  (s0 == 27) ? nz_phdr_type(s1) :
  (s0 == 28) ? nz_shdr_type(s1) :
  (s0 == 29) ? nz_json_esc_kind(s1) :
  (s0 == 30) ? nz_pos_limit(s1) :
  (s0 == 31) ? nz_file_buf_cap(s1) :
  (s0 == 32) ? nz_parse_seq4(s1, s2, s3, s4) :
  (s0 == 33) ? nz_o_nofollow() :
  (s0 == 34) ? nz_max_seen_closure(s1) :
  (s0 == 35) ? nz_max_file_pkgs(s1) :
  (0 - 1);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 == 99) ? nz_selftest() :
  (s0 < 0) ? (0 - 1) :
  (s0 <= 11) ? nz_disp_0_11(s0, s1, s2, s3) :
  (s0 <= 22) ? nz_disp_12_22(s0, s1, s2, s3, s4, s5, s6) :
  (s0 <= 35) ? nz_disp_23_35(s0, s1, s2, s3, s4, s5, s6, s7, s8, s9, s10) :
  (0 - 1);
