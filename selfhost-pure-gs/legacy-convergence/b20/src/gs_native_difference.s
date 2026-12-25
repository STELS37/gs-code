.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_difference <vertices <width>|is-diff-coeff <c>|status-unsat|classify-zero-row <b>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_int:   .asciz "invalid-int\n"
s_unsat:     .asciz "unsat\n"
s_trivial:   .asciz "trivial\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_vert:      .asciz "vertices"
c_coeff:     .asciz "is-diff-coeff"
c_unsat:     .asciz "status-unsat"
c_zrow:      .asciz "classify-zero-row"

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

fmt_u64_nl:
    lea r9, [rip + out_buf + 62]
    mov byte ptr [r9 + 1], 0
    mov byte ptr [r9], 10
    mov rax, rdi
    mov rcx, 10
.fu_loop:
    xor edx, edx
    div rcx
    add dl, '0'
    dec r9
    mov [r9], dl
    test rax, rax
    jnz .fu_loop
    mov rsi, r9
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_vert]
    call gs_cstr_eq
    test eax, eax
    jnz .do_vert

    mov rdi, r14
    lea rsi, [rip + c_coeff]
    call gs_cstr_eq
    test eax, eax
    jnz .do_coeff

    mov rdi, r14
    lea rsi, [rip + c_unsat]
    call gs_cstr_eq
    test eax, eax
    jnz .do_unsat

    mov rdi, r14
    lea rsi, [rip + c_zrow]
    call gs_cstr_eq
    test eax, eax
    jnz .do_zrow

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_unsat:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_unsat]
    jmp .ok_print

.do_vert:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    js .bad_int
    add rax, 1
    jo .bad_int
    mov rdi, rax
    call fmt_u64_nl
    jmp .ok_print

.do_coeff:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    cmp rax, -1
    je .yes
    cmp rax, 0
    je .yes
    cmp rax, 1
    je .yes
    jmp .no

.do_zrow:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_i64
    test edx, edx
    jz .bad_int
    test rax, rax
    js .out_unsat
    lea rsi, [rip + s_trivial]
    jmp .ok_print
.out_unsat:
    lea rsi, [rip + s_unsat]
    jmp .ok_print

.yes:
    lea rsi, [rip + s_true]
    jmp .ok_print
.no:
    lea rsi, [rip + s_false]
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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
