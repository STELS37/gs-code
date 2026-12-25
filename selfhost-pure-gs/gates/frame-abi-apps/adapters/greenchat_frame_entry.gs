// Dual-Mode Zero-Copy Frame ABI v1 adapter for apps/pure-gs/greenchat/main.gs
// Expects `import std/frame-abi` and `gc26_unified_core_step` (16 inputs, exceeds --scalars 15).

fn greenchat_frame_exec(frame: ints, plen: int) -> ints =
  let res = gc26_unified_core_step(
    ints_get(frame, 4, 0), ints_get(frame, 5, 0), ints_get(frame, 6, 0),
    ints_get(frame, 7, 0), ints_get(frame, 8, 0), ints_get(frame, 9, 0),
    ints_get(frame, 10, 0), ints_get(frame, 11, 0), ints_get(frame, 12, 0),
    ints_get(frame, 13, 0), ints_get(frame, 14, 0), ints_get(frame, 15, 0),
    ints_get(frame, 16, 0), ints_get(frame, 17, 0), ints_get(frame, 18, 0),
    ints_get(frame, 19, 0)) in
  let csum = fabi_slice_checksum(frame, 4, plen) in
  let f1 = fabi_write_header(frame, 0, 1, csum) in
  ints_set(f1, 4, res);

fn greenchat_frame_entry(frame: ints) -> ints =
  let status = fabi_validate_header(frame, 60, 1, 1) in
  let plen = fabi_get_payload_len(frame) in
  status != 0 ? fabi_write_error(frame, status) :
  (plen < 16 ? fabi_write_error(frame, fabi_err_len_bounds()) :
  greenchat_frame_exec(frame, plen));
