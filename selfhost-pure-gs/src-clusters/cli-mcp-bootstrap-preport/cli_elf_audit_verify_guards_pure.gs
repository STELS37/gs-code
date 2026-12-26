// Pure-GS W107: src/cli.mjs:14831-14935
// safe64 fallback compile eligibility, checkedOk/elfAudit final gate,
// parity passed, OOD rejected (status==3 && stdout_len==0),
// and residentRecoveredAfterReject.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = safe64 fallback region compile eligibility:
//       a1=resident, a2=has_ints_param, a3=has_text_param,
//       a4=result_type_code (1=int, 2=bool, 3=ints, else other)
//       returns: 1 if (!resident && has_ints_param && !has_text_param && type in {1,2,3}), else 0
//   1 = final verification gate:
//       a1=verified, a2=reproduced, a3=deterministic, a4=elf_audit_ok
//       returns: 1 if ((verified || reproduced) && deterministic && elf_audit_ok), else 0
//   2 = parity passed:
//       a1=status, a2=eq_orig_gs, a3=eq_orig_elf
//       returns: 1 if (status==0 && eq_orig_gs==1 && eq_orig_elf==1), else 0
//   3 = outOfDomainResults.rejected:
//       a1=status, a2=stdout_len
//       returns: 1 if (status==3 && stdout_len==0), else 0
//   4 = residentRecoveredAfterReject:
//       a1=probe_status, a2=values_equal
//       returns: 1 if (probe_status==0 && values_equal==1), else 0
//   else returns 0

fn safe64_eligible(resident: int, has_ints: int, has_text: int, rtype: int) -> int =
  (resident == 0)
    && (has_ints == 1)
    && (has_text == 0)
    && ((rtype == 1) || (rtype == 2) || (rtype == 3))
    ? 1
    : 0;

fn final_gate_ok(verified: int, reproduced: int, deterministic: int, elf_audit_ok: int) -> int =
  ((verified == 1) || (reproduced == 1))
    && (deterministic == 1)
    && (elf_audit_ok == 1)
    ? 1
    : 0;

fn parity_passed(status: int, eq_orig_gs: int, eq_orig_elf: int) -> int =
  (status == 0) && (eq_orig_gs == 1) && (eq_orig_elf == 1) ? 1 : 0;

fn ood_rejected(status: int, stdout_len: int) -> int =
  (status == 3) && (stdout_len == 0) ? 1 : 0;

fn resident_recovered(probe_status: int, values_equal: int) -> int =
  (probe_status == 0) && (values_equal == 1) ? 1 : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? safe64_eligible(a1, a2, a3, a4)
    : ((a0 == 1)
        ? final_gate_ok(a1, a2, a3, a4)
        : ((a0 == 2)
            ? parity_passed(a1, a2, a3)
            : ((a0 == 3)
                ? ood_rejected(a1, a2)
                : ((a0 == 4)
                    ? resident_recovered(a1, a2)
                    : 0))));
