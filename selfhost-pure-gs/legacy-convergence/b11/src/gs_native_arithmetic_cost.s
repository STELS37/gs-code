.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_arithmetic_cost <schema|target|ops|limb-bits|check-limb <bits>>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_schema:     .asciz "schema"
c_target:     .asciz "target"
c_ops:        .asciz "ops"
c_limbs:      .asciz "limb-bits"
c_check_limb: .asciz "check-limb"

v_schema:     .asciz "gs-code/arithmetic-cost-profile-v1\n"
v_target:     .asciz "javascript-bigint\n"
v_ops:        .asciz "add\nsub\nneg\nsquare\nmultiply\n"
v_limbs:      .asciz "32\n64\n"
v_one:        .asciz "1\n"
v_zero:       .asciz "0\n"

l_32:         .asciz "32"
l_64:         .asciz "64"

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
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_target]
    call gs_cstr_eq
    test rax, rax
    jnz .do_target

    mov rdi, r14
    lea rsi, [rip + c_ops]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ops

    mov rdi, r14
    lea rsi, [rip + c_limbs]
    call gs_cstr_eq
    test rax, rax
    jnz .do_limbs

    mov rdi, r14
    lea rsi, [rip + c_check_limb]
    call gs_cstr_eq
    test rax, rax
    jnz .do_check_limb

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_schema]
    jmp .ok_print
.do_target:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_target]
    jmp .ok_print
.do_ops:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_ops]
    jmp .ok_print
.do_limbs:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + v_limbs]
    jmp .ok_print

.do_check_limb:
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]

    mov rdi, r15
    lea rsi, [rip + l_32]
    call gs_cstr_eq
    test rax, rax
    jnz .print_one

    mov rdi, r15
    lea rsi, [rip + l_64]
    call gs_cstr_eq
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
