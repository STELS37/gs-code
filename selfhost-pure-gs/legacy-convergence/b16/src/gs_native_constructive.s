.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_constructive <min-fields|is-bool-lit <v>|invert <v>|both <a> <b>|either <a> <b>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_bool:  .asciz "invalid-bool\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"
s_2:         .asciz "2\n"

c_min_f:     .asciz "min-fields"
c_is_bool:   .asciz "is-bool-lit"
c_invert:    .asciz "invert"
c_both:      .asciz "both"
c_either:    .asciz "either"

l_true:      .asciz "true"
l_false:     .asciz "false"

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

parse_bool:
    push rbx
    mov rbx, rdi
    lea rsi, [rip + l_true]
    call gs_cstr_eq
    test rax, rax
    jnz .pb_t
    mov rdi, rbx
    lea rsi, [rip + l_false]
    call gs_cstr_eq
    test rax, rax
    jnz .pb_f
    xor eax, eax
    xor edx, edx
    pop rbx
    ret
.pb_t:
    mov eax, 1
    mov edx, 1
    pop rbx
    ret
.pb_f:
    xor eax, eax
    mov edx, 1
    pop rbx
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage
    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_min_f]
    call gs_cstr_eq
    test rax, rax
    jnz .do_min_f

    mov rdi, r14
    lea rsi, [rip + c_is_bool]
    call gs_cstr_eq
    test rax, rax
    jnz .do_is_bool

    mov rdi, r14
    lea rsi, [rip + c_invert]
    call gs_cstr_eq
    test rax, rax
    jnz .do_invert

    mov rdi, r14
    lea rsi, [rip + c_both]
    call gs_cstr_eq
    test rax, rax
    jnz .do_both

    mov rdi, r14
    lea rsi, [rip + c_either]
    call gs_cstr_eq
    test rax, rax
    jnz .do_either

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_min_f:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_2]
    jmp .ok_print

.do_is_bool:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_bool
    test edx, edx
    jnz .yes
    jmp .no

.do_invert:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_bool
    test edx, edx
    jz .bad_bool
    test eax, eax
    jz .yes
    jmp .no

.do_both:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_bool
    test edx, edx
    jz .bad_bool
    mov r15d, eax
    mov rdi, [r13 + 24]
    call parse_bool
    test edx, edx
    jz .bad_bool
    and eax, r15d
    jnz .yes
    jmp .no

.do_either:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_bool
    test edx, edx
    jz .bad_bool
    mov r15d, eax
    mov rdi, [r13 + 24]
    call parse_bool
    test edx, edx
    jz .bad_bool
    or eax, r15d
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

.bad_bool:
    mov edi, 2
    lea rsi, [rip + s_err_bool]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
