.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_native_decision <side <branch|leaf> <guard> <yes_val> <no_val> <qguard> <yes|no> | ite <c> <a> <b>>\n"
s_cmd_side: .asciz "side"
s_cmd_ite:  .asciz "ite"
s_branch:   .asciz "branch"
s_leaf:     .asciz "leaf"
s_yes:      .asciz "yes"
s_no:       .asciz "no"
s_true:     .asciz "true"
s_false:    .asciz "false"
s_ite_pre:  .asciz "branch("
s_comma:    .asciz ","
s_rparen:   .asciz ")\n"
s_nl:       .asciz "\n"
s_err_arg:  .asciz "ERROR: Invalid decision argument\n"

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

eq_cstr:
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
    # side <branch|leaf> <guard> <yes_val> <no_val> <qguard> <yes|no>
    mov rdi, r14
    lea rsi, [rip + s_cmd_side]
    call eq_cstr
    test eax, eax
    jz .chk_ite
    cmp r12, 8
    jne .usage

    # validate direction (yes/no)
    mov rdi, [r13 + 56]
    lea rsi, [rip + s_yes]
    call eq_cstr
    test eax, eax
    jnz .dir_yes
    mov rdi, [r13 + 56]
    lea rsi, [rip + s_no]
    call eq_cstr
    test eax, eax
    jz .bad_arg
    xor rbx, rbx            # dir=0 (no)
    jmp .dir_ok
.dir_yes:
    mov rbx, 1              # dir=1 (yes)
.dir_ok:
    # check kind
    mov rdi, [r13 + 16]
    lea rsi, [rip + s_leaf]
    call eq_cstr
    test eax, eax
    jnz .side_leaf
    mov rdi, [r13 + 16]
    lea rsi, [rip + s_branch]
    call eq_cstr
    test eax, eax
    jz .bad_arg
    # kind==branch: if guard==qguard return yes_val/no_val, else return branch(guard,yes_val,no_val)
    mov rdi, [r13 + 24]     # guard
    mov rsi, [r13 + 48]     # qguard
    call eq_cstr
    test eax, eax
    jz .side_keep_branch
    test rbx, rbx
    jz .side_no
    mov rsi, [r13 + 32]     # yes_val
    jmp .emit_line
.side_no:
    mov rsi, [r13 + 40]     # no_val
    jmp .emit_line
.side_leaf:
    mov rsi, [r13 + 32]     # leaf value in yes_val slot
    jmp .emit_line
.side_keep_branch:
    mov edi, 1
    lea rsi, [rip + s_ite_pre]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 24]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_comma]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 32]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_comma]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 40]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_rparen]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.chk_ite:
    # ite <c> <a> <b>
    mov rdi, r14
    lea rsi, [rip + s_cmd_ite]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 5
    jne .usage

    mov rdi, [r13 + 16]     # c
    lea rsi, [rip + s_true]
    call eq_cstr
    test eax, eax
    jnz .ite_a
    mov rdi, [r13 + 16]
    lea rsi, [rip + s_false]
    call eq_cstr
    test eax, eax
    jnz .ite_b
    # a == b -> a
    mov rdi, [r13 + 24]
    mov rsi, [r13 + 32]
    call eq_cstr
    test eax, eax
    jnz .ite_a
    # a==true && b==false -> c
    mov rdi, [r13 + 24]
    lea rsi, [rip + s_true]
    call eq_cstr
    test eax, eax
    jz .ite_br
    mov rdi, [r13 + 32]
    lea rsi, [rip + s_false]
    call eq_cstr
    test eax, eax
    jz .ite_br
    mov rsi, [r13 + 16]
    jmp .emit_line

.ite_a:
    mov rsi, [r13 + 24]
    jmp .emit_line
.ite_b:
    mov rsi, [r13 + 32]
    jmp .emit_line
.ite_br:
    mov edi, 1
    lea rsi, [rip + s_ite_pre]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 16]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_comma]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 24]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_comma]
    call print_fd
    mov edi, 1
    mov rsi, [r13 + 32]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_rparen]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.emit_line:
    mov edi, 1
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_arg:
    mov edi, 2
    lea rsi, [rip + s_err_arg]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
