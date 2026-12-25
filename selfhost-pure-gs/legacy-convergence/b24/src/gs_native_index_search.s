.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_index_search <window-bytes|request-words|max-requests|valid-entry-bytes <n>|valid-rows <n>>\n"
s_err_cmd: .asciz "unknown-command\n"
s_err_num: .asciz "invalid-number\n"
s_win:     .asciz "65536\n"
s_rw:      .asciz "11\n"
s_mr:      .asciz "256\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_win:     .asciz "window-bytes"
c_rw:      .asciz "request-words"
c_mr:      .asciz "max-requests"
c_veb:     .asciz "valid-entry-bytes"
c_vr:      .asciz "valid-rows"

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
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_bad
    xor r8, r8
.pu_l:
    movzx eax, byte ptr [rdi]
    test al, al
    jz .pu_ok
    cmp al, '0'
    jb .pu_bad
    cmp al, '9'
    ja .pu_bad
    sub al, '0'
    movzx rcx, al
    imul r8, r8, 10
    jo .pu_bad
    add r8, rcx
    jc .pu_bad
    inc rdi
    jmp .pu_l
.pu_ok:
    mov rax, r8
    mov edx, 1
    ret
.pu_bad:
    xor edx, edx
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jb .usage

    mov rdi, [r13 + 8]; lea rsi, [rip + c_win]; call gs_cstr_eq; test eax, eax; jnz .do_win
    mov rdi, [r13 + 8]; lea rsi, [rip + c_rw];  call gs_cstr_eq; test eax, eax; jnz .do_rw
    mov rdi, [r13 + 8]; lea rsi, [rip + c_mr];  call gs_cstr_eq; test eax, eax; jnz .do_mr
    mov rdi, [r13 + 8]; lea rsi, [rip + c_veb]; call gs_cstr_eq; test eax, eax; jnz .do_veb
    mov rdi, [r13 + 8]; lea rsi, [rip + c_vr];  call gs_cstr_eq; test eax, eax; jnz .do_vr

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_win:
    cmp r12, 2; jne .usage
    lea rsi, [rip + s_win]; jmp .ok_print
.do_rw:
    cmp r12, 2; jne .usage
    lea rsi, [rip + s_rw]; jmp .ok_print
.do_mr:
    cmp r12, 2; jne .usage
    lea rsi, [rip + s_mr]; jmp .ok_print

.do_veb:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx; jz .bad_num
    test rax, 3; jnz .no
    cmp rax, 36; jb .no
    cmp rax, 164; ja .no
    jmp .yes

.do_vr:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx; jz .bad_num
    cmp rax, 2048; ja .no
    jmp .yes

.yes:
    lea rsi, [rip + s_true]; jmp .ok_print
.no:
    lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_num:
    mov edi, 2
    lea rsi, [rip + s_err_num]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
