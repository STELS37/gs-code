.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_constructive_affine <max-component-vars|max-constraints|max-new-pairs>\n"
s_err_cmd:   .asciz "unknown-command\n"

c_vars:      .asciz "max-component-vars"
c_cons:      .asciz "max-constraints"
c_pairs:     .asciz "max-new-pairs"

v_vars:      .asciz "16\n"
v_cons:      .asciz "192\n"
v_pairs:     .asciz "128\n"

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
    lea rsi, [rip + c_vars]
    call gs_cstr_eq
    test rax, rax
    jnz .do_vars

    mov rdi, r14
    lea rsi, [rip + c_cons]
    call gs_cstr_eq
    test rax, rax
    jnz .do_cons

    mov rdi, r14
    lea rsi, [rip + c_pairs]
    call gs_cstr_eq
    test rax, rax
    jnz .do_pairs

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_vars:
    lea rsi, [rip + v_vars]
    jmp .ok_print
.do_cons:
    lea rsi, [rip + v_cons]
    jmp .ok_print
.do_pairs:
    lea rsi, [rip + v_pairs]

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
