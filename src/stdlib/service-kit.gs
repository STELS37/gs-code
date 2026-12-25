// Universal Pure-GS Service Kit (src/stdlib/service-kit.gs)
// Composable zero-dependency building blocks for ALL thin Pure-GS services.
// Usage: sh scripts/gs-selfhost-compile.sh --dep src/stdlib/service-kit.gs <your_service.gs> <out.elf>
// Never duplicate HTTP gate, backoff, lease, chunking, or failover logic into per-project kernels.

fn sk_min(a:int, b:int)->int = a < b ? a : b;
fn sk_max(a:int, b:int)->int = a > b ? a : b;
fn sk_clamp(v:int, lo:int, hi:int)->int = v < lo ? lo : v > hi ? hi : v;

// Standard HTTP Ingress Gate:
//   method: 0=GET, 1=POST, 2=PUT, 3=DELETE, other=unsupported
//   path:   0=/, 1=/healthz, 2=/api, other=not_found
//   ctype:  0=none, 1=application/json, 2=form-urlencoded, other=unsupported
// Returns HTTP status code (200, 400, 404, 405, 413, 415).
fn sk_http_gate(method:int, path:int, ctype:int, content_len:int, max_len:int)->int =
  path == 1 ? (method == 0 ? 200 : 405) :
  path != 0 && path != 2 ? 404 :
  method == 0 ? 200 :
  method != 1 ? 405 :
  ctype != 1 && ctype != 2 ? 415 :
  content_len <= 0 ? 400 :
  content_len > max_len ? 413 :
  200;

// Capped exponential backoff: base_sec * 2^clamp(attempt-1, 0, 10), clamped to cap_sec.
fn sk_exp_backoff_sec(attempt:int, base_sec:int, cap_sec:int)->int =
  let a = sk_clamp(attempt, 1, 11) in
  let mult = a == 1 ? 1 :
             a == 2 ? 2 :
             a == 3 ? 4 :
             a == 4 ? 8 :
             a == 5 ? 16 :
             a == 6 ? 32 :
             a == 7 ? 64 :
             a == 8 ? 128 :
             a == 9 ? 256 :
             a == 10 ? 512 : 1024 in
  sk_min(cap_sec, base_sec * mult);

// Unified retry delay respecting HTTP 429 Retry-After and exponential backoff.
fn sk_retry_delay_sec(attempt:int, retry_after_sec:int, min_sec:int, max_sec:int)->int =
  let exp_s = sk_exp_backoff_sec(attempt, 8, max_sec) in
  let raw = sk_max(retry_after_sec, exp_s) in
  sk_clamp(raw, min_sec, max_sec);

// Lease expiry & worker poll wait calculation.
fn sk_lease_expired(now_sec:int, lease_until_sec:int)->int =
  now_sec >= lease_until_sec ? 1 : 0;

fn sk_poll_wait_ms(min_due_delta_sec:int, min_ms:int, max_ms:int)->int =
  min_due_delta_sec < 0 ? max_ms :
  sk_clamp(min_due_delta_sec * 1000, min_ms, max_ms);

// Exact ceil(total_len / chunk_size) message/payload chunk count.
fn sk_chunk_count(total_len:int, chunk_size:int)->int =
  total_len <= 0 || chunk_size <= 0 ? 0 :
  (total_len + chunk_size - 1) / chunk_size;

// Fail-closed overlay transport selector:
//   returns 1=primary_overlay (e.g. WireGuard), 2=degraded_public_fallback, 0=fail_closed_reject.
fn sk_overlay_route(primary_ok:int, fallback_ok:int, host_key_pinned:int)->int =
  host_key_pinned == 0 ? 0 :
  primary_ok == 1 ? 1 :
  fallback_ok == 1 ? 2 : 0;

// Canonical packed scalar result envelope: ok(0/1) * 10^9 + code(0..999) * 10^6 + value(0..999999).
fn sk_pack_result(ok:int, code:int, value:int)->int =
  (ok == 0 ? 0 : 1) * 1000000000 + sk_clamp(code, 0, 999) * 1000000 + sk_clamp(value, 0, 999999);
