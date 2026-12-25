// Wave 3 #5 (pure-GS zero-libc): Resumable chunked upload cursor validator
// Region 0 (out: ints): [exit_code, status_code, off_or_total, need]
//   status_code: 0 = NEXT, 1 = COMPLETE, 2 = ERR_BAD_INPUT, 3 = ERR_OVERFLOW
// Region 1 (args: ints): [total, csz, got, ...]
// Scalar 0 (mode: int): 0 = selftest, 1 = next

fn pack_res4(out: ints, rc: int, code: int, v1: int, v2: int) -> ints =
  let r0 = ints_set(out, 0, rc) in
  let r1 = ints_set(r0, 1, code) in
  let r2 = ints_set(r1, 2, v1) in
  ints_set(r2, 3, v2);

fn upload_calc(out: ints, total: int, csz: int, off: int) -> ints =
  off >= total
    ? pack_res4(out, 0, 1, total, 0)
    : pack_res4(out, 0, 0, off, total - off < csz ? total - off : csz);

fn upload_eval(out: ints, total: int, csz: int, got: int) -> ints =
  total < 0 || csz <= 0 || got < 0 ? pack_res4(out, 2, 2, 0, 0) :
  (got > 2147483647 / csz ? pack_res4(out, 3, 3, 0, 0) :
  upload_calc(out, total, csz, got * csz));

fn gc_io3_upload_resume_offset_main(out: ints, args: ints, mode: int) -> ints =
  mode == 0 ? pack_res4(out, 0, 0, 1, 0) :
  (mode != 1 ? pack_res4(out, 2, 2, 0, 0) :
  upload_eval(out, ints_get(args, 0, 0), ints_get(args, 1, 0), ints_get(args, 2, 0)));
