# @saadjs/pi-keep-awake

Keeps your Mac awake while Pi or a background [subagent](../subagent) works, including on battery. The display can still sleep.

Requires Pi 0.80.4 or later for `agent_settled`.

```bash
pi install npm:@saadjs/pi-keep-awake
```

Pi releases the sleep assertion 30 seconds after everything finishes or is interrupted.
A follow-up during that window keeps it active. Closing Pi releases it immediately.

Uses macOS’s built-in `caffeinate -i -t 300`, renewed every four minutes so a
crash leaves at most five minutes of sleep prevention. Inactive on other platforms.
