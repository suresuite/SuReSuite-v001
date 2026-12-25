// Section 14 — Python library & notebooks.
//
// The code on this page was run exactly as printed, in a new Python 3.12 environment with
// the package from this site and a key that has the four rights named here, on the
// tutorial's project. The results are the ones it printed. All six notebooks were
// downloaded from the Developer API page and run with and without a key.
// `apiText.test.ts` checks that every function named here exists in the package.

import { useEffect, useState } from "react";
import {
  AppLink,
  Bullets,
  Callout,
  Code,
  Defs,
  Details,
  DocLink,
  DocPageTitle,
  DocTable,
  P,
  QA,
  RelatedCards,
  Section,
  Steps,
  Term,
} from "@/components/docs/prose";
import { LIBRARY_WHEEL, PYTHON_FUNCTIONS } from "@/components/docs/apiText";
import { API_LIMITS } from "@/components/docs/generated/policy.generated";

const TEST_KEY = API_LIMITS.envs.find((e) => e.env === "test")!;

const FIRST_RUN = `import suresuite as ss

api = ss.connect()
project = ss.pick_project(api, "your project id")
pid = project["id"]

data = ss.dataset(api, pid)
version = next(v for v in api.policy_versions(pid) if v["label"] == "Validate ×3")
policy = ss.policy(api, pid, version["id"])
scenario = next(s for s in api.scenarios(pid) if s["name"] == "Board disruption")

settings = dict(warmup_mode="manual", project_model=project["supply_chain_model"])
normal = ss.simulate(data, policy, scenario, disruptions=[], **settings)
cut = ss.simulate(data, policy, scenario, **settings)
ss.assert_disruption_applied(cut["replications"])

print(ss.kpi_table(cut["run"], ["fill_rate", "lost_sales_value", "ttr_weeks"]))
print(ss.paired_compare(normal["replications"], cut["replications"],
                        ["fill_rate", "lost_sales_value"],
                        labels=("normal", "cut")).to_string())`;

const SWEEP = `import copy

def typed(snapshot, row, family, name, value):
    """A copy of the policies, with one value typed into one row."""
    changed = copy.deepcopy(snapshot)
    changed["overrides"].append({"scope": "node", "target_key": row,
                                 "family": family, "patch": {name: value}})
    return changed

row = "S-BOARD::M-BOARD"   # supplier::material
for days in (0, 7, 14, 21, 28):
    changed = typed(policy.snapshot, row, "inventory", "safety_stock_days", days)
    kpis = ss.simulate(data, changed, scenario, **settings)["run"]["aggregate_kpis"]
    print(days, kpis["fill_rate"], kpis["cost_of_resilience"])`;

const GRID = `for weeks in (1, 2, 4):
    for days in (0, 14, 28):
        changed = typed(policy.snapshot, row, "sourcing", "lead_time_weeks", weeks)
        changed = typed(changed, row, "inventory", "safety_stock_days", days)
        kpis = ss.simulate(data, changed, scenario, **settings)["run"]["aggregate_kpis"]
        print(weeks, days, kpis["lost_sales_value"], kpis["ttr_weeks"])`;

const MORE_CAPACITY = `suppliers = data.tables["suppliers"].copy()
suppliers.loc[suppliers["supplier_id"] == "S-BOARD", "capacity_per_week"] = 300
bigger = ss.with_tables(data, suppliers=suppliers)
result = ss.simulate(bigger, policy, scenario, **settings)
print(ss.kpi_table(result["run"], ["fill_rate", "lost_sales_value"]))`;

const WEEKLY_STOCK = `from sim_worker.local import run_from_snapshots

def weekly_stock(events):
    """The stock of every material at the end of each week, for one repeat."""
    one = {**scenario, "replications": 1, "inspection": True,
           "warmup_mode": "manual", "disruption_schedule": events}
    out = run_from_snapshots(data.snapshot, policy.snapshot, one,
                             project_model=project["supply_chain_model"])
    return {row["item_id"]: row["series"]["on_hand"]
            for row in out["item_series"] if row["kind"] == "material"}

fails = ss.outage("S-BOARD", start_day=112, duration_days=28, magnitude_pct=80)
normal, cut = weekly_stock([]), weekly_stock([fails])
for week in range(16, 22):
    print(week, normal["M-BOARD"][week], cut["M-BOARD"][week])`;

const ON_PLATFORM = `run = api.run_and_wait(pid, scenario["id"], version["id"], acknowledge_warnings=True)
weeks = api.series(run["id"])
ss.export_run_workbook(api, run, scenario, "run.xlsx")`;

export default function PythonLibrary() {
  // The address of this site, filled in once the page is open; the stored text has a placeholder.
  const [origin, setOrigin] = useState("https://…");
  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <>
      <DocPageTitle slug="python-library" />

      <P>
        With Python you can read your project's data, run the platform's simulation engine on your own computer, and start
        runs on the platform. Six notebooks are ready to use. For your own programs there is the library{" "}
        <Term>suresuite</Term>.
      </P>
      <P>
        You need a <DocLink to="getting-an-api-key">key</DocLink>. To read data and simulate on your computer,{" "}
        <Term>read:data</Term>, <Term>read:policies</Term> and <Term>read:runs</Term> are enough, and every account can
        create such a key.
      </P>

      <Section id="notebooks" title="Use a ready-made notebook">
        <Steps
          steps={[
            {
              title: "Choose your project",
              where: "Developer API › Notebook",
              body: (
                <>
                  Open <AppLink to="/developer">Developer API</AppLink> › <strong>Notebook</strong> and choose your project
                  under <strong>Project</strong>. The downloaded notebook then knows its id.
                </>
              ),
            },
            {
              title: "Open or download it",
              where: "Developer API › Notebook",
              body: (
                <>
                  <strong>Open in Colab</strong> opens Google Colab and downloads the file. In Colab, choose{" "}
                  <strong>File › Upload notebook</strong> and select it. <strong>Download (.ipynb)</strong> is for Jupyter
                  on your own computer.
                </>
              ),
            },
            {
              title: "Give it your key",
              body: (
                <>
                  In Colab: open the panel with the key symbol on the left, add a secret named{" "}
                  <Term>SURESUITE_API_KEY</Term>, and allow this notebook to use it. In Jupyter: set the variable{" "}
                  <Term>SURESUITE_API_KEY</Term> before you start it. Never type the key into a cell.
                </>
              ),
            },
            {
              title: "Name one of your suppliers",
              where: "the cell CONFIG",
              body: (
                <>
                  Write its id behind <Term>SUPPLIER_ID</Term>, for example <Term>"S-BOARD"</Term>. Without it, the
                  notebooks 01 to 04 leave out the parts in which a supplier fails.
                </>
              ),
            },
            {
              title: "Run the cells from top to bottom",
              body: (
                <>
                  If the check of your data has warnings, the notebook shows them and stops. Read them. If you accept them,
                  write <Term>ACKNOWLEDGE_WARNINGS = True</Term> in the cell CONFIG, run that cell, and then run the one
                  that stopped.
                </>
              ),
            },
          ]}
        />
        <Defs
          items={[
            { term: "00 · Quickstart", def: "Starts one run on the platform and reads its results." },
            {
              term: "01 · Policy experiment",
              def: "Changes the safety stock, runs both versions and compares them. It changes the project's settings while it runs and sets them back at the end, so use a project in which nobody else is working. Also needs write:policies.",
            },
            {
              term: "02 · Disruption and resilience",
              def: "Tests a plant stop, supplier outages and a capacity cut against normal times. It creates scenarios in your project.",
            },
            {
              term: "03 · Simulate on your own machine",
              def: "Calculates a run on your computer, compares it with the platform, then tries several amounts of safety stock and a second supplier.",
            },
            {
              term: "04 · Component inventory",
              def: "Follows the stock of single materials week by week, with and without a disruption. Reading rights are enough.",
            },
            {
              term: "05 · Available to promise",
              def: "Checks whether the suppliers can deliver more of a material by a certain week. Reading rights are enough.",
            },
          ]}
        />
        <P>
          The notebooks 00 to 03 also need <Term>write:runs</Term>. Without a key they show recorded results of a small
          example, so you can look at them first. For this, download the notebook <strong>without</strong> choosing a
          project. The notebooks 04 and 05 do not work without a key.
        </P>
      </Section>

      <Section id="install" title="Install the library">
        <P>You need Python 3.11 or newer. In a terminal:</P>
        <Code>{`pip install "suresuite[plots,excel] @ ${origin}/python/${LIBRARY_WHEEL}"
export SURESUITE_API_KEY="sk_test_…"`}</Code>
        <P>
          Then load the simulation engine, once for each Python installation. The library checks that the files arrived
          unchanged.
        </P>
        <Code>{`import suresuite as ss

api = ss.connect()
ss.install_engine(api)`}</Code>
        <Details title="If your application runs under another address">
          <p>
            Compare the <strong>Base URL</strong> under Developer API › Quickstart with{" "}
            <Term>ss.DEFAULT_BASE_URL</Term>. If they differ, set the variable <Term>SURESUITE_BASE_URL</Term> to the Base
            URL.
          </p>
        </Details>
      </Section>

      <Section id="first-run" title="Simulate the tutorial on your computer">
        <P>
          This example takes the data, the policies and the scenario of{" "}
          <DocLink to="your-first-project">Your first project</DocLink> and calculates two runs: one in normal times, and
          one in which S-BOARD loses 80% of its capacity for four weeks.
        </P>
        <Code>{FIRST_RUN}</Code>
        <P>
          You see the numbers of the tutorial. The fill rate is 95.96%, lost sales are €12,600, and recovery takes 5.0
          weeks. The comparison shows the fill rate falling from 100.00% to 95.96% and says “cut worse”. It follows the
          rules of <DocLink to="experiments-and-comparison#reading-the-table">Compare</DocLink>.
        </P>
        <P>
          Nothing of this reaches the platform. These runs use none of your organization's computing time, and your
          colleagues do not see them.
        </P>
      </Section>

      <Section id="what-if" title="Try many combinations">
        <P>
          For many combinations use your own computer, not the platform. The platform{" "}
          <DocLink to="rate-limits-and-idempotency#limits">limits the number of runs</DocLink> and needs a saved policy
          version for each combination. On your computer neither is the case, and your project stays as it is.
        </P>
        <P>
          This loop answers a question from the tutorial: how much extra stock of boards is enough for this event?
        </P>
        <Code>{SWEEP}</Code>
        <DocTable
          caption="The five runs. All other settings are the same."
          head={["Safety stock", "Fill rate", "Cost of resilience"]}
          rows={[
            ["0 days", "95.96%", "12,600"],
            ["7 days", "96.54%", "11,200"],
            ["14 days", "99.42%", "2,600"],
            [<strong>21 days</strong>, <strong>100%</strong>, <strong>1,200</strong>],
            ["28 days", "100%", "1,600"],
          ]}
        />
        <P>
          21 days are the cheapest of the five: every order arrives, and the stock costs less than with 28 days. The{" "}
          <DocLink to="glossary#cost-of-resilience">cost of resilience</DocLink> adds up lost sales and what the protection
          costs.
        </P>
        <P>
          <Term>typed</Term> does what you do on the Policies page: it writes one value into one cell of a row. If the row
          has a value already, the new one counts. The names of all cells are in the last box of{" "}
          <DocLink to="supplier-stage#stored-names">Supplier stage</DocLink>: in{" "}
          <Term>inventory.safety_stock_days</Term> the first part is the <Term>family</Term>, the second the name.{" "}
          <DocLink to="endpoints-and-schemas#policies">How policies are stored</DocLink> has the rest. To change two things,
          put one loop into the other. This one also tries a longer lead time:
        </P>
        <Code>{GRID}</Code>
        <P>
          The lost sales do not depend on the lead time here, because the plant orders earlier when a delivery takes longer.
          But with 4 weeks instead of 1, and without extra stock, recovery takes 8 weeks instead of 5.
        </P>
        <Callout tone="warning" title="Change the row, not the default">
          <p>
            A value typed into a row counts before the default of the whole project (<Term>defaults</Term>). In the
            tutorial you typed the safety stock into the rows. If you change only the default, all five results are the
            same.
          </p>
        </Callout>
        <P>
          Your computer does not notice when you calculate the same thing twice. Data, policies, scenario, seed and engine
          decide the result completely, so keep these five with every number, and calculate only what is new.
        </P>
        <P>
          You can change the data in the same way. Here S-BOARD gets twice the capacity, 300 a week. The fill rate becomes
          97.69%, and lost sales fall to €7,200.
        </P>
        <Code>{MORE_CAPACITY}</Code>
      </Section>

      <Section id="weekly-stock" title="Weekly stock of one material">
        <P>
          The weekly values that the platform sends are totals over all materials. For a single material, let the engine on
          your computer record every item. It does that for one repeat at a time. Continue the program from{" "}
          <a href="#first-run" className="docs-link">Simulate the tutorial on your computer</a>:
        </P>
        <Code>{WEEKLY_STOCK}</Code>
        <DocTable
          caption="What it prints: the stock of boards at the end of the week."
          head={["Run week", "Normal", "S-BOARD fails"]}
          rows={[
            ["16", "100", "100"],
            ["17", "150", "30"],
            ["18", "200", "30"],
            ["19", "100", "30"],
            ["20", "150", "150"],
            ["21", "200", "110"],
          ]}
        />
        <P>
          For your own case, change the codes, the days and the weeks. Day 112 is the first day of run week 16, because
          16 × 7 = 112. Besides <Term>on_hand</Term>, each material has <Term>orders</Term> and <Term>in_transit</Term>.
          Rows whose <Term>kind</Term> is <Term>product</Term> hold the finished goods.{" "}
          <DocLink to="per-item-time-series#the-measures">Every line explained</DocLink>
        </P>
      </Section>

      <Section id="same-numbers" title="When your numbers differ from the application">
        <P>With the same inputs, your computer gives the same numbers as the platform. If they differ, look here:</P>
        <Defs
          items={[
            {
              term: "Warm-up",
              def: (
                <>
                  A scenario made from a Validated Model has a fixed <DocLink to="glossary#warm-up">warm-up</DocLink>, but
                  the API does not tell the library so. Write <Term>warmup_mode="manual"</Term>, as above. Without it, the
                  average stock in this example is 451.7 instead of 454.6 units.
                </>
              ),
            },
            {
              term: "Policies",
              def: (
                <>
                  <Term>ss.policy(api, pid)</Term> takes the newest version. After the tutorial, that is not the version of
                  the scenario, so the example picks it by name.
                </>
              ),
            },
            {
              term: "Data",
              def: (
                <>
                  <Term>ss.dataset(api, pid)</Term> takes the newest version. The run may have used an older one:{" "}
                  <Term>run["dataset_version_id"]</Term> says which.
                </>
              ),
            },
            {
              term: "Engine",
              def: (
                <>
                  Compare <Term>run["code_version"]</Term> of both runs. With{" "}
                  <Term>ss.install_engine(api, version=run["code_version"])</Term> you get the engine of an older run.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="on-the-platform" title="Start a run on the platform">
        <P>
          If your colleagues should see the run, start it on the platform. This needs <Term>write:runs</Term>. The second
          line reads the values of every week, and the third writes the results to an Excel file.
        </P>
        <Code>{ON_PLATFORM}</Code>
        <P>
          If the same run exists already, you receive that one. <Term>acknowledge_warnings=True</Term> accepts the warnings
          about your data. Leave it out the first time: then the library prints them and stops.
        </P>
        <P>
          Reading and <Term>ss.simulate</Term> change nothing in your project. The functions that do are in the last group
          of the list below.
        </P>
      </Section>

      <Section id="functions" title="All functions">
        <P>
          <Term>help(ss.simulate)</Term> shows the arguments of a function and what it returns.
        </P>
        {PYTHON_FUNCTIONS.map((g) => (
          <div key={g.title} className="space-y-2">
            <h3 className="text-[14px] font-semibold text-foreground">{g.title}</h3>
            <Defs items={Object.entries(g.items).map(([name, text]) => ({ term: <Term>{name}</Term>, def: text }))} />
          </div>
        ))}
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "“no API key: pass api_key=…, set SURESUITE_API_KEY, …”",
              a: "Python does not see the key. Set the variable in the same terminal in which you start Python or Jupyter.",
            },
            {
              q: "“the simulation engine is not installed here — run suresuite.install_engine(api) …”",
              a: (
                <>
                  Run <Term>ss.install_engine(api)</Term> once in this environment.
                </>
              ),
            },
            {
              q: "“no disruption reached the engine: every event was skipped. …”",
              a: (
                <>
                  The run is a normal one, without the event. Usually the target is misspelt. It must be a{" "}
                  <Term>supplier_id</Term> of your project or <Term>plant</Term>. <Term>supplier:S-BOARD</Term>, as the
                  Simulation Lab stores it, is accepted as well. <Term>cut["run"]["mapping_warnings"]</Term>{" "}
                  names the reason, for example “no supplier or plant named 'S-BORD' in this project's data — event
                  skipped”.
                </>
              ),
            },
            {
              q: "“[422 validation_failed] run rejected by the required-data manifest”",
              a: (
                <>
                  The platform found something in your data, and the library has printed it above. If you accept it, add{" "}
                  <Term>acknowledge_warnings=True</Term>.
                </>
              ),
            },
            {
              q: "A setting has no effect",
              a: (
                <>
                  <Term>ss.simulate</Term> ignores names it does not know, so <Term>replicatons=30</Term> changes nothing
                  and gives no message. Check the spelling. The names are <Term>horizon_days</Term>,{" "}
                  <Term>replications</Term>, <Term>seed</Term>, <Term>crn</Term>, <Term>warmup_mode</Term>,{" "}
                  <Term>warmup_days</Term>, <Term>disruptions</Term> and <Term>recovery_overrides</Term>.
                </>
              ),
            },
            {
              q: "“rate-limited — waiting 5s”",
              a: `Nothing is wrong. A test key may send ${TEST_KEY.rpm} requests a minute, and the library waits by itself.`,
            },
            {
              q: "A notebook says “Stopped: PROJECT_ID … is not a project this key can see”",
              a: (
                <>
                  Either the key may not use this project, or the notebook runs without a key. To look at it without a key,
                  write <Term>PROJECT_ID = ""</Term> in the cell CONFIG.
                </>
              ),
            },
            {
              q: "Notebook 03 says “identical on every KPI: False”",
              a: (
                <>
                  Read the two lines below the message. If the warm-up ends in different weeks, the scenario was made from
                  a Validated Model, and the notebook does not know its fixed warm-up. Add{" "}
                  <Term>warmup_mode="manual"</Term> to <Term>simulate(…)</Term> in step 3 and run the cell again. See{" "}
                  <a href="#same-numbers" className="docs-link">When your numbers differ</a>.
                </>
              ),
            },
          ]}
        />
        <Bullets items={[<>All messages of the API: <DocLink to="endpoints-and-schemas#errors">Endpoints &amp; schemas</DocLink>.</>]} />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["reproducibility-record", "endpoints-and-schemas"]} />
      </Section>
    </>
  );
}
