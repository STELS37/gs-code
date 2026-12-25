// Pure-GS zero-libc port of src/evolution.mjs evolution-exchange peer/HTTP guards (W87).
// Mirrors lines 3066-3182. All flag args are unsigned to satisfy uint32 ABI cleanly.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..15 fail code
//   mode=1: evict_pinned_root(snapshots_size) -> 1 evict (>8), 0 keep
//   mode=2: body_size_ok(total_bytes) -> 1 ok (<=67108864), 0 exceeds_max
//   mode=3: peer_http_route(is_get, path_kind) -> 0=404, 1=root, 2=node, 3=records, 4=scan
//   mode=4: peer_err_status(is_snapshot_changed) -> 409 or 400
//   mode=5: peer_url_clean_ok(has_user, has_pass, has_search, has_hash) -> 1 clean, 0 reject
//   mode=6: batch_len_ok(schema_ok, is_array, rec_len, ids_len) -> 1 ok, 0 invalid

fn evict_pinned_root(snapshots_size:int) -> int =
  snapshots_size > 8 ? 1 : 0;

fn body_size_ok(total_bytes:int) -> int =
  (total_bytes >= 0 && total_bytes <= 67108864) ? 1 : 0;

fn peer_http_route(is_get:int, path_kind:int) -> int =
  is_get != 0 ?
    (path_kind == 1 ? 1 : (path_kind == 2 ? 2 : (path_kind == 4 ? 4 : 0))) :
    (path_kind == 3 ? 3 : 0);

fn peer_err_status(is_snapshot_changed:int) -> int =
  is_snapshot_changed != 0 ? 409 : 400;

fn peer_url_clean_ok(has_user:int, has_pass:int, has_search:int, has_hash:int) -> int =
  (has_user == 0 && has_pass == 0 && has_search == 0 && has_hash == 0) ? 1 : 0;

fn batch_len_ok(schema_ok:int, is_array:int, rec_len:int, ids_len:int) -> int =
  (schema_ok != 0 && is_array != 0 && rec_len == ids_len) ? 1 : 0;

fn selftest() -> int =
  evict_pinned_root(8) != 0 ? 1 :
  (evict_pinned_root(9) != 1 ? 2 :
  (body_size_ok(67108864) != 1 ? 3 :
  (body_size_ok(67108865) != 0 ? 4 :
  (peer_http_route(1, 1) != 1 ? 5 :
  (peer_http_route(1, 2) != 2 ? 6 :
  (peer_http_route(1, 3) != 0 ? 7 :
  (peer_http_route(0, 3) != 3 ? 8 :
  (peer_http_route(1, 4) != 4 ? 9 :
  (peer_err_status(1) != 409 ? 10 :
  (peer_err_status(0) != 400 ? 11 :
  (peer_url_clean_ok(0, 0, 0, 0) != 1 ? 12 :
  (peer_url_clean_ok(0, 0, 1, 0) != 0 ? 13 :
  (batch_len_ok(1, 1, 4, 4) != 1 ? 14 :
  (batch_len_ok(1, 1, 3, 4) != 0 ? 15 : 0))))))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? evict_pinned_root(a) :
  (mode == 2 ? body_size_ok(a) :
  (mode == 3 ? peer_http_route(a, b) :
  (mode == 4 ? peer_err_status(a) :
  (mode == 5 ? peer_url_clean_ok(a, b, c, d) :
  (mode == 6 ? batch_len_ok(a, b, c, d) : -99))))));
