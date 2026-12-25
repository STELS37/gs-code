.intel_syntax noprefix
.text

# Zero-libc x86-64 Linux Filesystem & Directory Syscall Primitives
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax (negative = -errno)

.global gs_sys_openat
.global gs_sys_openat_ro_nofollow
.global gs_sys_openat_safe_create
.global gs_sys_read
.global gs_sys_read_all
.global gs_sys_pread64
.global gs_sys_lseek
.global gs_sys_ftruncate
.global gs_sys_faccessat
.global gs_sys_write
.global gs_sys_write_all
.global gs_sys_close
.global gs_sys_fstat
.global gs_sys_lstat
.global gs_sys_rename
.global gs_sys_unlink
.global gs_sys_mkdir
.global gs_sys_fsync
.global gs_sys_getdents64

# int64_t gs_sys_openat(int64_t dirfd, const char *path, int64_t flags, int64_t mode)
gs_sys_openat:
    mov r10, rcx            # syscall 4th arg is r10
    mov eax, 257            # SYS_openat
    syscall
    ret

# int64_t gs_sys_openat_safe_create(int64_t dirfd, const char *path, int64_t mode)
# Fail-closed create: O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC
gs_sys_openat_safe_create:
    mov r10, rdx            # mode
    mov edx, 0xA00C1        # O_WRONLY(1) | O_CREAT(0x40) | O_EXCL(0x80) | O_NOFOLLOW(0x20000) | O_CLOEXEC(0x80000)
    mov eax, 257            # SYS_openat
    syscall
    ret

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

# int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len)
# Loops until all bytes written or returns negative errno / -5 (EIO on 0-byte write).
gs_sys_write_all:
    push rbx
    push r12
    push r13
    mov rbx, rdi            # fd
    mov r12, rsi            # buf
    mov r13, rdx            # remaining
.wa_loop:
    test r13, r13
    jz .wa_ok
    mov rdi, rbx
    mov rsi, r12
    mov rdx, r13
    mov eax, 1              # SYS_write
    syscall
    cmp rax, -4             # -EINTR
    je .wa_loop
    test rax, rax
    jl .wa_err
    jz .wa_eio
    add r12, rax
    sub r13, rax
    jmp .wa_loop
.wa_ok:
    xor eax, eax
    jmp .wa_out
.wa_eio:
    mov rax, -5             # -EIO
.wa_err:
.wa_out:
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_sys_close(int64_t fd)
gs_sys_close:
    mov eax, 3              # SYS_close
    syscall
    ret

# int64_t gs_sys_fstat(int64_t fd, void *statbuf)
gs_sys_fstat:
    mov eax, 5              # SYS_fstat
    syscall
    ret

# int64_t gs_sys_lstat(const char *path, void *statbuf)
gs_sys_lstat:
    mov eax, 6              # SYS_lstat
    syscall
    ret

# int64_t gs_sys_rename(const char *oldpath, const char *newpath)
gs_sys_rename:
    mov eax, 82             # SYS_rename
    syscall
    ret

# int64_t gs_sys_unlink(const char *path)
gs_sys_unlink:
    mov eax, 87             # SYS_unlink
    syscall
    ret

# int64_t gs_sys_mkdir(const char *path, int64_t mode)
gs_sys_mkdir:
    mov eax, 83             # SYS_mkdir
    syscall
    ret

# int64_t gs_sys_fsync(int64_t fd)
gs_sys_fsync:
    mov eax, 74             # SYS_fsync
    syscall
    ret

# int64_t gs_sys_getdents64(int64_t fd, void *dirp, uint64_t count)
gs_sys_getdents64:
    mov eax, 217            # SYS_getdents64
    syscall
    ret

# int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path)
# Fail-closed read-only open: O_RDONLY(0) | O_NOFOLLOW(0x20000) | O_CLOEXEC(0x80000) = 0xA0000
gs_sys_openat_ro_nofollow:
    mov edx, 0xA0000
    xor r10d, r10d
    mov eax, 257            # SYS_openat
    syscall
    ret

# int64_t gs_sys_read_all(int64_t fd, void *buf, uint64_t len)
# Reads up to len bytes with -EINTR retry. Returns total bytes read, or negative -errno on error.
gs_sys_read_all:
    push rbx
    push r12
    push r13
    push r14
    mov rbx, rdi            # fd
    mov r12, rsi            # buf
    mov r13, rdx            # remaining
    xor r14d, r14d          # total
.ra_loop:
    test r13, r13
    jz .ra_done
    mov rdi, rbx
    mov rsi, r12
    mov rdx, r13
    xor eax, eax            # SYS_read
    syscall
    cmp rax, -4             # -EINTR
    je .ra_loop
    test rax, rax
    jl .ra_err
    jz .ra_done             # EOF
    add r12, rax
    add r14, rax
    sub r13, rax
    jmp .ra_loop
.ra_done:
    mov rax, r14
    jmp .ra_out
.ra_err:
.ra_out:
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

# int64_t gs_sys_pread64(int64_t fd, void *buf, uint64_t count, int64_t offset)
gs_sys_pread64:
    mov r10, rcx            # offset -> r10
    mov eax, 17             # SYS_pread64
    syscall
    ret

# int64_t gs_sys_lseek(int64_t fd, int64_t offset, int64_t whence)
gs_sys_lseek:
    mov eax, 8              # SYS_lseek
    syscall
    ret

# int64_t gs_sys_ftruncate(int64_t fd, int64_t length)
gs_sys_ftruncate:
    mov eax, 77             # SYS_ftruncate
    syscall
    ret

# int64_t gs_sys_faccessat(int64_t dirfd, const char *path, int64_t mode, int64_t flags)
gs_sys_faccessat:
    mov r10, rcx            # flags -> r10
    mov eax, 269            # SYS_faccessat
    syscall
    ret
