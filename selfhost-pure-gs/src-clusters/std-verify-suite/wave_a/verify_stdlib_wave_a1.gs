import std/fmt
import std/regex
import std/tls13
import std/url
import std/json
import std/http1
import std/utf8
import std/base64
import std/cli
import std/path
import std/csv
import std/hex
import std/time
import std/ip
import std/semver

// Pure-GS Zero-Libc Gate for std/verify_stdlib_suite.c Wave A1 (sections 1..15, 148 checks)
// Section 01: std/fmt (22 checks)
fn sec01_fmt() -> int =
  (std_fmt_hex_nibble(0) == 48 ? 1 : 0) +
  (std_fmt_hex_nibble(9) == 57 ? 1 : 0) +
  (std_fmt_hex_nibble(10) == 97 ? 1 : 0) +
  (std_fmt_hex_nibble(15) == 102 ? 1 : 0) +
  (std_fmt_hex_nibble(16) == -1 ? 1 : 0) +
  (std_fmt_hex_nibble(-1) == -1 ? 1 : 0) +
  (std_fmt_hex_nibble_upper(10) == 65 ? 1 : 0) +
  (std_fmt_hex_nibble_upper(15) == 70 ? 1 : 0) +
  (std_fmt_hex_nibble_upper(16) == -1 ? 1 : 0) +
  (std_fmt_dec_digit_at(12345, 100) == 51 ? 1 : 0) +
  (std_fmt_dec_digit_at(-42, 10) == 52 ? 1 : 0) +
  (std_fmt_dec_digit_at(9, 0) == -1 ? 1 : 0) +
  (std_fmt_pad_width(3, 10) == 7 ? 1 : 0) +
  (std_fmt_pad_width(10, 3) == 0 ? 1 : 0) +
  (std_fmt_needs_json_escape(34) == 1 ? 1 : 0) +
  (std_fmt_needs_json_escape(92) == 1 ? 1 : 0) +
  (std_fmt_needs_json_escape(65) == 0 ? 1 : 0) +
  (std_fmt_escape_len(10) == 2 ? 1 : 0) +
  (std_fmt_escape_len(1) == 6 ? 1 : 0) +
  (std_fmt_escape_len(65) == 1 ? 1 : 0) +
  (std_fmt_csv_needs_quote(44) == 1 && std_fmt_csv_needs_quote(65) == 0 ? 1 : 0) +
  (std_fmt_base64_padded_len(3) == 4 && std_fmt_hex_byte_len(4) == 8 && std_fmt_base_valid(16) == 1 ? 1 : 0);

// Section 02: std/regex (9 checks)
fn sec02_regex() -> int =
  (std_regex_max_states() == 256 ? 1 : 0) +
  (std_regex_max_step_budget() == 16777216 ? 1 : 0) +
  (std_regex_pike_max_slots() == 16 ? 1 : 0) +
  (std_regex_max_repeat() == 256 ? 1 : 0) +
  (std_regex_op_split() == 256 ? 1 : 0) +
  (std_regex_op_match() == 257 ? 1 : 0) +
  (std_regex_op_any() == 258 ? 1 : 0) +
  (std_regex_is_quantifier(42) == 1 && std_regex_is_quantifier(43) == 1 ? 1 : 0) +
  (std_regex_is_quantifier(65) == 0 ? 1 : 0);

// Section 03: std/tls13 (9 checks)
fn sec03_tls13() -> int =
  (std_tls13_legacy_version() == 771 ? 1 : 0) +
  (std_tls13_version() == 772 ? 1 : 0) +
  (std_tls13_ct_valid(22) == 1 && std_tls13_ct_valid(19) == 0 ? 1 : 0) +
  (std_tls13_cipher_suite_valid(4865) == 1 && std_tls13_cipher_suite_valid(4867) == 1 ? 1 : 0) +
  (std_tls13_key_len_for_suite(4865) == 16 && std_tls13_key_len_for_suite(4866) == 32 ? 1 : 0) +
  (std_tls13_record_len_ok(23, 771, 16640) == 1 ? 1 : 0) +
  (std_tls13_record_len_ok(23, 771, 16641) == 0 ? 1 : 0) +
  (std_tls13_hkdf_label_len(7, 32) == 49 ? 1 : 0) +
  (std_tls13_hs_type_valid(11) == 1 && std_tls13_hs_type_valid(15) == 1 ? 1 : 0);

// Section 04: std/url (8 checks)
fn sec04_url() -> int =
  (std_url_max_len() == 2048 && std_url_max_port() == 65535 ? 1 : 0) +
  (std_url_is_ctrl_or_crlf(13) == 1 && std_url_is_ctrl_or_crlf(10) == 1 ? 1 : 0) +
  (std_url_is_ctrl_or_crlf(65) == 0 ? 1 : 0) +
  (std_url_is_scheme_head(104) == 1 && std_url_is_scheme_head(49) == 0 ? 1 : 0) +
  (std_url_is_port_valid(443) == 1 && std_url_is_port_valid(0) == 0 ? 1 : 0) +
  (std_url_is_port_valid(65536) == 0 ? 1 : 0) +
  (std_url_default_port(1, 0, 0) == 443 ? 1 : 0) +
  (std_url_userinfo_rejected(1, 0) == 1 && std_url_userinfo_rejected(1, 1) == 0 ? 1 : 0);

// Section 05: std/json (9 checks)
fn sec05_json() -> int =
  (std_json_header_words() == 16 && std_json_node_words() == 10 ? 1 : 0) +
  (std_json_ws(32) == 1 && std_json_ws(9) == 1 && std_json_ws(10) == 1 ? 1 : 0) +
  (std_json_ws(65) == 0 ? 1 : 0) +
  (std_json_digit(48) == 1 && std_json_digit(57) == 1 && std_json_digit(47) == 0 ? 1 : 0) +
  (std_json_hex(48) == 0 && std_json_hex(102) == 15 && std_json_hex(70) == 15 ? 1 : 0) +
  (std_json_hex(103) == -1 ? 1 : 0) +
  (std_json_status_ok() == 1 && std_json_status_malformed() == 2 ? 1 : 0) +
  (std_json_status_oom() == 3 && std_json_status_partial() == 4 ? 1 : 0) +
  (std_json_arena_words(4) == 56 ? 1 : 0);

// Section 06: std/http1 (10 checks)
fn sec06_http1() -> int =
  (std_http1_version_minor() == 1 ? 1 : 0) +
  (std_http1_max_request_line() == 4096 ? 1 : 0) +
  (std_http1_max_headers() == 128 ? 1 : 0) +
  (std_http1_max_header_bytes() == 32768 ? 1 : 0) +
  (std_http1_max_chunk_size() == 67108864 ? 1 : 0) +
  (std_http1_is_keepalive(1, 0) == 1 && std_http1_is_keepalive(1, 1) == 0 ? 1 : 0) +
  (std_http1_is_tchar(65) == 1 && std_http1_is_tchar(32) == 0 ? 1 : 0) +
  (std_http1_is_header_value_char(65) == 1 && std_http1_is_header_value_char(13) == 0 ? 1 : 0) +
  (std_http1_framing_conflict(1, 1, 1, 1) == 1 && std_http1_framing_conflict(1, 1, 0, 0) == 0 ? 1 : 0) +
  (std_http1_status_valid(200) == 1 && std_http1_status_valid(99) == 0 ? 1 : 0);

// Section 07: std/utf8 (13 checks)
fn sec07_utf8() -> int =
  (std_utf8_status_malformed() == 2 ? 1 : 0) +
  (std_utf8_valid_scalar(0) == 1 ? 1 : 0) +
  (std_utf8_valid_scalar(65) == 1 ? 1 : 0) +
  (std_utf8_valid_scalar(233) == 1 ? 1 : 0) +
  (std_utf8_valid_scalar(8364) == 1 ? 1 : 0) +
  (std_utf8_valid_scalar(128512) == 1 ? 1 : 0) +
  (std_utf8_valid_scalar(55296) == 0 ? 1 : 0) +
  (std_utf8_valid_scalar(57343) == 0 ? 1 : 0) +
  (std_utf8_valid_scalar(1114112) == 0 ? 1 : 0) +
  (std_utf8_seq_len(65) == 1 && std_utf8_seq_len(195) == 2 ? 1 : 0) +
  (std_utf8_seq_len(226) == 3 && std_utf8_seq_len(240) == 4 ? 1 : 0) +
  (std_utf8_not_overlong(2, 128) == 1 && std_utf8_not_overlong(2, 127) == 0 ? 1 : 0) +
  (std_utf8_not_overlong(3, 2048) == 1 && std_utf8_not_overlong(4, 65536) == 1 ? 1 : 0);

// Section 08: std/base64 (15 checks)
fn sec08_base64() -> int =
  (std_base64_enc_len(0, 1) == 0 ? 1 : 0) +
  (std_base64_enc_len(1, 1) == 4 ? 1 : 0) +
  (std_base64_enc_len(2, 1) == 4 ? 1 : 0) +
  (std_base64_enc_len(3, 1) == 4 ? 1 : 0) +
  (std_base64_enc_len(4, 1) == 8 ? 1 : 0) +
  (std_base64_dec_max_len(8) == 6 ? 1 : 0) +
  (std_base64_sextet_std(65) == 0 ? 1 : 0) +
  (std_base64_sextet_std(97) == 26 ? 1 : 0) +
  (std_base64_sextet_std(48) == 52 ? 1 : 0) +
  (std_base64_sextet_std(43) == 62 ? 1 : 0) +
  (std_base64_sextet_std(47) == 63 ? 1 : 0) +
  (std_base64_sextet_url(45) == 62 ? 1 : 0) +
  (std_base64_sextet_url(95) == 63 ? 1 : 0) +
  (std_base64_canonical_pad2_ok(0) == 1 && std_base64_canonical_pad2_ok(1) == 0 ? 1 : 0) +
  (std_base64_canonical_pad1_ok(0) == 1 && std_base64_canonical_pad1_ok(1) == 0 ? 1 : 0);

// Section 09: std/cli (5 checks)
fn sec09_cli() -> int =
  (std_cli_max_argc() == 128 && std_cli_max_arg_len() == 4096 ? 1 : 0) +
  (std_cli_ok() == 0 && std_cli_err_unknown() == 1 ? 1 : 0) +
  (std_cli_is_flag_char(97) == 1 && std_cli_is_flag_char(32) == 0 ? 1 : 0) +
  (std_cli_argc_ok(1) == 1 && std_cli_argc_ok(129) == 0 ? 1 : 0) +
  (std_cli_seen_before(1, 0) == 1 && std_cli_seen_before(1, 1) == 0 ? 1 : 0);

// Section 10: std/path (8 checks)
fn sec10_path() -> int =
  (std_path_is_sep(47) == 1 ? 1 : 0) +
  (std_path_is_sep(92) == 0 ? 1 : 0) +
  (std_path_byte_safe(65) == 1 ? 1 : 0) +
  (std_path_byte_safe(0) == 0 ? 1 : 0) +
  (std_path_byte_safe(256) == 0 ? 1 : 0) +
  (std_path_len_ok(0) == 1 ? 1 : 0) +
  (std_path_len_ok(4096) == 1 ? 1 : 0) +
  (std_path_len_ok(4097) == 0 ? 1 : 0);

// Section 11: std/csv (7 checks)
fn sec11_csv() -> int =
  (std_csv_err_ok() == 0 ? 1 : 0) +
  (std_csv_err_unclosed_quote() == 1 ? 1 : 0) +
  (std_csv_err_overflow() == 3 ? 1 : 0) +
  (std_csv_is_eol(10) == 1 && std_csv_is_eol(13) == 1 && std_csv_is_eol(65) == 0 ? 1 : 0) +
  (std_csv_is_delim(44, 44) == 1 && std_csv_is_delim(59, 44) == 0 ? 1 : 0) +
  (std_csv_is_quote(34) == 1 && std_csv_is_quote(39) == 0 ? 1 : 0) +
  (std_csv_field_len_ok(65536) == 1 && std_csv_field_len_ok(65537) == 0 ? 1 : 0);

// Section 12: std/hex (6 checks)
fn sec12_hex() -> int =
  (std_hex_enc_len(4) == 8 ? 1 : 0) +
  (std_hex_dec_len(8) == 4 && std_hex_dec_len(7) == -1 ? 1 : 0) +
  (std_hex_is_even(4) == 1 && std_hex_is_even(3) == 0 ? 1 : 0) +
  (std_hex_nibble_val(48) == 0 && std_hex_nibble_val(102) == 15 && std_hex_nibble_val(103) == -1 ? 1 : 0) +
  (std_hex_encode_nibble_lo(10) == 97 ? 1 : 0) +
  (std_hex_encode_nibble_up(10) == 65 ? 1 : 0);

// Section 13: std/time (9 checks)
fn sec13_time() -> int =
  (std_time_days_in_month(2024, 2) == 29 ? 1 : 0) +
  (std_time_days_in_month(2023, 2) == 28 ? 1 : 0) +
  (std_time_days_in_month(2000, 2) == 29 ? 1 : 0) +
  (std_time_days_in_month(1900, 2) == 28 ? 1 : 0) +
  (std_time_is_valid_date(2024, 2, 29) == 1 ? 1 : 0) +
  (std_time_is_valid_date(2023, 2, 29) == 0 ? 1 : 0) +
  (std_time_is_valid_hms(23, 59, 59) == 1 ? 1 : 0) +
  (std_time_is_valid_hms(24, 0, 0) == 0 ? 1 : 0) +
  (std_time_is_valid_offset(1, 3, 0) == 1 && std_time_is_valid_offset(1, 24, 0) == 0 ? 1 : 0);

// Section 14: std/ip (8 checks)
fn sec14_ip() -> int =
  (std_ip_cidr_prefix_ok(0) == 1 ? 1 : 0) +
  (std_ip_cidr_prefix_ok(24) == 1 ? 1 : 0) +
  (std_ip_cidr_prefix_ok(32) == 1 ? 1 : 0) +
  (std_ip_cidr_prefix_ok(33) == 0 ? 1 : 0) +
  (std_ip_cidr_prefix_ok(-1) == 0 ? 1 : 0) +
  (std_ip_pack_v4(10, 0, 0, 1) == 167772161 ? 1 : 0) +
  (std_ip_valid_v4(192, 168, 1, 1) == 1 ? 1 : 0) +
  (std_ip_valid_v4(256, 0, 0, 1) == 0 ? 1 : 0);

// Section 15: std/semver (10 checks)
fn sec15_semver() -> int =
  (std_semver_cmp_core(1, 0, 0, 1, 0, 0) == 0 ? 1 : 0) +
  (std_semver_cmp_core(2, 0, 0, 1, 9, 9) == 1 ? 1 : 0) +
  (std_semver_cmp_core(1, 2, 3, 1, 3, 0) == -1 ? 1 : 0) +
  (std_semver_cmp_core(1, 2, 4, 1, 2, 3) == 1 ? 1 : 0) +
  (std_semver_is_ident_char(97) == 1 ? 1 : 0) +
  (std_semver_is_ident_char(45) == 1 ? 1 : 0) +
  (std_semver_is_ident_char(32) == 0 ? 1 : 0) +
  (std_semver_err_ok() == 0 && std_semver_err_format() == 1 ? 1 : 0) +
  (std_semver_err_leading_zero() == 2 ? 1 : 0) +
  (std_semver_err_overflow() == 3 ? 1 : 0);


fn run_a1() -> int =
  let a = sec01_fmt() + sec02_regex() + sec03_tls13() + sec04_url() + sec05_json() in
  let b = sec06_http1() + sec07_utf8() + sec08_base64() + sec09_cli() + sec10_path() in
  let c = sec11_csv() + sec12_hex() + sec13_time() + sec14_ip() + sec15_semver() in
  a + b + c;

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);

effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,101)+buf_set_byte(b,22,99)+buf_set_byte(b,23,116)) & 0 in
  let _6 = (buf_set_byte(b,24,105)+buf_set_byte(b,25,111)+buf_set_byte(b,26,110)+buf_set_byte(b,27,115)) & 0 in
  let _7 = (buf_set_byte(b,28,61)+buf_set_byte(b,29,49)+buf_set_byte(b,30,53)+buf_set_byte(b,31,47)) & 0 in
  let _8 = (buf_set_byte(b,32,49)+buf_set_byte(b,33,53)+buf_set_byte(b,34,32)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,104)+buf_set_byte(b,37,101)+buf_set_byte(b,38,99)+buf_set_byte(b,39,107)) & 0 in
  let _10 = (buf_set_byte(b,40,115)+buf_set_byte(b,41,61)+buf_set_byte(b,42,49)+buf_set_byte(b,43,52)) & 0 in
  let _11 = (buf_set_byte(b,44,56)+buf_set_byte(b,45,47)+buf_set_byte(b,46,49)+buf_set_byte(b,47,52)) & 0 in
  let _12 = (buf_set_byte(b,48,56)+buf_set_byte(b,49,10)) & 0 in
  50 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,73)+buf_set_byte(b,18,76)+buf_set_byte(b,19,10)) & 0 in
  20 + ((_0+_1+_2+_3+_4) & 0);

effect(mmap)
fn wr_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,85)+buf_set_byte(b,1,83)+buf_set_byte(b,2,65)+buf_set_byte(b,3,71)) & 0 in
  let _1 = (buf_set_byte(b,4,69)+buf_set_byte(b,5,58)+buf_set_byte(b,6,32)+buf_set_byte(b,7,118)) & 0 in
  let _2 = (buf_set_byte(b,8,101)+buf_set_byte(b,9,114)+buf_set_byte(b,10,105)+buf_set_byte(b,11,102)) & 0 in
  let _3 = (buf_set_byte(b,12,121)+buf_set_byte(b,13,95)+buf_set_byte(b,14,115)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,100)+buf_set_byte(b,17,108)+buf_set_byte(b,18,105)+buf_set_byte(b,19,98)) & 0 in
  let _5 = (buf_set_byte(b,20,95)+buf_set_byte(b,21,119)+buf_set_byte(b,22,97)+buf_set_byte(b,23,118)) & 0 in
  let _6 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,95)+buf_set_byte(b,26,97)+buf_set_byte(b,27,49)) & 0 in
  let _7 = (buf_set_byte(b,28,32)+buf_set_byte(b,29,91)+buf_set_byte(b,30,45)+buf_set_byte(b,31,45)) & 0 in
  let _8 = (buf_set_byte(b,32,115)+buf_set_byte(b,33,101)+buf_set_byte(b,34,108)+buf_set_byte(b,35,102)) & 0 in
  let _9 = (buf_set_byte(b,36,45)+buf_set_byte(b,37,116)+buf_set_byte(b,38,101)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,116)+buf_set_byte(b,41,124)+buf_set_byte(b,42,45)+buf_set_byte(b,43,45)) & 0 in
  let _11 = (buf_set_byte(b,44,104)+buf_set_byte(b,45,101)+buf_set_byte(b,46,108)+buf_set_byte(b,47,112)) & 0 in
  let _12 = (buf_set_byte(b,48,93)+buf_set_byte(b,49,10)) & 0 in
  50 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn eq6_help(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ? 1 : 0;

effect(mmap)
fn eq11_selftest(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==102 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==101 && buf_byte(p,9)==115 && buf_byte(p,10)==116 && buf_byte(p,11)==0) ? 1 : 0;

effect(mmap, write, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc == 1 ? (
     let passed = run_a1() in
     passed == 148 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
     (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((148 - passed) + (_w & 0)))
   ) :
   (argc == 2 ? (
      let a1 = cli_argv_ptr(1) in
      eq6_help(a1) == 1 ? (let n = wr_usage(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
      (eq11_selftest(a1) == 1 ? (
         let passed = run_a1() in
         passed == 148 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
         (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((148 - passed) + (_w & 0)))
       ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0))))
    ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0)))));
