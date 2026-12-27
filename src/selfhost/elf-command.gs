// GS-owned Linux command transport. Typed template holes follow the
// existing ELF linker: -1 imm32, -2 PC-relative target.
// read/open retry EINTR; read accepts partial transfers; close is not retried.
// No file stat assumptions: pipes, stdin and regular files share EOF framing.
/// Returns the x86_64 argc bounds check (2..3) instruction bytes.
fn command_args()->ints ensures result==ints(72,131,248,2,15,130,-2,72,131,248,3,15,135,-2);
/// Returns the x86_64 argc == 3 check instruction bytes.
fn command_three()->ints ensures result==ints(72,131,248,3,15,133,-2);
/// Returns the x86_64 argv path pointer load bytes.
fn command_path()->ints ensures result==ints(72,139,180,36,-1);
/// Returns the x86_64 '-' stdin sentinel check bytes.
fn command_stdin()->ints ensures result==ints(102,131,62,45,15,132,-2);
/// Returns the x86_64 openat read-only O_CLOEXEC syscall stub bytes.
fn command_open()->ints ensures result==ints(191,156,255,255,255,186,0,0,8,0,69,49,210,184,1,1,0,0,15,5,72,131,248,252,15,132,-2,72,133,192,15,136,-2);
/// Returns the x86_64 stack-saved file descriptor load bytes.
fn command_fd()->ints ensures result==ints(72,139,188,36,-1);
/// Returns the x86_64 read buffer and length register setup bytes.
fn command_read_view()->ints ensures result==ints(76,137,238,186,-1);
/// Returns the x86_64 read syscall and EINTR/EOF handling bytes.
fn command_read()->ints ensures result==ints(49,192,15,5,72,131,248,252,15,132,-2,72,133,192,15,136,-2,15,132,-2,72,1,198,72,41,194,15,132,-2,233,-2);
/// Returns the x86_64 remaining read byte-count subtraction bytes.
fn command_count()->ints ensures result==ints(184,-1,72,41,208);
/// Returns the x86_64 close syscall and error-check bytes.
fn command_close()->ints ensures result==ints(184,3,0,0,0,15,5,72,131,248,252,116,9,72,133,192,15,136,-2);
/// Returns the x86_64 buffer-copy loop setup bytes.
fn command_copy()->ints ensures result==ints(72,139,180,36,-1,76,137,239,72,3,188,36,-1,72,139,140,36,-1,252,243,164);
/// Returns the x86_64 munmap syscall and error-check bytes.
fn command_unmap()->ints ensures result==ints(72,139,188,36,-1,190,-1,184,11,0,0,0,15,5,72,133,192,15,136,-2);
/// Returns the x86_64 mmap result register move bytes.
fn command_map_pointer()->ints ensures result==ints(76,137,232);
/// Returns the x86_64 NUL-terminated argv length scan bytes.
fn command_name_scan()->ints ensures result==ints(72,139,180,36,-1,49,201,128,60,14,0,116,19,72,255,193,72,59,140,36,-1,15,135,-2,235,231,72,133,201,15,132,-2,72,137,200);
/// Returns the x86_64 rep movsb filename copy bytes.
fn command_name_copy()->ints ensures result==ints(76,137,239,72,3,188,36,-1,252,243,164);
/// Returns the x86_64 diagnostic message lea/mov bytes.
fn command_message()->ints ensures result==ints(72,141,53,-2,186,-1);
/// Returns the raw ASCII bytes for the gs-native usage message.
fn command_usage_text()->ints ensures result==ints(85,115,97,103,101,58,32,103,115,45,110,97,116,105,118,101,32,60,115,111,117,114,99,101,46,103,115,124,45,62,32,91,101,110,116,114,121,93,10);
/// Returns the raw ASCII bytes for the input I/O error message.
fn command_io_text()->ints ensures result==ints(103,115,45,110,97,116,105,118,101,58,32,105,110,112,117,116,47,111,117,116,112,117,116,32,102,97,105,108,101,100,10);
/// Returns the raw ASCII bytes for the source-reject error message.
fn command_reject_text()->ints ensures result==ints(103,115,45,110,97,116,105,118,101,58,32,115,111,117,114,99,101,44,32,101,110,116,114,121,32,111,114,32,110,97,116,105,118,101,32,112,114,111,106,101,99,116,105,111,110,32,114,101,106,101,99,116,101,100,10);
/// Returns the raw ASCII bytes for the memory allocation error message.
fn command_allocation_text()->ints ensures result==ints(103,115,45,110,97,116,105,118,101,58,32,109,101,109,111,114,121,32,97,108,108,111,99,97,116,105,111,110,32,102,97,105,108,101,100,10);

/// Returns the x86_64 argc == 2 check instruction bytes.
fn command_two()->ints ensures result==ints(72,131,248,2,15,133,-2);
/// Returns the x86_64 '--help' flag detection bytes.
fn command_help()->ints ensures result==ints(128,62,45,15,133,-2,128,126,1,45,15,133,-2,128,126,2,104,15,133,-2,128,126,3,101,15,133,-2,128,126,4,108,15,133,-2,128,126,5,112,15,133,-2,128,126,6,0,15,133,-2,233,-2);
