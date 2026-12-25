.intel_syntax noprefix
.global _start

.section .rodata
s_usage:        .asciz "USAGE: gs_native_call_admission <method|composition-schema|claim|default-max-work|verify-max-work>\n"
s_err_cmd:      .asciz "unknown-command\n"

c_method:       .asciz "method"
c_schema:       .asciz "composition-schema"
c_claim:        .asciz "claim"
c_def_work:     .asciz "default-max-work"
c_ver_work:     .asciz "verify-max-work"

v_method:       .asciz "checked-native-call-safety-v1\n"
v_schema:       .asciz "gs-code/admitted-call-composition-v1\n"
v_claim:        .asciz "call-safe\n"
v_def_work:     .asciz "100000\n"
v_ver_work:     .asciz "200000\n"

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
    lea rsi, [rip + c_method]
    call gs_cstr_eq
    test rax, rax
    jnz .do_method

    mov rdi, r14
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test rax, rax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_claim]
    call gs_cstr_eq
    test rax, rax
    jnz .do_claim

    mov rdi, r14
    lea rsi, [rip + c_def_work]
    call gs_cstr_eq
    test rax, rax
    jnz .do_def_work

    mov rdi, r14
    lea rsi, [rip + c_ver_work]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ver_work

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_method:
    lea rsi, [rip + v_method]
    jmp .ok_print
.do_schema:
    lea rsi, [rip + v_schema]
    jmp .ok_print
.do_claim:
    lea rsi, [rip + v_claim]
    jmp .ok_print
.do_def_work:
    lea rsi, [rip + v_def_work]
    jmp .ok_print
.do_ver_work:
    lea rsi, [rip + v_ver_work]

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
