// Linux immutable publication ABI. Input: u64 byte length and 256
// zero-terminated basename bytes, then exactly that many payload bytes.
// fd 3 is the already-open target directory. No pathname traversal is
// needed. The private name is generated with Linux getrandom.
// Exit receipts: 0 durable link, 10 existing destination, 11 IO before
// link, 12 uncertain after link, 13 malformed frame.
// Stack offsets: len=0, basename=8, random=264, stage=280, chunk=320,
// chunk extent=65856. r12=bytes remaining, r13=stage fd, r14=chunk size.
/// Returns the x86_64 atomic-publication stack frame prologue bytes.
fn publish_frame()->ints ensures result==ints(72,129,236,64,1,1,0,72,137,230,186,8,1,0,0);
/// Returns the x86_64 payload length load and sign-check bytes.
fn publish_load_length()->ints ensures result==ints(76,139,36,36,77,133,228,15,136,-2);
// Validate one nonempty basename, rejecting slash, . and .., and require
// a terminator within the 256-byte field.
/// Returns the x86_64 target filename validation start bytes.
fn publish_name_begin()->ints ensures result==ints(72,141,116,36,8,128,62,0,15,132,-2,49,201);
/// Returns the x86_64 filename slash/NUL byte scan step bytes.
fn publish_name_next()->ints ensures result==ints(15,182,4,14,133,192,15,132,-2,131,248,47,15,132,-2,255,193,129,249,0,1,0,0,15,130,-2,233,-2);
/// Returns the x86_64 filename dot/dotdot rejection bytes.
fn publish_name_end()->ints ensures result==ints(128,62,46,15,133,-2,131,249,1,15,132,-2,131,249,2,15,133,-2,128,126,1,46,15,132,-2);
// getrandom into an advancing buffer (also handles partial reads).
/// Returns the x86_64 getrandom buffer setup bytes.
fn publish_random_begin()->ints ensures result==ints(72,141,188,36,8,1,0,0,190,16,0,0,0,49,210);
/// Returns the x86_64 getrandom syscall retry loop bytes.
fn publish_random_next()->ints ensures result==ints(184,62,1,0,0,15,5,72,131,248,252,15,132,-2,72,133,192,15,142,-2,72,1,199,72,41,198,15,133,-2);
// Prefix ".stage-", 32 lowercase hexadecimal bytes, terminator.
/// Returns the x86_64 staging filename prefix initialization bytes.
fn publish_stage_begin()->ints ensures result==ints(72,141,188,36,24,1,0,0,199,7,46,115,116,97,199,71,4,103,101,45,0,72,131,199,7,72,141,180,36,8,1,0,0,185,16,0,0,0);
/// Returns the x86_64 random-to-hex staging suffix encoding bytes.
fn publish_stage_hex()->ints ensures result==ints(15,182,6,137,194,193,232,4,131,226,15,
  131,248,10,69,25,192,65,131,224,39,131,192,87,68,41,192,136,7,
  137,208,131,248,10,69,25,192,65,131,224,39,131,192,87,68,41,192,136,71,1,
  72,255,198,72,131,199,2,255,201,15,133,-2,198,7,0);
// Ensure destination is distinct from the generated name. 40 bytes are
// enough to distinguish or match the terminated stage name.
/// Returns the x86_64 target-vs-stage filename inequality check bytes.
fn publish_distinct()->ints ensures result==ints(72,141,180,36,24,1,0,0,72,141,124,36,8,185,40,0,0,0,252,243,166,15,132,-2);
// openat(dirfd, stage, O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC,0600)
/// Returns the x86_64 openat staging file creation syscall stub bytes.
fn publish_open()->ints ensures result==ints(191,3,0,0,0,72,141,180,36,24,1,0,0,186,193,0,10,0,65,186,128,1,0,0,184,1,1,0,0,15,5,72,131,248,252,15,132,-2,72,131,248,239,15,132,-2,72,133,192,15,136,-2,73,137,197);
// Bounded chunks; both read and write use the same exact-transfer loop.
/// Returns the x86_64 chunked write loop header bytes.
fn publish_chunk()->ints ensures result==ints(77,133,228,15,132,-2,65,190,0,0,1,0,77,57,244,77,15,66,244,72,141,180,36,64,1,0,0,76,137,242);
/// Returns the x86_64 chunked write buffer/count setup bytes.
fn publish_chunk_out()->ints ensures result==ints(72,141,180,36,64,1,0,0,76,137,242,76,137,239);
/// Returns the x86_64 chunked write remaining-bytes loop jump bytes.
fn publish_chunk_done()->ints ensures result==ints(77,41,244,233,-2);
/// Returns the x86_64 staging file fsync syscall stub bytes.
fn publish_fsync_file()->ints ensures result==ints(76,137,239,184,74,0,0,0,15,5,72,131,248,252,15,132,-2,72,133,192,15,133,-2);
// Linux close is not retried after EINTR: the descriptor was released.
/// Returns the x86_64 close syscall stub bytes.
fn publish_close()->ints ensures result==ints(76,137,239,184,3,0,0,0,15,5);
/// Returns the x86_64 close return-value error check bytes.
fn publish_close_checked()->ints ensures result==ints(72,133,192,15,133,-2);
// linkat(dirfd, stage, dirfd, destination, 0) is the CAS point.
/// Returns the x86_64 renameat atomic publish syscall stub bytes.
fn publish_link()->ints ensures result==ints(191,3,0,0,0,72,141,180,36,24,1,0,0,186,3,0,0,0,76,141,84,36,8,69,49,192,184,9,1,0,0,15,5,72,131,248,239,15,132,-2,72,133,192,15,133,-2);
// unlinkat(dirfd, stage,0), including cleanup of a failed private file.
/// Returns the x86_64 unlinkat staging cleanup syscall stub bytes.
fn publish_unlink()->ints ensures result==ints(191,3,0,0,0,72,141,180,36,24,1,0,0,49,210,184,7,1,0,0,15,5,72,131,248,252,15,132,-2);
/// Returns the x86_64 unlinkat return-value error check bytes.
fn publish_unlink_checked()->ints ensures result==ints(72,133,192,15,133,-2);
/// Returns the x86_64 parent directory fsync syscall stub bytes.
fn publish_fsync_dir()->ints ensures result==ints(191,3,0,0,0,184,74,0,0,0,15,5,72,131,248,252,15,132,-2,72,133,192,15,133,-2);
/// Returns the x86_64 near relative jump opcode stub bytes.
fn publish_jump()->ints ensures result==ints(233,-2);
/// Returns the ordered publication pipeline step index list.
fn publish_plan()->ints ensures result==ints(0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16);

// The directory descriptor is the filesystem capability. Only the
// required publication syscalls are admitted; path validity is checked
// by the entry code. Dynamic stage descriptors are intentionally not
// fixed to a particular fd number.
/// Returns the seccomp-BPF filter word list for atomic publication.
fn publish_effect_filter()->ints ensures result==ints(
  32,0,0,4,
  21,1,0,3221225534,
  6,0,0,2147483648,
  32,0,0,0,
  21,0,7,0,
  32,0,0,16,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,20,
  21,1,0,0,
  6,0,0,2147483648,
  6,0,0,2147418112,
  21,0,1,1,
  6,0,0,2147418112,
  21,0,1,3,
  6,0,0,2147418112,
  21,0,1,74,
  6,0,0,2147418112,
  21,0,19,257,
  32,0,0,16,
  21,1,0,3,
  6,0,0,2147483648,
  32,0,0,20,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,32,
  21,1,0,655553,
  6,0,0,2147483648,
  32,0,0,36,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,40,
  21,1,0,384,
  6,0,0,2147483648,
  32,0,0,44,
  21,1,0,0,
  6,0,0,2147483648,
  6,0,0,2147418112,
  21,0,13,263,
  32,0,0,16,
  21,1,0,3,
  6,0,0,2147483648,
  32,0,0,20,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,32,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,36,
  21,1,0,0,
  6,0,0,2147483648,
  6,0,0,2147418112,
  21,0,19,265,
  32,0,0,16,
  21,1,0,3,
  6,0,0,2147483648,
  32,0,0,20,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,32,
  21,1,0,3,
  6,0,0,2147483648,
  32,0,0,36,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,48,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,52,
  21,1,0,0,
  6,0,0,2147483648,
  6,0,0,2147418112,
  21,0,7,318,
  32,0,0,32,
  21,1,0,0,
  6,0,0,2147483648,
  32,0,0,36,
  21,1,0,0,
  6,0,0,2147483648,
  6,0,0,2147418112,
  21,0,1,60,
  6,0,0,2147418112,
  6,0,0,2147483648);
