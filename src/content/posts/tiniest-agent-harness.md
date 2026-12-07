---
title: "Tiniest agent harness: Bashmati"
description: "for loop + bash tool"
date: "2026-12-06"
tags: ["AI"]
published: true
---

Building a harness is super easy: it's just a `for` loop + one `bash` tool.

<post-demo name="agent-loop">
Animated demo: a prompt goes to the model, the model asks bash to run a command, the output goes back to the model as a message, and this repeats for three turns (npm test, cat sum.ts, a sed fix) until the model answers with text and the loop ends. The running line of a seven-line loop is highlighted next to the list of messages it builds. Open the post on saad.sh to watch it.
</post-demo>

## Agent loop

```ts
for (;;) {
    const reply = await client.messages.create({
        model,
        max_tokens,
        system,
        messages,
        tools: [bashTool]
    });
    messages.push({
        role: "assistant",
        content: reply.content
    });

    const calls = reply.content.filter((block) => block.type === "tool_use");
    if (calls.length === 0) break;

    messages.push({
        role: "user",
        content: calls.map(runBash)
    });
}
```

`runBash` runs the command and returns its output as a `tool_result`.

## and the single line system prompt 😀

```ts
const system = `You are a coding agent with a bash tool. Working directory: ${process.cwd()}`;
```

## Tiny benchmark

I ran 8 small coding tasks (fix a bug, bisect a repo, total a CSV, etc.) through my harness and through the model's own harness, 3 rounds each: Claude Code for Opus 5.5, Codex for gpt-6.2-sol.

<post-demo name="bench-own">
Chart: cost and time per task on 8 small coding tasks, 3 rounds each, all at high effort. Every row passed all 24 runs. bashmati on gpt-6.2-sol: $0.008 and 17.7 s. bashmati on Claude Opus 5.5: $0.028 and 16.0 s. Codex on gpt-6.2-sol: $0.042 and 27.3 s. Claude Code on Claude Opus 5.5: $0.081 and 17.5 s.
</post-demo>

These are all super easy tasks, so everything passes but the point is that a for loop and a bash tool get the same result as the model's own harness, for a lot less.

## Why bash only

To trust the model and let it do its thing + models are amazing at bash.


> Bash is all you need.
>
> [Mario Zechner](https://mariozechner.at/)

Checkout the code: [github.com/saadjs/bashmati](https://github.com/saadjs/bashmati)
