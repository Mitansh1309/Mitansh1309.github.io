/* Education page: every course turns the swarm into something it teaches. */
(() => {
  "use strict";
  const { $, pick } = Site, scene = $("#courses");
  pick(scene, "course", (form, b) => { $(".now", scene).textContent = b.dataset.note; scene.dataset.form = form; Cloud.refresh(); }, 0);
})();
