(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var query = new URLSearchParams(location.search);
  var topicId = query.get("t") || "plant-cell";
  var debug = query.get("debug") === "1";
  var title = document.getElementById("topicTitle");
  var image = document.getElementById("topicImage");
  var hotspots = document.getElementById("partHotspots");
  var labels = document.getElementById("allLabels");
  var lines = document.getElementById("leaderLines");
  var selection = document.getElementById("selectionShape");
  var debugShapes = document.getElementById("debugShapes");
  var toggle = document.getElementById("showNames");
  var replay = document.getElementById("replay");
  var partName = document.getElementById("partName");
  var partFact = document.getElementById("partFact");
  var selected = null;
  var promptVoice = "look-closely-then-tap-any-visible-part-t-b42e7d";
  var showAll = window.SafeStorage.local.getItem("living-things-lab-show-names") === "true";
  if (debug) document.body.classList.add("debug");

  function polygon(points, className) {
    var node = document.createElementNS(NS, "polygon");
    node.setAttribute("points", points.map(function (point) { return point.join(","); }).join(" "));
    node.setAttribute("class", className);
    return node;
  }
  function pointPercent(point, size) { return (point[0] / size.width * 100) + "% " + (point[1] / size.height * 100) + "%"; }
  function speak(part) { window.LabAudio.narrate(["./" + part.audio.name, "./" + part.audio.fact]); }
  function choose(part) {
    selected = part;
    selection.replaceChildren(polygon(part.highlight || part.polygon, "selection-polygon"));
    partName.textContent = part.name;
    partFact.textContent = part.fact;
    replay.setAttribute("aria-label", "Replay the selected name and fact");
    window.LabAudio.chime();
    speak(part);
  }
  function applyShowAll() {
    toggle.setAttribute("aria-checked", String(showAll));
    labels.querySelectorAll(".all-label").forEach(function (node) { node.hidden = !showAll; });
    lines.querySelectorAll(".leader-line").forEach(function (node) { node.classList.toggle("hidden", !showAll); });
  }
  toggle.addEventListener("click", function () {
    showAll = !showAll;
    window.SafeStorage.local.setItem("living-things-lab-show-names", String(showAll));
    applyShowAll();
    window.LabAudio.voice("show-all-names-7c6dff");
  });
  partFact.addEventListener("click", function () {
    if (!selected) window.LabAudio.voice(promptVoice);
  });
  replay.addEventListener("click", function () {
    if (!selected) { window.LabAudio.voice(promptVoice); return; }
    window.LabAudio.chime();
    speak(selected);
  });

  fetch("./data/topics.json").then(function (response) { return response.json(); }).then(function (data) {
    var topic = data.topics.find(function (candidate) { return candidate.id === topicId; });
    if (!topic) { location.replace("./"); return; }
    document.title = topic.title + " — Living Things Lab";
    title.textContent = topic.title;
    if (topic.title === "Parts of a Flower") {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "spoken";
      button.textContent = topic.title;
      button.addEventListener("click", function () {
        window.LabAudio.voice("parts-of-a-flower-814206");
      });
      title.replaceChildren(button);
    }
    image.src = "./" + topic.image;
    image.alt = topic.id === "plant-cell" ? "A large painted plant cell with distinct organelles" : "A large cut-open flower showing its main structures";

    topic.parts.slice().sort(function (a, b) { return a.priority - b.priority; }).forEach(function (part) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "part-hotspot";
      button.setAttribute("aria-label", part.name);
      button.style.zIndex = String(part.priority);
      button.style.clipPath = "polygon(" + part.polygon.map(function (p) { return pointPercent(p, data.imageSize); }).join(",") + ")";
      button.addEventListener("click", function () { choose(part); });
      hotspots.appendChild(button);

      var label = document.createElement("button");
      label.type = "button";
      label.className = "all-label";
      label.textContent = part.name;
      label.style.left = (part.label[0] / data.imageSize.width * 100) + "%";
      label.style.top = (part.label[1] / data.imageSize.height * 100) + "%";
      label.addEventListener("click", function () { choose(part); });
      labels.appendChild(label);

      var line = document.createElementNS(NS, "line");
      line.setAttribute("class", "leader-line");
      line.setAttribute("x1", part.anchor[0]); line.setAttribute("y1", part.anchor[1]);
      line.setAttribute("x2", part.label[0]); line.setAttribute("y2", part.label[1]);
      lines.appendChild(line);
      debugShapes.appendChild(polygon(part.polygon, "debug-shape"));
    });
    applyShowAll();
  }).catch(function () {
    promptVoice = "please-return-to-the-room-and-try-again-88dea8";
    replay.setAttribute("aria-label", "Hear the message");
    partName.textContent = "Could not load";
    partFact.textContent = "Please return to the room and try again.";
    window.LabAudio.voice(promptVoice);
  });
})();
