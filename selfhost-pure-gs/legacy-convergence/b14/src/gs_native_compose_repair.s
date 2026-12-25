.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_compose_repair <bin-op <op>|flip-op <op>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_op:    .asciz "unknown-op\n"

c_bin_op:    .asciz "bin-op"
c_flip_op:   .asciz "flip-op"

o_add:       .asciz "add"
o_sub:       .asciz "sub"
o_mul:       .asciz "mul"
o_eq:        .asciz "eq"
o_ne:        .asciz "ne"
o_neq:       .asciz "neq"
o_lt:        .asciz "lt"
o_le:        .asciz "le"
o_lte:       .asciz "lte"
o_gt:        .asciz "gt"
o_ge:        .asciz "ge"
o_gte:       .asciz "gte"
o_and:       .asciz "and"
o_or:        .asciz "or"

s_plus:      .asciz "+\n"
s_minus:     .asciz "-\n"
s_star:      .asciz "*\n"
s_eqeq:      .asciz "==\n"
s_bang_eq:   .asciz "!=\n"
s_lt:        .asciz "<\n"
s_le:        .asciz "<=\n"
s_gt:        .asciz ">\n"
s_ge:        .asciz ">=\n"
s_and:       .asciz "&&\n"
s_or:        .asciz "||\n"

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
    cmp r12, 3
    jne .usage

    mov r14, [r13 + 8]
    mov r15, [r13 + 16]

    mov rdi, r14
    lea rsi, [rip + c_bin_op]
    call gs_cstr_eq
    test rax, rax
    jnz .do_bin

    mov rdi, r14
    lea rsi, [rip + c_flip_op]
    call gs_cstr_eq
    test rax, rax
    jnz .do_flip

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_bin:
    mov rdi, r15
    lea rsi, [rip + o_add]
    call gs_cstr_eq
    test rax, rax
    jnz .r_plus
    mov rdi, r15
    lea rsi, [rip + o_sub]
    call gs_cstr_eq
    test rax, rax
    jnz .r_minus
    mov rdi, r15
    lea rsi, [rip + o_mul]
    call gs_cstr_eq
    test rax, rax
    jnz .r_star
    mov rdi, r15
    lea rsi, [rip + o_eq]
    call gs_cstr_eq
    test rax, rax
    jnz .r_eqeq
    mov rdi, r15
    lea rsi, [rip + o_ne]
    call gs_cstr_eq
    test rax, rax
    jnz .r_bang_eq
    mov rdi, r15
    lea rsi, [rip + o_neq]
    call gs_cstr_eq
    test rax, rax
    jnz .r_bang_eq
    mov rdi, r15
    lea rsi, [rip + o_lt]
    call gs_cstr_eq
    test rax, rax
    jnz .r_lt
    mov rdi, r15
    lea rsi, [rip + o_le]
    call gs_cstr_eq
    test rax, rax
    jnz .r_le
    mov rdi, r15
    lea rsi, [rip + o_lte]
    call gs_cstr_eq
    test rax, rax
    jnz .r_le
    mov rdi, r15
    lea rsi, [rip + o_gt]
    call gs_cstr_eq
    test rax, rax
    jnz .r_gt
    mov rdi, r15
    lea rsi, [rip + o_ge]
    call gs_cstr_eq
    test rax, rax
    jnz .r_ge
    mov rdi, r15
    lea rsi, [rip + o_gte]
    call gs_cstr_eq
    test rax, rax
    jnz .r_ge
    mov rdi, r15
    lea rsi, [rip + o_and]
    call gs_cstr_eq
    test rax, rax
    jnz .r_and
    mov rdi, r15
    lea rsi, [rip + o_or]
    call gs_cstr_eq
    test rax, rax
    jnz .r_or
    jmp .bad_op

.do_flip:
    mov rdi, r15
    lea rsi, [rip + o_lt]
    call gs_cstr_eq
    test rax, rax
    jnz .r_ge
    mov rdi, r15
    lea rsi, [rip + o_le]
    call gs_cstr_eq
    test rax, rax
    jnz .r_gt
    mov rdi, r15
    lea rsi, [rip + o_lte]
    call gs_cstr_eq
    test rax, rax
    jnz .r_gt
    mov rdi, r15
    lea rsi, [rip + o_gt]
    call gs_cstr_eq
    test rax, rax
    jnz .r_le
    mov rdi, r15
    lea rsi, [rip + o_ge]
    call gs_cstr_eq
    test rax, rax
    jnz .r_lt
    mov rdi, r15
    lea rsi, [rip + o_gte]
    call gs_cstr_eq
    test rax, rax
    jnz .r_lt
    mov rdi, r15
    lea rsi, [rip + o_eq]
    call gs_cstr_eq
    test rax, rax
    jnz .r_bang_eq
    mov rdi, r15
    lea rsi, [rip + o_ne]
    call gs_cstr_eq
    test rax, rax
    jnz .r_eqeq
    mov rdi, r15
    lea rsi, [rip + o_neq]
    call gs_cstr_eq
    test rax, rax
    jnz .r_eqeq
    jmp .bad_op

.r_plus:    lea rsi, [rip + s_plus]
    jmp .ok_print
.r_minus:   lea rsi, [rip + s_minus]
    jmp .ok_print
.r_star:    lea rsi, [rip + s_star]
    jmp .ok_print
.r_eqeq:    lea rsi, [rip + s_eqeq]
    jmp .ok_print
.r_bang_eq: lea rsi, [rip + s_bang_eq]
    jmp .ok_print
.r_lt:      lea rsi, [rip + s_lt]
    jmp .ok_print
.r_le:      lea rsi, [rip + s_le]
    jmp .ok_print
.r_gt:      lea rsi, [rip + s_gt]
    jmp .ok_print
.r_ge:      lea rsi, [rip + s_ge]
    jmp .ok_print
.r_and:     lea rsi, [rip + s_and]
    jmp .ok_print
.r_or:      lea rsi, [rip + s_or]

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_op:
    mov edi, 2
    lea rsi, [rip + s_err_op]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
