/// Raw stdin streaming for any GS-owned begin/feed state machine. The linker
/// supplies checked layout coordinates, not instruction selection. Shared ELF,
/// mapping, kernel-call, output and isolation templates stay in their modules.
/// R13: arena base; R12: arena bytes. Stack vector: state [count,offset], input
/// [count,offset], n, complete, initialize; byte counter at stack offset 56.
/// Template holes: -1 unsigned imm32, -2 relative branch target.
fn stream_receive()->ints ensures result==ints(
  49,255,73,141,181,-1,186,-1,49,192,15,5,
  72,131,248,252,15,132,-2,
  72,133,192,15,132,-2,15,136,-2);
/// Count only a successful positive read. The previous total was admitted and
/// each read is bounded, so the 64-bit sum cannot overflow. No state transition
/// or output is published when the explicit total limit is exceeded.
/// Clear four bytes after the exact input tail. The mapping reserves a guard
/// word so all admitted packed words have deterministic zero tail padding.
fn stream_chunk()->ints ensures result==ints(
  72,1,68,36,56,72,129,124,36,56,-1,15,135,-2,
  72,137,68,36,32,72,141,72,3,72,193,233,2,72,137,76,36,16,
  65,199,132,5,-1,0,0,0,0);
