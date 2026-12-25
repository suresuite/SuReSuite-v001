# 100 questions for Project Intelligence

| File | Use it |
|---|---|
| `library.html` | To practise. Open it in a browser; it needs no server and no internet. |
| `suresuite-documentation.pdf` | To prepare. All questions and answers, the data, the method, and the limits. |
| `suresuite-results.pptx` | In the talk and in the discussion. 14 slides with the main results, then one slide for each question. |

The PDF and the PowerPoint are not in the repository. `make_library.sh` writes them.

- **Answer of the chat, recorded.** The code of the platform's chat gave this answer to this question. No LLM was called.
- **Prepared answer.** The figures come from the same data and runs, but the chat has no rule for the question. In the
  platform the question goes to an LLM. Test it before a live demo.
- **Ask first.** Ask that question first, because this one refers to its result.

The data is the demo project (the control unit assembly). The simulations ran on the real scsim engine. They are
exploratory: the project has no validated model. The sentence and the picture of each answer are our presentation; the
original text of the chat is under "Full answer of the chat" and in Appendix A of the PDF.

## Prepare a live demo

1. In the Simulation Lab, run Kestrel, 16 weeks from week 30, with **one replication** and with the planning agents.
   The chat reads the messages of the agents only from such a run (questions 69 to 77).
2. Ask the decision questions once and approve the simulations. In the demo, the chat uses the finished runs again and
   answers at once.
3. Ask the prepared questions once, and compare the answers with the PDF.

Do not ask these live. The chat gives a wrong or weak answer today:

- Two suppliers disrupted at the same time: it simulates only one of them.
- "How sensitive are we to the size of the disruption?": it answers for the length.
- "How sensitive are we to the start of the disruption?" without start weeks: the answer can be unclear.
- "How many replications do I need?" and "How long should the warm-up be?" after a run without lost sales.

## Make it again

```bash
bash docs/research/aamas-2027-demo/library/make_library.sh
```

| File | What it is |
|---|---|
| `threads.json` | The questions of the chat, and the four demo paths. Change them here. |
| `present.ts` | The sentence and the picture of each answer, and the prepared answers. It stops when a figure no longer fits. |
| `library.ts` | Asks the chat. |
| `runs.py` | Runs the simulations: those that the chat proposes, the check with 30 runs, and the disruptions from week 26 to 41. |
| `stress.py` | Runs the stress test, also for other start weeks. |
| `facts.cjs` | The figures for the slides and for the PDF. No figure is typed by hand. |
| `slides.cjs`, `documentation.cjs` | The PowerPoint and the PDF. |
| `page.html`, `page.py` | The page, and the script that puts the answers into it. |
| `answers.json`, `runs.json`, `stress-test.json`, `library.html` | Generated. Do not edit. |
