.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_context <schema|default-limit|is-mode <m>|is-transport <t>|is-text <s>|is-natural <s>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_schema:    .asciz "gs-code/native-context-v1\n"
s_32:        .asciz "32\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_schema:    .asciz "schema"
c_def_lim:   .asciz "default-limit"
c_is_mode:   .asciz "is-mode"
c_is_trans:  .asciz "is-transport"
c_is_text:   .asciz "is-text"
c_is_nat:    .asciz "is-natural"

m_sig:       .asciz "signatures"
m_con:       .asciz "contracts"
m_imp:       .asciz "implementation"

t_dag:       .asciz "dag"
t_obj:       .asciz "objects"
t_src:       .asciz "source"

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
    lea rsi, [rip + c_def_lim]
    call gs_cstr_eq
    test eax, eax
    jnz .do_def_lim

    mov rdi, r14
    lea rsi, [rip + c_is_mode]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_mode

    mov rdi, r14
    lea rsi, [rip + c_is_trans]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_trans

    mov rdi, r14
    lea rsi, [rip + c_is_text]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_text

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

.do_def_lim:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_32]
    jmp .ok_print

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

.do_is_trans:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + t_dag]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + t_obj]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + t_src]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.do_is_text:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    mov al, [rdi]
    test al, al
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
