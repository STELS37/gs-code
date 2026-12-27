// Linux x86-64 clock entry operations. GS owns system-call instructions,
// request validation and the operation plan; the existing ELF linker packs
// fields and resolves rel32 labels. Compose with selfhost/elf.gs.
// Snapshot: REALTIME, MONOTONIC, BOOTTIME, each signed sec + nsec (48 bytes).
// Sleep: an absolute signed sec + nsec deadline; return the chosen clock at
// wakeup. Absolute deadlines are reused after EINTR rather than extended.

/// Build clock_gettime descriptor for clock ID and output offset.
fn clock_get(clock:int,offset:int)->ints ensures result==ints(
  191,clock,0,0,0,72,141,116,36,offset,184,228,0,0,0,15,5,
  72,133,192,15,133,-2);
/// Validate clock descriptor fields and bounds.
fn clock_validate()->ints ensures result==ints(
  72,131,60,36,0,15,140,-2,
  72,139,68,36,8,72,61,255,201,154,59,15,135,-2);
/// Build clock_nanosleep descriptor for specified clock ID.
fn clock_sleep(clock:int)->ints ensures result==ints(
  191,clock,0,0,0,190,1,0,0,0,72,137,226,69,49,210,
  184,230,0,0,0,15,5,72,131,248,252,15,132,-2,
  72,133,192,15,133,-2);
/// Copy one word from input buffer into clock relocation state.
fn clock_word_copy(s:ints,i:int,input:ints,start:int)->ints =
  ints_concat(s,ints(ints_get(input,start+i,0)));
/// Relocate one input entry in ELF clock descriptor builder.
fn clock_relocate(s:ints,i:int,input:ints)->ints =
  let word=ints_get(input,i,0) in ints_concat(s,ints(word== -1 ? -2 : word));
/// Emit relocated transfer entry for file descriptor.
fn clock_relocate_transfer(s:ints,i:int,n:int,fd:int)->ints =
  let word=elf_transfer_at(n,fd,i) in ints_concat(s,ints(word== -1 ? -2 : word));
/// Reuse the canonical EINTR/partial-read/partial-write transfer, adapting its
/// historical -1 I/O relocation to the shared template linker's -2 rel32.
fn clock_transfer(n:int,fd:int)->ints =
  iterate(clock_relocate_transfer,elf_transfer_len(),ints(),n,fd);
/// Filter effect bitset based on wait flag for clock operation.
fn clock_effect_filter(base:ints,wait:bool)->ints =
  let header=iterate(clock_word_copy,16,ints(),base,0) in
  let rules=ints_concat(ints(21,0,1,228,6,0,0,2147418112),
    wait?ints(21,0,1,230,6,0,0,2147418112):ints()) in
  iterate(clock_word_copy,ints_len(base)-16,ints_concat(header,rules),base,16);
/// Map sleep mode identifier to Linux clock ID.
fn clock_sleep_id(mode:int)->int = mode==2?7:1;
/// Instructions: frame; three samples; output; successful exit; failure exits.
/// Waiting adds exact input, admission, absolute sleep and a post-wakeup sample.
/// Native calendar pipeline header: 40 zero-owned s32 workspace cells,
/// followed by the realtime timespec. The formatter consumes this directly.
fn clock_calendar_header()->ints ensures result==ints(72,199,4,36,40,0,0,0);
/// Build ELF clock execution plan for given mode.
fn clock_plan(mode:int)->ints ensures result==
  (mode==0 ? ints(0,1,2,3,4,5,6,7,8) :
   mode==3 ? ints(0,20,21,22,5,6,7,8) : ints(0,10,11,12,13,14,5,6,7,8));

/// Execute one EOF-probe step for relocated clock buffer.
fn clock_relocate_eof_probe(s:ints,i:int)->ints =
  let word=elf_eof_probe_at(i) in ints_concat(s,ints(word== -1 ? -2 : word));
/// Create default EOF-probe descriptor for clock module.
fn clock_eof_probe()->ints =
  iterate(clock_relocate_eof_probe,elf_eof_probe_len(),ints());
