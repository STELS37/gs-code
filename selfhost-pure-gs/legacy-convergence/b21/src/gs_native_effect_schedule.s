.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_effect_schedule <error-prefix|is-valid-mode <m>|conflicts <m1> <m2>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_mode:  .asciz "invalid-mode\n"
s_pref:      .asciz "GS effect schedule: \n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_pref:      .asciz "error-prefix"
c_valid:     .asciz "is-valid-mode"
c_conf:      .asciz "conflicts"

m_read:      .asciz "read"
m_write:     .asciz "write"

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

# parse_mode(rdi) -> eax=1 (read), 2 (write), 0 (invalid)
parse_mode:
    push rbx
    mov rbx, rdi
    lea rsi, [rip + m_read]
    call gs_cstr_eq
    test eax, eax
    jnz .pm_r
    mov rdi, rbx
    lea rsi, [rip + m_write]
    call gs_cstr_eq
    test eax, eax
    jnz .pm_w
    xor eax, eax
    pop rbx
    ret
.pm_r:
    mov eax, 1
    pop rbx
    ret
.pm_w:
    mov eax, 2
    pop rbx
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_pref]
    call gs_cstr_eq
    test eax, eax
    jnz .do_pref

    mov rdi, r14
    lea rsi, [rip + c_valid]
    call gs_cstr_eq
    test eax, eax
    jnz .do_valid

    mov rdi, r14
    lea rsi, [rip + c_conf]
    call gs_cstr_eq
    test eax, eax
    jnz .do_conf

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_pref:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_pref]
    jmp .ok_print

.do_valid:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_mode
    test eax, eax
    jnz .yes
    jmp .no

.do_conf:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_mode
    test eax, eax
    jz .bad_mode
    mov r15d, eax
    mov rdi, [r13 + 24]
    call parse_mode
    test eax, eax
    jz .bad_mode
    cmp r15d, 2
    je .yes
    cmp eax, 2
    je .yes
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

.bad_mode:
    mov edi, 2
    lea rsi, [rip + s_err_mode]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
