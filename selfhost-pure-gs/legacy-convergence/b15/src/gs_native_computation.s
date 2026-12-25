.intel_syntax noprefix
.global _start

.section .rodata
s_usage:        .asciz "USAGE: gs_native_computation <var-proj|call-proj|is-bool-cmp <op>|is-region-cmp <op>>\n"
s_err_cmd:      .asciz "unknown-command\n"
s_true:         .asciz "true\n"
s_false:        .asciz "false\n"
s_3:            .asciz "3\n"
s_7:            .asciz "7\n"

c_var_proj:     .asciz "var-proj"
c_call_proj:    .asciz "call-proj"
c_bool_cmp:     .asciz "is-bool-cmp"
c_region_cmp:   .asciz "is-region-cmp"

o_eq:           .asciz "eq"
o_ne:           .asciz "ne"
o_gte:          .asciz "gte"
o_lte:          .asciz "lte"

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
    jb .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_var_proj]
    call gs_cstr_eq
    test rax, rax
    jnz .do_var

    mov rdi, r14
    lea rsi, [rip + c_call_proj]
    call gs_cstr_eq
    test rax, rax
    jnz .do_call

    mov rdi, r14
    lea rsi, [rip + c_bool_cmp]
    call gs_cstr_eq
    test rax, rax
    jnz .do_bool_cmp

    mov rdi, r14
    lea rsi, [rip + c_region_cmp]
    call gs_cstr_eq
    test rax, rax
    jnz .do_region_cmp

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_var:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_3]
    jmp .ok_print

.do_call:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_7]
    jmp .ok_print

.do_bool_cmp:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + o_eq]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_ne]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.do_region_cmp:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + o_ne]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_gte]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_lte]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
