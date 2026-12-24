# Movement, 3D, speed

**Plan each movement** in one row: trigger, start → end, timing and easing, what interrupts or reverses it, its calm version, how it is checked. React or Vue: follow the animate-ui skill. Plain HTML: use what is there, no React just to animate.
- The machine's motion setting comes first (work.md). Pages for other people keep a calm version. Their own may always move, if they wished so.
- Actions repeated often are quick and never wait for an intro. A popup grows from what opened it, a dialog stays centred. Never stretch text or icons.
- At a hand-over between two layers nothing jumps: compare the last frame of one with the first of the next.

**Try** twice fast, a new target halfway, reverse, keys and pointer, pointer lost, tab hidden and back, scrolled away, resize. Look at first, middle and last frames.

**3D.** Check axis, scale, perspective, thickness, contact shadow, what hides what, light and camera at in-between angles too. A stretched flat picture is not depth.

**Speed.** Before editing, save a baseline and frames at entry, middle and exit. Repeat with the same build mode, viewport, DPR, data, machine and actions. Compare frames at 1:1, moving text and texture too. Keep first load apart from later ones, rest apart from use. Judge the slowest frames and the wait from input to picture (p95, worst gap). `node S/scripts/tryout.cjs PAGE --baseline FILE` compares with the accepted version.
Cache, paint less, batch updates, remove listeners, draw only when something changes. Never pay with sharpness, light, detail, effects or rhythm. This browser has no GPU: its numbers say nothing about real devices, and a scene that goes soft to save itself is only seen soft. Look at it once with that switched off.
