.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux_frontend_plan.s
# Zero-libc x86-64 port of frame geometry & target table from src/native-machine-linux-frontend-plan.mjs

write_cstr:
    push %rbx
    push %r12
    mov %edi, %ebx
    mov %rsi, %r12
    mov %r12, %rdi
    call gs_cstr_len
    mov %ebx, %edi
    mov %r12, %rsi
    mov %rax, %rdx
    call gs_sys_write_all
    pop %r12
    pop %rbx
    ret

str_eq:
    jmp gs_cstr_eq

_start:
    mov (%rsp), %r13            # argc
    lea 8(%rsp), %r14           # argv

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15           # argv[1]

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_target(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_target

    mov %r15, %rdi
    lea s_frame_bytes(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_frame_bytes

    mov %r15, %rdi
    lea s_field_offset(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_field_offset

    mov %r15, %rdi
    lea s_check_regalloc(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_check_regalloc

    mov $2, %edi
    lea err_unknown_cmd(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.cmd_info:
    mov $1, %edi
    lea out_info(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_target:
    cmp $3, %r13
    jl .err_missing
    mov 16(%r14), %r15

    mov %r15, %rdi
    lea m_expr(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .t_expr

    mov %r15, %rdi
    lea m_mod(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .t_mod

    mov %r15, %rdi
    lea m_comp(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .t_slink

    mov %r15, %rdi
    lea m_obs(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .t_slink

    mov %r15, %rdi
    lea m_reg(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .t_slink

    mov $2, %edi
    lea err_unknown_mode_pfx(%rip), %rsi
    call write_cstr
    mov $2, %edi
    mov %r15, %rsi
    call write_cstr
    mov $2, %edi
    lea out_nl(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.t_expr:
    lea out_t_expr(%rip), %rsi
    jmp .t_print
.t_mod:
    lea out_t_mod(%rip), %rsi
    jmp .t_print
.t_slink:
    lea out_t_slink(%rip), %rsi
.t_print:
    mov $1, %edi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_frame_bytes:
    cmp $3, %r13
    jl .err_missing
    mov 16(%r14), %r15

    mov %r15, %rdi
    lea k_frontend(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fb_304

    mov %r15, %rdi
    lea k_compiler(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fb_880

    mov %r15, %rdi
    lea k_unified(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fb_1056

    mov %r15, %rdi
    lea k_command(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fb_1248

    mov $2, %edi
    lea err_unknown_frame(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.fb_304:
    lea out_304(%rip), %rsi
    jmp .fb_print
.fb_880:
    lea out_880(%rip), %rsi
    jmp .fb_print
.fb_1056:
    lea out_1056(%rip), %rsi
    jmp .fb_print
.fb_1248:
    lea out_1248(%rip), %rsi
.fb_print:
    mov $1, %edi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_field_offset:
    cmp $3, %r13
    jl .err_missing
    mov 16(%r14), %r15

    mov %r15, %rdi
    lea f_n(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_0

    mov %r15, %rdi
    lea f_src_bytes(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_8

    mov %r15, %rdi
    lea f_gram_base(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_16

    mov %r15, %rdi
    lea f_tok_base(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_24

    mov %r15, %rdi
    lea f_graph_base(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_32

    mov %r15, %rdi
    lea f_sym_base(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_160

    mov %r15, %rdi
    lea f_sel_base(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_304

    mov %r15, %rdi
    lea f_encoding(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_880

    mov %r15, %rdi
    lea f_input_fd(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_1056

    mov %r15, %rdi
    lea f_input_owned(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .fo_1232

    mov $2, %edi
    lea err_unknown_field(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.fo_0:    lea out_0(%rip), %rsi;    jmp .fo_print
.fo_8:    lea out_8(%rip), %rsi;    jmp .fo_print
.fo_16:   lea out_16(%rip), %rsi;   jmp .fo_print
.fo_24:   lea out_24(%rip), %rsi;   jmp .fo_print
.fo_32:   lea out_32(%rip), %rsi;   jmp .fo_print
.fo_160:  lea out_160(%rip), %rsi;  jmp .fo_print
.fo_304:  lea out_304(%rip), %rsi;  jmp .fo_print
.fo_880:  lea out_880(%rip), %rsi;  jmp .fo_print
.fo_1056: lea out_1056(%rip), %rsi; jmp .fo_print
.fo_1232: lea out_1232(%rip), %rsi
.fo_print:
    mov $1, %edi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_check_regalloc:
    cmp $3, %r13
    jl .err_missing
    mov 16(%r14), %rdi
    lea s_true(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cr_ok
    mov 16(%r14), %rdi
    lea s_false(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cr_ok
    mov $2, %edi
    lea err_regalloc(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group
.cr_ok:
    mov $1, %edi
    lea out_ok(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.err_missing:
    mov $2, %edi
    lea err_missing(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.section .rodata
s_info:           .asciz "info"
s_help:           .asciz "--help"
s_target:         .asciz "target"
s_frame_bytes:    .asciz "frame-bytes"
s_field_offset:   .asciz "field-offset"
s_check_regalloc: .asciz "check-regalloc"
s_true:           .asciz "true"
s_false:          .asciz "false"

m_expr: .asciz "expression"
m_mod:  .asciz "module"
m_comp: .asciz "compiler"
m_obs:  .asciz "compiler-observe"
m_reg:  .asciz "compiler-region"

k_frontend: .asciz "frontend"
k_compiler: .asciz "compiler"
k_unified:  .asciz "unified"
k_command:  .asciz "command"

f_n:           .asciz "n"
f_src_bytes:   .asciz "sourceBytes"
f_gram_base:   .asciz "grammarBase"
f_tok_base:    .asciz "tokenBase"
f_graph_base:  .asciz "graphBase"
f_sym_base:    .asciz "symbolBase"
f_sel_base:    .asciz "selectionBase"
f_encoding:    .asciz "encoding"
f_input_fd:    .asciz "inputFd"
f_input_owned: .asciz "inputOwned"

out_info:    .asciz "{\"module\":\"native-machine-linux-frontend-plan\",\"frames\":{\"frontend\":304,\"compiler\":880,\"unified\":1056,\"command\":1248}}\n"
out_t_expr:  .asciz "selfhost/frontend.gs\n"
out_t_mod:   .asciz "selfhost/symbols.gs\n"
out_t_slink: .asciz "selfhost/source-link.gs\n"
out_ok:      .asciz "ok\n"
out_nl:      .asciz "\n"

out_0:    .asciz "0\n"
out_8:    .asciz "8\n"
out_16:   .asciz "16\n"
out_24:   .asciz "24\n"
out_32:   .asciz "32\n"
out_160:  .asciz "160\n"
out_304:  .asciz "304\n"
out_880:  .asciz "880\n"
out_1056: .asciz "1056\n"
out_1232: .asciz "1232\n"
out_1248: .asciz "1248\n"

err_unknown_mode_pfx: .asciz "GS Linux frontend: unknown frontend mode "
err_regalloc:         .asciz "GS Linux frontend: invalid register allocation\n"
err_unknown_frame:    .asciz "unknown frame kind\n"
err_unknown_field:    .asciz "unknown frame field\n"
err_missing:          .asciz "missing argument\n"
err_unknown_cmd:      .asciz "unknown command\n"
