// std/gpt_hdr_check.gs — UEFI GPT Header (92 B min) Contract (Pure-GS)
// Validates blk_sz in {512,4096}, avail>=92, sig_lo==0x20494645 (541673029),
// sig_hi==0x54524150 (1414676816), rev==0x00010000 (65536), hdr_sz in [92,blk_sz].

fn gpt_ok() -> int = 0;
fn gpt_err_blk() -> int = -1;
fn gpt_err_len() -> int = -2;
fn gpt_err_sig() -> int = -3;
fn gpt_err_rev() -> int = -4;
fn gpt_err_hsz() -> int = -5;

fn gpt_hdr_validate(slo: int, shi: int, rev: int, hsz: int, blk: int, avail: int) -> int =
  (blk != 512 && blk != 4096) ? gpt_err_blk() :
  (avail < 92 ? gpt_err_len() :
  ((slo != 541673029 || shi != 1414676816) ? gpt_err_sig() :
  (rev != 65536 ? gpt_err_rev() :
  ((hsz < 92 || hsz > blk) ? gpt_err_hsz() : gpt_ok()))));
