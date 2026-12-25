.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_edit_session <default-page|page-end <offset> <limit>|is-page-param <s>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_int:   .asciz "invalid-int\n"
s_err_ovf:   .asciz "overflow\n"
s_32:        .asciz "32\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_def:       .asciz "default-page"
c_end:       .asciz "page-end"
c_param:     .asciz "is-page-param"

.section .bss
out_buf:     .skip 64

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

parse_u64:
    mov al, [rdi]
    test al, al
    jz .pu_bad
    xor rax, rax
.pu_loop:
    movzx ecx, byte ptr [rdi]
    test ecx, ecx
    jz .pu_ok
    sub ecx, '0'
    cmp ecx, 9
    ja .pu_bad
    mov r8, 10
    mul r8
    jc .pu_bad
    add rax, rcx
    jc .pu_bad
    inc rdi
    jmp .pu_loop
.pu_ok:
    mov edx, 1
    ret
.pu_bad:
    xor eax, eax
    xor edx, edx
    ret

fmt_u64_nl:
    lea r9, [rip + out_buf + 62]
    mov byte ptr [r9 + 1], 0
    mov byte ptr [r9], 10
    mov rax, rdi
    mov rcx, 10
.fu_loop:
    xor edx, edx
    div rcx
    add dl, '0'
    dec r9
    mov [r9], dl
    test rax, rax
    jnz .fu_loop
    mov rsi, r9
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_def]
    call gs_cstr_eq
    test eax, eax
    jnz .do_def

    mov rdi, r14
    lea rsi, [rip + c_end]
    call gs_cstr_eq
    test eax, eax
    jnz .do_end

    mov rdi, r14
    lea rsi, [rip + c_param]
    call gs_cstr_eq
    test eax, eax
    jnz .do_param

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_def:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_32]
    jmp .ok_print

.do_end:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
    jz .bad_int
    mov r14, rax
    mov rdi, [r13 + 24]
    call parse_u64
    test edx, edx
    jz .bad_int
    add rax, r14
    jc .ovf
    mov rdi, rax
    call fmt_u64_nl
    jmp .ok_print

.do_param:
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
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

.bad_int:
    mov edi, 2
    lea rsi, [rip + s_err_int]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.ovf:
    mov edi, 2
    lea rsi, [rip + s_err_ovf]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
