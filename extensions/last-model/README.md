# @saadjs/pi-last-model

`/new` starts a fresh conversation with the same model and reasoning effort.
Run `/default-model` to switch the current conversation back to the provider
and model configured in Pi's settings.

The handoff lives only in the running Pi process. Launching Pi, resuming a
session, and forking work as usual. No settings are written.

## Install

```bash
pi install npm:@saadjs/pi-last-model
```

For local development:

```bash
pi -e ./extensions/last-model/index.ts
```
