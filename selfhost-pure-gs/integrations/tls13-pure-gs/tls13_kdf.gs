// Pure-GS Zero-Libc TLS 1.3 Key Schedule (RFC 8446 §7.1)
// Reuses std/sha256, std/hmac, std/hkdf with zero duplicated crypto.
// Strict single-use linear `ints` passing for gs_driver_p3.elf.
//
// Region ABI (>= 8192 i32 words, caller buffers at >= 4096):
//   s[0..2047]    : std/sha256 + std/hmac workspace
//   s[2912..2943] : empty_hash scratch (32 B)
//   s[2944..2975] : zero32 scratch (32 B)
//   s[2976..3039] : okm staging (64 B)
//   s[3040..3103] : label staging (64 B)
//   s[3104..3167] : ctx/hash staging (64 B)
//   s[3168..3199] : prk/secret staging (32 B)
//   s[3200..3455] : HkdfLabel staging (256 B)
//   s[3456..3487] : derived intermediate scratch (32 B)
//   s[3488..4063] : std/hkdf internal Expand scratch
//   s[4800..7800] : caller-owned buffers
import std/binary
import std/sha256
import std/hmac
import std/hkdf

fn t13_u8(s:ints, o:int) -> int = ints_get(s, o, 0) & 255;
fn t13_w8(s:ints, o:int, v:int) -> ints = ints_set(s, o, v & 255);
fn t13_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0) & 255);
fn t13_zero_step(s:ints, i:int, dst:int) -> ints = ints_set(s, dst + i, 0);

fn t13_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(t13_copy_step, n, s, src, dst);

fn t13_zero(s:ints, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(t13_zero_step, n, s, dst);

fn t13_write_prefix(s:ints, dst:int) -> ints =
  // "tls13 " = [116, 108, 115, 49, 51, 32]
  t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(s,
    dst, 116), dst + 1, 108), dst + 2, 115), dst + 3, 49), dst + 4, 51), dst + 5, 32);

fn t13_empty_hash_finish(s:ints, out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s : t13_copy(s, 96, out_off, 32);

// Compute SHA-256("") into s[out_off..out_off+31].
fn tls13_empty_hash(s:ints, out_off:int) -> ints =
  t13_empty_hash_finish(std_sha256_digest_bytes_run(s, 2944, 0), out_off);

// Build HkdfLabel into s[3200..] and return length via s[2911] (Wait: callers know length = 4 + 6 + label_len + ctx_len).
// Format: uint16(out_len) || uint8(6 + label_len) || "tls13 " || label || uint8(ctx_len) || ctx
fn t13_build_hkdf_label(s:ints, label_off:int, label_len:int, ctx_off:int, ctx_len:int, out_len:int) -> ints =
  let s0 = t13_w8(t13_w8(t13_w8(s, 3200, (out_len >> 8) & 255), 3201, out_len & 255), 3202, 6 + label_len) in
  let s1 = t13_write_prefix(s0, 3203) in
  let s2 = t13_copy(s1, label_off, 3209, label_len) in
  let s3 = t13_w8(s2, 3209 + label_len, ctx_len) in
  t13_copy(s3, ctx_off, 3210 + label_len, ctx_len);

fn t13_expand_finish(s:ints, out_off:int, out_len:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s : t13_copy(s, 2976, out_off, out_len);

// RFC 8446 §7.1: HKDF-Expand-Label(Secret, Label, Context, Length)
// Secret is 32 bytes at secret_off; Label (<= 58 B) at label_off; Context (<= 64 B) at ctx_off; out_len (<= 64 B).
// On success: s[192]=1, s[193]=0, output at s[out_off..out_off+out_len-1].
fn tls13_hkdf_expand_label(s:ints, secret_off:int, label_off:int, label_len:int, ctx_off:int, ctx_len:int, out_off:int, out_len:int) -> ints =
  (label_len < 0 || label_len > 58 || ctx_len < 0 || ctx_len > 64 || out_len < 0 || out_len > 64) ?
    ints_set(ints_set(ints_set(s, 192, 0), 193, 1), 194, 0) :
  let info_len = 10 + label_len + ctx_len in
  let s0 = t13_copy(s, secret_off, 3168, 32) in
  let s1 = t13_copy(s0, label_off, 3040, label_len) in
  let s2 = t13_copy(s1, ctx_off, 3104, ctx_len) in
  let s3 = t13_build_hkdf_label(s2, 3040, label_len, 3104, ctx_len, out_len) in
  t13_expand_finish(std_hkdf_expand_run(s3, 3168, 32, 3200, info_len, 2976, out_len), out_off, out_len);

// RFC 8446 §7.1: Derive-Secret(Secret, Label, MessagesHash) = HKDF-Expand-Label(Secret, Label, MessagesHash, 32)
fn tls13_derive_secret(s:ints, secret_off:int, label_off:int, label_len:int, hash_off:int, out_off:int) -> ints =
  tls13_hkdf_expand_label(s, secret_off, label_off, label_len, hash_off, 32, out_off, 32);

fn t13_extract_finish(s:ints, out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s : t13_copy(s, 96, out_off, 32);

// Early Secret = HKDF-Extract(0^32, PSK or 0^32)
fn tls13_early_secret(s:ints, psk_off:int, psk_len:int, out_off:int) -> ints =
  let s0 = t13_zero(s, 2944, 32) in
  let s1 = psk_len == 0 ? t13_zero(s0, 3104, 32) : t13_copy(s0, psk_off, 3104, psk_len) in
  let ilen = psk_len == 0 ? 32 : psk_len in
  t13_extract_finish(std_hkdf_extract_run(s1, 2944, 32, 3104, ilen), out_off);

// Write "derived" (7 bytes) into s[dst..dst+6].
fn t13_write_label_derived(s:ints, dst:int) -> ints =
  t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(s,
    dst, 100), dst + 1, 101), dst + 2, 114), dst + 3, 105), dst + 4, 118), dst + 5, 101), dst + 6, 100);

fn t13_write_label_key(s:ints, dst:int) -> ints =
  t13_w8(t13_w8(t13_w8(s, dst, 107), dst + 1, 101), dst + 2, 121);

fn t13_write_label_iv(s:ints, dst:int) -> ints =
  t13_w8(t13_w8(s, dst, 105), dst + 1, 118);

fn t13_write_label_finished(s:ints, dst:int) -> ints =
  t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(t13_w8(s,
    dst, 102), dst + 1, 105), dst + 2, 110), dst + 3, 105), dst + 4, 115), dst + 5, 104), dst + 6, 101), dst + 7, 100);

fn t13_hs_step2(s:ints, ecdhe_off:int, out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s :
  t13_extract_finish(std_hkdf_extract_run(t13_copy(s, ecdhe_off, 3104, 32), 3456, 32, 3104, 32), out_off);

// Handshake Secret = HKDF-Extract(Derive-Secret(Early, "derived", Hash("")), ECDHE)
fn tls13_handshake_secret(s:ints, early_off:int, ecdhe_off:int, out_off:int) -> ints =
  let s0 = tls13_empty_hash(s, 2912) in
  let s1 = t13_write_label_derived(s0, 3040) in
  t13_hs_step2(tls13_derive_secret(s1, early_off, 3040, 7, 2912, 3456), ecdhe_off, out_off);

fn t13_ms_step2(s:ints, out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s :
  t13_extract_finish(std_hkdf_extract_run(t13_zero(s, 2944, 32), 3456, 32, 2944, 32), out_off);

// Master Secret = HKDF-Extract(Derive-Secret(HS, "derived", Hash("")), 0^32)
fn tls13_master_secret(s:ints, hs_off:int, out_off:int) -> ints =
  let s0 = tls13_empty_hash(s, 2912) in
  let s1 = t13_write_label_derived(s0, 3040) in
  t13_ms_step2(tls13_derive_secret(s1, hs_off, 3040, 7, 2912, 3456), out_off);

fn t13_tk_iv(s:ints, secret_off:int, iv_out_off:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s :
  tls13_hkdf_expand_label(t13_write_label_iv(s, 3040), secret_off, 3040, 2, 2944, 0, iv_out_off, 12);

// Derive TLS_CHACHA20_POLY1305_SHA256 traffic key (32B) and iv (12B).
fn tls13_traffic_keys(s:ints, secret_off:int, key_out_off:int, iv_out_off:int) -> ints =
  let s0 = t13_write_label_key(s, 3040) in
  t13_tk_iv(tls13_hkdf_expand_label(s0, secret_off, 3040, 3, 2944, 0, key_out_off, 32), secret_off, iv_out_off);

// finished_key = HKDF-Expand-Label(BaseKey, "finished", "", 32)
fn tls13_finished_key(s:ints, base_key_off:int, out_off:int) -> ints =
  tls13_hkdf_expand_label(t13_write_label_finished(s, 3040), base_key_off, 3040, 8, 2944, 0, out_off, 32);

// verify_data = HMAC-SHA256(finished_key, transcript_hash)
fn tls13_finished_verify_data(s:ints, fin_key_off:int, hash_off:int, out_off:int) -> ints =
  let s0 = t13_copy(t13_copy(s, fin_key_off, 3168, 32), hash_off, 3104, 32) in
  t13_extract_finish(std_hmac_sha256_run(s0, 3168, 32, 3104, 32), out_off);
