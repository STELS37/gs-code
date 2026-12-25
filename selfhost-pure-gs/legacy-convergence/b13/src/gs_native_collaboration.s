.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_collaboration <search-fields|max-iterations|brief-statuses>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_fields:     .asciz "search-fields"
c_max_iter:   .asciz "max-iterations"
c_statuses:   .asciz "brief-statuses"

v_fields:     .asciz "synthesize\nmaxCandidates\nmaxSites\nmaxTopologySteps\nmaxIterations\noffset\nlimit\n"
v_max_iter:   .asciz "64\n"
v_statuses:   .asciz "composed\ncomposition-preview\n"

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
    lea rsi, [rip + c_fields]
    call gs_cstr_eq
    test rax, rax
    jnz .do_fields

    mov rdi, r14
    lea rsi, [rip + c_max_iter]
    call gs_cstr_eq
    test rax, rax
    jnz .do_max_iter

    mov rdi, r14
    lea rsi, [rip + c_statuses]
    call gs_cstr_eq
    test rax, rax
    jnz .do_statuses

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_fields:
    lea rsi, [rip + v_fields]
    jmp .ok_print
.do_max_iter:
    lea rsi, [rip + v_max_iter]
    jmp .ok_print
.do_statuses:
    lea rsi, [rip + v_statuses]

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
