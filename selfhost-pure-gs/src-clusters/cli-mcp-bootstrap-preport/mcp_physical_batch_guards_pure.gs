// Pure-GS zero-libc port of src/mcp-stdio.mjs physical batch hex/wave/authority guards (W52).
// Mirrors preparePhysicalBatch (lines 2096-2140).
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: hex_stream_ok(hex_len) -> 1 ok (2..131072 even), 0 reject
//   mode=2: calls_nonempty_ok(call_count) -> 1 ok (>=1), 0 reject
//   mode=3: access_perm_ok(is_load, granted_read, granted_write) -> 1 authorized, 0 deny
//   mode=4: wave_bound_ok(call_count, wave_count, max_wave_size) -> 1 ok, 0 reject
//   mode=5: batch_authority_mode(universal, admitted_count) -> 1 symbolic-range, 2 concrete, -1 invalid

fn hex_stream_ok(hex_len:int) -> int =
  (hex_len >= 2 && hex_len <= 131072 && (hex_len % 2) == 0) ? 1 : 0;

fn calls_nonempty_ok(call_count:int) -> int = call_count >= 1 ? 1 : 0;

fn access_perm_ok(is_load:int, granted_read:int, granted_write:int) -> int =
  is_load != 0 ? (granted_read != 0 ? 1 : 0) : (granted_write != 0 ? 1 : 0);

fn wave_bound_ok(call_count:int, wave_count:int, max_wave_size:int) -> int =
  (call_count >= 1 && wave_count >= 1 && wave_count <= call_count && max_wave_size >= 1 && max_wave_size <= call_count) ? 1 : 0;

fn batch_authority_mode(universal:int, admitted_count:int) -> int =
  admitted_count < 0 ? -1 : (universal != 0 ? 1 : 2);

fn selftest() -> int =
  hex_stream_ok(2) != 1 ? 1 :
  (hex_stream_ok(131072) != 1 ? 2 :
  (hex_stream_ok(131074) != 0 ? 3 :
  (hex_stream_ok(3) != 0 ? 4 :
  (calls_nonempty_ok(1) != 1 ? 5 :
  (calls_nonempty_ok(0) != 0 ? 6 :
  (access_perm_ok(1, 1, 0) != 1 ? 7 :
  (access_perm_ok(0, 1, 0) != 0 ? 8 :
  (wave_bound_ok(4, 2, 2) != 1 ? 9 :
  (wave_bound_ok(4, 5, 2) != 0 ? 10 :
  (batch_authority_mode(1, 0) != 1 ? 11 :
  (batch_authority_mode(0, 3) != 2 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? hex_stream_ok(a) :
  (mode == 2 ? calls_nonempty_ok(a) :
  (mode == 3 ? access_perm_ok(a, b, c) :
  (mode == 4 ? wave_bound_ok(a, b, c) :
  (mode == 5 ? batch_authority_mode(a, b) : -99)))));
