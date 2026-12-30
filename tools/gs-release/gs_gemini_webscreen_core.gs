// Module: tools/gs-release/gs_gemini_webscreen_core.gs
// Role: Pure-GS zero-libc core prototype for gs-gemini-webscreen (Goal #4 Wave 3 #9, salt 296480).
// Returns: Exit code 0 when all 24 parity checks and benchmark checksum match; non-zero on failure.
// Effects: Pure zero-libc computation; zero syscalls or dynamic allocation.
// Safety: Constant-time digest comparison, bounded JPEG quality clamp, exact WS header sizing.
// Invariants: DET=2/2 zero_libc=1 W^X ELF64, fn params <= 6, iterate() nargs <= 6.

/// Clamp requested JPEG quality into the safe inclusive range [30, 90].
fn ws_clamp_quality(q:int) -> int =
  q < 30 ? 30 : (q > 90 ? 90 : q);

/// Return primary tab sort bucket (0=Gemini, 1=ChatGPT/OpenAI, 2=other).
/// url_kind: 0=gemini/u/0, 1=gemini/u/1, 2=gemini/u/2, 3=chatgpt/openai, 4=other.
fn ws_tab_sort_bucket(url_kind:int) -> int =
  url_kind <= 2 ? 0 : (url_kind == 3 ? 1 : 2);

/// Return secondary tab sort rank mirroring _list_tabs().sort_key().
fn ws_tab_sort_subrank(url_kind:int, ep_port:int) -> int =
  url_kind <= 2 ? url_kind : (ep_port == 19225 ? 0 : 1);

/// Return combined sortable rank (bucket * 10 + subrank).
fn ws_tab_sort_rank(url_kind:int, ep_port:int) -> int =
  (ws_tab_sort_bucket(url_kind) * 10) + ws_tab_sort_subrank(url_kind, ep_port);

/// Compute client-masked WebSocket frame header length in bytes (6, 8, or 14).
fn ws_frame_hdr_len(payload_len:int) -> int =
  payload_len < 126 ? 6 : (payload_len < 65536 ? 8 : 14);

/// Compute WebSocket frame second byte (MASK bit 0x80 OR encoded length class).
fn ws_frame_b1(payload_len:int) -> int =
  payload_len < 126 ? (128 + payload_len) : (payload_len < 65536 ? 254 : 255);

/// Map named control key IDs (1=Enter, 2=Tab, 3=Backspace, 4=Escape) to Windows VK codes.
fn ws_key_vk(key_id:int) -> int =
  key_id == 1 ? 13 :
  (key_id == 2 ? 9 :
  (key_id == 3 ? 8 :
  (key_id == 4 ? 27 : 0)));

/// Map lowercase ASCII hotkey codes (a,c,v,x,z,y) to Windows VK codes.
fn ws_hotkey_vk(ch:int) -> int =
  ch == 97 ? 65 :
  (ch == 99 ? 67 :
  (ch == 118 ? 86 :
  (ch == 120 ? 88 :
  (ch == 122 ? 90 :
  (ch == 121 ? 89 : 0)))));

/// Constant-time equality over two 64-bit token digest halves (1=equal, 0=mismatch).
fn ws_ct_eq_u64(a0:int, a1:int, b0:int, b1:int) -> int =
  ((a0 ^ b0) | (a1 ^ b1)) == 0 ? 1 : 0;

/// Map HTTP method (0=GET, 1=POST) and route ID to canonical handler action ID (0=unknown).
fn ws_route_action(is_post:int, route_id:int) -> int =
  is_post == 0 ?
    ((route_id >= 1 && route_id <= 6) ? route_id : 0) :
    ((route_id >= 10 && route_id <= 26) ? route_id : 0);

/// Return 1 when a POST action ID requires an active Chromium tab WebSocket target.
fn ws_route_needs_tab(action_id:int) -> int =
  (action_id >= 14 && action_id <= 26) ? 1 : 0;

/// Verify ws_route_needs_tab boundary cases.
fn ws_route_need_tab_ok() -> int =
  (ws_route_needs_tab(10) == 0 && ws_route_needs_tab(13) == 0 &&
   ws_route_needs_tab(14) == 1 && ws_route_needs_tab(26) == 1 &&
   ws_route_needs_tab(27) == 0) ? 1 : 0;

/// Run all 24 parity checks; return 0 when all pass, otherwise count of failed checks.
fn ws_selftest() -> int =
  (ws_clamp_quality(10) == 30 ? 0 : 1) +
  (ws_clamp_quality(30) == 30 ? 0 : 1) +
  (ws_clamp_quality(60) == 60 ? 0 : 1) +
  (ws_clamp_quality(90) == 90 ? 0 : 1) +
  (ws_clamp_quality(120) == 90 ? 0 : 1) +
  (ws_tab_sort_rank(0, 19228) == 0 ? 0 : 1) +
  (ws_tab_sort_rank(1, 19228) == 1 ? 0 : 1) +
  (ws_tab_sort_rank(2, 19225) == 2 ? 0 : 1) +
  (ws_tab_sort_rank(3, 19225) == 10 ? 0 : 1) +
  (ws_tab_sort_rank(3, 19228) == 11 ? 0 : 1) +
  (ws_tab_sort_rank(4, 19225) == 20 ? 0 : 1) +
  (ws_tab_sort_rank(4, 19228) == 21 ? 0 : 1) +
  (ws_frame_hdr_len(0) == 6 ? 0 : 1) +
  (ws_frame_hdr_len(125) == 6 ? 0 : 1) +
  (ws_frame_hdr_len(126) == 8 ? 0 : 1) +
  (ws_frame_hdr_len(65535) == 8 ? 0 : 1) +
  (ws_frame_hdr_len(65536) == 14 ? 0 : 1) +
  (ws_frame_b1(42) == 170 ? 0 : 1) +
  (ws_frame_b1(126) == 254 ? 0 : 1) +
  (ws_frame_b1(70000) == 255 ? 0 : 1) +
  ((ws_key_vk(1) == 13 && ws_key_vk(2) == 9 && ws_key_vk(3) == 8 && ws_key_vk(4) == 27 && ws_key_vk(9) == 0) ? 0 : 1) +
  ((ws_hotkey_vk(97) == 65 && ws_hotkey_vk(99) == 67 && ws_hotkey_vk(118) == 86 && ws_hotkey_vk(120) == 88 && ws_hotkey_vk(122) == 90 && ws_hotkey_vk(121) == 89 && ws_hotkey_vk(113) == 0) ? 0 : 1) +
  ((ws_ct_eq_u64(11, 22, 11, 22) == 1 && ws_ct_eq_u64(11, 22, 11, 23) == 0) ? 0 : 1) +
  ((ws_route_action(0, 5) == 5 && ws_route_action(0, 9) == 0 && ws_route_action(1, 14) == 14 && ws_route_need_tab_ok() == 1) ? 0 : 1);

/// Single iteration step exercising quality clamp, tab sort, WS framing, VK maps, and routing.
fn ws_bench_step(acc:int, i:int) -> int =
  let q = ws_clamp_quality((i % 150) - 10) in
  let r = ws_tab_sort_rank(i % 5, (i % 2) == 0 ? 19225 : 19228) in
  let pl = (i * 513) % 70000 in
  let h = ws_frame_hdr_len(pl) in
  let b = ws_frame_b1(pl) in
  let k = ws_key_vk((i % 5) + 1) in
  let hk = ws_hotkey_vk(97 + (i % 26)) in
  let is_post = i % 2 in
  let rid = is_post == 0 ? (i % 7) : (10 + (i % 18)) in
  let rt = ws_route_action(is_post, rid) in
  acc + q + r + h + b + k + hk + rt;

/// Execute n benchmark steps via iterate() (nargs=3 <= 6).
fn ws_bench_sum(n:int) -> int =
  iterate(ws_bench_step, n, 0);

/// Standalone entrypoint: return 0 on 24/24 selftest pass and exact Python parity checksum.
effect(write) fn main() -> int =
  let fails = ws_selftest() in
  let chk = ws_bench_sum(10000) in
  fails != 0 ? 1 : (chk == 3703109 ? 0 : 2);
