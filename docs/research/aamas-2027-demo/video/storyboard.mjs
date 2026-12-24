// The storyboard: one linear story per use case. `voice` is what the presenter says, `cap` what the screen says,
// `seconds` how long the beat lasts (about 2.4 spoken words a second). script.md and the slides are made from it.
const EX = "[data-testid=every-message]";
const ROW = `${EX} [data-testid=agent-row]`;
const lines = (a, b) => [`${ROW} li[data-line="${a}"]`, `${ROW} li[data-line="${b}"]`];
const phase = (p) => `[data-phase=${p}]`;
const TOP = "[data-testid=top-band]", NUMBER = "[data-testid=case-number]";

export const CASES = {
  uc1: { page: "prepare-react", kicker: "Use case 1", title: "Supplier disruption", steps: ["Scenario", "Before", "During", "Result"], beats: [
    { seconds: 7.5, voice: "Use case one: a supplier disruption. The main supplier of our microcontroller is disrupted for 16 weeks.",
      run: async (d) => { await d.secret(true); await d.expect(NUMBER, ["75.8", "100.0"]); await d.mode("Replay of a recorded run"); await d.step(0); await d.cap("The main supplier of a key material is disrupted for 16 weeks."); await d.to(TOP, 70, 10); await d.wait(900); await d.ring("#case-title"); } },
    { seconds: 6.5, voice: "We select the supplier, the duration, and a resilience budget of 5,000 euros.",
      run: async (d) => { await d.cap("Select the supplier, the duration, and the resilience budget."); await d.zoom("[data-block=scenario]", 1.3); for (const k of ["supplier", "weeks", "budget"]) { await d.point(`[data-input=${k}]`, 500); await d.ring(`label:has([data-input=${k}])`); await d.wait(800); } } },
    { seconds: 12, voice: "Before the disruption, the network analyst ranks the nexus materials. Financial control approves spare capacity at the alternative supplier, and extra stock, within the budget.",
      run: async (d) => { await d.hide(phase("prepare")); await d.step(1); await d.cap("Before the disruption: the agents invest the budget in nexus materials."); await d.zoom(null); await d.to(phase("prepare"), 100, 700); await d.zoom(phase("prepare"), 1.5); await d.say(phase("prepare"), 2300); } },
    { seconds: 7, voice: "Now we replay the run, week by week. The disruption starts in week 30.",
      run: async (d) => { await d.step(2); await d.cap("During the disruption: the agents replan every week."); await d.week(27); await d.zoom(null); await d.to(EX, 58, 800); for (let w = 28; w <= 38; w++) { await d.week(w); await d.wait(w === 30 ? 900 : 300); } } },
    { seconds: 16, voice: "In week 39, fulfillment asks two customers to wait for part of their orders. Procurement bids for spare capacity at the alternative supplier. Financial control approves the cost. And production asks for overtime.",
      run: async (d) => {
        await d.week(39); await d.hide(ROW); await d.only(ROW, [1, 2, 3, 4, 12, 13, 14, 15, 16, 18]); await d.cap("Week 39: fulfillment asks customers to move orders."); await d.zoom([`${EX} p`, ROW], 1.3);
        await d.say(ROW, 600, 1, 4); await d.ring(lines(1, 4)); await d.wait(1300);
        await d.cap("Procurement bids for spare capacity of the alternative supplier."); await d.ring(null); await d.say(ROW, 5, 5, 11); await d.say(ROW, 700, 12, 14); await d.ring(lines(12, 14)); await d.wait(1500);
        await d.cap("Financial control approves the cost. Production asks for overtime."); await d.ring(null); await d.say(ROW, 500, 15, 18); await d.ring(lines(15, 18)); } },
    { seconds: 12.5, voice: "The result: the fill rate is 76 percent with traditional planning, and 100 percent with the agents. Net revenue rises by about 120,000 euros.",
      run: async (d) => { await d.step(3); await d.cap("During the disruption, traditional planning loses sales. The agents deliver."); await d.zoom(null); await d.to("[data-testid=deliveries]", 110, 900); await d.zoom("[data-testid=deliveries]", 1.9); await d.wait(2400); await d.secret(false); await d.zoom(null); await d.to(TOP, 70, 900); await d.cap("Fill rate: 75.8% with traditional planning, 100.0% with the agents."); await d.ring(NUMBER); await d.wait(1500); } },
  ] },

  uc2: { page: "sense", kicker: "Use case 2", title: "Disruption signal", steps: ["Signal", "Trace", "Prepare", "Monitor", "Result"], beats: [
    { seconds: 7, voice: "Use case two: a disruption signal. A tier-2 supplier reports a problem. Will it reach us?",
      run: async (d) => { await d.secret(true); await d.expect(NUMBER, ["19,928", "11,749"]); await d.mode("Replay of a recorded run"); await d.step(0); await d.cap("A tier-2 supplier reports a problem. Will it reach us?"); await d.to(TOP, 70, 10); await d.wait(900); await d.ring("#case-title"); } },
    { seconds: 10, voice: "The network analyst traces the signal through the supply chain. It leads to our supplier Kestrel, and to one material: the microcontroller.",
      run: async (d) => { await d.hide(phase("assess")); await d.step(1); await d.cap("The network analyst traces the signal through the supply chain."); await d.ring(null); await d.to(phase("sense"), 160, 800); await d.zoom(phase("sense"), 1.4); for (const n of [0, 1, 2, 3]) { await d.ring(`[data-testid=warning-path] [data-node] >> nth=${n}`); await d.wait(1650); } } },
    { seconds: 13, voice: "The risk sensor tells the planning lead that Kestrel is at risk. The planning lead asks for a plan. Procurement books spare capacity at the alternative supplier, eight weeks before the disruption.",
      run: async (d) => { await d.step(2); await d.cap("Eight weeks before the disruption, the agents book spare capacity."); await d.zoom(null); await d.to(phase("assess"), 100, 700); await d.zoom(phase("assess"), 1.5); await d.say(phase("assess"), 2100); await d.ring(`${phase("assess")} li[data-line="4"]`); } },
    { seconds: 7, voice: "The risk sensor follows the signal every week. In week 30, the disruption starts.",
      run: async (d) => { await d.step(3); await d.cap("The risk sensor follows the signal every week."); await d.week(22); await d.zoom(null); await d.to(EX, 58, 800); for (let w = 23; w <= 30; w++) { await d.week(w); await d.wait(480); } } },
    { seconds: 10, voice: "The supplier now reports when it expects to recover. The risk sensor updates its estimate every week, and the first one is only two weeks off.",
      run: async (d) => { await d.cap("The risk sensor estimates when the supplier recovers."); await d.to("[data-testid=return-chart]", 110, 1100); await d.zoom("[data-testid=return-chart]", 1.9); } },
    { seconds: 13, voice: "With the signal, the agents reduce lost sales from about 20,000 to 12,000 euros. If the signal does not materialize, the advance stock costs money. So the budget is limited.",
      run: async (d) => { await d.step(4); await d.secret(false); await d.zoom(null); await d.to(TOP, 70, 1000); await d.cap("Lost sales of the agents: \u20ac19,928 without the signal, \u20ac11,749 with it."); await d.ring(NUMBER); await d.wait(5000); await d.cap("If the signal does not materialize, the advance stock has a cost."); } },
  ] },

  uc3: { page: "plan", kicker: "Use case 3", title: "Business as usual", steps: ["Scenario", "Live run", "Result", "Agents", "Plan tests"], beats: [
    { seconds: 7, voice: "Use case three: business as usual. No supplier is disrupted, but a key customer orders 80 percent more.",
      run: async (d) => { await d.secret(true); await d.mode("Live run", true); await d.step(0); await d.cap("No supplier is disrupted, but a key customer orders 80% more."); await d.to(TOP, 70, 10); await d.wait(900); await d.ring("#case-title"); } },
    { seconds: 4, voice: "This time, we run it live.",
      run: async (d) => { await d.step(1); await d.cap("We run the simulation live in the browser."); await d.ring(null); await d.to("[data-block=run]", 130, 1000); await d.click("[data-testid=run-live]"); } },
    { free: true, seconds: 7, voice: "The simulation runs both plans 12 times. We speed up the waiting time.",
      run: async (d) => { await d.mode("Live run, waiting time sped up", true); await d.cap("The simulation runs both plans 12 times. The waiting time is sped up."); await d.zoom("[data-block=run]", 1.15); d.speed(Number(process.env.SPEED ?? 10)); await d.page.waitForFunction(() => ["done", "error"].includes(document.querySelector("[data-testid=live-engine]")?.dataset.state), null, { timeout: 170000 }); if (await d.page.locator("[data-testid=live-engine][data-state=error]").count()) throw new Error("the live run failed"); d.speed(1); await d.mode("Live run", true); } },
    { seconds: 11, voice: "Here is the result of this run. Traditional planning reaches a fill rate of about 91 percent. With the agents, it is 100 percent.",
      run: async (d) => { await d.expect("[data-testid=live-result]", ["90.6", "100.0"]); await d.secret(false); await d.step(2); await d.cap("This live run: 90.6% with traditional planning, 100.0% with the agents."); await d.zoom(null); await d.to("[data-testid=live-result]", 120, 800); await d.zoom("[data-testid=live-result]", 1.2); await d.wait(4200); await d.cap("The study in our paper covers a longer period: 92.3% and 100.0%."); } },
    { seconds: 14, voice: "How do the agents reach it? In week 42, fulfillment asks two customers to wait four weeks for part of their orders. Both agree. And production asks for overtime.",
      run: async (d) => { await d.step(3); await d.week(42); await d.hide(ROW); await d.only(ROW, [1, 2, 3, 4, 5, 12]); await d.cap("Week 42: fulfillment asks customers to move orders. They agree."); await d.zoom(null); await d.to(`${EX} p`, 90, 900); await d.zoom([`${EX} p`, ROW], 1.3); await d.say(ROW, 1000, 1, 4); await d.ring(lines(1, 4)); await d.wait(1500); await d.ring(null); await d.cap("Production asks for overtime."); await d.say(ROW, 5, 6, 11); await d.say(ROW, 500, 12, 12); await d.ring(lines(12, 12)); } },
    { seconds: 11, voice: "Before it decides, the planning lead tests three plans in the digital shadow. It changes the plan only when another plan is better.",
      run: async (d) => { await d.step(4); await d.cap("The planning lead tests alternative plans in the digital shadow."); await d.zoom(null); await d.to(phase("test"), 260, 800); await d.zoom(phase("test"), 1.4); await d.ring("[data-testid=plan-test]"); await d.wait(3000); await d.zoom(null); await d.to("[data-testid=test-chart]", 130, 900); await d.cap("It changes the plan only when another plan is better."); await d.zoom("[data-testid=test-chart]", 1.8); } },
  ] },
};
