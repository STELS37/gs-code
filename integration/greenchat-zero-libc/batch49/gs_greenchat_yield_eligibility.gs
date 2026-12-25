// Pure-GS zero-libc replacement of gs_greenchat_yield_eligibility.c (batch49)
fn yield_mask(i4: int, i5: int, i6: int, i7: int, i8: int, i9: int,
              i10: int, i11: int, i12: int, i13: int, i14: int,
              i15: int, i16: int, i17: int, i18: int) -> int =
  ((i4 == 0) ? 8 : 0) +
  ((i5 == 1) ? 16 : 0) +
  ((i6 == 1) ? 32 : 0) +
  ((i7 == 0) ? 64 : 0) +
  ((i8 == 0) ? 128 : ((i9 == 0) ? 256 : 0)) +
  ((i10 == 0) ? 512 : 0) +
  ((i11 == 0) ? 1024 : 0) +
  ((i12 == 0) ? 2048 : 0) +
  ((i13 == 1 && i14 == 0) ? 4096 : 0) +
  ((i15 == 1 && i16 == 0) ? 8192 : 0) +
  ((i17 == 1 && i18 == 0) ? 16384 : 0);

fn check_elig(p_present: int, ref_in: int, p_valid: int, c_valid: int, mask: int,
              exp_ok: int, exp_mask: int, exp_ref: int) -> int =
  let ref_ok = (ref_in == 1) ? 1 : 0 in
  let ok = (p_present != 1 || p_valid != 1 || c_valid != 1) ? 0 : ((mask == 0) ? 1 : 0) in
  let rm = (p_present != 1) ? 1 : ((p_valid != 1) ? 2 : ((c_valid != 1) ? 4 : mask)) in
  let rr = (p_present != 1) ? 0 : ref_ok in
  (ok == exp_ok && rm == exp_mask && rr == exp_ref) ? 1 : 0;

fn gs_greenchat_yield_eligibility_main() -> int =
  let m_ok = yield_mask(1, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0) in
  let m_blk = yield_mask(0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0) in
  let ok =
    check_elig(1, 1, 1, 1, m_ok, 1, 0, 1) +
    check_elig(0, 1, 1, 1, m_ok, 0, 1, 0) +
    check_elig(1, 1, 0, 1, m_ok, 0, 2, 1) +
    check_elig(1, 0, 1, 0, m_ok, 0, 4, 0) +
    check_elig(1, 1, 1, 1, m_blk, 0, 32504, 1)
  in
  (ok == 5) ? 0 : 1;
