/* Projects page: the story of each project. The visitor works the controls, the dots show the result. */
(() => {
  "use strict";
  const { $, $$, pick } = Site, isOn = (id) => $("#" + id).classList.contains("on"), again = {};
  document.addEventListener("scene", (e) => { if (again[e.detail.id]) again[e.detail.id](); });

  const FORM = { "yvi-mcp": ["hub", "YVI-MCP"], traffic: ["freeway", "traffic"], banking: ["vault", "banking"] };
  pick($("#pick"), "proj", (k) => { const go = $("#pick-go"); go.href = "#" + k; $("span", go).textContent = `Play the ${FORM[k][1]} story`; $("#pick").dataset.form = FORM[k][0]; Cloud.refresh(); }, 0);

  /* ---------- YVI-MCP ---------- */
  {
    // which of the 13 tools around the play button answers, and what it does
    const TOOL = {
      find_similar_videos: [3, "Finds videos similar to one video, each with its reasons."],
      recommend_videos: [5, "Recommendations from your likes, subscriptions and playlists."],
      analyse_engagement: [8, "Your top channels, categories, trends and video lengths."],
      plan_playlist: [11, "A playlist plan from a plain-language request, previewed, with nothing created."],
    };
    let tool = "find_similar_videos"; const FIRST = 6800, EACH = 500; // dots before the tools, and dots per tool
    const light = again["yvi-ask"] = () => { if (isOn("yvi-ask")) { const at = FIRST + TOOL[tool][0] * EACH; Cloud.light(0, FIRST, at, at + EACH); } };
    pick($("#yvi-ask"), "ask", (k) => { tool = k; $("#ask-tool").textContent = k; $("#ask-say").textContent = TOOL[k][1]; light(); }, 0);

    const box = $("#gate"), say = $("p", box), yes = $("[data-gate='1']", box), no = $("[data-gate='0']", box), ask = say.textContent; let done = false;
    const reset = () => { done = false; say.textContent = ask; $("span", yes).textContent = "Confirm it"; no.hidden = false; Cloud.set({ confirm: 0 }); };
    yes.addEventListener("click", () => { if (done) return reset(); done = true; Cloud.set({ confirm: 1 }); say.textContent = "Confirmed. The plan goes through the gate and becomes a private playlist."; $("span", yes).textContent = "Ask me again"; no.hidden = true; });
    no.addEventListener("click", () => { done = true; Cloud.set({ confirm: 0 }); say.textContent = "Nothing was created, and the account is unchanged."; $("span", yes).textContent = "Ask me again"; no.hidden = true; });
  }

  /* ---------- traffic ---------- */
  pick($("#tr-problem"), "jam", (v) => Cloud.set({ jam: +v }));
  { const b = $("#clean"); let on = false; b.addEventListener("click", () => { on = !on; b.setAttribute("aria-pressed", on); $("span", b).textContent = on ? "Break it again" : "Clean the data"; Cloud.set({ clean: on ? 1 : 0 }); }); }
  const MAE = { 15: [66.38, 48.63], 60: [78.43, 61.15] };
  pick($("#tr-models"), "hour", (h) => { Cloud.set({ hour: h === "60" ? 1 : 0 }); $("#models-say").textContent = `Pink is the best baseline, off by ${MAE[h][0]} vehicles on average. Cyan is LightGBM, off by ${MAE[h][1]}.`; }, 0);
  pick($("#tr-result"), "best", (v) => Cloud.set({ best: +v }));

  /* ---------- banking ---------- */
  { const b = $("#vault"); let on = false; b.addEventListener("click", () => { on = !on; b.setAttribute("aria-pressed", on); $("span", b).textContent = on ? "Lock it again" : "Open the vault"; Cloud.set({ open: on ? 1 : 0 }); }); }
  {
    // lane = the endpoint's place among the 15
    const REQ = {
      deposit: [10, "PUT /customer/deposit/{customerId}", "The balance goes up and the deposit is added to Deposits.json."],
      withdraw: [11, "PUT /customer/withdraw/{customerId}", "The balance goes down and the withdrawal is added to Withdrawals.json."],
      loan: [12, "POST /customer/request/loan/{customerId}", "The request is saved to LoanRequests.json and waits for an admin."],
      creditcard: [13, "POST /customer/request/creditcard/{customerId}", "The request is saved to CreditCardRequests.json and waits for an admin."],
    };
    let kind = "loan", lane = 10; const NAME = { loan: ["loan", "LoanRequests.json"], creditcard: ["credit card", "CreditCardRequests.json"] };
    const desk = $("#desk"), route = $("#desk-route"), word = $("#desk-say"), keys = $$("button", desk);
    const wait = () => { route.textContent = "GET /admin/customerDetails"; word.textContent = `One ${NAME[kind][0]} request is waiting. What do you say?`; keys[1].hidden = false; $("span", keys[0]).textContent = "Approve"; desk.dataset.done = ""; };
    again["bk-customer"] = () => Cloud.set({ lane }); again["bk-admin"] = () => { if (!desk.dataset.done) Cloud.set({ lane: 0 }); };
    pick($("#bk-customer"), "req", (k) => { const r = REQ[k]; lane = r[0]; $("#req-route").textContent = r[1]; $("#req-say").textContent = r[2]; if (NAME[k]) kind = k; wait(); Cloud.set({ lane }); }, 0);
    desk.addEventListener("click", (e) => {
      const b = e.target.closest("[data-desk]"); if (!b) return; if (desk.dataset.done) { wait(); return Cloud.set({ lane: 0 }); }
      const ok = b.dataset.desk === "approve"; desk.dataset.done = "1"; route.textContent = `PUT /admin/${b.dataset.desk}/{customerId}/{requestType}/{requestId}`;
      word.textContent = `${ok ? "Approved" : "Rejected"}. The new status is written to CustomerDetails.json and ${NAME[kind][1]}.`; keys[1].hidden = true; $("span", keys[0]).textContent = "Next request"; Cloud.set({ lane: ok ? 3 : 4 });
    });
  }
})();
