// Pure-GS W109: src/cli.mjs:14936-15035
// Migration receipt allCasesPassed gate, openMigratedResident precondition
// check, and resident call status dispatch.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = allCasesPassed:
//       a1=all_obs_passed, a2=all_ood_rejected, a3=has_resident,
//       a4=cases_len, a5=ood_len, a6=recovered_after_reject
//       returns: 1 if (all_obs_passed==1 && all_ood_rejected==1 &&
//                      (has_resident==0 || cases_len==0 || ood_len==0 || recovered_after_reject==1)),
//                else 0
//   1 = openMigratedResident preconditions:
//       a1=has_receipt, a2=status_verified, a3=has_resident,
//       a4=has_image, a5=has_manifest
//       returns: 1 if all five == 1, else 0
//   2 = resident call response dispatch:
//       a1=status, a2=stdout_len
//       returns: 10 if (status==3 && stdout_len==0) [GsDomainViolationError],
//                20 if (status!=0) [Unexpected status],
//                30 if (status==0) [decodeElfStdout]
//   else returns 0

fn all_cases_passed(
  obs_ok: int,
  ood_ok: int,
  has_res: int,
  cases_len: int,
  ood_len: int,
  recovered: int
) -> int =
  (obs_ok == 1)
    && (ood_ok == 1)
    && ((has_res == 0) || (cases_len == 0) || (ood_len == 0) || (recovered == 1))
    ? 1
    : 0;

fn open_resident_ok(
  has_receipt: int,
  verified: int,
  has_res: int,
  has_img: int,
  has_man: int
) -> int =
  (has_receipt == 1)
    && (verified == 1)
    && (has_res == 1)
    && (has_img == 1)
    && (has_man == 1)
    ? 1
    : 0;

fn resident_call_dispatch(status: int, stdout_len: int) -> int =
  ((status == 3) && (stdout_len == 0))
    ? 10
    : ((status != 0) ? 20 : 30);

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? all_cases_passed(a1, a2, a3, a4, a5, a6)
    : ((a0 == 1)
        ? open_resident_ok(a1, a2, a3, a4, a5)
        : ((a0 == 2)
            ? resident_call_dispatch(a1, a2)
            : 0));
