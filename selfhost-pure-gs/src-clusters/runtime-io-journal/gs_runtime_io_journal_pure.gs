// Canonical pure-GS deterministic core for Cluster runtime-io-journal.
// Composes std/{sha256,hmac,base64,kv}.gs with zero libc, zero heap, DET=true.
// Compiler:
//   gs_driver_p3.elf --det-compile gs_runtime_io_journal_pure.gs gs_runtime_io_journal_pure.elf \
//     --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --bool-mask 0 --region-result
//
// Region ABI (4096 i32 words; 16384 B LE on stdin/stdout; single shared workspace):
//   s[0..194]     : std/sha256 & std/hmac workspace (digest s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[256..1791]  : std/sha256 message staging buffer (<= 1536 B)
//   s[1920..1983] : std/hmac normalized key K0
//   s[1984..2015] : std/hmac inner digest scratch
//   s[2048..2559] : primary caller input A (<= 512 B)
//   s[2560..3071] : secondary caller input B (<= 512 B)
//   s[3072..3567] : scratch (path/hex/journal/dec state)
//   s[3569]       : op (0..10, 99=selftest)
//   s[3570]       : scalar arg a
//   s[3571]       : scalar arg b
//   s[3584..4095] : caller output buffer (hex64, joined path, b64url bytes)
//
// Note: std/kv uses s[0..159] (caller input >= 512); std/base64 uses s[0..2042].
//
// Ops (scalar `op`):
//   0 : path-check     (A=path, a=len) -> ok=s[192] (1=safe,0=unsafe), err=s[193]
//   1 : path-join      (A=base, a=base_len, B=rel, b=rel_len) -> out=s[3584..], out_len=s[194], ok=s[192]
//   2 : sha256         (A=msg, a=msg_len) -> digest=s[96..127], hex64=s[3584..3647], ok=s[192], out_len=s[194]=32
//   3 : hmac-sha256    (A=key, a=key_len, B=msg, b=msg_len) -> mac=s[96..127], hex64=s[3584..3647], ok=s[192], out_len=s[194]=32
//   4 : journal-append (A=prev_hex64, B=payload, a=seq, b=payload_len) -> hex64=s[3584..3647], ok=s[192], err=s[193], out_len=s[194]=64
//   5 : journal-verify (A=line, B=expected_prev_hex64, a=line_len, b=expected_seq) -> new_hex64=s[3584..3647], ok=s[192], err=s[193]
//   6 : merkle-leaf    (A=leaf, a=leaf_len) -> node=s[96..127], hex64=s[3584..3647], ok=s[192], out_len=s[194]=32
//   7 : merkle-pair    (A=left32, B=right32) -> node=s[96..127], hex64=s[3584..3647], ok=s[192], out_len=s[194]=32
//   8 : kv-parse       (A=kv_bytes, a=len) -> std/kv result in s[0..7]
//   9 : b64url-enc     (A=bytes, a=len) -> out=s[3584..], out_len=s[194], ok=s[192], err=s[193]
//  10 : b64url-dec     (A=b64url, a=len) -> out=s[3584..], out_len=s[194], ok=s[192], err=s[193]
//  99 : selftest       () -> ok=s[192] (1=pass,0=fail), passed=s[194] (8/8)

import std/hmac
import std/base64
import std/kv

fn rioj_ok(s:ints, out_len:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 1), 193, 0), 194, out_len);

fn rioj_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn rioj_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn rioj_hex_nibble(v:int) -> int =
  v < 10 ? (48 + v) : (87 + v);

fn rioj_hex_enc_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b = ints_get(s, src + i, 0) & 255 in
  let hi = rioj_hex_nibble(b >> 4) in
  let lo = rioj_hex_nibble(b & 15) in
  ints_set(ints_set(s, dst + i * 2, hi), dst + i * 2 + 1, lo);

fn rioj_is_hex(b:int) -> int =
  ((b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102)) ? 1 : 0;

// Pure read-only hex check (returns 1 if all valid, 0 otherwise)
fn rioj_hex_ok_step(acc:int, i:int, s:ints, off:int) -> int =
  acc == 0 ? 0 : rioj_is_hex(ints_get(s, off + i, -1));

fn rioj_hex_all_valid(s:ints, off:int, len:int) -> int =
  (len < 0 || off < 0 || off + len > ints_len(s)) ? 0 :
  iterate(rioj_hex_ok_step, len, 1, s, off);

fn rioj_ct_diff_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  u32_or(acc, u32_xor(u32(ints_get(s, a + i, 0)), u32(ints_get(s, b + i, 0))));

fn rioj_ct_eq(s:ints, a:int, b:int, len:int) -> int =
  (a < 0 || b < 0 || len < 0 || a + len > ints_len(s) || b + len > ints_len(s)) ? 0 :
  (iterate(rioj_ct_diff_step, len, 0, s, a, b) == 0 ? 1 : 0);

// ---- Path validation & join ----

fn rioj_bad_path_byte(b:int) -> int =
  (b <= 0 || b < 32 || b == 127 || b == 92) ? 1 : 0;

fn rioj_ctrl_ok_step(acc:int, i:int, s:ints, off:int) -> int =
  let b = ints_get(s, off + i, -1) in
  (acc == 0 || b <= 0 || b < 32 || b == 127) ? 0 : 1;

// Pure ints-threaded path check; writes 1/0 to s[3072].
// s[3073] = seg_len, s[3074] = dot_count
fn rioj_path_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 3072, 1) == 0 ? s :
  let b = ints_get(s, off + i, -1) in
  rioj_bad_path_byte(b) == 1 ? ints_set(s, 3072, 0) :
  let sl = ints_get(s, 3073, 0) in
  let dc = ints_get(s, 3074, 0) in
  b == 47 ? (
    (sl == 2 && dc == 2) ? ints_set(s, 3072, 0) :
    ints_set(ints_set(s, 3073, 0), 3074, 0)
  ) :
  let ndc = (b == 46 && dc == sl) ? (dc + 1) : dc in
  ints_set(ints_set(s, 3073, sl + 1), 3074, ndc);

fn rioj_path_check_run(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 512 || off < 0 || off + len > ints_len(s)) ? ints_set(s, 3072, 0) :
  (ints_get(s, off, -1) == 47) ? ints_set(s, 3072, 0) :
  let s0 = ints_set(ints_set(ints_set(s, 3072, 1), 3073, 0), 3074, 0) in
  let s1 = iterate(rioj_path_step, len, s0, off) in
  ints_get(s1, 3072, 0) == 0 ? s1 :
  (ints_get(s1, 3073, 0) == 2 && ints_get(s1, 3074, 0) == 2) ? ints_set(s1, 3072, 0) : s1;

fn rioj_cmd_path_check(s:ints, len:int) -> ints =
  let s1 = rioj_path_check_run(s, 2048, len) in
  ints_get(s1, 3072, 0) == 1 ? rioj_ok(s1, 1) : rioj_fail(s1, 2);

fn rioj_cmd_path_join(s:ints, base_len:int, rel_len:int) -> ints =
  (base_len <= 0 || base_len > 512 || rel_len <= 0 || rel_len > 512) ? rioj_fail(s, 2) :
  iterate(rioj_ctrl_ok_step, base_len, 1, s, 2048) == 0 ? rioj_fail(s, 2) :
  let s0 = rioj_path_check_run(s, 2560, rel_len) in
  ints_get(s0, 3072, 0) == 0 ? rioj_fail(s0, 2) :
  let has_slash = ints_get(s0, 2048 + base_len - 1, 0) == 47 ? 1 : 0 in
  let sep = has_slash == 1 ? 0 : 1 in
  let total = base_len + sep + rel_len in
  total > 512 ? rioj_fail(s0, 2) :
  let s1 = iterate(rioj_copy_step, base_len, s0, 2048, 3584) in
  let s2 = sep == 1 ? ints_set(s1, 3584 + base_len, 47) : s1 in
  let s3 = iterate(rioj_copy_step, rel_len, s2, 2560, 3584 + base_len + sep) in
  rioj_ok(s3, total);

// ---- SHA-256 & HMAC-SHA-256 ----

fn rioj_cmd_sha256(s:ints, msg_len:int) -> ints =
  (msg_len < 0 || msg_len > 512) ? rioj_fail(s, 1) :
  let s1 = iterate(rioj_copy_step, msg_len, s, 2048, 256) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  ints_get(s2, 192, 0) != 1 ? s2 :
  iterate(rioj_hex_enc_step, 32, s2, 96, 3584);

fn rioj_cmd_hmac(s:ints, key_len:int, msg_len:int) -> ints =
  (key_len < 0 || key_len > 512 || msg_len < 0 || msg_len > 512) ? rioj_fail(s, 1) :
  let s1 = std_hmac_sha256_run(s, 2048, key_len, 2560, msg_len) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  iterate(rioj_hex_enc_step, 32, s1, 96, 3584);

// ---- Decimal formatting & strict i64 parsing ----

fn rioj_dec_len_step(s:ints, i:int) -> ints =
  let cur = ints_get(s, 3080, 0) in
  cur == 0 ? s :
  let q = cur / 10 in
  let c = ints_get(s, 3081, 0) in
  let s1 = ints_set(s, 3080, q) in
  ints_set(s1, 3081, c + 1);

fn rioj_fmt_dec_step(s:ints, i:int, dst:int, len:int) -> ints =
  let cur = ints_get(s, 3079, 0) in
  let q = cur / 10 in
  let d = cur - q * 10 in
  let pos = dst + len - 1 - i in
  let s1 = ints_set(s, pos, 48 + d) in
  ints_set(s1, 3079, q);

fn rioj_fmt_dec(s:ints, v:int, dst:int) -> ints =
  v == 0 ? ints_set(ints_set(s, dst, 48), 3081, 1) :
  let d0 = ints_set(ints_set(s, 3080, v), 3081, 0) in
  let d1 = iterate(rioj_dec_len_step, 19, d0) in
  let dlen = ints_get(d1, 3081, 1) in
  let s0 = ints_set(d1, 3079, v) in
  iterate(rioj_fmt_dec_step, dlen, s0, dst, dlen);

// Strict non-negative decimal parse at s[off..off+len-1].
// Writes ok to s[3082], value to s[3083].
fn rioj_parse_dec_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 3082, 1) == 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b < 48 || b > 57) ? ints_set(s, 3082, 0) :
  let acc = ints_get(s, 3083, 0) in
  ints_set(s, 3083, acc * 10 + (b - 48));

fn rioj_parse_dec_strict(s:ints, off:int, len:int) -> ints =
  (len <= 0 || len > 18) ? ints_set(ints_set(s, 3082, 0), 3083, 0) :
  let s0 = ints_set(ints_set(s, 3082, 1), 3083, 0) in
  iterate(rioj_parse_dec_step, len, s0, off);

// ---- Journal append & verify ----

// Packs seq_str ':' prev_hex64 ':' payload into s[256..]; stores total length in s[3084].
fn rioj_pack_seq_prev(s:ints, seq_off:int, seq_len:int, prev_off:int) -> ints =
  let p_col1 = 256 + seq_len in
  let p_prev = p_col1 + 1 in
  let m1 = iterate(rioj_copy_step, seq_len, s, seq_off, 256) in
  let m2 = ints_set(m1, p_col1, 58) in
  iterate(rioj_copy_step, 64, m2, prev_off, p_prev);

fn rioj_pack_pay(s:ints, seq_len:int, pay_off:int, pay_len:int) -> ints =
  let p_col2 = 321 + seq_len in
  let p_pay = p_col2 + 1 in
  let total = seq_len + 66 + pay_len in
  let m3 = ints_set(s, 3084, total) in
  let m4 = ints_set(m3, p_col2, 58) in
  iterate(rioj_copy_step, pay_len, m4, pay_off, p_pay);

fn rioj_journal_pack(s:ints, seq_off:int, seq_len:int, prev_off:int, pay_off:int, pay_len:int) -> ints =
  let m = rioj_pack_seq_prev(s, seq_off, seq_len, prev_off) in
  rioj_pack_pay(m, seq_len, pay_off, pay_len);

fn rioj_journal_hash_finish(s:ints) -> ints =
  let total = ints_get(s, 3084, 0) in
  let s1 = std_sha256_digest_bytes_run(s, 256, total) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  let s2 = iterate(rioj_hex_enc_step, 32, s1, 96, 3584) in
  rioj_ok(s2, 64);

fn rioj_cmd_journal_append(s:ints, seq:int, payload_len:int) -> ints =
  (seq < 0 || payload_len < 0 || payload_len > 512) ? rioj_fail(s, 2) :
  rioj_hex_all_valid(s, 2048, 64) == 0 ? rioj_fail(s, 2) :
  let s1 = rioj_fmt_dec(s, seq, 3088) in
  let slen = ints_get(s1, 3081, 0) in
  (slen + 66 + payload_len) > 1536 ? rioj_fail(s1, 7) :
  let s2 = rioj_journal_pack(s1, 3088, slen, 2048, 2560, payload_len) in
  rioj_journal_hash_finish(s2);

fn rioj_colon_step(s:ints, i:int, off:int) -> ints =
  ints_get(s, 3077, -1) >= 0 ? s :
  ints_get(s, off + i, -1) != 58 ? s :
  ints_get(s, 3075, -1) < 0 ? ints_set(s, 3075, i) :
  ints_get(s, 3076, -1) < 0 ? ints_set(s, 3076, i) :
  ints_set(s, 3077, i);

fn rioj_journal_verify_after_parse(s:ints, c1:int, c2:int, c3:int, line_len:int) -> ints =
  let prev_off = 2048 + c1 + 1 in
  let prev_len = c2 - c1 - 1 in
  let hash_off = 2048 + c2 + 1 in
  let hash_len = c3 - c2 - 1 in
  let pay_off = 2048 + c3 + 1 in
  let pay_len = line_len - c3 - 1 in
  (prev_len != 64 || hash_len != 64) ? rioj_fail(s, 5) :
  rioj_ct_eq(s, prev_off, 2560, 64) != 1 ? rioj_fail(s, 6) :
  (c1 + 66 + pay_len) > 1536 ? rioj_fail(s, 7) :
  let p = rioj_journal_pack(s, 2048, c1, prev_off, pay_off, pay_len) in
  let h = rioj_journal_hash_finish(p) in
  ints_get(h, 192, 0) != 1 ? h :
  rioj_ct_eq(h, 3584, hash_off, 64) != 1 ? rioj_fail(h, 8) :
  rioj_ok(h, 64);

fn rioj_cmd_journal_verify(s:ints, line_len:int, expected_seq:int) -> ints =
  (line_len <= 0 || line_len > 512) ? rioj_fail(s, 3) :
  let s0 = ints_set(ints_set(ints_set(s, 3075, -1), 3076, -1), 3077, -1) in
  let s1 = iterate(rioj_colon_step, line_len, s0, 2048) in
  let c1 = ints_get(s1, 3075, -1) in
  let c2 = ints_get(s1, 3076, -1) in
  let c3 = ints_get(s1, 3077, -1) in
  (c1 <= 0 || c2 < 0 || c3 < 0) ? rioj_fail(s1, 3) :
  let s2 = rioj_parse_dec_strict(s1, 2048, c1) in
  (ints_get(s2, 3082, 0) != 1 || ints_get(s2, 3083, -1) != expected_seq) ? rioj_fail(s2, 4) :
  rioj_journal_verify_after_parse(s2, c1, c2, c3, line_len);

// ---- Merkle primitives (0x00 || leaf, 0x01 || left32 || right32) ----

fn rioj_cmd_merkle_leaf(s:ints, leaf_len:int) -> ints =
  (leaf_len < 0 || leaf_len > 512) ? rioj_fail(s, 1) :
  let s1 = ints_set(s, 256, 0) in
  let s2 = iterate(rioj_copy_step, leaf_len, s1, 2048, 257) in
  let s3 = std_sha256_digest_bytes_run(s2, 256, leaf_len + 1) in
  ints_get(s3, 192, 0) != 1 ? s3 :
  iterate(rioj_hex_enc_step, 32, s3, 96, 3584);

fn rioj_cmd_merkle_pair(s:ints) -> ints =
  let s1 = ints_set(s, 256, 1) in
  let s2 = iterate(rioj_copy_step, 32, s1, 2048, 257) in
  let s3 = iterate(rioj_copy_step, 32, s2, 2560, 289) in
  let s4 = std_sha256_digest_bytes_run(s3, 256, 65) in
  ints_get(s4, 192, 0) != 1 ? s4 :
  iterate(rioj_hex_enc_step, 32, s4, 96, 3584);

// ---- Base64URL (URL-safe, unpadded) ----

fn rioj_cmd_b64url_enc(s:ints, len:int) -> ints =
  (len < 0 || len > 512) ? rioj_fail(s, 2) :
  let s1 = iterate(rioj_copy_step, len, s, 2048, 0) in
  let s2 = std_base64_run(s1, 1, len, 1) in
  let ok = ints_get(s2, 2040, 0) in
  let olen = ints_get(s2, 2041, 0) in
  let err = ints_get(s2, 2042, 0) in
  ok != 1 ? rioj_fail(s2, err) :
  let s3 = iterate(rioj_copy_step, olen, s2, 1024, 3584) in
  rioj_ok(s3, olen);

fn rioj_cmd_b64url_dec(s:ints, len:int) -> ints =
  (len < 0 || len > 512) ? rioj_fail(s, 2) :
  let s1 = iterate(rioj_copy_step, len, s, 2048, 0) in
  let s2 = std_base64_run(s1, 3, len, 1) in
  let ok = ints_get(s2, 2040, 0) in
  let olen = ints_get(s2, 2041, 0) in
  let err = ints_get(s2, 2042, 0) in
  ok != 1 ? rioj_fail(s2, err) :
  let s3 = iterate(rioj_copy_step, olen, s2, 1024, 3584) in
  rioj_ok(s3, olen);

// ---- Built-in 8/8 selftest (single linear thread over s) ----

fn rioj_set_zero_step(s:ints, i:int, off:int) -> ints =
  ints_set(s, off + i, 48);

fn rioj_selftest(s:ints) -> ints =
  // 1. Safe path "a/b"
  let p1 = ints_set(ints_set(ints_set(s, 2048, 97), 2049, 47), 2050, 98) in
  let t1 = rioj_path_check_run(p1, 2048, 3) in
  let c1 = ints_get(t1, 3072, 0) == 1 ? 1 : 0 in
  // 2. Reject "../a" and "/a"
  let p2 = ints_set(ints_set(ints_set(ints_set(t1, 2048, 46), 2049, 46), 2050, 47), 2051, 97) in
  let t2a = rioj_path_check_run(p2, 2048, 4) in
  let ok2a = ints_get(t2a, 3072, 1) == 0 ? 1 : 0 in
  let p3 = ints_set(ints_set(t2a, 2048, 47), 2049, 97) in
  let t2b = rioj_path_check_run(p3, 2048, 2) in
  let c2 = (ok2a == 1 && ints_get(t2b, 3072, 1) == 0) ? 1 : 0 in
  // 3. Path join "/g" + "j" -> "/g/j" (len 4)
  let t3 = rioj_cmd_path_join(ints_set(ints_set(ints_set(t2b, 2048, 47), 2049, 103), 2560, 106), 2, 1) in
  let c3 = (ints_get(t3, 192, 0) == 1 && ints_get(t3, 194, 0) == 4 && ints_get(t3, 3585, 0) == 103 && ints_get(t3, 3586, 0) == 47 && ints_get(t3, 3587, 0) == 106) ? 1 : 0 in
  // 4. HMAC-SHA-256 deterministic non-zero ("k", "m")
  let t4 = rioj_cmd_hmac(ints_set(ints_set(t3, 2048, 107), 2560, 109), 1, 1) in
  let c4 = (ints_get(t4, 192, 0) == 1 && ints_get(t4, 194, 0) == 32) ? 1 : 0 in
  // 5. Journal append (seq=0, genesis, "ok")
  let ja0 = iterate(rioj_set_zero_step, 64, t4, 2048) in
  let t5 = rioj_cmd_journal_append(ints_set(ints_set(ja0, 2560, 111), 2561, 107), 0, 2) in
  let c5 = (ints_get(t5, 192, 0) == 1 && ints_get(t5, 194, 0) == 64) ? 1 : 0 in
  // 6. Merkle leaf "a"
  let t6 = rioj_cmd_merkle_leaf(ints_set(t5, 2048, 97), 1) in
  let c6 = (ints_get(t6, 192, 0) == 1 && ints_get(t6, 194, 0) == 32) ? 1 : 0 in
  // 7. KV parse "A=1\n"
  let t7 = std_kv_parse_run(ints_set(ints_set(ints_set(ints_set(t6, 2048, 65), 2049, 61), 2050, 49), 2051, 10), 2048, 4) in
  let c7 = (ints_get(t7, 0, 0) == 1 && ints_get(t7, 2, 0) == 1) ? 1 : 0 in
  // 8. Base64URL encode "gs" -> len 3 ("Z3M")
  let t8 = rioj_cmd_b64url_enc(ints_set(ints_set(t7, 2048, 103), 2049, 115), 2) in
  let c8 = (ints_get(t8, 192, 0) == 1 && ints_get(t8, 194, 0) == 3 && ints_get(t8, 3584, 0) == 90 && ints_get(t8, 3585, 0) == 51 && ints_get(t8, 3586, 0) == 77) ? 1 : 0 in
  let passed = c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 in
  passed == 8 ? rioj_ok(t8, 8) : ints_set(ints_set(ints_set(t8, 192, 0), 193, 9), 194, passed);

fn main(s:ints) -> ints =
  let op = ints_get(s, 3569, -1) in
  let a = ints_get(s, 3570, 0) in
  let b = ints_get(s, 3571, 0) in
  op == 0 ? rioj_cmd_path_check(s, a) :
  op == 1 ? rioj_cmd_path_join(s, a, b) :
  op == 2 ? rioj_cmd_sha256(s, a) :
  op == 3 ? rioj_cmd_hmac(s, a, b) :
  op == 4 ? rioj_cmd_journal_append(s, a, b) :
  op == 5 ? rioj_cmd_journal_verify(s, a, b) :
  op == 6 ? rioj_cmd_merkle_leaf(s, a) :
  op == 7 ? rioj_cmd_merkle_pair(s) :
  op == 8 ? std_kv_parse_run(s, 2048, a) :
  op == 9 ? rioj_cmd_b64url_enc(s, a) :
  op == 10 ? rioj_cmd_b64url_dec(s, a) :
  op == 99 ? rioj_selftest(s) :
  rioj_fail(s, 99);
