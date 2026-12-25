.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_local_paths <platform> <home> <store_override|-> <xdg_data_home|-> <localappdata|->\n"
s_win32:     .asciz "win32"
s_darwin:    .asciz "darwin"
s_dash:      .asciz "-"
s_win_suf:   .asciz "/AppData/Local"
s_mac_suf:   .asciz "/Library/Application Support"
s_lin_suf:   .asciz "/.local/share"
s_tail:      .asciz "/gs-code/evolution\n"
s_nl:        .asciz "\n"
s_err_empty: .asciz "ERROR: home required when base is unset\n"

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

is_unset:
    # rdi = cstr -> eax=1 if "" or "-"
    mov al, [rdi]
    test al, al
    jz .iu_yes
    cmp al, '-'
    jne .iu_no
    cmp byte ptr [rdi + 1], 0
    jne .iu_no
.iu_yes:
    mov eax, 1
    ret
.iu_no:
    xor eax, eax
    ret

print_no_trail_slash:
    # prints cstr on fd=1 stripping trailing '/' (unless single "/")
    push rbx
    push r12
    mov rbx, rdi
    call gs_cstr_len
    mov r12, rax
.pt_l:
    cmp r12, 1
    jle .pt_go
    cmp byte ptr [rbx + r12 - 1], '/'
    jne .pt_go
    dec r12
    jmp .pt_l
.pt_go:
    mov edi, 1
    mov rsi, rbx
    mov rdx, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 6
    jne .usage

    mov r14, [r13 + 8]      # platform
    mov r15, [r13 + 16]     # home
    mov rbx, [r13 + 24]     # store_override

    # 1. If GS_CODE_EVOLUTION_STORE override is set, emit it directly
    mov rdi, rbx
    call is_unset
    test eax, eax
    jnz .no_override
    mov rdi, rbx
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.no_override:
    # 2. Check win32
    mov rdi, r14
    lea rsi, [rip + s_win32]
    call eq_cstr
    test eax, eax
    jz .chk_darwin
    mov rbp, [r13 + 40]     # localappdata
    mov rdi, rbp
    call is_unset
    test eax, eax
    jnz .win_home
    mov rdi, rbp
    call print_no_trail_slash
    jmp .emit_tail
.win_home:
    mov rdi, r15
    call is_unset
    test eax, eax
    jnz .bad_empty
    mov rdi, r15
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_win_suf]
    call print_fd
    jmp .emit_tail

.chk_darwin:
    # 3. Check darwin
    mov rdi, r14
    lea rsi, [rip + s_darwin]
    call eq_cstr
    test eax, eax
    jz .linux
    mov rdi, r15
    call is_unset
    test eax, eax
    jnz .bad_empty
    mov rdi, r15
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_mac_suf]
    call print_fd
    jmp .emit_tail

.linux:
    # 4. Linux/POSIX: use XDG_DATA_HOME only if set and absolute (starts with '/')
    mov rbp, [r13 + 32]     # xdg_data_home
    mov rdi, rbp
    call is_unset
    test eax, eax
    jnz .lin_home
    cmp byte ptr [rbp], '/'
    jne .lin_home
    mov rdi, rbp
    call print_no_trail_slash
    jmp .emit_tail
.lin_home:
    mov rdi, r15
    call is_unset
    test eax, eax
    jnz .bad_empty
    mov rdi, r15
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_lin_suf]
    call print_fd

.emit_tail:
    mov edi, 1
    lea rsi, [rip + s_tail]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_empty:
    mov edi, 2
    lea rsi, [rip + s_err_empty]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
