.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_append <result-type|ops|guard-op|indexed-reads>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_res_type:   .asciz "result-type"
c_ops:        .asciz "ops"
c_guard_op:   .asciz "guard-op"
c_idx_reads:  .asciz "indexed-reads"

v_res_type:   .asciz "ints\n"
v_ops:        .asciz "ints_concat\nints_set\n"
v_guard_op:   .asciz "if\n"
v_idx_reads:  .asciz "ints_get\nints_len\n"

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_res_type]
    call gs_cstr_eq
    test rax, rax
    jnz .do_res

    mov rdi, r14
    lea rsi, [rip + c_ops]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ops

    mov rdi, r14
    lea rsi, [rip + c_guard_op]
    call gs_cstr_eq
    test rax, rax
    jnz .do_guard

    mov rdi, r14
    lea rsi, [rip + c_idx_reads]
    call gs_cstr_eq
    test rax, rax
    jnz .do_idx

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_res:
    lea rsi, [rip + v_res_type]
    jmp .ok_print
.do_ops:
    lea rsi, [rip + v_ops]
    jmp .ok_print
.do_guard:
    lea rsi, [rip + v_guard_op]
    jmp .ok_print
.do_idx:
    lea rsi, [rip + v_idx_reads]

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
