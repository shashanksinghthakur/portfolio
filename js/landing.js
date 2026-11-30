(function () {
  "use strict";
  var DIR = window.DIRECTORY || [], HL = window.HIGHLIGHTS || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function full(v) { return typeof v === "number" ? v.toLocaleString("en-US") : "N/A"; }
  function compact(v) {
    if (typeof v !== "number") return "N/A";
    if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K";
    return String(v);
  }
  function d(s) { return new Date(s.length <= 10 ? s + "T12:00:00Z" : s); }
  function monthYear(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCFullYear(); }
  function fmtDate(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCDate() + ", " + x.getUTCFullYear(); }
  function icon(id, cls) { return '<svg class="ico' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
  function tot(k) { return DIR.reduce(function (a, c) { return a + (c.totals[k] || 0); }, 0); }
  function clip(t, n) { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; }
  function coChip(co) { return '<span class="co-chip"><img src="' + esc(co.avatar) + '" alt="" loading="lazy">' + esc(co.name) + "</span>"; }
  function srcLink(p, label) {
    return '<a class="src-link" href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(label || "View post") + icon("ext") + "</a>";
  }

  function menu() {
    return DIR.map(function (c) {
      return '<a class="company-opt" role="option" href="' + esc(c.href) + '"><img src="' + esc(c.avatar) + '" alt="">' +
        "<span>" + esc(c.name) + "<small>" + esc(c.handle_label) + "</small><small>" + monthYear(c.window.start) + " – " + monthYear(c.window.end) + "</small></span></a>";
    }).join("");
  }

  function renderBrands() {
    var stats = [["Posts", tot("posts"), "doc"], ["Views", tot("views"), "views"], ["Likes", tot("likes"), "like"], ["Reposts", tot("reposts"), "repost"]];
    var st = $("#stats");
    st.innerHTML = stats.map(function (s) { return '<div class="stat"><dt>' + icon(s[2]) + s[0] + '</dt><dd class="num">' + full(s[1]) + "</dd></div>"; }).join("");
    st.style.setProperty("--n", stats.length);
    st.classList.add("even");
    $("#cnt-co").textContent = DIR.length;
    $("#company-menu").innerHTML = menu();

    $("#co-grid").innerHTML = DIR.map(function (c, i) {
      var t = c.totals, cm = c.community;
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
  }

  // ---------- a. rebrand films ----------
  function renderFilms() {
    var films = HL.films || [];
    $("#films-grid").innerHTML = films.map(function (f, i) {
      var m = f.media || {};
      var media = m.video
        ? '<video src="' + esc(m.video) + '"' + (m.src ? ' poster="' + esc(m.src) + '"' : "") + ' muted loop playsinline autoplay preload="metadata" aria-label="' + esc(f.title) + '"></video>'
        : (m.src ? '<img src="' + esc(m.src) + '" alt="" loading="lazy">' : "");
      return '<figure class="film' + (i === 0 ? " is-lead" : "") + '" data-id="' + esc(f.id) + '" data-brand="' + esc(f.co.id) + '"><div class="film-media">' + media +
        '<span class="film-rank num">#' + (i + 1) + "</span>" +
        '<button class="film-sound" type="button" aria-label="Turn sound on">' + icon("sound-off") + "</button></div>" +
        '<figcaption><div class="film-top">' + coChip(f.co) + '<span class="film-date">' + fmtDate(f.at) + "</span></div>" +
        '<b class="film-title">' + esc(f.title) + "</b>" +
        (f.plain ? '<p class="film-text">' + esc(clip(f.plain, i === 0 ? 140 : 90)) + "</p>" : "") +
        '<div class="film-foot"><span class="num">' + icon("views") + compact(f.m.views) + ' views</span><span class="num">' + icon("like") + compact(f.m.likes) + "</span>" +
        srcLink(f, "Watch on X") + "</div></figcaption></figure>";
    }).join("");
  }

  // ---------- b. launch stories ----------
  function renderStories() {
    $("#stories").innerHTML = (HL.stories || []).map(function (s) {
      return '<article class="story"><header class="story-head">' + coChip(s.co) +
        '<h3 class="story-title">' + esc(s.title) + "</h3><p class=\"story-tag\">" + esc(s.tagline) + "</p></header>" +
        '<ol class="chapters">' + s.chapters.map(function (c, i) {
          var m = c.media, last = i === s.chapters.length - 1;
          var thumb = m && m.src ? '<span class="ch-thumb">' + '<img src="' + esc(m.src) + '" alt="" loading="lazy">' + (m.video ? '<span class="ch-play">' + icon("play") + "</span>" : "") + "</span>" : "";
          return '<li class="chapter' + (last ? " is-proof" : "") + '"><span class="ch-n num">' + String(i + 1).padStart(2, "0") + "</span>" +
            '<a class="ch-card" href="' + esc(c.url) + '" target="_blank" rel="noopener">' +
            '<div class="ch-body"><div class="ch-k"><b>' + esc(c.label) + '</b><span>' + fmtDate(c.at) + "</span></div>" +
            '<p class="ch-beat">' + esc(c.beat) + "</p>" +
            (c.plain ? '<p class="ch-quote">“' + esc(clip(c.plain, 120)) + "”</p>" : "") +
            '<div class="ch-m num">' + icon("views") + compact(c.m.views) + " views · " + icon("like") + compact(c.m.likes) + icon("ext", "ch-ext") + "</div></div>" +
            thumb + "</a></li>";
        }).join("") + "</ol></article>";
    }).join("");
  }

  // ---------- c. revenue & fundraising ----------
  function renderMoney() {
    $("#money-grid").innerHTML = (HL.money || []).map(function (x) {
      var p = x.post;
      return '<a class="money-card" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
        '<div class="mc-top">' + coChip(p.co) + '<span class="mc-date">' + fmtDate(p.at) + "</span></div>" +
        '<div class="mc-v num">' + esc(x.value) + '</div><div class="mc-l">' + esc(x.label) + "</div>" +
        '<blockquote class="mc-q">“' + esc(x.quote) + "”</blockquote>" +
        '<div class="mc-foot num">' + icon("views") + compact(p.m.views) + ' views<span class="mc-open">Open post' + icon("ext") + "</span></div></a>";
    }).join("");
  }

  // ---------- d. product numbers ----------
  function renderProduct() {
    $("#product-grid").innerHTML = (HL.product || []).map(function (x) {
      var p = x.post;
      return '<a class="pnum" href="' + esc(p.url) + '" target="_blank" rel="noopener" title="“' + esc(x.quote) + '”">' +
        '<div class="pn-v num">' + esc(x.value) + '</div><div class="pn-l">' + esc(x.label) + "</div>" +
        '<div class="pn-foot">' + coChip(p.co) + '<span class="pn-date">' + fmtDate(p.at) + icon("ext") + "</span></div></a>";
    }).join("");
  }

  // ---------- e. UGC campaigns ----------
  function renderUGC() {
    $("#ugc-grid").innerHTML = (HL.ugc || []).map(function (x) {
      var p = x.post;
      return '<article class="ugc-card"><div class="ugc-top">' + coChip(p.co) + '<span class="ugc-date">' + fmtDate(p.at) + "</span></div>" +
        '<h3 class="ugc-title">' + esc(x.title) + "</h3>" +
        '<dl class="ugc-nums">' + x.nums.map(function (n) { return '<div><dt class="num">' + esc(n[0]) + "</dt><dd>" + esc(n[1]) + "</dd></div>"; }).join("") + "</dl>" +
        srcLink(p, "Source post") + "</article>";
    }).join("");
  }

  function bindFilms() {
    $$(".film").forEach(function (f) {
      var v = $("video", f), b = $(".film-sound", f);
      if (!v) { if (b) b.remove(); return; }
      function toggle() {
        var on = v.muted;
        $$(".film video").forEach(function (o) { if (o !== v) { o.muted = true; var ob = o.closest(".film").querySelector(".film-sound"); if (ob) { ob.innerHTML = icon("sound-off"); ob.setAttribute("aria-label", "Turn sound on"); } } });
        v.muted = !on;
        b.innerHTML = icon(on ? "sound-on" : "sound-off");
        b.setAttribute("aria-label", on ? "Mute" : "Turn sound on");
        if (v.paused) v.play().catch(function () {});
      }
      b.addEventListener("click", toggle);
      v.addEventListener("click", toggle);
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          var v = x.target;
          if (x.isIntersecting) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
          else v.pause();
        });
      }, { threshold: 0.25 });
      $$(".film video").forEach(function (v) { io.observe(v); });
    }
  }

  function bind() {
    var btn = $("#company-btn"), m = $("#company-menu");
    function close() { m.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) { e.stopPropagation(); var o = m.hidden; m.hidden = !o; btn.setAttribute("aria-expanded", String(o)); });
    document.addEventListener("click", function (e) { if (!e.target.closest("#company")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    var ids = $$(".tab").map(function (t) { return t.dataset.s; });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (!x.isIntersecting) return;
          $$(".tab").forEach(function (t) {
            var on = t.dataset.s === x.target.id;
            t.setAttribute("aria-selected", String(on));
            if (on && t.scrollIntoView && window.innerWidth < 900) {
              var tabs = $("#tabs"); tabs.scrollTo({ left: t.offsetLeft - 16, behavior: "smooth" });
            }
          });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      ids.forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
    }
    document.documentElement.style.setProperty("--nav-h", $("#nav").offsetHeight + "px");
  }

  renderBrands(); renderFilms(); renderStories(); renderMoney(); renderProduct(); renderUGC();
  $("#foot-note").textContent = "Totals are featured posts per brand; followers are a current public X snapshot. Public X metrics (views are impressions). Highlight numbers are quoted from the linked posts.";
  bind(); bindFilms();
})();
