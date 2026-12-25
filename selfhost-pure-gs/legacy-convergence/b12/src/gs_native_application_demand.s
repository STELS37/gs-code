.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_application_demand <binding-prefixes|orders>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_prefixes:   .asciz "binding-prefixes"
c_orders:     .asciz "orders"

v_prefixes:   .asciz "state.\nview.\n"
v_orders:     .asciz "ascending\ndescending\nunordered\n"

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
    lea rsi, [rip + c_prefixes]
    call gs_cstr_eq
    test rax, rax
    jnz .do_prefixes

    mov rdi, r14
    lea rsi, [rip + c_orders]
    call gs_cstr_eq
    test rax, rax
    jnz .do_orders

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_prefixes:
    lea rsi, [rip + v_prefixes]
    jmp .ok_print
.do_orders:
    lea rsi, [rip + v_orders]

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
