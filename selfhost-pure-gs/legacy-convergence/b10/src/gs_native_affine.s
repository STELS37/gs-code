.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_affine <slots|unit|grid|is-exact-int <s>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_slots:      .asciz "slots"
c_unit:       .asciz "unit"
c_grid:       .asciz "grid"
c_is_exact:   .asciz "is-exact-int"

v_slots:      .asciz "m11\nm12\nm21\nm22\ntx\nty\n"
v_unit:       .asciz "1024\n"
v_grid:       .asciz "1048576\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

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

# Matches /^(0|-?[1-9][0-9]*)$/
is_exact_int:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .ex_no
    cmp al, '0'
    jne .ex_nonzero
    cmp byte ptr [rdi + 1], 0
    je .ex_yes
    jmp .ex_no
.ex_nonzero:
    cmp al, '-'
    jne .ex_first_digit
    inc rdi
    movzx eax, byte ptr [rdi]
.ex_first_digit:
    cmp al, '1'
    jb .ex_no
    cmp al, '9'
    ja .ex_no
.ex_rest:
    inc rdi
    movzx eax, byte ptr [rdi]
    test al, al
    jz .ex_yes
    cmp al, '0'
    jb .ex_no
    cmp al, '9'
    ja .ex_no
    jmp .ex_rest
.ex_yes:
    mov eax, 1
    ret
.ex_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_slots]
    call gs_cstr_eq
    test rax, rax
    jnz .do_slots

    mov rdi, r14
    lea rsi, [rip + c_unit]
    call gs_cstr_eq
    test rax, rax
    jnz .do_unit

    mov rdi, r14
    lea rsi, [rip + c_grid]
    call gs_cstr_eq
    test rax, rax
    jnz .do_grid

    mov rdi, r14
    lea rsi, [rip + c_is_exact]
    call gs_cstr_eq
    test rax, rax
    jnz .do_is_exact

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_slots:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_slots]
    jmp .ok_print
.do_unit:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_unit]
    jmp .ok_print
.do_grid:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_grid]
    jmp .ok_print

.do_is_exact:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call is_exact_int
    test rax, rax
    jnz .print_one
    lea rsi, [rip + v_zero]
    jmp .ok_print
.print_one:
    lea rsi, [rip + v_one]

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
