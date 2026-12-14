# @saadjs/pi-minimal

Keep tool calls and results out of Pi's transcript while you work. The spinner shows elapsed time, the number of tool calls and the active tool:

```text
⠋ 00:12 ·  4 tools · bash
```

## Install

```bash
pi install npm:@saadjs/pi-minimal
```

Run `/reload` in an existing session. Minimal mode starts enabled.

- **Ctrl+O** shows tool calls and results. Press it again to hide them.
- **/minimal** toggles minimal mode and remembers your preference across sessions.

Only the terminal display changes. Tools still run and their results remain in the session.
