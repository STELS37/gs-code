.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_context_membership <schema|graph-schema|legacy-schema|is-hash <s>|is-mode <m>|is-natural <s>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_schema:    .asciz "gs-code/native-context-membership-v1\n"
s_graph:     .asciz "gs-code/native-v1\n"
s_legacy:    .asciz "gs-code/native-v0\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_schema:    .asciz "schema"
c_graph:     .asciz "graph-schema"
c_legacy:    .asciz "legacy-schema"
c_is_hash:   .asciz "is-hash"
c_is_mode:   .asciz "is-mode"
c_is_nat:    .asciz "is-natural"

m_sig:       .asciz "signatures"
m_con:       .asciz "contracts"
m_imp:       .asciz "implementation"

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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_schema]
    call gs_cstr_eq
    test eax, eax
    jnz .do_schema

    mov rdi, r14
    lea rsi, [rip + c_graph]
    call gs_cstr_eq
    test eax, eax
    jnz .do_graph

    mov rdi, r14
    lea rsi, [rip + c_legacy]
    call gs_cstr_eq
    test eax, eax
    jnz .do_legacy

    mov rdi, r14
    lea rsi, [rip + c_is_hash]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_hash

    mov rdi, r14
    lea rsi, [rip + c_is_mode]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_mode

    mov rdi, r14
    lea rsi, [rip + c_is_nat]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_nat

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_schema:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_schema]
    jmp .ok_print

.do_graph:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_graph]
    jmp .ok_print

.do_legacy:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_legacy]
    jmp .ok_print

.do_is_hash:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    xor ecx, ecx
.h_loop:
    mov al, [rdi + rcx]
    test al, al
    jz .h_end
    cmp al, '0'
    jb .no
    cmp al, '9'
    jbe .h_next
    cmp al, 'a'
    jb .no
    cmp al, 'f'
    ja .no
.h_next:
    inc rcx
    cmp rcx, 64
    jle .h_loop
    jmp .no
.h_end:
    cmp rcx, 64
    je .yes
    jmp .no

.do_is_mode:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + m_sig]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + m_con]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + m_imp]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.do_is_nat:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    mov al, [rdi]
    test al, al
    jz .no
.n_loop:
    mov al, [rdi]
    test al, al
    jz .yes
    cmp al, '0'
    jb .no
    cmp al, '9'
    ja .no
    inc rdi
    jmp .n_loop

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
