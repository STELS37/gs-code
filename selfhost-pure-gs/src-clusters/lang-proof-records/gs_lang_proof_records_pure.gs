// Pure-GS Zero-Libc Core: gs_lang_proof_records_pure
// Ports the deterministic core of selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.c
// composing already-landed std/{json,base64,hmac,sha256}.gs.
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Single-region ABI (s: 4096 i32 words, 16384 bytes LE):
//   s[0..2047]    : scratch shared by std/{sha256,hmac,base64,json} & dup-key checker
//   s[2048]       : magic 1280332337 ("LPR1")
//   s[2049]       : op
//                     1 = json-validate (strict RFC 8259 + duplicate-key rejection)
//                     2 = i64-parse     (strict signed 64-bit integer; aux1=lo32, aux2=hi32)
//                     3 = record-id     (SHA-256(A || "\0" || B) -> out[0..31])
//                     4 = proof-commit  (SHA-256("GS_PROOF_V1\0" || A || "\0" || B) -> out[0..31])
//                     5 = proof-verify  (ct-eq(proof-commit(A, B), C[0..31]))
//                     6 = ct-eq         (constant-time compare A[0..lenA] vs B[0..lenB])
//                     7 = b64-enc       (RFC 4648 standard Base64 encode A -> out)
//                     8 = b64-dec       (RFC 4648 standard Base64 decode A -> out)
//                     9 = hmac-sha256   (RFC 2104 HMAC-SHA256(key=A, msg=B) -> out[0..31])
//                    99 = selftest      (internal checks; aux0=passed, aux1=total)
//   s[2050]       : lenA (0..512)
//   s[2051]       : lenB (0..512)
//   s[2052]       : lenC (0..64)
//   s[2053]       : flags (must be 0)
//   s[2064..2575] : Input A bytes (0..255 each)
//   s[2576..3087] : Input B bytes (0..255 each)
//   s[3088..3151] : Input C bytes (0..255 each)
//   s[3200..3967] : Output bytes (max 768 bytes)
//   s[3968]       : ok (1=PASS, 0=FAIL)
//   s[3969]       : err_code
//   s[3970]       : out_len
//   s[3971]       : aux0 (json_err_code or selftest_passed)
//   s[3972]       : aux1 (json_err_pos or i64_lo32 or selftest_total)
//   s[3973]       : aux2 (i64_hi32)

import std/json
import std/base64
import std/hmac
import std/sha256

fn lpr_magic() -> int = 1280332337;
fn lpr_in_a() -> int = 2064;
fn lpr_in_b() -> int = 2576;
fn lpr_in_c() -> int = 3088;
fn lpr_out() -> int = 3200;

fn lpr_set_out(s:ints, ok:int, err:int, olen:int, a0:int, a1:int, a2:int) -> ints =
  let s0 = ints_set(s, 3968, ok) in
  let s1 = ints_set(s0, 3969, err) in
  let s2 = ints_set(s1, 3970, olen) in
  let s3 = ints_set(s2, 3971, a0) in
  let s4 = ints_set(s3, 3972, a1) in
  ints_set(s4, 3973, a2);

fn lpr_fail(s:ints, err:int) -> ints =
  lpr_set_out(s, 0, err, 0, 0, 0, 0);

fn lpr_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

// Constant-time byte comparison of arbitrary length slices (1=equal, 0=unequal).
fn lpr_ct_diff_step(acc:int, i:int, s:ints, a_off:int, b_off:int) -> int =
  u32_or(acc, u32_xor(u32(ints_get(s, a_off + i, 0)), u32(ints_get(s, b_off + i, 0))));

fn lpr_ct_eq_slice(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> int =
  (a_len != b_len || a_len < 0) ? 0 :
  (a_len == 0 ? 1 :
  (iterate(lpr_ct_diff_step, a_len, 0, s, a_off, b_off) == 0 ? 1 : 0));

// Check whether two key spans [off1, len1) and [off2, len2) inside s are identical.
fn lpr_keys_eq_step(acc:int, i:int, s:ints, o1:int, o2:int) -> int =
  acc == 0 ? 0 : (ints_get(s, o1 + i, -1) == ints_get(s, o2 + i, -2) ? 1 : 0);

fn lpr_keys_eq(s:ints, o1:int, l1:int, o2:int, l2:int) -> int =
  l1 != l2 ? 0 : iterate(lpr_keys_eq_step, l1, 1, s, o1, o2);

// Duplicate-key checker for syntactically valid RFC 8259 JSON at s[base..base+len-1].
// Uses scratch in s[0..1023]:
//   s[0]       = depth (0..64)
//   s[1]       = key_count (0..128)
//   s[2]       = in_str (0/1)
//   s[3]       = esc (0/1)
//   s[4]       = in_key (0/1)
//   s[5]       = cur_key_start (offset relative to base)
//   s[6]       = dup_status (0=ok, -2=duplicate_key, -6=limit)
//   s[16..79]  = stack_kind[d] (0=array, 1=object)
//   s[80..143] = expect_key[d] (0/1)
//   s[144..207]= key_start_idx[d]
//   s[256..511]= key_off[k] (start offset relative to base)
//   s[512..767]= key_len[k]
fn lpr_dup_check_key_step(acc:int, idx:int, s:ints, k_start:int, k_off:int, k_len:int, base:int) -> int =
  acc != 0 ? acc :
  let k = k_start + idx in
  let prev_off = ints_get(s, 256 + k, 0) in
  let prev_len = ints_get(s, 512 + k, 0) in
  lpr_keys_eq(s, base + prev_off, prev_len, base + k_off, k_len) == 1 ? 1 : 0;

fn lpr_dup_record_key(s:ints, base:int, k_off:int, k_len:int) -> ints =
  let d = ints_get(s, 0, 0) in
  let kc = ints_get(s, 1, 0) in
  let k_start = ints_get(s, 144 + d, 0) in
  let found = iterate(lpr_dup_check_key_step, kc - k_start, 0, s, k_start, k_off, k_len, base) in
  found != 0 ? ints_set(s, 6, 0 - 2) :
  (kc >= 128 ? ints_set(s, 6, 0 - 6) :
  let s0 = ints_set(s, 256 + kc, k_off) in
  let s1 = ints_set(s0, 512 + kc, k_len) in
  let s2 = ints_set(s1, 1, kc + 1) in
  let s3 = ints_set(s2, 4, 0) in
  ints_set(s3, 80 + d, 0));

fn lpr_dup_step(s:ints, i:int, base:int) -> ints =
  ints_get(s, 6, 0) != 0 ? s :
  let c = ints_get(s, base + i, 0) in
  let in_str = ints_get(s, 2, 0) in
  in_str == 1 ? (
    let esc = ints_get(s, 3, 0) in
    esc == 1 ? ints_set(s, 3, 0) :
    (c == 92 ? ints_set(s, 3, 1) :
    (c == 34 ? (
      let s0 = ints_set(s, 2, 0) in
      ints_get(s0, 4, 0) == 1
        ? lpr_dup_record_key(s0, base, ints_get(s0, 5, 0), i - ints_get(s0, 5, 0))
        : s0
    ) : s))
  ) : (
    c == 34 ? (
      let d = ints_get(s, 0, 0) in
      let is_key = (d > 0 && ints_get(s, 16 + d, 0) == 1 && ints_get(s, 80 + d, 0) == 1) ? 1 : 0 in
      let s0 = ints_set(s, 2, 1) in
      let s1 = ints_set(s0, 3, 0) in
      let s2 = ints_set(s1, 4, is_key) in
      ints_set(s2, 5, i + 1)
    ) :
    c == 123 ? (
      let d = ints_get(s, 0, 0) in
      let kc = ints_get(s, 1, 0) in
      d >= 64 ? ints_set(s, 6, 0 - 6) :
      let nd = d + 1 in
      let s0 = ints_set(s, 0, nd) in
      let s1 = ints_set(s0, 16 + nd, 1) in
      let s2 = ints_set(s1, 80 + nd, 1) in
      ints_set(s2, 144 + nd, kc)
    ) :
    c == 91 ? (
      let d = ints_get(s, 0, 0) in
      d >= 64 ? ints_set(s, 6, 0 - 6) :
      let nd = d + 1 in
      let s0 = ints_set(s, 0, nd) in
      let s1 = ints_set(s0, 16 + nd, 0) in
      ints_set(s1, 80 + nd, 0)
    ) :
    c == 125 ? (
      let d = ints_get(s, 0, 0) in
      d <= 0 ? s :
      let k_start = ints_get(s, 144 + d, 0) in
      ints_set(ints_set(s, 1, k_start), 0, d - 1)
    ) :
    c == 93 ? (
      let d = ints_get(s, 0, 0) in
      d <= 0 ? s : ints_set(s, 0, d - 1)
    ) :
    c == 44 ? (
      let d = ints_get(s, 0, 0) in
      (d > 0 && ints_get(s, 16 + d, 0) == 1) ? ints_set(s, 80 + d, 1) : s
    ) :
    c == 58 ? (
      let d = ints_get(s, 0, 0) in
      (d > 0 && ints_get(s, 16 + d, 0) == 1) ? ints_set(s, 80 + d, 0) : s
    ) : s
  );

fn lpr_dup_init(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 0), 1, 0), 2, 0), 3, 0), 4, 0), 5, 0), 6, 0);

// Returns 0 if no duplicate keys, -2 if duplicate key found, -6 if nesting/key limit hit.
fn lpr_check_dup_keys(s:ints, base:int, len:int) -> ints =
  iterate(lpr_dup_step, len, lpr_dup_init(s), base);

fn lpr_map_json_err(code:int) -> int =
  code == 8 ? (0 - 5) :
  code == 9 ? (0 - 1) :
  code == 11 ? (0 - 6) :
  (0 - 1);

fn lpr_json_validate(s:ints, base:int, len:int) -> ints =
  (len <= 0 || len > 512) ? lpr_fail(s, 0 - 1) :
  let r = std_json_stream_validate_run(s, base, len) in
  std_json_status(r) != 1 ?
    lpr_set_out(r, 0, lpr_map_json_err(std_json_err_code(r)), 0, std_json_err_code(r), std_json_err_pos(r), 0) :
  let d = lpr_check_dup_keys(r, base, len) in
  let ds = ints_get(d, 6, 0) in
  ds != 0 ? lpr_set_out(d, 0, ds, 0, ds, 0, 0) :
  lpr_set_out(d, 1, 0, 0, 0, 0, 0);

// Strict signed 64-bit integer parser (matches gs_parse_i64_strict).
// Uses unsigned 64-bit magnitude as four 16-bit limbs (w3,w2,w1,w0) in s[2..5]
// so every intermediate (<= 655359) stays strictly inside 20-bit signed ints.
// Scratch: s[0]=ok(1/0), s[1]=neg(0/1), s[2]=w3, s[3]=w2, s[4]=w1, s[5]=w0
fn lpr_i64_step(s:ints, idx:int, base:int, start:int) -> ints =
  ints_get(s, 0, 0) == 0 ? s :
  let b = ints_get(s, base + start + idx, -1) in
  (b < 48 || b > 57) ? ints_set(s, 0, 0) :
  let d = b - 48 in
  let neg = ints_get(s, 1, 0) in
  let w3 = ints_get(s, 2, 0) in
  let w2 = ints_get(s, 3, 0) in
  let w1 = ints_get(s, 4, 0) in
  let w0 = ints_get(s, 5, 0) in
  let t0 = w0 * 10 + d in
  let c0 = t0 / 65536 in
  let n0 = t0 % 65536 in
  let t1 = w1 * 10 + c0 in
  let c1 = t1 / 65536 in
  let n1 = t1 % 65536 in
  let t2 = w2 * 10 + c1 in
  let c2 = t2 / 65536 in
  let n2 = t2 % 65536 in
  let n3 = w3 * 10 + c2 in
  (n3 > 32768 || (n3 == 32768 && (neg == 0 || n2 > 0 || n1 > 0 || n0 > 0)))
    ? ints_set(s, 0, 0)
    : ints_set(ints_set(ints_set(ints_set(s, 2, n3), 3, n2), 4, n1), 5, n0);

fn lpr_i64_parse(s:ints, base:int, len:int) -> ints =
  (len <= 0 || len > 20) ? lpr_fail(s, 2) :
  let c0 = ints_get(s, base, -1) in
  let neg = c0 == 45 ? 1 : 0 in
  let start = neg in
  let dlen = len - start in
  dlen <= 0 ? lpr_fail(s, 2) :
  let d0 = ints_get(s, base + start, -1) in
  (d0 < 48 || d0 > 57) ? lpr_fail(s, 2) :
  (neg == 1 && d0 == 48) ? lpr_fail(s, 2) :
  (d0 == 48 && dlen > 1) ? lpr_fail(s, 2) :
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 0, 1), 1, neg), 2, 0), 3, 0), 4, 0), 5, 0) in
  let s1 = iterate(lpr_i64_step, dlen, s0, base, start) in
  ints_get(s1, 0, 0) == 0 ? lpr_fail(s1, 2) :
  let w3 = ints_get(s1, 2, 0) in
  let w2 = ints_get(s1, 3, 0) in
  let w1 = ints_get(s1, 4, 0) in
  let w0 = ints_get(s1, 5, 0) in
  neg == 0 ?
    lpr_set_out(ints_set(ints_set(s1, 3974, w2), 3975, w3), 1, 0, 0, 0, w0, w1) :
  let r0 = (65535 - w0) + 1 in
  let k0 = r0 / 65536 in
  let o0 = r0 % 65536 in
  let r1 = (65535 - w1) + k0 in
  let k1 = r1 / 65536 in
  let o1 = r1 % 65536 in
  let r2 = (65535 - w2) + k1 in
  let k2 = r2 / 65536 in
  let o2 = r2 % 65536 in
  let o3 = ((65535 - w3) + k2) % 65536 in
  lpr_set_out(ints_set(ints_set(s1, 3974, o2), 3975, o3), 1, 0, 0, 0, o0, o1);

// Assemble domain-separated record-id message: kind || "\0" || payload at s[256..]
fn lpr_record_id_hash(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  (a_len < 0 || b_len < 0 || a_len + 1 + b_len > 1536) ? lpr_fail(s, 2) :
  let s0 = iterate(lpr_copy_step, a_len, s, a_off, 256) in
  let s1 = ints_set(s0, 256 + a_len, 0) in
  let s2 = iterate(lpr_copy_step, b_len, s1, b_off, 256 + a_len + 1) in
  std_sha256_digest_bytes_run(s2, 256, a_len + 1 + b_len);

fn lpr_record_id(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  let r = lpr_record_id_hash(s, a_off, a_len, b_off, b_len) in
  ints_get(r, 192, 0) != 1 ? lpr_fail(r, 2) :
  let r1 = iterate(lpr_copy_step, 32, r, 96, lpr_out()) in
  lpr_set_out(r1, 1, 0, 32, 0, 0, 0);

// Write "GS_PROOF_V1\0" (12 bytes) at s[256..267]
fn lpr_write_proof_tag(s:ints) -> ints =
  let s0 = ints_set(s, 256, 71) in   // G
  let s1 = ints_set(s0, 257, 83) in  // S
  let s2 = ints_set(s1, 258, 95) in  // _
  let s3 = ints_set(s2, 259, 80) in  // P
  let s4 = ints_set(s3, 260, 82) in  // R
  let s5 = ints_set(s4, 261, 79) in  // O
  let s6 = ints_set(s5, 262, 79) in  // O
  let s7 = ints_set(s6, 263, 70) in  // F
  let s8 = ints_set(s7, 264, 95) in  // _
  let s9 = ints_set(s8, 265, 86) in  // V
  let s10 = ints_set(s9, 266, 49) in // 1
  ints_set(s10, 267, 0);             // \0

// Assemble domain-separated proof-commit message: "GS_PROOF_V1\0" || axiom || "\0" || body at s[256..]
fn lpr_proof_commit_hash(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  (a_len < 0 || b_len < 0 || 12 + a_len + 1 + b_len > 1536) ? ints_set(s, 192, 0) :
  let s0 = lpr_write_proof_tag(s) in
  let s1 = iterate(lpr_copy_step, a_len, s0, a_off, 268) in
  let s2 = ints_set(s1, 268 + a_len, 0) in
  let s3 = iterate(lpr_copy_step, b_len, s2, b_off, 268 + a_len + 1) in
  std_sha256_digest_bytes_run(s3, 256, 12 + a_len + 1 + b_len);

fn lpr_proof_commit(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  let r = lpr_proof_commit_hash(s, a_off, a_len, b_off, b_len) in
  ints_get(r, 192, 0) != 1 ? lpr_fail(r, 2) :
  let r1 = iterate(lpr_copy_step, 32, r, 96, lpr_out()) in
  lpr_set_out(r1, 1, 0, 32, 0, 0, 0);

fn lpr_proof_verify(s:ints, a_off:int, a_len:int, b_off:int, b_len:int, c_off:int, c_len:int) -> ints =
  c_len != 32 ? lpr_fail(s, 2) :
  let r = lpr_proof_commit_hash(s, a_off, a_len, b_off, b_len) in
  ints_get(r, 192, 0) != 1 ? lpr_fail(r, 2) :
  std_hmac_ct_eq_32(r, 96, c_off) == 1
    ? lpr_set_out(r, 1, 0, 0, 0, 0, 0)
    : lpr_set_out(r, 0, 3, 0, 0, 0, 0);

fn lpr_ct_eq_op(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  lpr_ct_eq_slice(s, a_off, a_len, b_off, b_len) == 1
    ? lpr_set_out(s, 1, 0, 0, 0, 0, 0)
    : lpr_set_out(s, 0, 2, 0, 0, 0, 0);

fn lpr_b64_enc(s:ints, a_off:int, a_len:int) -> ints =
  (a_len < 0 || a_len > 512) ? lpr_fail(s, 2) :
  let c = iterate(lpr_copy_step, a_len, s, a_off, 0) in
  let r = std_base64_run(c, 0, a_len, 0) in
  ints_get(r, 2040, 0) != 1 ? lpr_fail(r, 2) :
  let olen = ints_get(r, 2041, 0) in
  let r1 = iterate(lpr_copy_step, olen, r, 1024, lpr_out()) in
  lpr_set_out(r1, 1, 0, olen, 0, 0, 0);

fn lpr_b64_dec(s:ints, a_off:int, a_len:int) -> ints =
  (a_len < 0 || a_len > 512) ? lpr_fail(s, 2) :
  let c = iterate(lpr_copy_step, a_len, s, a_off, 0) in
  let r = std_base64_run(c, 2, a_len, 0) in
  ints_get(r, 2040, 0) != 1 ? lpr_fail(r, 2) :
  let olen = ints_get(r, 2041, 0) in
  let r1 = iterate(lpr_copy_step, olen, r, 1024, lpr_out()) in
  lpr_set_out(r1, 1, 0, olen, 0, 0, 0);

fn lpr_hmac_sha256_op(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  (a_len < 0 || a_len > 512 || b_len < 0 || b_len > 512) ? lpr_fail(s, 2) :
  let r = std_hmac_sha256_run(s, a_off, a_len, b_off, b_len) in
  ints_get(r, 192, 0) != 1 ? lpr_fail(r, 2) :
  let r1 = iterate(lpr_copy_step, 32, r, 96, lpr_out()) in
  lpr_set_out(r1, 1, 0, 32, 0, 0, 0);

// Self-test helpers using s[2064..] as scratch test vectors
fn lpr_put3(s:ints, off:int, b0:int, b1:int, b2:int) -> ints =
  ints_set(ints_set(ints_set(s, off, b0), off + 1, b1), off + 2, b2);

fn lpr_selftest(s:ints) -> ints =
  // 1. JSON valid: "{}"
  let s1 = ints_set(ints_set(s, 2064, 123), 2065, 125) in
  let r1 = lpr_json_validate(s1, 2064, 2) in
  let p1 = ints_get(r1, 3968, 0) == 1 ? 1 : 0 in
  // 2. JSON dup key reject: "{\"a\":1,\"a\":2}" (13 bytes)
  let s2 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
           ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(r1,
             2064, 123), 2065, 34), 2066, 97), 2067, 34), 2068, 58), 2069, 49),
             2070, 44), 2071, 34), 2072, 97), 2073, 34), 2074, 58), 2075, 50), 2076, 125) in
  let r2 = lpr_json_validate(s2, 2064, 13) in
  let p2 = (ints_get(r2, 3968, 0) == 0 && ints_get(r2, 3969, 0) == (0 - 2)) ? 1 : 0 in
  // 3. JSON trailing garbage reject: "{}x"
  let s3 = lpr_put3(r2, 2064, 123, 125, 120) in
  let r3 = lpr_json_validate(s3, 2064, 3) in
  let p3 = (ints_get(r3, 3968, 0) == 0 && ints_get(r3, 3969, 0) == (0 - 5)) ? 1 : 0 in
  // 4. i64 valid "-42" and reject "-0"
  let s4a = lpr_put3(r3, 2064, 45, 52, 50) in
  let r4a = lpr_i64_parse(s4a, 2064, 3) in
  let ok4a = (ints_get(r4a, 3968, 0) == 1 && ints_get(r4a, 3972, 0) == 65494 &&
              ints_get(r4a, 3973, 0) == 65535 && ints_get(r4a, 3974, 0) == 65535 &&
              ints_get(r4a, 3975, 0) == 65535) ? 1 : 0 in
  let s4b = ints_set(ints_set(r4a, 2064, 45), 2065, 48) in
  let r4b = lpr_i64_parse(s4b, 2064, 2) in
  let p4 = (ok4a == 1 && ints_get(r4b, 3968, 0) == 0) ? 1 : 0 in
  // 5. record-id domain separation: ("row","abc") != ("col","abc")
  let s5a = lpr_put3(lpr_put3(r4b, 2064, 114, 111, 119), 2576, 97, 98, 99) in
  let r5a = lpr_record_id(s5a, 2064, 3, 2576, 3) in
  let r5as = iterate(lpr_copy_step, 32, r5a, lpr_out(), 3088) in
  let s5b = lpr_put3(r5as, 2064, 99, 111, 108) in
  let r5b = lpr_record_id(s5b, 2064, 3, 2576, 3) in
  let p5 = std_hmac_ct_eq_32(r5b, lpr_out(), 3088) == 0 ? 1 : 0 in
  // 6. proof-commit & proof-verify roundtrip
  let s6 = lpr_put3(lpr_put3(r5b, 2064, 97, 120, 49), 2576, 120, 61, 120) in
  let r6c = lpr_proof_commit(s6, 2064, 3, 2576, 3) in
  let r6s = iterate(lpr_copy_step, 32, r6c, lpr_out(), 3088) in
  let r6v = lpr_proof_verify(r6s, 2064, 3, 2576, 3, 3088, 32) in
  let p6 = ints_get(r6v, 3968, 0) == 1 ? 1 : 0 in
  // 7. b64 roundtrip: "proof" -> enc -> dec == "proof"
  let s7 = ints_set(ints_set(lpr_put3(r6v, 2064, 112, 114, 111), 2067, 111), 2068, 102) in
  let r7e = lpr_b64_enc(s7, 2064, 5) in
  let elen = ints_get(r7e, 3970, 0) in
  let r7s = iterate(lpr_copy_step, elen, r7e, lpr_out(), 2576) in
  let r7d = lpr_b64_dec(r7s, 2576, elen) in
  let p7 = (ints_get(r7d, 3968, 0) == 1 && ints_get(r7d, 3970, 0) == 5 &&
            lpr_ct_eq_slice(r7d, 2064, 5, lpr_out(), 5) == 1) ? 1 : 0 in
  let passed = p1 + p2 + p3 + p4 + p5 + p6 + p7 in
  lpr_set_out(r7d, passed == 7 ? 1 : 0, passed == 7 ? 0 : 1, 0, passed, 7, 0);

fn lpr_dispatch(s:ints) -> ints =
  ints_len(s) < 4096 ? lpr_fail(s, 1) :
  ints_get(s, 2048, 0) != lpr_magic() ? lpr_fail(s, 1) :
  let op = ints_get(s, 2049, 0) in
  let la = ints_get(s, 2050, 0) in
  let lb = ints_get(s, 2051, 0) in
  let lc = ints_get(s, 2052, 0) in
  let fl = ints_get(s, 2053, 0) in
  fl != 0 ? lpr_fail(s, 1) :
  (la < 0 || la > 512 || lb < 0 || lb > 512 || lc < 0 || lc > 64) ? lpr_fail(s, 2) :
  op == 1 ? lpr_json_validate(s, lpr_in_a(), la) :
  op == 2 ? lpr_i64_parse(s, lpr_in_a(), la) :
  op == 3 ? lpr_record_id(s, lpr_in_a(), la, lpr_in_b(), lb) :
  op == 4 ? lpr_proof_commit(s, lpr_in_a(), la, lpr_in_b(), lb) :
  op == 5 ? lpr_proof_verify(s, lpr_in_a(), la, lpr_in_b(), lb, lpr_in_c(), lc) :
  op == 6 ? lpr_ct_eq_op(s, lpr_in_a(), la, lpr_in_b(), lb) :
  op == 7 ? lpr_b64_enc(s, lpr_in_a(), la) :
  op == 8 ? lpr_b64_dec(s, lpr_in_a(), la) :
  op == 9 ? lpr_hmac_sha256_op(s, lpr_in_a(), la, lpr_in_b(), lb) :
  op == 99 ? lpr_selftest(s) :
  lpr_fail(s, 1);

fn main(s:ints) -> ints = lpr_dispatch(s);
