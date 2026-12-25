// Pure-GS contract for p144_native_agent_memory (replaces gs_p144_native_agent_memory.c)
// resume: 0=resumed(no merge), 1=resumed(merged), 3=ERR_CONFLICT/ERR_BOOL
fn p144_resume(ov:int, rm:int) -> int =
  (ov < 0 || ov > 1 || rm < 0 || rm > 1) ? 3 :
  ov == 1 ? 3 : rm == 1 ? 0 : 1;

// mode: 1=shared, 2=isolated
fn p144_proof_mem(mode:int) -> int =
  (mode == 1 || mode == 2) ? 0 : 3;

fn gs_p144_native_agent_memory() -> int =
  let c0 = p144_resume(0, 1) == 0 && p144_resume(0, 0) == 1 ? 1 : 0 in
  let c1 = c0 + (p144_resume(1, 1) == 3 && p144_resume(2, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p144_proof_mem(1) == 0 && p144_proof_mem(2) == 0 && p144_proof_mem(9) == 3 ? 1 : 0) in
  c2 == 3 ? 0 : 3;
