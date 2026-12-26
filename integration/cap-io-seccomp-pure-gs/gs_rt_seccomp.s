.intel_syntax noprefix
.text

# Zero-libc x86-64 Linux Sandbox / Seccomp / Memory Syscall Primitives
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax (negative = -errno)
# Kernel syscall ABI: NR in rax, args in rdi, rsi, rdx, r10, r8, r9

.global gs_sys_read
.global gs_sys_write
.global gs_sys_close
.global gs_sys_mmap
.global gs_sys_munmap
.global gs_sys_prctl
.global gs_sys_exit_group
.global gs_sys_openat
.global gs_sys_seccomp
.global gs_rt_exec_at_entry

# int64_t gs_sys_read(int64_t fd, void *buf, uint64_t len)
gs_sys_read:
    xor eax, eax            # SYS_read = 0
    syscall
    ret

# int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len)
gs_sys_write:
    mov eax, 1              # SYS_write = 1
    syscall
    ret

# int64_t gs_sys_close(int64_t fd)
gs_sys_close:
    mov eax, 3              # SYS_close = 3
    syscall
    ret

# int64_t gs_sys_mmap(int64_t addr, uint64_t len, int64_t prot,
#                     int64_t flags, int64_t fd, int64_t off)
gs_sys_mmap:
    mov r10, rcx            # 4th syscall arg is r10
    mov eax, 9              # SYS_mmap = 9
    syscall
    ret

# int64_t gs_sys_munmap(int64_t addr, uint64_t len)
gs_sys_munmap:
    mov eax, 11             # SYS_munmap = 11
    syscall
    ret

# int64_t gs_sys_prctl(int64_t option, uint64_t arg2, uint64_t arg3,
#                      uint64_t arg4, uint64_t arg5)
gs_sys_prctl:
    mov r10, rcx            # 4th syscall arg is r10
    mov eax, 157            # SYS_prctl = 157
    syscall
    ret

# void gs_sys_exit_group(int64_t status)
gs_sys_exit_group:
    mov eax, 231            # SYS_exit_group = 231
    syscall
    hlt

# int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, uint64_t mode)
gs_sys_openat:
    mov r10, rcx            # 4th syscall arg is r10
    mov eax, 257            # SYS_openat = 257
    syscall
    ret

# int64_t gs_sys_seccomp(uint64_t op, uint64_t flags, const void *args)
gs_sys_seccomp:
    mov eax, 317            # SYS_seccomp = 317
    syscall
    ret

# void gs_rt_exec_at_entry(uint64_t e_entry, uint64_t *initial_sp)
# Switches rsp to the synthetic SysV initial stack, zeroes rbp and rdx,
# and transfers control directly to the guest ELF64 entry point.
gs_rt_exec_at_entry:
    mov rsp, rsi
    xor rbp, rbp
    xor rdx, rdx
    jmp rdi
