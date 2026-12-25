# 100 questions for Project Intelligence

Open `library.html` in a browser. It needs no server. Use the arrow keys to go to the next question, and
"Show without the list" for a presentation.

- **Answer of the chat, recorded.** The code of the platform's chat gave this answer to this question. No LLM was called.
- **Prepared answer.** The figures come from the same data and runs, but the chat has no rule for the question. In the
  platform the question goes to an LLM. Test it before a live demo.
- **Ask first.** Ask that question first, because this one refers to its result.

The data is the demo project (the control unit assembly). The simulations ran on the real scsim engine. They are
exploratory: the project has no validated model. The sentence and the picture of each answer are our recommended
presentation; "Full answer of the chat" shows the original text.

| File | What it is |
|---|---|
| `threads.json` | The questions of the chat. Change them here. |
| `present.ts` | The sentence and the picture of each answer, and the prepared questions. It stops when a figure no longer fits. |
| `library.ts` | Asks the chat. |
| `runs.py` | Runs the simulations that the chat proposes. |
| `page.html`, `page.py` | The page, and the script that puts the answers into it. |
| `answers.json`, `library.html` | Generated. Do not edit. |

Make it again (needs Deno and the `scsim` package):

```bash
bash docs/research/aamas-2027-demo/library/make_library.sh
```

Do not ask these in a live demo. The chat gives a wrong or weak answer today:

- Two suppliers disrupted at the same time: it simulates only one of them.
- "How sensitive are we to the size of the disruption?": it answers for the length.
- "How many replications do I need?" and "How long should the warm-up be?" after a run without losses.
