import std/uuid
import std/kv
import std/glob
import std/ini
import std/crc32c
import std/varint
import std/toml_lite
import std/xml_tok
import std/hmac
import std/base32

// Pure-GS Zero-Libc Gate for std/verify_stdlib_suite.c Wave A2 (sections 16..25, 53 checks)
// Section 16: std/uuid (5 checks)
fn sec16_uuid() -> int =
  (std_uuid_str_len() == 36 ? 1 : 0) +
  (std_uuid_is_dash_pos(8) == 1 && std_uuid_is_dash_pos(13) == 1 && std_uuid_is_dash_pos(18) == 1 && std_uuid_is_dash_pos(23) == 1 ? 1 : 0) +
  (std_uuid_is_dash_pos(9) == 0 ? 1 : 0) +
  (std_uuid_version_valid(4) == 1 && std_uuid_version_valid(7) == 1 && std_uuid_version_valid(0) == 0 ? 1 : 0) +
  (std_uuid_variant_rfc4122(128) == 1 && std_uuid_variant_rfc4122(0) == 0 ? 1 : 0);

// Section 17: std/kv (6 checks)
fn sec17_kv() -> int =
  (std_kv_err_ok() == 0 ? 1 : 0) +
  (std_kv_err_format() == 1 && std_kv_err_ctrl() == 2 ? 1 : 0) +
  (std_kv_err_unclosed_quote() == 3 && std_kv_err_dup_key() == 4 ? 1 : 0) +
  (std_kv_is_key_char(65) == 1 && std_kv_is_key_char(95) == 1 ? 1 : 0) +
  (std_kv_is_key_char(32) == 0 ? 1 : 0) +
  (std_kv_is_ctrl(0) == 1 && std_kv_is_ctrl(65) == 0 ? 1 : 0);

// Section 18: std/glob (6 checks)
fn sec18_glob() -> int =
  (std_glob_is_meta(42) == 1 ? 1 : 0) +
  (std_glob_is_meta(63) == 1 ? 1 : 0) +
  (std_glob_is_meta(91) == 1 ? 1 : 0) +
  (std_glob_is_meta(65) == 0 ? 1 : 0) +
  (std_glob_in_range(98, 97, 122) == 1 && std_glob_in_range(65, 97, 122) == 0 ? 1 : 0) +
  (std_glob_err_unclosed_class() == 1 ? 1 : 0);

// Section 19: std/ini (5 checks)
fn sec19_ini() -> int =
  (std_ini_is_comment(35) == 1 && std_ini_is_comment(59) == 1 ? 1 : 0) +
  (std_ini_is_comment(65) == 0 ? 1 : 0) +
  (std_ini_err_ok() == 0 && std_ini_err_format() == 1 ? 1 : 0) +
  (std_ini_err_ctrl() == 2 && std_ini_err_unclosed_section() == 3 ? 1 : 0) +
  (std_ini_is_key_char(65) == 1 && std_ini_is_key_char(32) == 0 ? 1 : 0);

// Section 20: std/crc32c (2 checks)
fn sec20_crc32c() -> int =
  (std_crc32c_poly_reflected() == 2197175160 && std_crc32c_init() == 4294967295 ? 1 : 0) +
  (std_crc32c_kat_123456789() == 3808858755 && std_crc32c_step_bit(1) == 2197175160 ? 1 : 0);

// Section 21: std/varint (8 checks)
fn sec21_varint() -> int =
  (std_varint_max_bytes_u64() == 10 ? 1 : 0) +
  (std_varint_zigzag_encode_i32(0) == 0 ? 1 : 0) +
  ((std_varint_zigzag_encode_i32(-1) & 4294967295) == 1 ? 1 : 0) +
  (std_varint_zigzag_encode_i32(1) == 2 ? 1 : 0) +
  (std_varint_is_cont(128) == 1 && std_varint_is_cont(127) == 0 ? 1 : 0) +
  (std_varint_payload7(255) == 127 && std_varint_payload7(129) == 1 ? 1 : 0) +
  (std_varint_err_ok() == 0 && std_varint_err_truncated() == 1 ? 1 : 0) +
  (std_varint_err_overflow() == 2 ? 1 : 0);

// Section 22: std/toml_lite (5 checks)
fn sec22_toml_lite() -> int =
  (std_toml_err_ok() == 0 && std_toml_err_format() == 1 ? 1 : 0) +
  (std_toml_err_ctrl() == 2 && std_toml_err_dup_key() == 3 ? 1 : 0) +
  (std_toml_err_unclosed() == 4 ? 1 : 0) +
  (std_toml_is_ctrl(0) == 1 && std_toml_is_ctrl(65) == 0 ? 1 : 0) +
  (std_toml_is_bare_key_char(65) == 1 && std_toml_is_bare_key_char(32) == 0 ? 1 : 0);

// Section 23: std/xml_tok (4 checks)
fn sec23_xml_tok() -> int =
  (std_xml_max_depth() == 64 ? 1 : 0) +
  (std_xml_max_entity_refs() == 32 ? 1 : 0) +
  (std_xml_is_name_char(97) == 1 && std_xml_is_name_char(95) == 1 ? 1 : 0) +
  (std_xml_is_name_char(32) == 0 ? 1 : 0);

// Section 24: std/hmac (2 checks)
fn sec24_hmac() -> int =
  (std_hmac_sha256_block_size() == 64 && std_hmac_sha256_digest_size() == 32 ? 1 : 0) +
  (std_hmac_ipad_byte() == 54 && std_hmac_opad_byte() == 92 && std_hmac_blocks_needed(64) == 2 ? 1 : 0);

// Section 25: std/base32 (10 checks)
fn sec25_base32() -> int =
  (std_base32_enc_len(0) == 0 ? 1 : 0) +
  (std_base32_enc_len(1) == 8 ? 1 : 0) +
  (std_base32_enc_len(5) == 8 ? 1 : 0) +
  (std_base32_enc_len(6) == 16 ? 1 : 0) +
  (std_base32_dec_max_len(16) == 10 ? 1 : 0) +
  (std_base32_val(65) == 0 && std_base32_val(90) == 25 && std_base32_val(50) == 26 ? 1 : 0) +
  (std_base32_val(55) == 31 && std_base32_val(48) == -1 ? 1 : 0) +
  (std_base32_pad_count_valid(0) == 1 && std_base32_pad_count_valid(6) == 1 && std_base32_pad_count_valid(5) == 0 ? 1 : 0) +
  (std_base32_chr(0) == 65 && std_base32_chr(26) == 50 && std_base32_is_lower(97) == 1 ? 1 : 0) +
  (std_base32_err_ok() == 0 && std_base32_err_noncanonical() == 5 ? 1 : 0);


fn run_a2() -> int =
  let d = sec16_uuid() + sec17_kv() + sec18_glob() + sec19_ini() + sec20_crc32c() in
  let e = sec21_varint() + sec22_toml_lite() + sec23_xml_tok() + sec24_hmac() + sec25_base32() in
  d + e;

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);

effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,50)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,101)+buf_set_byte(b,22,99)+buf_set_byte(b,23,116)) & 0 in
  let _6 = (buf_set_byte(b,24,105)+buf_set_byte(b,25,111)+buf_set_byte(b,26,110)+buf_set_byte(b,27,115)) & 0 in
  let _7 = (buf_set_byte(b,28,61)+buf_set_byte(b,29,49)+buf_set_byte(b,30,48)+buf_set_byte(b,31,47)) & 0 in
  let _8 = (buf_set_byte(b,32,49)+buf_set_byte(b,33,48)+buf_set_byte(b,34,32)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,104)+buf_set_byte(b,37,101)+buf_set_byte(b,38,99)+buf_set_byte(b,39,107)) & 0 in
  let _10 = (buf_set_byte(b,40,115)+buf_set_byte(b,41,61)+buf_set_byte(b,42,53)+buf_set_byte(b,43,51)) & 0 in
  let _11 = (buf_set_byte(b,44,47)+buf_set_byte(b,45,53)+buf_set_byte(b,46,51)+buf_set_byte(b,47,10)) & 0 in
  48 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,50)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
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
  let _6 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,95)+buf_set_byte(b,26,97)+buf_set_byte(b,27,50)) & 0 in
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
     let passed = run_a2() in
     passed == 53 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
     (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((53 - passed) + (_w & 0)))
   ) :
   (argc == 2 ? (
      let a1 = cli_argv_ptr(1) in
      eq6_help(a1) == 1 ? (let n = wr_usage(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
      (eq11_selftest(a1) == 1 ? (
         let passed = run_a2() in
         passed == 53 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
         (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((53 - passed) + (_w & 0)))
       ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0))))
    ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0)))));
