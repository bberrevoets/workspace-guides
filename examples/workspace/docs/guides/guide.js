// What every example guide does: it remembers its ticks and readings in localStorage, checks a reading against
// the value the page expects, and copies the results as a Markdown table.
//
// Nothing here knows about Workspace Guides. In a web browser the ticks stay in that browser. Opened with the
// extension, the same localStorage calls end up in a text file next to the guide (<guide>.answers.json).
(function () {
  "use strict";
  var KEY = document.body.dataset.key;          // unique per guide: <body data-key="...">
  var state = { ticks: {}, readings: {} };
  try {
    var stored = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (stored && typeof stored.ticks === "object" && stored.ticks) { state.ticks = stored.ticks; }
    if (stored && typeof stored.readings === "object" && stored.readings) { state.readings = stored.readings; }
  } catch (e) { /* no storage: the page still works, it only forgets */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ } }

  var boxes = Array.prototype.slice.call(document.querySelectorAll("ol.steps input[type=checkbox]"));
  var fields = Array.prototype.slice.call(document.querySelectorAll(".reading input"));

  /** "3,28" and "3.28" are the same reading. */
  function number(text) {
    var value = parseFloat(String(text).replace(",", "."));
    return isFinite(value) ? value : null;
  }

  /** The verdict on a reading: inside data-min .. data-max, or within data-tol percent of data-expect. */
  function judge(field) {
    var verdict = field.parentNode.querySelector(".verdict");
    var value = number(field.value);
    verdict.className = "verdict";
    verdict.textContent = "";
    if (value === null) { return; }
    var data = field.dataset, good, note = "";
    if (data.expect !== undefined) {
      var expect = parseFloat(data.expect), off = (value - expect) / expect * 100;
      good = Math.abs(off) <= parseFloat(data.tol);
      note = (off >= 0 ? "+" : "") + off.toFixed(1) + " %";
    } else {
      good = (data.min === undefined || value >= parseFloat(data.min)) && (data.max === undefined || value <= parseFloat(data.max));
    }
    verdict.classList.add(good ? "good" : "bad");
    verdict.textContent = good ? ("\u2713 " + (note || "in range")).trim() : "\u2717 " + (data.wrong || "out of range");
  }

  function render() {
    var done = 0;
    boxes.forEach(function (box) {
      box.checked = !!state.ticks[box.id];
      box.closest("li").classList.toggle("done", box.checked);
      if (box.checked) { done++; }
    });
    var bar = document.querySelector(".bar > span"), out = document.querySelector(".progress output");
    if (bar) { bar.style.width = (boxes.length ? done / boxes.length * 100 : 0) + "%"; }
    if (out) { out.textContent = done + " of " + boxes.length + " steps done"; }
  }

  boxes.forEach(function (box) {
    box.addEventListener("change", function () {
      if (box.checked) { state.ticks[box.id] = true; } else { delete state.ticks[box.id]; }
      save();
      render();
    });
  });
  fields.forEach(function (field) {
    if (state.readings[field.id] !== undefined) { field.value = state.readings[field.id]; }
    judge(field);
    field.addEventListener("input", function () {
      if (field.value.trim()) { state.readings[field.id] = field.value.trim(); } else { delete state.readings[field.id]; }
      save();
      judge(field);
    });
  });

  // "Copy results": every step and reading as a Markdown table, for a test report or a pull request.
  var copy = document.getElementById("copy"), said = document.querySelector(".actions .said"), copyout = document.querySelector(".copyout");
  if (copy) {
    copy.addEventListener("click", function () {
      var lines = ["| Step | Done | Reading | Check |", "| --- | --- | --- | --- |"];
      boxes.forEach(function (box) {
        var item = box.closest("li"), field = item.querySelector(".reading input"), verdict = item.querySelector(".verdict");
        lines.push("| " + item.querySelector("label").textContent.trim() + " | " + (box.checked ? "yes" : "no") + " | " +
          (field && field.value ? field.value + " " + (field.dataset.unit || "") : "") + " | " + (verdict ? verdict.textContent : "") + " |");
      });
      var text = lines.join("\n") + "\n";
      var shown = function () { copyout.hidden = false; copyout.value = text; copyout.select(); said.textContent = "Select and copy the text below."; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied as a Markdown table."; }, shown);
      } else { shown(); }
    });
  }

  // "Start again": a second click within four seconds, instead of a dialog.
  var reset = document.getElementById("reset"), armed = null;
  if (reset) {
    reset.addEventListener("click", function () {
      if (!armed) {
        reset.textContent = "Click again to clear everything";
        armed = setTimeout(function () { armed = null; reset.textContent = "Start again"; }, 4000);
        return;
      }
      clearTimeout(armed); armed = null; reset.textContent = "Start again";
      state = { ticks: {}, readings: {} };
      try { localStorage.removeItem(KEY); } catch (e) { /* private mode */ }
      fields.forEach(function (field) { field.value = ""; judge(field); });
      render();
    });
  }

  render();
})();
