.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_storage_backend <path> [native|sqlite]\n"
s_err_be:    .asciz "ERROR: Unknown native store backend\n"
s_err_stat:  .asciz "ERROR: stat failed\n"
s_native:    .asciz "native\n"
s_sqlite:    .asciz "sqlite\n"
s_native_c:  .asciz "native"
s_sqlite_c:  .asciz "sqlite"
s_memory_c:  .asciz ":memory:"
s_ext_sq:    .asciz ".sqlite"
s_ext_sq3:   .asciz ".sqlite3"
s_ext_db:    .asciz ".db"

.section .bss
.align 16
stat_buf: .skip 256

.section .text

print_fd:
    # rdi = fd, rsi = cstr
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
    # rdi = a, rsi = b -> eax=1 if equal
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

ends_with_ci:
    # rdi = str, rsi = suffix -> eax=1 if case-insensitive suffix match
    push rbx
    push r12
    push r13
    push r14
    mov r12, rdi
    mov r13, rsi
    call gs_cstr_len
    mov rbx, rax
    mov rdi, r13
    call gs_cstr_len
    mov r14, rax
    cmp rbx, r14
    jl .ew_no
    sub rbx, r14
    lea rdi, [r12 + rbx]
    mov rsi, r13
.ew_l:
    mov al, [rdi]
    mov cl, [rsi]
    test cl, cl
    jz .ew_yes
    cmp al, 'A'
    jl .ew_a
    cmp al, 'Z'
    jg .ew_a
    add al, 32
.ew_a:
    cmp cl, 'A'
    jl .ew_c
    cmp cl, 'Z'
    jg .ew_c
    add cl, 32
.ew_c:
    cmp al, cl
    jne .ew_no
    inc rdi
    inc rsi
    jmp .ew_l
.ew_yes:
    mov eax, 1
    pop r14
    pop r13
    pop r12
    pop rbx
    ret
.ew_no:
    xor eax, eax
    pop r14
    pop r13
    pop r12
    pop rbx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 2
    jl .usage
    cmp r12, 3
    jg .usage

    mov r14, [r13 + 8]      # path
    xor r15d, r15d          # explicit backend: 0=none, 1=native, 2=sqlite
    cmp r12, 3
    jne .no_be

    mov rdi, [r13 + 16]
    lea rsi, [rip + s_native_c]
    call eq_cstr
    test eax, eax
    jz .chk_sq_be
    mov r15d, 1
    jmp .no_be
.chk_sq_be:
    mov rdi, [r13 + 16]
    lea rsi, [rip + s_sqlite_c]
    call eq_cstr
    test eax, eax
    jz .bad_be
    mov r15d, 2

.no_be:
    # Check :memory:
    mov rdi, r14
    lea rsi, [rip + s_memory_c]
    call eq_cstr
    test eax, eax
    jnz .is_memory

    # Try openat(AT_FDCWD, path, O_RDONLY|O_CLOEXEC, 0)
    mov rdi, -100
    mov rsi, r14
    mov edx, 0x80000
    xor ecx, ecx
    call gs_sys_openat
    test rax, rax
    js .open_err

    # Opened successfully -> fstat
    mov rbp, rax
    mov rdi, rbp
    lea rsi, [rip + stat_buf]
    call gs_sys_fstat
    push rax
    mov rdi, rbp
    call gs_sys_close
    pop rax
    test rax, rax
    js .stat_err

    # If explicit backend was provided, return it
    cmp r15d, 1
    je .out_native
    cmp r15d, 2
    je .out_sqlite

    mov eax, dword ptr [rip + stat_buf + 24]
    and eax, 0xF000
    cmp eax, 0x4000         # S_IFDIR
    je .out_native
    cmp eax, 0x8000         # S_IFREG
    je .out_sqlite
    jmp .check_ext

.open_err:
    cmp rax, -2             # -ENOENT allowed
    jne .stat_err
    # Not existing: if explicit backend given, return it
    cmp r15d, 1
    je .out_native
    cmp r15d, 2
    je .out_sqlite
    jmp .check_ext

.is_memory:
    cmp r15d, 1
    je .out_native
    jmp .out_sqlite

.check_ext:
    mov rdi, r14
    lea rsi, [rip + s_ext_sq]
    call ends_with_ci
    test eax, eax
    jnz .out_sqlite
    mov rdi, r14
    lea rsi, [rip + s_ext_sq3]
    call ends_with_ci
    test eax, eax
    jnz .out_sqlite
    mov rdi, r14
    lea rsi, [rip + s_ext_db]
    call ends_with_ci
    test eax, eax
    jnz .out_sqlite
    jmp .out_native

.out_native:
    mov edi, 1
    lea rsi, [rip + s_native]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.out_sqlite:
    mov edi, 1
    lea rsi, [rip + s_sqlite]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_be:
    mov edi, 2
    lea rsi, [rip + s_err_be]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.stat_err:
    mov edi, 2
    lea rsi, [rip + s_err_stat]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
