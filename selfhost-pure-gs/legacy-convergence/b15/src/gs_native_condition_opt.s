.intel_syntax noprefix
.global _start

.section .rodata
s_usage:        .asciz "USAGE: gs_native_condition_opt <is-numeric <t>|is-comparison <op>|weight <op>|max-work>\n"
s_err_cmd:      .asciz "unknown-command\n"
s_err_op:       .asciz "unknown-op\n"
s_true:         .asciz "true\n"
s_false:        .asciz "false\n"
s_1:            .asciz "1\n"
s_3:            .asciz "3\n"
s_30000:        .asciz "30000\n"

c_numeric:      .asciz "is-numeric"
c_comparison:   .asciz "is-comparison"
c_weight:       .asciz "weight"
c_max_work:     .asciz "max-work"

t_int:          .asciz "int"
t_bool:         .asciz "bool"

o_eq:           .asciz "eq"
o_ne:           .asciz "ne"
o_lt:           .asciz "lt"
o_lte:          .asciz "lte"
o_gt:           .asciz "gt"
o_gte:          .asciz "gte"
o_add:          .asciz "add"
o_sub:          .asciz "sub"
o_neg:          .asciz "neg"
o_mul:          .asciz "mul"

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
    lea rsi, [rip + c_numeric]
    call gs_cstr_eq
    test rax, rax
    jnz .do_numeric

    mov rdi, r14
    lea rsi, [rip + c_comparison]
    call gs_cstr_eq
    test rax, rax
    jnz .do_comparison

    mov rdi, r14
    lea rsi, [rip + c_weight]
    call gs_cstr_eq
    test rax, rax
    jnz .do_weight

    mov rdi, r14
    lea rsi, [rip + c_max_work]
    call gs_cstr_eq
    test rax, rax
    jnz .do_max_work

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_max_work:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_30000]
    jmp .ok_print

.do_numeric:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + t_int]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + t_bool]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.do_comparison:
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
    mov rdi, r15
    lea rsi, [rip + o_lt]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_lte]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_gt]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + o_gte]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.do_weight:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + o_add]
    call gs_cstr_eq
    test rax, rax
    jnz .w1
    mov rdi, r15
    lea rsi, [rip + o_sub]
    call gs_cstr_eq
    test rax, rax
    jnz .w1
    mov rdi, r15
    lea rsi, [rip + o_neg]
    call gs_cstr_eq
    test rax, rax
    jnz .w1
    mov rdi, r15
    lea rsi, [rip + o_mul]
    call gs_cstr_eq
    test rax, rax
    jnz .w3
    mov edi, 2
    lea rsi, [rip + s_err_op]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.w1:
    lea rsi, [rip + s_1]
    jmp .ok_print
.w3:
    lea rsi, [rip + s_3]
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

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
