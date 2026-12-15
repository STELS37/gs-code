// Linux x86-64 executable layout and entry protocol. The host packs
// unsigned ELF fields and resolves rel32 slots. GS owns the byte templates.
// Negative template words name relocations: -1 I/O failure, -2 admission
// kernel, -3 computation, -4 rejected input.
fn elf_header(size:int) -> ints
  ensures result == ints(4,1179403647,1,2,1,1,1,1,1,0,8,0,
    2,2,2,62,4,1,8,4194480,8,64,8,0,4,0,2,64,2,56,2,2,2,0,2,0,2,0,
    4,1,4,5,8,0,8,4194304,8,4194304,8,size,8,size,8,4096,
    4,1685382481,4,6,8,0,8,0,8,0,8,0,8,0,8,16);

fn elf_transfer(n:int,fd:int) -> ints
  ensures result == ints(72,137,230,186,n,0,0,0,191,fd,0,0,0,
    184,fd,0,0,0,15,5,72,131,248,252,116,243,72,133,192,15,142,-1,
    72,1,198,72,41,194,117,226);

fn elf_args(n:int) -> ints
  ensures result == ints_concat(
    ints_concat(n>=1 ? ints(72,139,60,36) : ints(),
                n>=2 ? ints(72,139,116,36,8) : ints()),
    ints_concat(ints_concat(n>=3 ? ints(72,139,84,36,16) : ints(),
                           n>=4 ? ints(72,139,76,36,24) : ints()),
                ints_concat(n>=5 ? ints(76,139,68,36,32) : ints(),
                            n>=6 ? ints(76,139,76,36,40) : ints())));

fn elf_frame() -> ints ensures result == ints(72,131,236,48);
fn elf_guard() -> ints ensures result == ints(232,-2,72,133,192,15,132,-4);
fn elf_result() -> ints ensures result == ints(232,-3,72,137,4,36);

fn elf_exit(status:int) -> ints
  ensures result == ints(191,status,0,0,0,184,60,0,0,0,15,5,15,11);

// Entry operations: frame, read, args, admission, computation, write,
// normal exit, I/O failure, rejected input. Only the GS plan selects order.
fn elf_plan(n:int,guard:bool) -> ints
  ensures result == ints_concat(ints(0),
    ints_concat(n>0 ? ints(1) : ints(),
      ints_concat(guard ? ints(2,3) : ints(),ints(2,4,5,6,7,8))));
