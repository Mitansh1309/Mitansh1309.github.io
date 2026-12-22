/* Landing page: the words you can press, and what the dots turn into. */
(() => {
  "use strict";
  const { $, pick } = Site;
  // hands a scene a new shape; the swarm only moves if that scene is on screen
  const turn = (id, form) => { $(id).dataset.form = form; Cloud.refresh(); };

  const WHO = {
    robot: "Secured 3rd place at the World Robot Olympiad (WRO) Regionals, advancing to the National Finals.",
    ball: "National Winners in Basketball at the IBSO (International Baccalaureate Schools Sports Organization) Tournament.",
    disc: "Independent artist V1dar on Spotify. Produced and managed music independently, accumulating over 9,000 total streams across published tracks.",
    net: "Built a production AI pipeline at MapmyGenome, then led a team of 4 as Tech Lead to ship an MCP server for AI agents. Also forecasted freeway traffic 15 and 60 minutes ahead across 100 sensors in a team of 4, benchmarking 9 machine learning models.",
  };
  pick($("#who"), "who", (k) => { $("#who-say").textContent = WHO[k]; turn("#who", k); }, 0);

  const FORM = { "yvi-mcp": ["hub", "YVI-MCP"], traffic: ["freeway", "traffic"], banking: ["vault", "banking"] };
  pick($("#made"), "proj", (k) => { const go = $("#made-go"); go.href = "projects.html#" + k; $("span", go).textContent = `Play the ${FORM[k][1]} story`; turn("#made", FORM[k][0]); }, 0);
})();
