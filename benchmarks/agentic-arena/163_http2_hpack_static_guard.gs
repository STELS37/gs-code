import std/http2_hpack_static

// RFC 7541 HPACK static index + dynamic entry size overhead guard.
fn solve(name_len:int, val_len:int) -> int =
  let pos = hpack_validate_static_index(2) == 0 && hpack_fits_table(name_len, val_len, 4096) in
  let neg = hpack_validate_static_index(62) == -1 in
  (pos && neg) ? hpack_entry_size(name_len, val_len, 4096) : -1;
