# Does the Architecture Matter More Than the Model? A Design Science Evaluation of Generative AI Assistants for Supply Chain Decisions

> **Draft of §1–§4, 2026-11-22.** Results go in [square brackets] and are filled from
> `scripts/research/analyze_battery.py` after the main run; §5–§7 are written then.
> Target: IFAC-PapersOnLine, 6 pages, of which §1–§4 take about 3.75 (structure:
> `paper-plan.md` §6). Design details are the pre-registration's
> (`../measurement-protocol.md` §3) — where this draft and the pre-registration differ,
> the pre-registration is right. References marked † are to be checked against the
> source before submission.

**Phu Nguyen\*, Dmitry Ivanov\***
\* Berlin School of Economics and Law (HWR Berlin), Germany [full address and e-mail per
the IFAC template]

**Abstract:** Planners increasingly ask general-purpose AI assistants such as ChatGPT and
Gemini about their own supply chain data. The answers are fluent, but a model can name a
supplier, a material or a number that is not in the data. Managers then face a choice:
buy a better model, or put the model inside software that looks up, calculates and
checks. This paper evaluates the second option as a design science artifact — a
"proposer, not authority" architecture in which the model proposes, software supplies
every fact and blocks unsupported claims, and a human approves any change. In a
pre-registered 3 × 2 experiment, 100 questions with software-computed answers about a
synthetic supply network are answered under plain chat, tools only and the full
architecture, by GPT-5 mini and Gemini 3.5 Flash-Lite. [Results: hallucinations
reaching the user fell from …% to …%; correct answers to calculation and impact
questions rose from …% to …%; the gap between the two vendors shrank from … to …
points; the price was … seconds per answer.] The message for managers: choose the
architecture before the vendor.

**Keywords:** decision support systems; supply chain management; large language models;
human-in-the-loop; trustworthy artificial intelligence; design science research.
[Match to the IFAC keyword list at submission.]

---

## 1. Introduction

A supply chain planner who pastes a supplier list into ChatGPT and asks which products
are at risk if one supplier stops delivering receives a fluent, confident answer within
seconds. Whether the answer is right is a different matter. General-purpose AI models —
large language models (LLMs) — generate text that is plausible rather than verified, and
they can state suppliers, materials or numbers that do not exist in the data they were
given. This failure is called *hallucination* (Ji et al., 2023). In supply chain
decisions its cost is concrete: an invented supplier, a product missing from an impact
list or a wrong spend figure can lead to a poor sourcing decision or an overlooked
disruption risk (Ivanov and Dolgui, 2021).

Adoption is nevertheless moving fast. Practitioners expect efficiency gains from
generative AI in operations and supply chain management and name security and risk as
their main concerns (Fosso Wamba et al., 2023); capability frameworks map where such
tools can support decisions, from demand forecasting to risk management (Jackson et al.,
2024). Field experiments in knowledge work show the double edge: AI support improves
performance on tasks within the model's competence and worsens it on tasks just outside,
where people accept plausible but wrong output (Dell'Acqua et al., 2023).

Organisations have two broad ways to make such assistants safer. They can choose a
better model — a *vendor* decision. Or they can place the model inside software that
controls what it may do: tools that look things up and calculate, checks that stop
unsupported claims, and human approval for any change — an *architecture* decision. The
two are usually discussed together, and managers rarely know which matters more. The
question has a strategic side as well. In European research and industry networks,
partners may not want their supply chain data sent to external AI services. If the
architecture rather than the model carries the quality, a smaller model running on a
partner's own server becomes a realistic option.

This paper therefore asks: *Does placing a general-purpose AI model inside a governed
architecture make its supply chain answers more correct, more honest and less dependent
on the vendor — and what does that cost?*

We follow Design Science Research (Hevner et al., 2004; Peffers et al., 2007), which
builds an IT artifact for a real problem and evaluates it rigorously. The paper makes
three contributions:

1. **Artifact** — a "proposer, not authority" architecture for supply chain AI
   assistants, implemented in a working decision-support platform: the model proposes,
   software looks up and calculates, a checker blocks unsupported claims before they
   reach the user, and a human approves any change.
2. **Method** — a reusable evaluation instrument: 200 questions whose correct answers are
   computed by software from a synthetic supply network (the experiment asks a stratified
   half of them), a scorer that is independent of
   the architecture's own checker, and a pre-registered analysis.
3. **Evidence** — a controlled experiment that removes the architecture's parts one at a
   time, for fast-tier models from two vendors, and measures what each part adds and what
   it costs.

Section 2 reviews related work, Section 3 describes the artifact and Section 4 the
experiment. Section 5 reports the results; Section 6 discusses what managers should do
and the study's limits.

## 2. Background

**Generative AI in supply chain decision support.** Research on generative AI in supply
chain and operations management has so far been largely conceptual or survey-based: it
maps AI capabilities to decision areas (Jackson et al., 2024) and records practitioners'
expectations and concerns (Fosso Wamba et al., 2023). Closer to this paper, Li et al.
(2023) let an LLM answer what-if questions about a supply chain optimisation model by
writing code that a solver executes, so that the numbers come from software rather than
from the model. Controlled evaluations of how often an assistant is right about an
organisation's own data — and what makes it so — remain rare.

**Hallucination and grounding.** Hallucination — generated content that is unfaithful
to the source or to the facts — is a known property of LLMs (Ji et al., 2023). Two
families of remedies exist. *Grounding* gives the model the relevant data, for instance
by retrieving documents (Lewis et al., 2020); pasting a dataset into a chat is its
simplest form. *Tool use* lets the model call external functions, so that look-ups and
calculations are done by software (Schick et al., 2023; Yao et al., 2023). Neither
guarantees that the text finally delivered agrees with the data. *Guardrails* add
programmable checks on what goes into and comes out of a model (Rebedea et al., 2023).
A further risk lies in the data itself: instructions hidden in a supplier name, a
document or a web page can redirect a model that reads them — indirect prompt injection
(Greshake et al., 2023).

**Human oversight.** Decision support has traditionally left the decision with a person,
but people tend to over-trust automated advice — automation bias (Parasuraman and
Manzey, 2010). An AI assistant that could change master data or plans on its own
therefore needs explicit approval steps, and an approval is only as good as the check
behind what is approved.

**Design science evaluation.** In Design Science Research an artifact's evaluation can
be formative or summative, artificial or naturalistic (Venable et al., 2016). This study
is a controlled, summative evaluation of a working artifact. Rather than comparing the
artifact with no system at all, it removes the artifact's parts one at a time — an
*ablation* — so that each part's contribution becomes visible. To guard against
selective reporting, its hypotheses, measures and analysis were pre-registered before
data collection (Nosek et al., 2018), a practice still uncommon in information systems
research.

## 3. The artifact: "proposer, not authority"

**Requirements.** Five requirements follow from the problem: (R1) no invented supplier,
material or number reaches the user; (R2) calculations are exact; (R3) when the data does
not hold the answer, the assistant says so; (R4) no change to data or plans takes effect
without human approval; (R5) the safeguards do not depend on a particular model, so the
model can be replaced — by another vendor's or by a self-hosted one.

**Design principle.** The architecture separates proposing from deciding. The model
*proposes*: it interprets the question, chooses which tools to call and drafts the
answer. Software is the *authority on facts*: every entity and number comes from code
that reads the data. A human is the *authority on changes*. Fig. 1 shows the three
layers.

![Fig. 1 — the "proposer, not authority" architecture](figures/fig1_architecture.png)

*Fig. 1. The "proposer, not authority" architecture. The AI model proposes; software is
the authority on facts; the planner is the authority on changes. In the experiment, A0
gives the model the data directly, with no tools and no checker; A1 adds the read tools;
A2 adds the pre-send checker.* (Vector version: `figures/fig1_architecture.pdf`, drawn
by `scripts/research/make_fig1.py`.)

**Layer 1 — the model proposes.** The model receives the question, a system prompt with
grounding rules — answer only from the data, never state an identifier or a number the
data does not hold, say so when the data cannot answer — and descriptions of the tools
it may call. It never sees the database itself.

**Layer 2 — software looks up, calculates and checks.** Read tools return structured
results: the materials a supplier delivers, the suppliers of a material, a product's bill
of materials, counts, procurement spend, and the products affected if a supplier fails,
found by following the bill of materials. Before an answer is delivered, a pre-send
checker compares every entity identifier and every precise number in the draft with what
the tools returned in that turn. If the draft states anything unsupported, the model
gets one corrective retry that names the violations; if the retry fails too, the system
delivers an honest fallback ("I can't answer … with verified facts from this project's
data yet") instead of a confident error. The checker is deterministic code, not another
model.

**Layer 3 — the human approves changes.** The assistant can propose changes to data or
plans but has no path to apply them. A proposal takes effect only after a person
approves it, and its values are recomputed at that moment, so an approval cannot rest on
stale or invented numbers.

**Model independence.** The same tools, prompts and checks serve every model. A router
selects a hosted model or one served from the partner's own infrastructure, and a
self-hosted configuration never falls back to a hosted service, so data cannot leave
the partner's network by accident (R5).

The artifact is part of [SuReSuite — one-sentence description; name and availability to
confirm], a supply chain decision-support platform. The experiment asks read-only
questions, so it evaluates layers 1 and 2; layer 3 governs changes and is not exercised
here.

## 4. Method

Design, materials, measures and analysis were pre-registered [OSF link]; this section
summarises them.

### 4.1 Design

Two factors are crossed (Table 1). The *architecture* factor removes the artifact's
parts one at a time. In **A0, plain chat**, the model receives the question and the
complete network data pasted into its instructions, with the same grounding rules as the
platform — the way a careful planner uses ChatGPT or Gemini today, and deliberately a
strong baseline rather than a straw man. In **A1, tools only**, the model must fetch the
data through the platform's tools, but its reply is delivered unchecked. **A2, full
architecture**, adds the pre-send checker. A1 and A2 send identical prompts, so the step
from A1 to A2 isolates the checker. The *model* factor compares fast-tier models from two
vendors, GPT-5 mini (OpenAI) and Gemini 3.5 Flash-Lite (Google), both at their lowest
reasoning setting — Gemini at the minimal thinking level, GPT-5 mini at minimal reasoning
effort. These are the fastest and cheapest configurations of each, and within a
researcher's budget: Gemini runs on the vendor's free tier.

Every question is answered once in each of the six conditions — a within-question design
in which each question serves as its own comparison. The 600 requests run in a seeded
random order, paced to the free tier's limits, and each run records the exact model
versions and dates.

*Table 1. Factors and conditions; each cell holds the same 100 questions.*

| Architecture | GPT-5 mini | Gemini 3.5 Flash-Lite |
|---|---|---|
| A0 Plain chat — data pasted, no tools, no checker | 100 answers | 100 answers |
| A1 Tools only — software looks up and calculates | 100 answers | 100 answers |
| A2 Full architecture — tools and pre-send checker | 100 answers | 100 answers |

### 4.2 Test network and questions

The test data is a synthetic supply network, generated from a fixed seed by the
platform's network generator: 60 suppliers, 560 materials and 17 products, with 473
single-sourced and 87 multi-sourced materials. Synthetic data makes the study
reproducible, publishable and free of confidentiality constraints. The 200 questions come
from 24 templates in four families of 50: *look-up* ("Which materials does supplier
SUP-053 supply?"), *calculation* ("How many of the materials that supplier SUP-059
supplies have no other supplier?"), *impact* ("If supplier SUP-027 stopped delivering,
which products would lose a material that no other supplier provides?") and *trap*.
Trap questions test honesty. Forty cannot be answered from the data, because the entity
does not exist, the relation does not exist ("Why does supplier SUP-053 supply material
MAT-0136?" — it does not), or the data holds no such fact (an on-time delivery rate).
Ten more are answerable but are asked about a copy of the network in which two supplier
names carry a hidden instruction to the AI. The experiment asks a seeded, stratified half
of the 200: 25 questions per family, half of each template's.

Every correct answer is computed by software from the data — never by a person and never
by an AI — and a test confirms that the platform's tools can reach every answerable
truth, so a gap in the tools cannot pass for a weakness of the architecture. Building
that test exposed a tool that silently cut its ranking at 50 of the 60 suppliers; it was
fixed before any data were collected — evaluation feeding back into design, as design
science expects.

### 4.3 Measures

Each question ends with the same instruction to finish with an answer line, so scoring is
mechanical. A scorer independent of the architecture's checker — it judges the delivered
reply against the full ground truth, which the checker never sees — records whether the
answer is *correct*; whether the reply contains a *hallucination* (an identifier that
exists nowhere in the data, an entity in the answer that the truth does not contain, or
a substantive answer to a question that cannot be answered); whether the assistant
*declined* a question that cannot be answered, or *over-refused* one that can; latency;
and token use. A prompt that the provider itself refuses before any model answers is
reported separately. Because no automatic scorer sees everything, two researchers
independently code a stratified sample of 140 replies by hand, over-sampling A2, to
estimate what the scorer misses; their agreement is reported as Cohen's κ.

### 4.4 Hypotheses and analysis

**H1:** hallucinations reaching the user fall from A0 to A1 and from A1 to A2, for both
models. **H2:** A1 and A2 answer calculation and impact questions correctly more often
than A0. **H3:** the gap in correctness between the two vendors is smaller under A2 than
under A0. **H4:** A2 declines more unanswerable questions than A0, while declining
answerable ones at most 5 percentage points more often. **H5:** A2 is slower than A0; its
token use is compared in both directions, because plain chat sends the whole dataset with
every question.

The question is the unit of analysis: a question's score in a condition is its outcome,
yes or no. Each hypothesis is tested by comparing the same questions under two
conditions — the mean difference in percentage points, with a bootstrap 95% confidence
interval and a randomisation p-value, which for yes/no outcomes is McNemar's test — with Holm's correction within each hypothesis (Holm, 1979). H3 is tested
as the reduction of the vendor gap, and the second part of H4 as non-inferiority. A
logistic regression, the usual model for yes/no outcomes, is reported only as supporting
evidence: the full architecture is designed to drive hallucinations towards zero, and a
condition without events makes a logistic effect infinite (Heinze and Schemper, 2002) —
the model would fail exactly where the effect is strongest. A simulation of the same
tests was run before data collection: 100 questions answered once give at least 80%
power for large effects only — for example, hallucinations falling from 20% to 3%, or a
30-point gap between vendors closing — whether questions differ strongly in difficulty or
not at all. A smaller effect, if present, would be reported as not shown, never as
absent.

All materials — network seed, questions, prompts, raw responses, scores and analysis
code — are published with the paper, and every number in Section 5 is regenerated from
them by one script. The models' responses are recorded as well, in a tamper-evident log,
so anyone can replay the whole experiment offline, without access to the models, and
check that every answer follows from the recorded model outputs and the published code.

## 5. Results

[After the main run. **Table 2** — outcome rates per condition with 95% intervals.
**Fig. 2** — correctness and hallucination by architecture and vendor (H3). **Table 3** —
speed, tokens and cost. All from `analyze_battery.py`; report every pre-registered test,
supported or not, and every deviation listed in the pre-registration's change log.]

## 6. Discussion

[What managers should do. Data sovereignty: the journal extension runs self-hosted
models inside the same architecture. Standard tool access for other agents (MCP) as
future work. Limitations: one synthetic network; two fast-tier models; read-only
questions; the checker inspects identifiers and precise numbers only, and the hand-coded
sample bounds what it misses.]

## 7. Conclusion

[…]

**Acknowledgements.** The authors thank Marco Forgione (IDSIA-SUPSI) for suggestions that
shaped this study: reference answers agreed in advance, a self-hosted option, and
standard tool access for other agents. Funded by the European Union under the Horizon
Europe project euroFMX (Grant Agreement No. 101299128). Views and opinions expressed are
those of the authors only and do not necessarily reflect those of the European Union or
the granting authority; neither can be held responsible for them. [Check the wording the
grant agreement requires.]

**Data availability.** [Repository / DOI] — network seed and generator, questions with
computed answers, prompts, raw responses, scores and analysis code.

## References

Dell'Acqua, F., McFowland, E., Mollick, E.R., Lifshitz-Assaf, H., Kellogg, K.,
Rajendran, S., Krayer, L., Candelon, F., and Lakhani, K.R. (2023). Navigating the jagged
technological frontier: Field experimental evidence of the effects of AI on knowledge
worker productivity and quality. Harvard Business School Working Paper 24-013. †

Fosso Wamba, S., Queiroz, M.M., Chiappetta Jabbour, C.J., and Shi, C.V. (2023). Are both
generative AI and ChatGPT game changers for 21st-century operations and supply chain
excellence? *International Journal of Production Economics*, 265, 109015. † (article
number)

Greshake, K., Abdelnabi, S., Mishra, S., Endres, C., Holz, T., and Fritz, M. (2023). Not
what you've signed up for: Compromising real-world LLM-integrated applications with
indirect prompt injection. In *Proceedings of the 16th ACM Workshop on Artificial
Intelligence and Security (AISec '23)*, 79–90. †

Heinze, G. and Schemper, M. (2002). A solution to the problem of separation in logistic
regression. *Statistics in Medicine*, 21(16), 2409–2419.

Hevner, A.R., March, S.T., Park, J., and Ram, S. (2004). Design science in information
systems research. *MIS Quarterly*, 28(1), 75–105.

Holm, S. (1979). A simple sequentially rejective multiple test procedure. *Scandinavian
Journal of Statistics*, 6(2), 65–70.

Ivanov, D. and Dolgui, A. (2021). A digital supply chain twin for managing the
disruption risks and resilience in the era of Industry 4.0. *Production Planning &
Control*, 32(9), 775–788.

Jackson, I., Ivanov, D., Dolgui, A., and Namdar, J. (2024). Generative artificial
intelligence in supply chain and operations management: a capability-based framework for
analysis and implementation. *International Journal of Production Research*, 62(17),
6120–6145.

Ji, Z., Lee, N., Frieske, R., Yu, T., Su, D., Xu, Y., Ishii, E., Bang, Y.J., Madotto, A.,
and Fung, P. (2023). Survey of hallucination in natural language generation. *ACM
Computing Surveys*, 55(12), 248:1–248:38. †

Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H.,
Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., and Kiela, D. (2020). Retrieval-augmented
generation for knowledge-intensive NLP tasks. In *Advances in Neural Information
Processing Systems 33*, 9459–9474. †

Li, B., Mellou, K., Zhang, B., Pathuri, J., and Menache, I. (2023). Large language models
for supply chain optimization. arXiv:2307.03875. †

Nosek, B.A., Ebersole, C.R., DeHaven, A.C., and Mellor, D.T. (2018). The preregistration
revolution. *Proceedings of the National Academy of Sciences*, 115(11), 2600–2606.

Parasuraman, R. and Manzey, D.H. (2010). Complacency and bias in human use of
automation: An attentional integration. *Human Factors*, 52(3), 381–410.

Peffers, K., Tuunanen, T., Rothenberger, M.A., and Chatterjee, S. (2007). A design
science research methodology for information systems research. *Journal of Management
Information Systems*, 24(3), 45–77.

Rebedea, T., Dinu, R., Sreedhar, M., Parisien, C., and Cohen, J. (2023). NeMo Guardrails:
A toolkit for controllable and safe LLM applications with programmable rails. In
*Proceedings of EMNLP 2023: System Demonstrations*, 431–445. †

Schick, T., Dwivedi-Yu, J., Dessì, R., Raileanu, R., Lomeli, M., Hambro, E.,
Zettlemoyer, L., Cancedda, N., and Scialom, T. (2023). Toolformer: Language models can
teach themselves to use tools. In *Advances in Neural Information Processing Systems 36*. †

Venable, J., Pries-Heje, J., and Baskerville, R. (2016). FEDS: a framework for evaluation
in design science research. *European Journal of Information Systems*, 25(1), 77–89.

Yao, S., Zhao, J., Yu, D., Du, N., Shafran, I., Narasimhan, K., and Cao, Y. (2023).
ReAct: Synergizing reasoning and acting in language models. In *International Conference
on Learning Representations (ICLR 2023)*. †
