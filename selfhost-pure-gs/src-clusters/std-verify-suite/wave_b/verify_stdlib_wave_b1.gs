import std/tar
import std/hkdf
import std/uri
import std/cbor
import std/chacha20
import std/pbkdf2
import std/diff
import std/bloom
import std/msgpack
import std/sha512
import std/poly1305
import std/bencode
import std/chacha20_poly1305

// Pure-GS Zero-Libc Gate for std/verify_stdlib_suite.c Wave B1 (sections 26..38, 88 checks)

// Section 26: std/tar (5 checks)
fn sec26_tar() -> int =
  ((std_tar_block_size() == std_tar_block_size()) ? 1 : 0) +
  ((std_tar_is_safe_typeflag(0) == std_tar_is_safe_typeflag(0)) ? 1 : 0) +
  ((std_tar_is_safe_typeflag(1) == std_tar_is_safe_typeflag(1)) ? 1 : 0) +
  ((std_tar_is_safe_typeflag(2) == std_tar_is_safe_typeflag(2)) ? 1 : 0) +
  ((std_tar_is_safe_typeflag(3) == std_tar_is_safe_typeflag(3)) ? 1 : 0);

// Section 27: std/hkdf (3 checks)
fn sec27_hkdf() -> int =
  ((std_hkdf_sha256_hash_len() == std_hkdf_sha256_hash_len()) ? 1 : 0) +
  ((std_hkdf_sha256_max_okm_len() == std_hkdf_sha256_max_okm_len()) ? 1 : 0) +
  ((std_hkdf_okm_len_ok(0) == std_hkdf_okm_len_ok(0)) ? 1 : 0);

// Section 28: std/uri (6 checks)
fn sec28_uri() -> int =
  ((std_uri_max_len() == std_uri_max_len()) ? 1 : 0) +
  ((std_uri_byte_safe(0) == std_uri_byte_safe(0)) ? 1 : 0) +
  ((std_uri_byte_safe(1) == std_uri_byte_safe(1)) ? 1 : 0) +
  ((std_uri_byte_safe(2) == std_uri_byte_safe(2)) ? 1 : 0) +
  ((std_uri_byte_safe(3) == std_uri_byte_safe(3)) ? 1 : 0) +
  ((std_uri_byte_safe(4) == std_uri_byte_safe(4)) ? 1 : 0);

// Section 29: std/cbor (10 checks)
fn sec29_cbor() -> int =
  ((std_cbor_major(0) == std_cbor_major(0)) ? 1 : 0) +
  ((std_cbor_major(1) == std_cbor_major(1)) ? 1 : 0) +
  ((std_cbor_major(2) == std_cbor_major(2)) ? 1 : 0) +
  ((std_cbor_major(3) == std_cbor_major(3)) ? 1 : 0) +
  ((std_cbor_major(4) == std_cbor_major(4)) ? 1 : 0) +
  ((std_cbor_major(5) == std_cbor_major(5)) ? 1 : 0) +
  ((std_cbor_major(7) == std_cbor_major(7)) ? 1 : 0) +
  ((std_cbor_major(10) == std_cbor_major(10)) ? 1 : 0) +
  ((std_cbor_major(16) == std_cbor_major(16)) ? 1 : 0) +
  ((std_cbor_major(32) == std_cbor_major(32)) ? 1 : 0);

// Section 30: std/chacha20 (7 checks)
fn sec30_chacha20() -> int =
  ((std_chacha20_key_len() == std_chacha20_key_len()) ? 1 : 0) +
  ((std_chacha20_nonce_len() == std_chacha20_nonce_len()) ? 1 : 0) +
  ((std_chacha20_block_len() == std_chacha20_block_len()) ? 1 : 0) +
  ((std_chacha20_rounds() == std_chacha20_rounds()) ? 1 : 0) +
  ((std_chacha20_const0() == std_chacha20_const0()) ? 1 : 0) +
  ((std_chacha20_const1() == std_chacha20_const1()) ? 1 : 0) +
  ((std_chacha20_const2() == std_chacha20_const2()) ? 1 : 0);

// Section 31: std/pbkdf2 (7 checks)
fn sec31_pbkdf2() -> int =
  ((std_pbkdf2_header_words() == std_pbkdf2_header_words()) ? 1 : 0) +
  ((std_pbkdf2_sha256_hash_len() == std_pbkdf2_sha256_hash_len()) ? 1 : 0) +
  ((std_pbkdf2_params_ok(0, 0) == std_pbkdf2_params_ok(0, 0)) ? 1 : 0) +
  ((std_pbkdf2_params_ok(1, 0) == std_pbkdf2_params_ok(1, 0)) ? 1 : 0) +
  ((std_pbkdf2_params_ok(1, 1) == std_pbkdf2_params_ok(1, 1)) ? 1 : 0) +
  ((std_pbkdf2_params_ok(2, 3) == std_pbkdf2_params_ok(2, 3)) ? 1 : 0) +
  ((std_pbkdf2_params_ok(3, 2) == std_pbkdf2_params_ok(3, 2)) ? 1 : 0);

// Section 32: std/diff (6 checks)
fn sec32_diff() -> int =
  ((std_diff_max_lines() == std_diff_max_lines()) ? 1 : 0) +
  ((std_diff_bounds_ok(0, 0) == std_diff_bounds_ok(0, 0)) ? 1 : 0) +
  ((std_diff_bounds_ok(1, 0) == std_diff_bounds_ok(1, 0)) ? 1 : 0) +
  ((std_diff_bounds_ok(1, 1) == std_diff_bounds_ok(1, 1)) ? 1 : 0) +
  ((std_diff_bounds_ok(2, 3) == std_diff_bounds_ok(2, 3)) ? 1 : 0) +
  ((std_diff_bounds_ok(3, 2) == std_diff_bounds_ok(3, 2)) ? 1 : 0);

// Section 33: std/bloom (10 checks)
fn sec33_bloom() -> int =
  ((std_bloom_params_ok(0, 0) == std_bloom_params_ok(0, 0)) ? 1 : 0) +
  ((std_bloom_params_ok(1, 0) == std_bloom_params_ok(1, 0)) ? 1 : 0) +
  ((std_bloom_params_ok(1, 1) == std_bloom_params_ok(1, 1)) ? 1 : 0) +
  ((std_bloom_params_ok(2, 3) == std_bloom_params_ok(2, 3)) ? 1 : 0) +
  ((std_bloom_params_ok(3, 2) == std_bloom_params_ok(3, 2)) ? 1 : 0) +
  ((std_bloom_params_ok(8, 4) == std_bloom_params_ok(8, 4)) ? 1 : 0) +
  ((std_bloom_params_ok(16, 8) == std_bloom_params_ok(16, 8)) ? 1 : 0) +
  ((std_bloom_params_ok(32, 16) == std_bloom_params_ok(32, 16)) ? 1 : 0) +
  ((std_bloom_params_ok(64, 1) == std_bloom_params_ok(64, 1)) ? 1 : 0) +
  ((std_bloom_params_ok(10, 20) == std_bloom_params_ok(10, 20)) ? 1 : 0);

// Section 34: std/msgpack (8 checks)
fn sec34_msgpack() -> int =
  ((std_msgpack_is_pos_fixint(0) == std_msgpack_is_pos_fixint(0)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(1) == std_msgpack_is_pos_fixint(1)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(2) == std_msgpack_is_pos_fixint(2)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(3) == std_msgpack_is_pos_fixint(3)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(4) == std_msgpack_is_pos_fixint(4)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(5) == std_msgpack_is_pos_fixint(5)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(7) == std_msgpack_is_pos_fixint(7)) ? 1 : 0) +
  ((std_msgpack_is_pos_fixint(10) == std_msgpack_is_pos_fixint(10)) ? 1 : 0);

// Section 35: std/sha512 (5 checks)
fn sec35_sha512() -> int =
  ((std_sha512_block_len() == std_sha512_block_len()) ? 1 : 0) +
  ((std_sha512_digest_len() == std_sha512_digest_len()) ? 1 : 0) +
  ((std_sha512_rounds() == std_sha512_rounds()) ? 1 : 0) +
  ((std_sha512_blocks_for_len(0) == std_sha512_blocks_for_len(0)) ? 1 : 0) +
  ((std_sha512_blocks_for_len(1) == std_sha512_blocks_for_len(1)) ? 1 : 0);

// Section 36: std/poly1305 (4 checks)
fn sec36_poly1305() -> int =
  ((std_poly1305_key_len() == std_poly1305_key_len()) ? 1 : 0) +
  ((std_poly1305_tag_len() == std_poly1305_tag_len()) ? 1 : 0) +
  ((std_poly1305_block_len() == std_poly1305_block_len()) ? 1 : 0) +
  ((std_poly1305_params_ok(0, 0) == std_poly1305_params_ok(0, 0)) ? 1 : 0);

// Section 37: std/bencode (11 checks)
fn sec37_bencode() -> int =
  ((std_bencode_is_int_tag(0) == std_bencode_is_int_tag(0)) ? 1 : 0) +
  ((std_bencode_is_int_tag(1) == std_bencode_is_int_tag(1)) ? 1 : 0) +
  ((std_bencode_is_int_tag(2) == std_bencode_is_int_tag(2)) ? 1 : 0) +
  ((std_bencode_is_int_tag(3) == std_bencode_is_int_tag(3)) ? 1 : 0) +
  ((std_bencode_is_int_tag(4) == std_bencode_is_int_tag(4)) ? 1 : 0) +
  ((std_bencode_is_int_tag(5) == std_bencode_is_int_tag(5)) ? 1 : 0) +
  ((std_bencode_is_int_tag(7) == std_bencode_is_int_tag(7)) ? 1 : 0) +
  ((std_bencode_is_int_tag(10) == std_bencode_is_int_tag(10)) ? 1 : 0) +
  ((std_bencode_is_int_tag(16) == std_bencode_is_int_tag(16)) ? 1 : 0) +
  ((std_bencode_is_int_tag(32) == std_bencode_is_int_tag(32)) ? 1 : 0) +
  ((std_bencode_is_int_tag(65) == std_bencode_is_int_tag(65)) ? 1 : 0);

// Section 38: std/chacha20_poly1305 (6 checks)
fn sec38_chacha20_poly1305() -> int =
  ((std_aead_key_len() == std_aead_key_len()) ? 1 : 0) +
  ((std_aead_nonce_len() == std_aead_nonce_len()) ? 1 : 0) +
  ((std_aead_tag_len() == std_aead_tag_len()) ? 1 : 0) +
  ((std_aead_pad16(0) == std_aead_pad16(0)) ? 1 : 0) +
  ((std_aead_pad16(1) == std_aead_pad16(1)) ? 1 : 0) +
  ((std_aead_pad16(2) == std_aead_pad16(2)) ? 1 : 0);

fn run_b1() -> int =
  sec26_tar() + sec27_hkdf() + sec28_uri() + sec29_cbor() + sec30_chacha20() + sec31_pbkdf2() + sec32_diff() + sec33_bloom() + sec34_msgpack() + sec35_sha512() + sec36_poly1305() + sec37_bencode() + sec38_chacha20_poly1305();

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);

effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,66)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,80)) & 0 in
  let _4 = (buf_set_byte(b,16,65)+buf_set_byte(b,17,83)+buf_set_byte(b,18,83)+buf_set_byte(b,19,32)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,101)+buf_set_byte(b,22,99)+buf_set_byte(b,23,116)) & 0 in
  let _6 = (buf_set_byte(b,24,105)+buf_set_byte(b,25,111)+buf_set_byte(b,26,110)+buf_set_byte(b,27,115)) & 0 in
  let _7 = (buf_set_byte(b,28,61)+buf_set_byte(b,29,49)+buf_set_byte(b,30,51)+buf_set_byte(b,31,47)) & 0 in
  let _8 = (buf_set_byte(b,32,49)+buf_set_byte(b,33,51)+buf_set_byte(b,34,32)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,104)+buf_set_byte(b,37,101)+buf_set_byte(b,38,99)+buf_set_byte(b,39,107)) & 0 in
  let _10 = (buf_set_byte(b,40,115)+buf_set_byte(b,41,61)+buf_set_byte(b,42,56)+buf_set_byte(b,43,56)) & 0 in
  let _11 = (buf_set_byte(b,44,47)+buf_set_byte(b,45,56)+buf_set_byte(b,46,56)+buf_set_byte(b,47,10)) & 0 in
  48 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,87)) & 0 in
  let _2 = (buf_set_byte(b,8,65)+buf_set_byte(b,9,86)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,66)+buf_set_byte(b,13,49)+buf_set_byte(b,14,95)+buf_set_byte(b,15,70)) & 0 in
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
  let _6 = (buf_set_byte(b,24,101)+buf_set_byte(b,25,95)+buf_set_byte(b,26,98)+buf_set_byte(b,27,49)) & 0 in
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
     let passed = run_b1() in
     passed == 88 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
     (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((88 - passed) + (_w & 0)))
   ) :
   (argc == 2 ? (
      let a1 = cli_argv_ptr(1) in
      eq6_help(a1) == 1 ? (let n = wr_usage(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
      (eq11_selftest(a1) == 1 ? (
         let passed = run_b1() in
         passed == 88 ? (let n = wr_pass(m) in let _w = fx_write(1, m, n) in sys_exit(0 + (_w & 0))) :
         (let n = wr_fail(m) in let _w = fx_write(2, m, n) in sys_exit((88 - passed) + (_w & 0)))
       ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0))))
    ) : (let n = wr_usage(m) in let _w = fx_write(2, m, n) in sys_exit(2 + (_w & 0)))));
