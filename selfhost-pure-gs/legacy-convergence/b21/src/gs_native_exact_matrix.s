.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_exact_matrix <identity-diag <i> <j>|dot2 <a1> <a2> <b1> <b2>|matrix-size <w>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_int:   .asciz "invalid-int\n"
s_err_ovf:   .asciz "overflow\n"
s_0:         .asciz "0\n"
s_1:         .asciz "1\n"

c_id:        .asciz "identity-diag"
c_dot2:      .asciz "dot2"
c_msz:       .asciz "matrix-size"

.section .bss
out_buf:     .skip 64

.section .text

print_fd:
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

gs_cstr_eq:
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

parse_i64:
    mov al, [rdi]
    test al, al
    jz .pi_bad
    xor r8d, r8d
    cmp al, '-'
    jne .pi_pos
    mov r8d, 1
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
    jmp .pi_init
.pi_pos:
    cmp al, '+'
    jne .pi_init
    inc rdi
    mov al, [rdi]
    test al, al
    jz .pi_bad
.pi_init:
    xor rax, rax
.pi_loop:
    movzx ecx, byte ptr [rdi]
    test ecx, ecx
    jz .pi_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pi_bad
    imul rax, rax, 10
    jo .pi_bad
    add rax, rcx
    jo .pi_bad
    inc rdi
    jmp .pi_loop
.pi_done:
    test r8d, r8d
    jz .pi_ok
    neg rax
.pi_ok:
    mov edx, 1
    ret
.pi_bad:
    xor eax, eax
    xor edx, edx
    ret

fmt_i64_nl:
    lea r9, [rip + out_buf + 62]
    mov byte ptr [r9 + 1], 0
    mov byte ptr [r9], 10
    mov rax, rdi
    xor r8d, r8d
    test rax, rax
    jns .fi_pos
    mov r8d, 1
    neg rax
.fi_pos:
    mov rcx, 10
.fi_loop:
    xor edx, edx
    div rcx
    add dl, '0'
    dec r9
    mov [r9], dl
    test rax, rax
    jnz .fi_loop
    test r8d, r8d
    jz .fi_ret
    dec r9
    mov byte ptr [r9], '-'
.fi_ret:
    mov rsi, r9
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_id]
    call gs_cstr_eq
    test eax, eax
    jnz .do_id

    mov rdi, r14
    lea rsi, [rip + c_dot2]
    call gs_cstr_eq
    test eax, eax
    jnz .do_dot2

    mov rdi, r14
    lea rsi, [rip + c_msz]
    call gs_cstr_eq
    test eax, eax
    jnz .do_msz

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_id:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    cmp r14, rax
    je .out_1
    lea rsi, [rip + s_0]
    jmp .ok_print
.out_1:
    lea rsi, [rip + s_1]
    jmp .ok_print

.do_dot2:
    cmp r12, 6
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_i64
    test edx, edx
    jz .bad_int
    mov r15, rax
    mov rdi, [r13 + 32]
    call parse_i64
    test edx, edx
    jz .bad_int
    imul r14, rax
    jo .ovf
    mov rdi, [r13 + 40]
    call parse_i64
    test edx, edx
    jz .bad_int
    imul r15, rax
    jo .ovf
    add r14, r15
    jo .ovf
    mov rdi, r14
    call fmt_i64_nl
    jmp .ok_print

.do_msz:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    js .bad_int
    mov r14, rax
    imul r14, rax
    jo .ovf
    mov rdi, r14
    call fmt_i64_nl

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_int:
    mov edi, 2
    lea rsi, [rip + s_err_int]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.ovf:
    mov edi, 2
    lea rsi, [rip + s_err_ovf]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
