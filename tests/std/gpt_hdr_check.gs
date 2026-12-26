// std/gpt_hdr_check.gs — UEFI GPT Header (92 B min) Contract (Pure-GS)
// Validates blk_sz in {512,4096}, avail>=92, sig_lo==0x20494645 (541673029),
// sig_hi==0x54524150 (1414676816), rev==0x00010000 (65536), hdr_sz in [92,blk_sz].

import std/hdr_status
fn gpt_hdr_validate(slo: int, shi: int, rev: int, hsz: int, blk: int, avail: int) -> int =
  (blk != 512 && blk != 4096) ? gs_hdr_err1() :
  (avail < 92 ? gs_hdr_err2() :
  ((slo != 541673029 || shi != 1414676816) ? gs_hdr_err3() :
  (rev != 65536 ? gs_hdr_err4() :
  ((hsz < 92 || hsz > blk) ? gs_hdr_err5() : gs_hdr_ok()))));
