.intel_syntax noprefix
.text

# Zero-libc Pure x86-64 Atomic File Write, Bounded Safe Reader & envp Lookup
# SysV AMD64 ABI: args in rdi, rsi, rdx, rcx, r8, r9; return in rax.

.global gs_file_write_atomic
.global gs_file_read_bounded
.global gs_env_get

.extern gs_sys_openat_safe_create
.extern gs_sys_openat_ro_nofollow
.extern gs_sys_write_all
.extern gs_sys_read_all
.extern gs_sys_fstat
.extern gs_sys_fsync
.extern gs_sys_rename
.extern gs_sys_unlink
.extern gs_sys_close
.extern gs_sys_getpid

# int64_t gs_file_write_atomic(const char *path, const uint8_t *data, uint64_t len, int64_t mode)
# Temp file: "<path>.tmp.<pid>" (O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC),
# write_all (EINTR + partial), fsync, close, rename; unlink temp on any error.
# Returns 0 on success, -1 invalid args, -5 path too long, or negative -errno.
gs_file_write_atomic:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15
    sub rsp, 520            # [rsp..rsp+511] tmp path buffer

    mov r12, rdi            # path
    mov r13, rsi            # data
    mov r14, rdx            # len
    mov r15, rcx            # mode

    test r12, r12
    jz .fwa_einval
    cmp byte ptr [r12], 0
    je .fwa_einval
    test r14, r14
    jz .fwa_len_path
    test r13, r13
    jz .fwa_einval

.fwa_len_path:
    xor ecx, ecx
.fwa_plen_loop:
    cmp byte ptr [r12 + rcx], 0
    je .fwa_plen_done
    inc rcx
    cmp rcx, 480
    jae .fwa_ovf
    jmp .fwa_plen_loop
.fwa_plen_done:
    # Copy path -> [rsp]
    mov rbx, rcx            # path len
    mov rdi, rsp
    mov rsi, r12
    rep movsb
    # Append ".tmp."
    mov byte ptr [rsp + rbx], '.'
    mov byte ptr [rsp + rbx + 1], 't'
    mov byte ptr [rsp + rbx + 2], 'm'
    mov byte ptr [rsp + rbx + 3], 'p'
    mov byte ptr [rsp + rbx + 4], '.'
    add rbx, 5

    # Get PID and format decimal into [rsp + rbx]
    call gs_sys_getpid
    test rax, rax
    jle .fwa_einval
    sub rsp, 32
    xor ecx, ecx
    mov r8d, 10
.fwa_pid_loop:
    xor edx, edx
    div r8
    add dl, '0'
    mov [rsp + rcx], dl
    inc rcx
    test rax, rax
    jnz .fwa_pid_loop
    # Copy reversed digits into outer buffer at [rsp + 32 + rbx]
    lea r9, [rsp + 32]
.fwa_pid_rev:
    dec rcx
    mov al, [rsp + rcx]
    mov [r9 + rbx], al
    inc rbx
    test rcx, rcx
    jnz .fwa_pid_rev
    add rsp, 32
    mov byte ptr [rsp + rbx], 0

    # openat(AT_FDCWD=-100, tmp, mode) with O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW|O_CLOEXEC
    mov rdi, -100
    mov rsi, rsp
    mov rdx, r15
    call gs_sys_openat_safe_create
    test rax, rax
    js .fwa_ret
    mov rbp, rax            # fd

    # write_all(fd, data, len)
    mov rdi, rbp
    mov rsi, r13
    mov rdx, r14
    call gs_sys_write_all
    test rax, rax
    js .fwa_err_close_unlink

    # fsync(fd)
    mov rdi, rbp
    call gs_sys_fsync
    test rax, rax
    js .fwa_err_close_unlink

    # close(fd)
    mov rdi, rbp
    call gs_sys_close
    test rax, rax
    js .fwa_err_unlink

    # rename(tmp, path)
    mov rdi, rsp
    mov rsi, r12
    call gs_sys_rename
    test rax, rax
    js .fwa_err_unlink

    xor eax, eax
    jmp .fwa_ret

.fwa_err_close_unlink:
    mov rbx, rax
    mov rdi, rbp
    call gs_sys_close
    mov rdi, rsp
    call gs_sys_unlink
    mov rax, rbx
    jmp .fwa_ret

.fwa_err_unlink:
    mov rbx, rax
    mov rdi, rsp
    call gs_sys_unlink
    mov rax, rbx
    jmp .fwa_ret

.fwa_ovf:
    mov rax, -5
    jmp .fwa_ret

.fwa_einval:
    mov rax, -1

.fwa_ret:
    add rsp, 520
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret

# int64_t gs_file_read_bounded(const char *path, uint8_t *buf, uint64_t cap)
# Opens with O_RDONLY|O_NOFOLLOW|O_CLOEXEC, checks fstat S_ISREG and st_size <= cap,
# reads all bytes with EINTR/partial retry, closes fd.
# Returns byte count read (>=0), -1 invalid/non-regular, -5 oversized, or -errno.
gs_file_read_bounded:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    sub rsp, 152            # struct stat is 144 bytes on x86-64 Linux

    mov r12, rdi            # path
    mov r13, rsi            # buf
    mov r14, rdx            # cap

    test r12, r12
    jz .frb_einval
    test r13, r13
    jz .frb_einval

    # openat(AT_FDCWD=-100, path) with O_RDONLY|O_NOFOLLOW|O_CLOEXEC
    mov rdi, -100
    mov rsi, r12
    call gs_sys_openat_ro_nofollow
    test rax, rax
    js .frb_ret
    mov rbp, rax            # fd

    # fstat(fd, statbuf)
    mov rdi, rbp
    mov rsi, rsp
    call gs_sys_fstat
    test rax, rax
    js .frb_err_close

    # Check S_ISREG: (st_mode @ offset 24) & 0xF000 == 0x8000
    mov eax, dword ptr [rsp + 24]
    and eax, 0xF000
    cmp eax, 0x8000
    jne .frb_not_reg

    # Check st_size (@ offset 48): must be >= 0 and <= cap
    mov rbx, qword ptr [rsp + 48]
    test rbx, rbx
    js .frb_not_reg
    cmp rbx, r14
    ja .frb_oversized

    # read_all(fd, buf, st_size)
    mov rdi, rbp
    mov rsi, r13
    mov rdx, rbx
    call gs_sys_read_all
    mov rbx, rax            # save bytes read or -errno

    mov rdi, rbp
    call gs_sys_close

    mov rax, rbx
    jmp .frb_ret

.frb_not_reg:
    mov rdi, rbp
    call gs_sys_close
    mov rax, -1
    jmp .frb_ret

.frb_oversized:
    mov rdi, rbp
    call gs_sys_close
    mov rax, -5
    jmp .frb_ret

.frb_err_close:
    mov rbx, rax
    mov rdi, rbp
    call gs_sys_close
    mov rax, rbx
    jmp .frb_ret

.frb_einval:
    mov rax, -1

.frb_ret:
    add rsp, 152
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret

# const char *gs_env_get(char *const envp[], const char *key, uint64_t key_len, uint64_t *out_len)
# Safe zero-libc envp lookup (handles envp==NULL, empty envp, empty key, out_len==NULL).
# Returns pointer to value (after '=') or NULL if not found.
gs_env_get:
    test rcx, rcx
    jz .eg_no_zero
    mov qword ptr [rcx], 0
.eg_no_zero:
    test rdi, rdi
    jz .eg_null
    test rsi, rsi
    jz .eg_null
    test rdx, rdx
    jz .eg_null

.eg_loop:
    mov r8, [rdi]           # entry = envp[i]
    test r8, r8
    jz .eg_null

    # Compare key[0..rdx-1] with entry[0..rdx-1]
    xor r9d, r9d
.eg_cmp:
    cmp r9, rdx
    jae .eg_chk_eq
    mov al, byte ptr [r8 + r9]
    test al, al
    jz .eg_next
    cmp al, byte ptr [rsi + r9]
    jne .eg_next
    inc r9
    jmp .eg_cmp

.eg_chk_eq:
    cmp byte ptr [r8 + rdx], '='
    jne .eg_next
    # Found! value starts at r8 + rdx + 1
    lea rax, [r8 + rdx + 1]
    test rcx, rcx
    jz .eg_done
    xor r10d, r10d
.eg_vlen:
    cmp byte ptr [rax + r10], 0
    je .eg_store_vlen
    inc r10
    jmp .eg_vlen
.eg_store_vlen:
    mov qword ptr [rcx], r10
.eg_done:
    ret

.eg_next:
    add rdi, 8
    jmp .eg_loop

.eg_null:
    xor eax, eax
    ret
