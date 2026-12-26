// Consolidated domain module: selfhost-pure-gs/subsystems/subsystems_bundle.gs
// Members: selfhost-pure-gs/subsystems/base64-url/base64_url.gs, selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs, selfhost-pure-gs/subsystems/sha256-protocol/sha256_protocol_i32.gs, selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs

// === begin selfhost-pure-gs/subsystems/base64-url/base64_url.gs ===
// RFC 4648 Standard & URL-safe Base64 Encode/Decode in Pure-GS (zero-libc).
// Region ABI (2048 i32 words, 5 scalars):
//   s[0..1023]    : input bytes (0..255)
//   s[1024..2039] : output bytes (0..255), max 1016 bytes (encode max 762B -> 1016B; decode max 1024B -> 768B)
//   s[2040]       : ok (1=success, 0=error)
//   s[2041]       : out_len
//   s[2042]       : err_code (0=ok, 1=bad_mode, 2=bad_len, 3=bad_byte, 4=bad_padding)
// Scalars:
//   mode   : 0=std_encode, 1=url_encode, 2=std_decode, 3=url_decode
//   in_len : input length in bytes
//   flags  : 0=padded (RFC 4648 default), 1=unpadded (for url_encode / url_decode)
//   rsv0, rsv1 : reserved (must be 0)

fn b64_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(s, 2040, 0), 2041, 0), 2042, err);

fn b64_ok(s:ints, out_len:int)->ints =
  ints_set(ints_set(ints_set(s, 2040, 1), 2041, out_len), 2042, 0);

fn b64_enc_char(v:int, url:int)->int =
  v < 26 ? 65 + v :
  v < 52 ? 97 + (v - 26) :
  v < 62 ? 48 + (v - 52) :
  v == 62 ? (url == 1 ? 45 : 43) :
  (url == 1 ? 95 : 47);

fn b64_dec_char(c:int, url:int)->int =
  c >= 65 && c <= 90 ? c - 65 :
  c >= 97 && c <= 122 ? c - 71 :
  c >= 48 && c <= 57 ? c + 4 :
  (url == 0 && c == 43) || (url == 1 && c == 45) ? 62 :
  (url == 0 && c == 47) || (url == 1 && c == 95) ? 63 :
  -1;

fn b64_byte_ok(b:int)->int =
  b >= 0 && b <= 255 ? 1 : 0;

fn b64_encode_triple(s:ints, k:int, url:int)->ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 3 in
  let o = 1024 + k * 4 in
  let b0 = ints_get(s, i, 0) in
  let b1 = ints_get(s, i + 1, 0) in
  let b2 = ints_get(s, i + 2, 0) in
  b64_byte_ok(b0) == 0 || b64_byte_ok(b1) == 0 || b64_byte_ok(b2) == 0 ? b64_fail(s, 3) :
  let v0 = b0 / 4 in
  let v1 = (b0 % 4) * 16 + b1 / 16 in
  let v2 = (b1 % 16) * 4 + b2 / 64 in
  let v3 = b2 % 64 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, o, b64_enc_char(v0, url)),
        o + 1, b64_enc_char(v1, url)),
      o + 2, b64_enc_char(v2, url)),
    o + 3, b64_enc_char(v3, url));

fn b64_encode_run(s:ints, in_len:int, url:int, no_pad:int)->ints =
  in_len < 0 || in_len > 762 ? b64_fail(s, 2) :
  let triples = in_len / 3 in
  let rem = in_len % 3 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(b64_encode_triple, triples, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = triples * 3 in
  let base_out = 1024 + triples * 4 in
  rem == 0 ? b64_ok(s1, triples * 4) :
  rem == 1 ? (
    let b0 = ints_get(s1, base_in, 0) in
    b64_byte_ok(b0) == 0 ? b64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(s1, base_out, b64_enc_char(b0 / 4, url)),
      base_out + 1, b64_enc_char((b0 % 4) * 16, url)) in
    no_pad == 1 ? b64_ok(s2, triples * 4 + 2) :
    b64_ok(ints_set(ints_set(s2, base_out + 2, 61), base_out + 3, 61), triples * 4 + 4)
  ) : (
    let b0 = ints_get(s1, base_in, 0) in
    let b1 = ints_get(s1, base_in + 1, 0) in
    b64_byte_ok(b0) == 0 || b64_byte_ok(b1) == 0 ? b64_fail(s1, 3) :
    let s2 = ints_set(
      ints_set(
        ints_set(s1, base_out, b64_enc_char(b0 / 4, url)),
        base_out + 1, b64_enc_char((b0 % 4) * 16 + b1 / 16, url)),
      base_out + 2, b64_enc_char((b1 % 16) * 4, url)) in
    no_pad == 1 ? b64_ok(s2, triples * 4 + 3) :
    b64_ok(ints_set(s2, base_out + 3, 61), triples * 4 + 4)
  );

fn b64_decode_quad(s:ints, k:int, url:int)->ints =
  ints_get(s, 2042, 0) != 0 ? s :
  let i = k * 4 in
  let o = 1024 + k * 3 in
  let d0 = b64_dec_char(ints_get(s, i, 0), url) in
  let d1 = b64_dec_char(ints_get(s, i + 1, 0), url) in
  let d2 = b64_dec_char(ints_get(s, i + 2, 0), url) in
  let d3 = b64_dec_char(ints_get(s, i + 3, 0), url) in
  d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0 ? b64_fail(s, 3) :
  let b0 = d0 * 4 + d1 / 16 in
  let b1 = (d1 % 16) * 16 + d2 / 4 in
  let b2 = (d2 % 4) * 64 + d3 in
  ints_set(ints_set(ints_set(s, o, b0), o + 1, b1), o + 2, b2);

fn b64_decode_eff(s:ints, eff_len:int, url:int)->ints =
  let quads = eff_len / 4 in
  let rem = eff_len % 4 in
  let s0 = ints_set(s, 2042, 0) in
  let s1 = iterate(b64_decode_quad, quads, s0, url) in
  ints_get(s1, 2042, 0) != 0 ? s1 :
  let base_in = quads * 4 in
  let base_out = 1024 + quads * 3 in
  rem == 0 ? b64_ok(s1, quads * 3) :
  rem == 2 ? (
    let d0 = b64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = b64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    d0 < 0 || d1 < 0 ? b64_fail(s1, 3) :
    d1 % 16 != 0 ? b64_fail(s1, 4) :
    b64_ok(ints_set(s1, base_out, d0 * 4 + d1 / 16), quads * 3 + 1)
  ) : (
    let d0 = b64_dec_char(ints_get(s1, base_in, 0), url) in
    let d1 = b64_dec_char(ints_get(s1, base_in + 1, 0), url) in
    let d2 = b64_dec_char(ints_get(s1, base_in + 2, 0), url) in
    d0 < 0 || d1 < 0 || d2 < 0 ? b64_fail(s1, 3) :
    d2 % 4 != 0 ? b64_fail(s1, 4) :
    b64_ok(
      ints_set(
        ints_set(s1, base_out, d0 * 4 + d1 / 16),
        base_out + 1, (d1 % 16) * 16 + d2 / 4),
      quads * 3 + 2)
  );

fn b64_decode_run(s:ints, in_len:int, url:int, allow_unpadded:int)->ints =
  in_len < 0 || in_len > 1024 ? b64_fail(s, 2) :
  in_len == 0 ? b64_ok(s, 0) :
  let rem4 = in_len % 4 in
  rem4 == 1 ? b64_fail(s, 4) :
  rem4 != 0 && allow_unpadded == 0 ? b64_fail(s, 4) :
  rem4 != 0 ? b64_decode_eff(s, in_len, url) :
  let c_last = ints_get(s, in_len - 1, 0) in
  let c_prev = ints_get(s, in_len - 2, 0) in
  let pad = c_last == 61 ? (c_prev == 61 ? 2 : 1) : 0 in
  b64_decode_eff(s, in_len - pad, url);

fn base64_url_protocol(s:ints, mode:int, in_len:int, flags:int, rsv0:int, rsv1:int)->ints =
  ints_len(s) < 2048 ? b64_fail(s, 2) :
  rsv0 != 0 || rsv1 != 0 || (flags != 0 && flags != 1) ? b64_fail(s, 1) :
  mode == 0 ? b64_encode_run(s, in_len, 0, 0) :
  mode == 1 ? b64_encode_run(s, in_len, 1, flags) :
  mode == 2 ? b64_decode_run(s, in_len, 0, 0) :
  mode == 3 ? b64_decode_run(s, in_len, 1, flags) :
  b64_fail(s, 1);
// === end selfhost-pure-gs/subsystems/base64-url/base64_url.gs ===

// === begin selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs ===
// Universal Zero-Libc Durable Lease Queue Engine in Pure-GS.
// Shared platform primitive for async workers, webhooks, SMS/bot relays, and task pipelines.
// Region ABI (2048 i32 words, 5 scalars):
//   Slots: 128 slots x 12 words in s[0..1535] (slot i starts at base = i * 12):
//     +0: id              (positive item id, 0 = empty)
//     +1: dedup_hi        (high 31-bit idempotency key)
//     +2: dedup_lo        (low 31-bit idempotency key)
//     +3: state           (0=empty, 1=queued, 2=leased, 3=sent, 4=dead)
//     +4: attempts        (claim count)
//     +5: max_attempts    (1..1000, default 10)
//     +6: next_due_at     (unix sec)
//     +7: lease_until     (unix sec)
//     +8: progress_offset (monotonic chunk/step progress)
//     +9: last_err        (last error code)
//     +10: created_at     (unix sec)
//     +11: updated_at     (unix sec)
//   Result header in s[2000..2015]:
//     s[2000]: ok (1=success, 0=error)
//     s[2001]: err_code (0=ok, 1=bad_mode, 2=queue_full, 3=not_found, 4=bad_state, 5=non_monotonic, 6=no_due_item)
//     s[2002]: slot_index (-1 if none)
//     s[2003]: item_id
//     s[2004]: aux0 (enqueue: dedup_hit 0/1; claim: attempts; fail: next_delay_sec; stats: queued_count)
//     s[2005]: aux1 (stats: leased_count)
//     s[2006]: aux2 (stats: expired_lease_count)
//     s[2007]: aux3 (stats: sent_count)
//     s[2008]: aux4 (stats: dead_count)
//     s[2009]: aux5 (stats: next_wake_ms clamped [100..20000])
//   Scratch: s[2020..2029]
// Scalars:
//   mode=0 ENQUEUE  : a=id, b=dedup_hi, c=dedup_lo, d=now_sec, e=max_attempts (pass e via s[1999] or default 10; 5th scalar = max_attempts? Wait: 5 scalars = mode, a, b, c, d!)
//   Note: 5 scalars are (mode, a, b, c, d):
//     mode=0 ENQUEUE  : a=id, b=dedup_hi, c=dedup_lo, d=now_sec (optional max_attempts in s[1999], 0->10)
//     mode=1 CLAIM    : a=now_sec, b=lease_ttl_sec (0->180), c=0, d=0
//     mode=2 PROGRESS : a=slot, b=new_offset, c=now_sec, d=lease_ttl_sec (0->180)
//     mode=3 ACK      : a=slot, b=now_sec, c=0, d=0
//     mode=4 FAIL     : a=slot, b=err_code, c=now_sec, d=retry_after_sec (0=exp backoff)
//     mode=5 STATS    : a=now_sec, b=0, c=0, d=0

fn dq_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(ints_set(s, 2000, 0), 2001, err), 2002, -1), 2003, 0);

fn dq_ok(s:ints, slot:int, item_id:int, aux0:int)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s, 2000, 1), 2001, 0), 2002, slot), 2003, item_id), 2004, aux0);

fn dq_clamp(v:int, lo:int, hi:int)->int =
  v < lo ? lo : v > hi ? hi : v;

fn dq_exp_backoff(attempts:int)->int =
  let p = dq_clamp(attempts, 1, 9) in
  let base = p == 1 ? 8 :
             p == 2 ? 16 :
             p == 3 ? 32 :
             p == 4 ? 64 :
             p == 5 ? 128 :
             p == 6 ? 256 :
             p == 7 ? 512 :
             p == 8 ? 900 : 900 in
  base;

// Scan for existing dedup match (store in s[2020]) or first free slot (store in s[2021]).
fn dq_enq_scan_step(s:ints, i:int, dhi:int, dlo:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  st == 0 ? (ints_get(s, 2021, -1) < 0 ? ints_set(s, 2021, i) : s) :
  (ints_get(s, 2020, -1) < 0 &&
    ints_get(s, base + 1, 0) == dhi && ints_get(s, base + 2, 0) == dlo
    ? ints_set(s, 2020, i) : s);

fn dq_enqueue(s:ints, item_id:int, dhi:int, dlo:int, now:int)->ints =
  item_id <= 0 ? dq_fail(s, 4) :
  let s0 = ints_set(ints_set(s, 2020, -1), 2021, -1) in
  let s1 = iterate(dq_enq_scan_step, 128, s0, dhi, dlo) in
  let dup = ints_get(s1, 2020, -1) in
  dup >= 0 ? dq_ok(s1, dup, ints_get(s1, dup * 12, 0), 1) :
  let free_slot = ints_get(s1, 2021, -1) in
  free_slot < 0 ? dq_fail(s1, 2) :
  let raw_max = ints_get(s1, 1999, 0) in
  let max_att = raw_max > 0 ? dq_clamp(raw_max, 1, 1000) : 10 in
  let base = free_slot * 12 in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, base, item_id), base + 1, dhi), base + 2, dlo), base + 3, 1) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, base + 4, 0), base + 5, max_att), base + 6, now), base + 7, 0) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, base + 8, 0), base + 9, 0), base + 10, now), base + 11, now) in
  dq_ok(s4, free_slot, item_id, 0);

// Claim lowest-id eligible slot: state==1 && next_due_at<=now OR state==2 && lease_until<=now.
// s[2020]=best_slot, s[2021]=best_id
fn dq_claim_scan_step(s:ints, i:int, now:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  let due = (st == 1 && ints_get(s, base + 6, 0) <= now) ||
            (st == 2 && ints_get(s, base + 7, 0) <= now) ? 1 : 0 in
  due == 0 ? s :
  let cid = ints_get(s, base, 0) in
  let best = ints_get(s, 2020, -1) in
  let best_id = ints_get(s, 2021, 0) in
  best < 0 || cid < best_id ? ints_set(ints_set(s, 2020, i), 2021, cid) : s;

fn dq_claim(s:ints, now:int, ttl_in:int)->ints =
  let ttl = ttl_in > 0 ? dq_clamp(ttl_in, 5, 86400) : 180 in
  let s0 = ints_set(ints_set(s, 2020, -1), 2021, 0) in
  let s1 = iterate(dq_claim_scan_step, 128, s0, now) in
  let best = ints_get(s1, 2020, -1) in
  best < 0 ? dq_fail(s1, 6) :
  let base = best * 12 in
  let cid = ints_get(s1, base, 0) in
  let att = ints_get(s1, base + 4, 0) + 1 in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, base + 3, 2), base + 4, att), base + 7, now + ttl), base + 11, now) in
  dq_ok(s2, best, cid, att);

fn dq_progress(s:ints, slot:int, new_off:int, now:int, ttl_in:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cur_off = ints_get(s, base + 8, 0) in
  new_off <= cur_off ? dq_fail(s, 5) :
  let ttl = ttl_in > 0 ? dq_clamp(ttl_in, 5, 86400) : 180 in
  let cid = ints_get(s, base, 0) in
  let s1 = ints_set(ints_set(ints_set(s, base + 8, new_off), base + 7, now + ttl), base + 11, now) in
  dq_ok(s1, slot, cid, new_off);

fn dq_ack(s:ints, slot:int, now:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cid = ints_get(s, base, 0) in
  let s1 = ints_set(ints_set(ints_set(s, base + 3, 3), base + 7, 0), base + 11, now) in
  dq_ok(s1, slot, cid, 0);

fn dq_fail_item(s:ints, slot:int, err_code:int, now:int, retry_after:int)->ints =
  slot < 0 || slot >= 128 ? dq_fail(s, 3) :
  let base = slot * 12 in
  ints_get(s, base + 3, 0) != 2 ? dq_fail(s, 4) :
  let cid = ints_get(s, base, 0) in
  let att = ints_get(s, base + 4, 0) in
  let max_att = ints_get(s, base + 5, 10) in
  let exp_d = dq_exp_backoff(att) in
  let raw_d = retry_after > exp_d ? retry_after : exp_d in
  let delay = dq_clamp(raw_d, 3, 86400) in
  let is_dead = att >= max_att ? 1 : 0 in
  let next_st = is_dead == 1 ? 4 : 1 in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, base + 3, next_st), base + 6, now + delay), base + 7, 0), base + 9, err_code) in
  let s2 = ints_set(s1, base + 11, now) in
  dq_ok(s2, slot, cid, is_dead == 1 ? 0 : delay);

// Stats scan: s[2004]=queued, s[2005]=leased, s[2006]=expired, s[2007]=sent, s[2008]=dead, s[2020]=min_wait_sec (-1 none)
fn dq_stats_min_wait(s:ints, rem:int)->ints =
  let cur_min = ints_get(s, 2020, -1) in
  cur_min < 0 || rem < cur_min ? ints_set(s, 2020, rem) : s;

fn dq_stats_queued(s:ints, base:int, now:int)->ints =
  let due = ints_get(s, base + 6, 0) in
  let rem = due > now ? due - now : 0 in
  dq_stats_min_wait(ints_set(s, 2004, ints_get(s, 2004, 0) + 1), rem);

fn dq_stats_leased(s:ints, base:int, now:int)->ints =
  let lu = ints_get(s, base + 7, 0) in
  let rem = lu > now ? lu - now : 0 in
  let exp_add = lu <= now ? 1 : 0 in
  let s1 = ints_set(s, 2005, ints_get(s, 2005, 0) + 1) in
  let s2 = ints_set(s1, 2006, ints_get(s1, 2006, 0) + exp_add) in
  dq_stats_min_wait(s2, rem);

fn dq_stats_step(s:ints, i:int, now:int)->ints =
  let base = i * 12 in
  let st = ints_get(s, base + 3, 0) in
  st == 0 ? s :
  st == 1 ? dq_stats_queued(s, base, now) :
  st == 2 ? dq_stats_leased(s, base, now) :
  st == 3 ? ints_set(s, 2007, ints_get(s, 2007, 0) + 1) :
  st == 4 ? ints_set(s, 2008, ints_get(s, 2008, 0) + 1) : s;

fn dq_stats(s:ints, now:int)->ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 2004, 0), 2005, 0), 2006, 0), 2007, 0), 2008, 0) in
  let s1 = iterate(dq_stats_step, 128, ints_set(s0, 2020, -1), now) in
  let min_s = ints_get(s1, 2020, -1) in
  let wake_ms = min_s < 0 ? 20000 : dq_clamp(min_s * 1000, 100, 20000) in
  ints_set(ints_set(ints_set(ints_set(ints_set(s1, 2000, 1), 2001, 0), 2002, -1), 2003, 0), 2009, wake_ms);

fn durable_queue_protocol(s:ints, mode:int, a:int, b:int, c:int, d:int)->ints =
  ints_len(s) < 2048 ? dq_fail(s, 1) :
  mode == 0 ? dq_enqueue(s, a, b, c, d) :
  mode == 1 ? dq_claim(s, a, b) :
  mode == 2 ? dq_progress(s, a, b, c, d) :
  mode == 3 ? dq_ack(s, a, b) :
  mode == 4 ? dq_fail_item(s, a, b, c, d) :
  mode == 5 ? dq_stats(s, a) :
  dq_fail(s, 1);
// === end selfhost-pure-gs/subsystems/durable-queue/durable_queue.gs ===

// === begin selfhost-pure-gs/subsystems/sha256-protocol/sha256_protocol_i32.gs ===
// SHA-256 compression, FIPS 180-4. Word arithmetic is explicit:
// every u32 operation denotes a total modular projection of GS int.
// One owned 96-word workspace:
// [0..7] chaining value; [8..15] working state;
// [16..31] rolling 16-word schedule; [32..95] standard round constants.
// Round t overwrites W[t-16] only after all its old operands are read.
// The caller supplies the first sixteen message words in big-endian order.
fn sha256_workspace()->ints
  ensures ints_len(result)==96
  =
  ints(
    1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    0,0,0,0,0,0,0,0,
    1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,
    3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,
    3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,
    2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,
    666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,
    2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,
    430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,
    1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298
  );

fn sha256_xor3(a:int,b:int,c:int)->int=u32_xor(u32_xor(a,b),c);
fn sha256_small0(x:int)->int=sha256_xor3(u32_rotr(x,7),u32_rotr(x,18),u32_shr(x,3));
fn sha256_small1(x:int)->int=sha256_xor3(u32_rotr(x,17),u32_rotr(x,19),u32_shr(x,10));
fn sha256_big0(x:int)->int=sha256_xor3(u32_rotr(x,2),u32_rotr(x,13),u32_rotr(x,22));
fn sha256_big1(x:int)->int=sha256_xor3(u32_rotr(x,6),u32_rotr(x,11),u32_rotr(x,25));
fn sha256_choose(e:int,f:int,g:int)->int=u32_xor(g,u32_and(e,u32_xor(f,g)));
fn sha256_majority(a:int,b:int,c:int)->int=u32_or(u32_and(a,b),u32_and(c,u32_or(a,b)));
fn sha_i32(x:int)->int=let v=u32(x) in v>=2147483648?v-4294967296:v;
fn sha256_get(s:ints,i:int)->int=u32(ints_get(s,i,0));
fn sha256_begin(s:ints,i:int)->ints=ints_set(s,8+i,sha_i32(sha256_get(s,i)));
fn sha256_round(s:ints,i:int)->ints
  =
    let a=sha256_get(s,8) in
    let b=sha256_get(s,9) in
    let c=sha256_get(s,10) in
    let d=sha256_get(s,11) in
    let e=sha256_get(s,12) in
    let f=sha256_get(s,13) in
    let g=sha256_get(s,14) in
    let h=sha256_get(s,15) in
    let j=u32_and(i,15) in
    let w=i<16?sha256_get(s,16+j):
      u32_add(u32_add(sha256_small1(sha256_get(s,16+u32_and(i-2,15))),sha256_get(s,16+u32_and(i-7,15))),
        u32_add(sha256_small0(sha256_get(s,16+u32_and(i-15,15))),sha256_get(s,16+j))) in
    let t1=u32_add(u32_add(u32_add(h,sha256_big1(e)),sha256_choose(e,f,g)),u32_add(sha256_get(s,32+i),w)) in
    let t2=u32_add(sha256_big0(a),sha256_majority(a,b,c)) in
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,16+j,sha_i32(w)),
      8,sha_i32(u32_add(t1,t2))),9,sha_i32(a)),10,sha_i32(b)),11,sha_i32(c)),12,sha_i32(u32_add(d,t1))),13,sha_i32(e)),14,sha_i32(f)),15,sha_i32(g));
fn sha256_accumulate(s:ints,i:int)->ints
  = ints_set(s,i,sha_i32(u32_add(sha256_get(s,i),sha256_get(s,8+i))));
fn sha256_compress(s:ints)->ints
  = iterate(sha256_accumulate,8,iterate(sha256_round,64,iterate(sha256_begin,8,s)));

// HMAC's inner/outer pad block is a word-wise XOR of the normalized
// 64-byte key. The chaining value supplied here is the SHA-256 IV.
fn sha256_hmac_pad(s:ints,i:int,mask:int)->ints
  = ints_set(s,16+i,sha_i32(u32_xor(sha256_get(s,16+i),mask)));
fn sha256_hmac_seed(s:ints,mask:int)->ints
  = sha256_compress(iterate(sha256_hmac_pad,16,s,mask));

// The same compression function consumes a packed stream staged after
// the 96-word workspace. WASM words are little-endian; SHA-256 words are
// big-endian. The physical page capacity is chosen by the host adapter.
fn sha256_bswap(w:int)->int
  = u32_or(u32_or(u32_shl(w,24),u32_and(u32_shl(w,8),16711680)),
      u32_or(u32_and(u32_shr(w,8),65280),u32_shr(w,24)));
fn sha256_load_word(s:ints,i:int,base:int)->ints
  = ints_set(s,16+i,sha_i32(sha256_bswap(sha256_get(s,96+base+i))));
fn sha256_batch_step(s:ints,i:int)->ints
  = sha256_compress(iterate(sha256_load_word,16,s,16*i));
fn sha256_batch(s:ints,n:int)->ints=iterate(sha256_batch_step,n,s);

// Observable chaining projection: the rolling schedule and working words
// are temporary, while chaining words, round constants and staged input
// remain part of the caller-owned region. Full blocks only; framing is a
// separate operation. This gives machine targets one canonical boundary.
fn sha256_clear_work(s:ints,i:int)->ints=ints_set(s,8+i,sha_i32(0));
fn sha256_chain(s:ints)->ints
  = ints_len(s)<96?s:iterate(sha256_clear_work,24,sha256_batch(s,u32_shr(ints_len(s)-96,4)));

// An owned-region SHA chain over any disjoint packed input window.
// The complete-block boundary is shared by digest, HMAC and HKDF.
// Invalid mathematical geometry leaves the region unchanged.
fn sha256_range_step(s:ints,i:int,start:int)->ints
  = sha256_compress(iterate(sha256_load_word,16,s,start-96+16*i));
fn sha256_chain_range(s:ints,start:int,blocks:int)->ints
  = start<96 || start>ints_len(s) || blocks<0 || blocks>u32_shr(ints_len(s)-start,4)
    ? s : iterate(sha256_clear_work,24,iterate(sha256_range_step,blocks,s,start));

// Byte-level composition uses the same complete-block primitive. The
// public input is packed little-endian, the SHA working words remain
// big-endian. A single owned region carries all intermediate secrets.
// [96..103] saved IV, [104..119] normalized HMAC key,
// [120..135] pad block, [136..167] final blocks, [168..175] inner digest.
// [188..190] output status/start-byte/length. Output begins at 192,
// followed by packed key, message, eight previous-digest words and info.
fn sha256_protocol_header()->int ensures result==192;
fn sha256_protocol_status()->int ensures result==188;
fn sha256_protocol_start()->int ensures result==189;
fn sha256_protocol_length()->int ensures result==190;
fn sha256_packed_words(n:int)->int=u32_shr(n,2)+(u32_and(n,3)==0?0:1);
fn sha256_copy_word(s:ints,i:int,src:int,dst:int)->ints
  = ints_set(s,dst+i,sha_i32(sha256_get(s,src+i)));
fn sha256_zero_word(s:ints,i:int,base:int)->ints=ints_set(s,base+i,sha_i32(0));
fn sha256_save_iv(s:ints)->ints=iterate(sha256_copy_word,8,s,0,96);
fn sha256_reset_iv(s:ints)->ints=iterate(sha256_copy_word,8,s,96,0);
fn sha256_digest_word(s:ints,i:int,dst:int)->ints
  = ints_set(s,dst+i,sha_i32(sha256_bswap(sha256_get(s,i))));
fn sha256_le_mask(n:int)->int
  = n<=0?0:n>=4?4294967295:u32_sub(u32_shl(1,8*n),1);
fn sha256_tail_word(s:ints,i:int,src:int,remain:int,total:int,count:int)->ints
  =
    let left=remain-4*i in
    let w=i==count-2?sha256_bswap(u32_shr(total,29)):
      i==count-1?sha256_bswap(u32_shl(total,3)):
      left>=4?sha256_get(s,src+i):
      left>=0?u32_or(u32_and(sha256_get(s,src+i),sha256_le_mask(left)),u32_shl(128,8*left)):0 in
    ints_set(s,136+i,sha_i32(w));
fn sha256_finish_range(s:ints,src:int,size:int,prefix:int)->ints
  =
    let blocks=u32_shr(size,6) in
    let remain=u32_and(size,63) in
    let count=remain<56?16:32 in
    let chained=sha256_chain_range(s,src,blocks) in
    let padded=iterate(sha256_tail_word,count,chained,src+16*blocks,remain,prefix+size,count) in
    sha256_chain_range(padded,136,u32_shr(count,4));
fn sha256_hash_range(s:ints,src:int,size:int)->ints
  = sha256_finish_range(sha256_reset_iv(s),src,size,0);
fn sha256_key_word(s:ints,i:int,src:int,size:int)->ints
  = ints_set(s,104+i,sha_i32(u32_and(sha256_get(s,src+i),sha256_le_mask(size-4*i))));
fn sha256_load_key(s:ints,src:int,size:int)->ints
  = size>64
    ? iterate(sha256_digest_word,8,iterate(sha256_zero_word,16,sha256_hash_range(s,src,size),104),104)
    : iterate(sha256_key_word,16,s,src,size);
fn sha256_pad_word(s:ints,i:int,mask:int)->ints
  = ints_set(s,120+i,sha_i32(u32_xor(sha256_get(s,104+i),mask)));
fn sha256_keyed_prefix(s:ints,mask:int)->ints
  = sha256_chain_range(iterate(sha256_pad_word,16,sha256_reset_iv(s),mask),120,1);
fn sha256_hmac_range(s:ints,src:int,size:int)->ints
  =
    let inner=sha256_finish_range(sha256_keyed_prefix(s,909522486),src,size,64) in
    let saved=iterate(sha256_digest_word,8,inner,168) in
    sha256_finish_range(sha256_keyed_prefix(saved,1549556828),168,32,64);
fn sha256_output_word(s:ints,i:int,offset:int,length:int)->ints
  =
    let remain=length-4*(offset+i) in
    remain<=0?s:ints_set(s,192+offset+i,sha_i32(u32_and(sha256_bswap(sha256_get(s,i)),sha256_le_mask(remain))));
fn sha256_expand_counter(s:ints,info:int,size:int,counter:int)->ints
  =
    let index=info+u32_shr(size,2) in
    let shift=8*u32_and(size,3) in
    ints_set(s,index,sha_i32(u32_or(u32_and(sha256_get(s,index),u32_xor(u32_shl(255,shift),4294967295)),u32_shl(counter,shift))));
fn sha256_expand_step(s:ints,i:int,info:int,size:int,length:int)->ints
  =
    let framed=sha256_expand_counter(s,info,size,i+1) in
    let digest=sha256_hmac_range(framed,i==0?info:info-8,size+1+(i==0?0:32)) in
    let previous=iterate(sha256_digest_word,8,digest,info-8) in
    iterate(sha256_output_word,8,previous,8*i,length);
fn sha256_hkdf_range(s:ints,key:int,keyBytes:int,data:int,dataBytes:int,info:int,infoBytes:int,length:int)->ints
  =
    let extracted=sha256_hmac_range(sha256_load_key(s,key,keyBytes),data,dataBytes) in
    let normalized=iterate(sha256_digest_word,8,iterate(sha256_zero_word,16,extracted,104),104) in
    iterate(sha256_expand_step,u32_shr(length,5)+(u32_and(length,31)==0?0:1),normalized,info,infoBytes,length);
fn sha256_protocol_publish(s:ints,key:int,length:int)->ints
  =
    let clean=iterate(sha256_zero_word,ints_len(s)-key,iterate(sha256_zero_word,192,s,0),key) in
    ints_set(ints_set(ints_set(clean,188,sha_i32(1)),189,sha_i32(768)),190,sha_i32(length));
fn sha256_protocol(s:ints,mode:int,keyBytes:int,dataBytes:int,infoBytes:int,length:int)->ints
  =
    let key=192+sha256_packed_words(length) in
    let data=key+sha256_packed_words(keyBytes) in
    let info=data+sha256_packed_words(dataBytes)+8 in
    let end=info+sha256_packed_words(infoBytes+1) in
    mode<0 || mode>2 || keyBytes<0 || dataBytes<0 || infoBytes<0 || length<0 ||
      keyBytes>4294967231 || dataBytes>4294967231 || infoBytes>4294967198 ||
      length>8160 || end>ints_len(s) ||
      (mode<2 && length!=32) || (mode==0 && keyBytes!=0) || (mode<2 && infoBytes!=0)
    ? ints_set(s,188,sha_i32(0)) :
    let init=sha256_save_iv(s) in
    let computed=mode==0?iterate(sha256_output_word,8,sha256_hash_range(init,data,dataBytes),0,length):
      mode==1?iterate(sha256_output_word,8,sha256_hmac_range(sha256_load_key(init,key,keyBytes),data,dataBytes),0,length):
      sha256_hkdf_range(init,key,keyBytes,data,dataBytes,info,infoBytes,length) in
    sha256_protocol_publish(computed,key,length);
// === end selfhost-pure-gs/subsystems/sha256-protocol/sha256_protocol_i32.gs ===

// === begin selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs ===
// RFC 7748 X25519 (Curve25519 ECDH) in Pure-GS (zero-libc).
// Completes TLS 1.3 + WireGuard cryptographic core alongside aes-gcm and sha256-protocol.
// Region ABI (2048 i32 words, 5 scalars):
//   s[0..31]   : 32-byte scalar k (0..255)
//   s[32..63]  : 32-byte u-coordinate (0..255; ignored if mode==1, uses basepoint u=9)
//   s[64..95]  : 32-byte output u_out (0..255)
//   s[96]      : ok (1=success, 0=error)
//   s[97]      : all_zero (1 if output is all-zero low-order point, 0 otherwise)
//   s[98]      : err_code (0=ok, 1=bad_mode, 2=bad_byte)
// Scalars:
//   mode : 0=scalarmult(k, u), 1=scalarmult_base(k, u=9)
//   rsv0..rsv3 : reserved (must be 0)
//
// Field elements: 16 limbs of 16 bits (0..65535), little-endian, mod 2^255 - 19 (2^256 == 38 mod p).
// Scratchpad slots (16 words each):
//   128=X1, 144=X2, 160=Z2, 176=X3, 192=Z3,
//   208=A, 224=AA, 240=B, 256=BB, 272=E, 288=C, 304=D, 320=DA, 336=CB,
//   352=T_LO, 368=T_HI, 384=T1, 400=T2, 416=K(32w), 448=CARRY(1w)

fn x25519_fail(s:ints, err:int)->ints =
  ints_set(ints_set(ints_set(s, 96, 0), 97, 0), 98, err);

fn fe_zero_step(s:ints, k:int, base:int)->ints =
  ints_set(s, base + k, 0);

fn fe_zero(s:ints, base:int)->ints =
  iterate(fe_zero_step, 16, s, base);

fn fe_one(s:ints, base:int)->ints =
  ints_set(fe_zero(s, base), base, 1);

fn fe_copy_step(s:ints, k:int, dst:int, src:int)->ints =
  ints_set(s, dst + k, ints_get(s, src + k, 0));

fn fe_copy(s:ints, dst:int, src:int)->ints =
  iterate(fe_copy_step, 16, s, dst, src);

fn fe_carry_step(s:ints, k:int, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, base + k, 0) + c in
  ints_set(ints_set(s, base + k, v % 65536), 448, v / 65536);

fn fe_carry_wrap(s:ints, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  c == 0 ? s :
  let s1 = iterate(fe_carry_step, 16, ints_set(s, 448, c * 38), base) in
  let c2 = ints_get(s1, 448, 0) in
  c2 == 0 ? s1 :
  iterate(fe_carry_step, 16, ints_set(s1, 448, c2 * 38), base);

fn fe_carry(s:ints, base:int)->ints =
  let s1 = iterate(fe_carry_step, 16, ints_set(s, 448, 0), base) in
  fe_carry_wrap(s1, base);

fn fe_add_step(s:ints, k:int, dst:int, a:int, b:int)->ints =
  ints_set(s, dst + k, ints_get(s, a + k, 0) + ints_get(s, b + k, 0));

fn fe_add(s:ints, dst:int, a:int, b:int)->ints =
  fe_carry(iterate(fe_add_step, 16, s, dst, a, b), dst);

// Add 4p = 4*(2^255 - 19) = 2*(2^256 - 38) so every limb stays strictly positive before carry.
fn fe_sub_step(s:ints, k:int, dst:int, a:int, b:int)->ints =
  let bias = k == 0 ? 130996 : 131070 in
  ints_set(s, dst + k, ints_get(s, a + k, 0) + bias - ints_get(s, b + k, 0));

fn fe_sub(s:ints, dst:int, a:int, b:int)->ints =
  fe_carry(iterate(fe_sub_step, 16, s, dst, a, b), dst);

// Compute limb k of a*b mod (2^256 - 38) in 64-bit int (unrolled 16 terms, zero recursion), then split into T_LO[k] and T_HI[k].
fn fe_mul_term(s:ints, a:int, b:int, k:int, i:int)->int =
  let ai = ints_get(s, a + i, 0) in
  i <= k ? ai * ints_get(s, b + (k - i), 0) : 38 * ai * ints_get(s, b + (16 + k - i), 0);

fn fe_mul_acc(s:ints, a:int, b:int, k:int)->int =
  fe_mul_term(s, a, b, k, 0) + fe_mul_term(s, a, b, k, 1) +
  fe_mul_term(s, a, b, k, 2) + fe_mul_term(s, a, b, k, 3) +
  fe_mul_term(s, a, b, k, 4) + fe_mul_term(s, a, b, k, 5) +
  fe_mul_term(s, a, b, k, 6) + fe_mul_term(s, a, b, k, 7) +
  fe_mul_term(s, a, b, k, 8) + fe_mul_term(s, a, b, k, 9) +
  fe_mul_term(s, a, b, k, 10) + fe_mul_term(s, a, b, k, 11) +
  fe_mul_term(s, a, b, k, 12) + fe_mul_term(s, a, b, k, 13) +
  fe_mul_term(s, a, b, k, 14) + fe_mul_term(s, a, b, k, 15);

fn fe_mul_limb_step(s:ints, k:int, a:int, b:int)->ints =
  let total = fe_mul_acc(s, a, b, k) in
  ints_set(ints_set(s, 352 + k, total % 65536), 368 + k, total / 65536);

fn fe_mul_carry_step(s:ints, k:int, dst:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, 352 + k, 0) + c in
  ints_set(ints_set(s, dst + k, v % 65536), 448, v / 65536 + ints_get(s, 368 + k, 0));

fn fe_mul(s:ints, dst:int, a:int, b:int)->ints =
  let s1 = iterate(fe_mul_limb_step, 16, s, a, b) in
  let s2 = iterate(fe_mul_carry_step, 16, ints_set(s1, 448, 0), dst) in
  fe_carry_wrap(s2, dst);

fn fe_sq(s:ints, dst:int, a:int)->ints =
  fe_mul(s, dst, a, a);

fn fe_mul_a24_step(s:ints, k:int, dst:int, a:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, a + k, 0) * 121665 + c in
  ints_set(ints_set(s, dst + k, v % 65536), 448, v / 65536);

fn fe_mul_a24(s:ints, dst:int, a:int)->ints =
  let s1 = iterate(fe_mul_a24_step, 16, ints_set(s, 448, 0), dst, a) in
  fe_carry_wrap(s1, dst);

fn fe_cswap_step(s:ints, k:int, swap:int, a:int, b:int)->ints =
  let va = ints_get(s, a + k, 0) in
  let vb = ints_get(s, b + k, 0) in
  let d = swap * (va - vb) in
  ints_set(ints_set(s, a + k, va - d), b + k, vb + d);

fn fe_cswap(s:ints, swap:int, a:int, b:int)->ints =
  iterate(fe_cswap_step, 16, s, swap, a, b);

// Fermat inversion: z^(p-2) mod p, p-2 = 2^255 - 21 (bits 254..0 are all 1 except bits 4 and 2).
fn fe_inv_step(s:ints, i:int, z:int)->ints =
  let bit = 254 - i in
  let s1 = fe_sq(s, 384, 384) in
  bit == 4 || bit == 2 ? s1 : fe_mul(s1, 384, 384, z);

fn fe_inv(s:ints, dst:int, z:int)->ints =
  let s0 = fe_one(s, 384) in
  let s1 = iterate(fe_inv_step, 255, s0, z) in
  fe_copy(s1, dst, 384);

// Canonical reduction mod p = 2^255 - 19: subtract p if x >= p (run twice for [0, 2^256-1]).
fn fe_add19_step(s:ints, k:int, base:int)->ints =
  let c = ints_get(s, 448, 0) in
  let v = ints_get(s, base + k, 0) + (k == 0 ? 19 : 0) + c in
  ints_set(ints_set(s, 384 + k, v % 65536), 448, v / 65536);

fn fe_sub_p_once(s:ints, base:int)->ints =
  let s1 = iterate(fe_add19_step, 16, ints_set(s, 448, 0), base) in
  let cout = ints_get(s1, 448, 0) in
  let top = ints_get(s1, 384 + 15, 0) in
  cout == 0 && top < 32768 ? s1 :
  let s2 = iterate(fe_copy_step, 15, s1, base, 384) in
  ints_set(s2, base + 15, cout * 65536 + top - 32768);

fn fe_freeze(s:ints, base:int)->ints =
  fe_sub_p_once(fe_sub_p_once(fe_carry(s, base), base), base);

// Decode 32 bytes at src into 16 limbs at dst (masking MSB of byte 31 per RFC 7748).
fn fe_load_bytes_step(s:ints, k:int, dst:int, src:int)->ints =
  let b0 = ints_get(s, src + 2 * k, 0) in
  let b1_raw = ints_get(s, src + 2 * k + 1, 0) in
  let b1 = k == 15 ? b1_raw % 128 : b1_raw in
  ints_set(s, dst + k, b0 + b1 * 256);

fn fe_store_bytes_step(s:ints, k:int, dst:int, src:int)->ints =
  let limb = ints_get(s, src + k, 0) in
  ints_set(ints_set(s, dst + 2 * k, limb % 256), dst + 2 * k + 1, limb / 256);

fn x25519_check_byte_step(s:ints, i:int, base:int)->ints =
  let b = ints_get(s, base + i, 0) in
  b < 0 || b > 255 ? ints_set(s, 450, 0) : s;

fn x25519_check_bytes(s:ints, base:int)->ints =
  iterate(x25519_check_byte_step, 32, ints_set(s, 450, 1), base);

fn x25519_clamp_step(s:ints, i:int)->ints =
  let b = ints_get(s, i, 0) in
  let v = i == 0 ? b - (b % 8) :
          i == 31 ? (b % 64) + 64 :
          b in
  ints_set(s, 416 + i, v);

fn x25519_bit_k(s:ints, t:int)->int =
  let byte_val = ints_get(s, 416 + t / 8, 0) in
  let shift = t % 8 in
  let div = shift == 0 ? 1 :
            shift == 1 ? 2 :
            shift == 2 ? 4 :
            shift == 3 ? 8 :
            shift == 4 ? 16 :
            shift == 5 ? 32 :
            shift == 6 ? 64 : 128 in
  (byte_val / div) % 2;

// Montgomery ladder step (RFC 7748 Section 5), t = 254 - i, swap state kept in s[449].
fn x25519_ladder_step(s:ints, i:int)->ints =
  let t = 254 - i in
  let kt = x25519_bit_k(s, t) in
  let prev_swap = ints_get(s, 449, 0) in
  let do_swap = prev_swap == kt ? 0 : 1 in
  let s0 = fe_cswap(fe_cswap(s, do_swap, 144, 176), do_swap, 160, 192) in
  let s1 = ints_set(s0, 449, kt) in
  let s2 = fe_add(s1, 208, 144, 160) in          // A = X2 + Z2
  let s3 = fe_sq(s2, 224, 208) in                // AA = A^2
  let s4 = fe_sub(s3, 240, 144, 160) in          // B = X2 - Z2
  let s5 = fe_sq(s4, 256, 240) in                // BB = B^2
  let s6 = fe_sub(s5, 272, 224, 256) in          // E = AA - BB
  let s7 = fe_add(s6, 288, 176, 192) in          // C = X3 + Z3
  let s8 = fe_sub(s7, 304, 176, 192) in          // D = X3 - Z3
  let s9 = fe_mul(s8, 320, 304, 208) in          // DA = D * A
  let s10 = fe_mul(s9, 336, 288, 240) in         // CB = C * B
  let s11 = fe_add(s10, 400, 320, 336) in        // T2 = DA + CB
  let s12 = fe_sq(s11, 176, 400) in              // X3 = (DA + CB)^2
  let s13 = fe_sub(s12, 400, 320, 336) in        // T2 = DA - CB
  let s14 = fe_sq(s13, 384, 400) in              // T1 = (DA - CB)^2
  let s15 = fe_mul(s14, 192, 128, 384) in        // Z3 = X1 * (DA - CB)^2
  let s16 = fe_mul(s15, 144, 224, 256) in        // X2 = AA * BB
  let s17 = fe_mul_a24(s16, 384, 272) in         // T1 = a24 * E
  let s18 = fe_add(s17, 400, 224, 384) in        // T2 = AA + a24 * E
  fe_mul(s18, 160, 272, 400);                    // Z2 = E * (AA + a24 * E)

fn x25519_nz_step(s:ints, i:int)->ints =
  ints_get(s, 64 + i, 0) != 0 ? ints_set(s, 450, 1) : s;

fn x25519_run(s:ints, mode:int)->ints =
  let s0 = iterate(x25519_clamp_step, 32, s) in
  let s1 = mode == 1 ? ints_set(fe_zero(s0, 128), 128, 9) : iterate(fe_load_bytes_step, 16, s0, 128, 32) in
  let s2 = fe_one(s1, 144) in                    // X2 = 1
  let s3 = fe_zero(s2, 160) in                   // Z2 = 0
  let s4 = fe_copy(s3, 176, 128) in              // X3 = X1
  let s5 = fe_one(s4, 192) in                    // Z3 = 1
  let s6 = ints_set(s5, 449, 0) in               // swap = 0
  let s7 = iterate(x25519_ladder_step, 255, s6) in
  let final_swap = ints_get(s7, 449, 0) in
  let s8 = fe_cswap(fe_cswap(s7, final_swap, 144, 176), final_swap, 160, 192) in
  let s9 = fe_inv(s8, 400, 160) in               // T2 = Z2^(p-2)
  let s10 = fe_mul(s9, 144, 144, 400) in         // X2 = X2 * Z2^(p-2)
  let s11 = fe_freeze(s10, 144) in
  let s12 = iterate(fe_store_bytes_step, 16, s11, 64, 144) in
  let s13 = iterate(x25519_nz_step, 32, ints_set(s12, 450, 0)) in
  let nz = ints_get(s13, 450, 0) in
  ints_set(ints_set(ints_set(s13, 96, 1), 97, nz == 0 ? 1 : 0), 98, 0);

fn x25519_protocol(s:ints, mode:int, rsv0:int, rsv1:int, rsv2:int, rsv3:int)->ints =
  ints_len(s) < 2048 ? x25519_fail(s, 1) :
  rsv0 != 0 || rsv1 != 0 || rsv2 != 0 || rsv3 != 0 || (mode != 0 && mode != 1) ? x25519_fail(s, 1) :
  let ck = x25519_check_bytes(s, 0) in
  ints_get(ck, 450, 0) == 0 ? x25519_fail(ck, 2) :
  mode == 1 ? x25519_run(ck, 1) :
  let cu = x25519_check_bytes(ck, 32) in
  ints_get(cu, 450, 0) == 0 ? x25519_fail(cu, 2) :
  x25519_run(cu, 0);
// === end selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs ===

