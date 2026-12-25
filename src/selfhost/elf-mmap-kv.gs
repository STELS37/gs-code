// Linux x86-64 fail-closed mmap-KV storage runtime templates (cap:mmap-kv).
// Matches src/selfhost/elf-http.gs typed-hole linker contract:
//   -1 u32 immediate, -2 rel32 branch target, -3 u8 immediate.
// Strict W^X invariant: mmap uses PROT_READ|PROT_WRITE (0x3) and MAP_SHARED (0x1);
//   PROT_EXEC (0x4) is never emitted. Any negative return branches to fail label.

// mmap(NULL, len, PROT_READ|PROT_WRITE, MAP_SHARED, fd, 0):
//   rdi=0, rsi=-1(len), rdx=3, r10=1, r8=fd, r9=0, eax=9, syscall; test rax,rax; js fail
fn mmap_kv_map_rw_shared()->ints ensures result==ints(
  49,255,190,-1,186,3,0,0,0,65,186,1,0,0,0,69,49,201,184,9,0,0,0,15,5,72,133,192,15,136,-2);

// msync(addr, len, MS_SYNC=4): rdx=4, eax=26, syscall; test rax,rax; js fail
fn mmap_kv_msync_sync()->ints ensures result==ints(
  186,4,0,0,0,184,26,0,0,0,15,5,72,133,192,15,136,-2);

// fsync(fd): eax=74, syscall; test rax,rax; js fail
fn mmap_kv_fsync()->ints ensures result==ints(
  184,74,0,0,0,15,5,72,133,192,15,136,-2);

// munmap(addr, len): eax=11, syscall; test rax,rax; js fail
fn mmap_kv_munmap()->ints ensures result==ints(
  184,11,0,0,0,15,5,72,133,192,15,136,-2);

fn mmap_kv_cap_bit()->int ensures result==8 = 8;
