(function () {
  "use strict";
  var DIR = window.DIRECTORY || [], COMM = window.COMMUNITIES || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function full(v) { return typeof v === "number" ? v.toLocaleString("en-US") : "N/A"; }
  function d(s) { return new Date(s.length <= 10 ? s + "T12:00:00Z" : s); }
  function monthYear(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCFullYear(); }
  function fmtDate(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCDate() + ", " + x.getUTCFullYear(); }
  function icon(id, cls) { return '<svg class="ico' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
  function tot(k) { return DIR.reduce(function (a, c) { return a + (c.totals[k] || 0); }, 0); }

  function menu() {
    return DIR.map(function (c) {
      return '<a class="company-opt" role="option" href="' + esc(c.href) + '"><img src="' + esc(c.avatar) + '" alt="">' +
        "<span>" + esc(c.name) + "<small>" + esc(c.handle_label) + "</small><small>" + monthYear(c.window.start) + " – " + monthYear(c.window.end) + "</small></span></a>";
    }).join("");
  }

  function render() {
    var starts = DIR.map(function (c) { return c.window.start; }).sort(), ends = DIR.map(function (c) { return c.window.end; }).sort();
    $("#hero-eyebrow").textContent = DIR.length + " companies  ·  " + monthYear(starts[0]) + " – " + monthYear(ends[ends.length - 1]);
    var stats = [["Companies", DIR.length, "grid"], ["Posts", tot("posts"), "doc"], ["Views", tot("views"), "views"], ["Likes", tot("likes"), "like"], ["Reposts", tot("reposts"), "repost"]];
    $("#stats").innerHTML = stats.map(function (s) { return '<div class="stat"><dt>' + icon(s[2]) + s[0] + '</dt><dd class="num">' + full(s[1]) + "</dd></div>"; }).join("");
    $("#cnt-co").textContent = DIR.length;
    $("#cnt-comm").textContent = COMM.length;
    $("#company-menu").innerHTML = menu();

    $("#co-grid").innerHTML = DIR.map(function (c, i) {
      var t = c.totals;
      return '<article class="co-card" style="animation-delay:' + (i * 80) + 'ms"><a class="co-link" href="' + esc(c.href) + '" aria-label="Open the ' + esc(c.name) + ' portfolio"></a>' +
        '<div class="co-banner">' + (c.banner ? '<img src="' + esc(c.banner) + '" alt="" loading="lazy">' : "") + "</div>" +
        '<div class="co-body"><img class="co-av" src="' + esc(c.avatar) + '" alt="">' +
        '<h3 class="co-name">' + esc(c.name) + '</h3><div class="co-handle">' + esc(c.handle_label) + "</div>" +
        '<span class="co-period">Managed ' + monthYear(c.window.start) + " – " + monthYear(c.window.end) + "</span>" +
        '<dl class="co-stats"><div><dt>' + icon("doc") + "Posts</dt><dd>" + full(t.posts) + "</dd></div>" +
        "<div><dt>" + icon("views") + "Views</dt><dd>" + full(t.views) + "</dd></div>" +
        "<div><dt>" + icon("like") + "Likes</dt><dd>" + full(t.likes) + "</dd></div>" +
        "<div><dt>" + icon("users") + "Followers now</dt><dd>" + full(c.followers) + "</dd></div></dl>" +
        '<div class="co-foot"><span class="co-cta">View portfolio ' + icon("arrow") + "</span>" +
        (c.followers_as_of ? '<span class="co-asof">Followers as of ' + fmtDate(c.followers_as_of) + "</span>" : "") + "</div></div></article>";
    }).join("");

    $("#comm-grid").innerHTML = COMM.map(function (cm) {
      var c = DIR.filter(function (x) { return x.id === cm.company; })[0] || { name: cm.company, avatar: "", handle_label: "" };
      var has = cm.stats && cm.stats.length;
      return '<article class="comm-card"><div class="comm-top"><img src="' + esc(c.avatar) + '" alt=""><div><b>' + esc(cm.name || c.name + " community") + "</b><small>" +
        esc(cm.platform || "Community page") + '</small></div><span class="comm-badge' + (has ? " live" : "") + '">' + (has ? "Live" : "Pending") + "</span></div>" +
        (has ? '<div class="comm-stats">' + cm.stats.map(function (s) {
          var inner = '<span class="v num">' + esc(s.value) + '</span><span class="l">' + esc(s.label) + (s.as_of ? " · " + fmtDate(s.as_of) : "") + "</span>";
          return s.source_url ? '<a href="' + esc(s.source_url) + '" target="_blank" rel="noopener">' + inner + "</a>" : "<div>" + inner + "</div>";
        }).join("") + "</div>"
          : '<div class="comm-empty"><div><b>Community stats coming soon</b>Numbers will appear here once they are shared.</div></div>') +
        (cm.url ? '<a class="comm-btn" href="' + esc(cm.url) + '" target="_blank" rel="noopener">Open community ' + icon("ext") + "</a>"
          : '<span class="comm-btn" aria-disabled="true">Link coming soon</span>') + "</article>";
    }).join("");
    $("#foot-note").textContent = "Totals are featured posts per company; followers are a current public X snapshot. Public X metrics (views are impressions).";
  }

  function bind() {
    var btn = $("#company-btn"), m = $("#company-menu");
    function close() { m.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); var o = m.hidden; m.hidden = !o; btn.setAttribute("aria-expanded", String(o)); });
    document.addEventListener("click", function (e) { if (!e.target.closest("#company")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (x.isIntersecting) $$(".tab").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.s === x.target.id)); });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      ["companies", "communities"].forEach(function (id) { io.observe(document.getElementById(id)); });
    }
    document.documentElement.style.setProperty("--nav-h", $("#nav").offsetHeight + "px");
  }
  render(); bind();
})();
