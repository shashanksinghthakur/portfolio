(function () {
  "use strict";
  var DATA = window.PORTFOLIO || { companies: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var FEATURED_THREAD = "2055000388198367461";

  var state = { company: null, campaign: "all", sort: "chrono" };

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n(v) { return typeof v === "number" ? v : 0; }
  function full(v) { return typeof v === "number" ? v.toLocaleString("en-US") : "N/A"; }
  function compact(v) {
    if (typeof v !== "number") return "N/A";
    if (v < 1000) return String(v);
    if (v < 10000) return (Math.round(v / 100) / 10).toFixed(1).replace(/\.0$/, "") + "K";
    if (v < 1e6) return (Math.round(v / 100) / 10).toFixed(1).replace(/\.0$/, "") + "K";
    return (Math.round(v / 1e4) / 100).toFixed(2).replace(/0$/, "") + "M";
  }
  function d(s) { return new Date(s.length <= 10 ? s + "T12:00:00Z" : s); }
  function fmtDate(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCDate() + ", " + x.getUTCFullYear(); }
  function shortDate(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCDate(); }
  function monthYear(s) { var x = d(s); return MONTHS[x.getUTCMonth()] + " " + x.getUTCFullYear(); }
  function icon(id, cls) { return '<svg class="ico' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
  function sum(list, k) { return list.reduce(function (a, p) { return a + n(p.m[k]); }, 0); }
  function campaign(id) { return state.company.campaigns.filter(function (c) { return c.id === id; })[0]; }
  function postsFor(cid) { var all = state.company.posts; return cid === "all" ? all : all.filter(function (p) { return p.c === cid; }); }
  function byViews(a, b) { return n(b.m.views) - n(a.m.views); }
  function byDate(a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }

  // ---------- hash state ----------
  function readHash() {
    var h = location.hash.replace(/^#/, "");
    h.split("&").forEach(function (kv) {
      var p = kv.split("=");
      if (p[0] === "c" && p[1]) state.campaign = decodeURIComponent(p[1]);
      if (p[0] === "s" && (p[1] === "views" || p[1] === "chrono")) state.sort = p[1];
      if (p[0] === "co" && p[1]) state.companyId = decodeURIComponent(p[1]);
    });
  }
  function writeHash() {
    var parts = [];
    if (DATA.companies.length > 1) parts.push("co=" + state.company.id);
    if (state.campaign !== "all") parts.push("c=" + state.campaign);
    if (state.sort !== "chrono") parts.push("s=" + state.sort);
    history.replaceState(null, "", parts.length ? "#" + parts.join("&") : location.pathname + location.search);
  }

  // ---------- navbar ----------
  function companyMenuHTML(list, currentId) {
    return list.map(function (c) {
      var cur = c.id === currentId;
      return '<a class="company-opt" role="option" href="' + esc(c.href || "#") + '" data-co="' + esc(c.id) + '" aria-selected="' + cur + '">' +
        '<img src="' + esc(c.avatar) + '" alt="">' +
        '<span>' + esc(c.name) + '<small>' + esc(c.handle_label || "@" + c.handle) + "</small><small>" + monthYear(c.window.start) + " – " + monthYear(c.window.end) + "</small></span>" +
        (cur ? icon("check") : "") + "</a>";
    }).join("") + '<div class="menu-sep"></div><a class="company-opt menu-all" href="index.html">' + icon("grid") + "<span>All brands</span></a>";
  }
  window.companyMenuHTML = companyMenuHTML;
  function renderNav() {
    var co = state.company;
    $("#company-av").src = co.avatar;
    $("#company-name").textContent = co.name;
    $("#profile-link").href = co.profile;
    $("#profile-handle").textContent = "@" + co.handle;
    var menu = $("#company-menu");
    menu.innerHTML = companyMenuHTML(DATA.directory || DATA.companies, co.id);
    var tabs = [{ id: "all", label: "All", count: co.posts.length }].concat(co.campaigns.map(function (c) {
      return { id: c.id, label: c.label, count: postsFor(c.id).length };
    }));
    $("#tabs").innerHTML = tabs.map(function (t) {
      var hl = t.id !== "all" && campaign(t.id).highlight;
      return '<button type="button" class="tab' + (hl ? " is-hl" : "") + '" role="tab" data-c="' + t.id + '" aria-selected="' + (t.id === state.campaign) + '">' +
        (hl ? icon("spark", "spark") : "") + esc(t.label) + '<span class="cnt">' + t.count + "</span></button>";
    }).join("");
  }
  function syncTabs() {
    $$(".tab").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.c === state.campaign)); });
    var act = $('.tab[aria-selected="true"]');
    if (act) {
      var bar = $("#tabs"), l = act.offsetLeft, r = l + act.offsetWidth;
      if (l < bar.scrollLeft + 12 || r > bar.scrollLeft + bar.clientWidth - 12) bar.scrollTo({ left: l - 24, behavior: "smooth" });
    }
    $$(".pill").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.c === state.campaign)); });
  }
  function bindCompany() {
    var btn = $("#company-btn"), menu = $("#company-menu");
    function close() { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = menu.hidden; menu.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    });
    menu.addEventListener("click", function (e) {
      var o = e.target.closest(".company-opt"); if (!o) return;
      if (o.tagName === "A") return;
      close();
      if (o.dataset.co !== state.company.id) { setCompany(o.dataset.co); }
    });
    document.addEventListener("click", function (e) { if (!e.target.closest("#company")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  // ---------- hero ----------
  function renderHero() {
    var co = state.company, ps = co.posts;
    $("#hero-av").src = co.avatar;
    $("#hero-eyebrow").textContent = (co.handle_label || "@" + co.handle) + "  ·  " + monthYear(co.window.start) + " – " + monthYear(co.window.end);
    $("#hero-title").innerHTML = esc(co.name) + " <em>on X</em>";
    var stats = [
      ["Posts", ps.length, "doc"], ["Views", sum(ps, "views"), "views"], ["Likes", sum(ps, "likes"), "like"],
      ["Reposts", sum(ps, "reposts"), "repost"], ["Replies", sum(ps, "replies"), "reply"]
    ];
    var html = stats.map(function (s) {
      return '<div class="stat"><dt>' + icon(s[2]) + s[0] + '</dt><dd class="num">' + full(s[1]) + "</dd></div>";
    });
    var cm = co.community;
    if (cm && typeof cm.members === "number") {
      html.push('<a class="stat stat-comm" href="' + esc(cm.url) + '" target="_blank" rel="noopener" title="' + esc(cm.name) +
        (cm.as_of ? " · members as of " + fmtDate(cm.as_of) : "") + '"><dt>' + icon("users") + "X Community</dt>" +
        '<dd class="num"><span class="from">0</span><span class="to-arrow" aria-label="to"> → </span>' + full(cm.members) + "</dd></a>");
    }
    var st = $("#stats");
    st.innerHTML = html.join("");
    st.style.setProperty("--n", html.length);
    st.classList.toggle("even", html.length % 2 === 0);
    st.classList.toggle("dense", html.length > 5);
    $("#foot-note").textContent = "Public X metrics for @" + co.handle + " (views are impressions), collected " + fmtDate(co.collected) + ".";
  }

  // ---------- media helpers ----------
  function avatarImg(cls) { return '<img class="' + cls + '" src="' + esc(state.company.avatar) + '" alt="" width="40" height="40" loading="lazy">'; }

  function mediaHTML(media, inQuote) {
    if (!media || !media.length) return "";
    var k = Math.min(media.length, 4);
    return '<div class="p-media n' + k + '">' + media.slice(0, 4).map(function (m) {
      var wh = m.w ? ' width="' + m.w + '" height="' + m.h + '"' : "";
      var ar = (k === 1 && m.w && m.h) ? ' style="aspect-ratio:' + Math.max(m.w / m.h, inQuote ? 1.2 : 0.8).toFixed(3) + '"' : (k === 1 ? ' style="aspect-ratio:16/9"' : "");
      if (m.video) {
        return '<div class="mi is-vid"' + ar + '><video muted loop playsinline preload="none"' + (m.src ? ' poster="' + esc(m.src) + '"' : "") + wh +
          ' data-src="' + esc(m.video) + '"></video>' +
          (m.t === "gif" ? '<span class="chip vid-badge">GIF</span>' : '<span class="chip vid-badge">' + icon("play") + "Video</span>") +
          (m.t !== "gif" ? '<button type="button" class="mute-btn" aria-label="Unmute">' + icon("sound-off") + "</button>" : "") + "</div>";
      }
      return '<div class="mi"' + ar + '><img src="' + esc(m.src) + '"' + wh + ' alt="' + (m.t === "photo" ? "Image attached to the post" : "Video still") + '" loading="lazy" decoding="async">' +
        (m.t !== "photo" ? '<span class="chip vid-badge">' + icon("play") + "Video</span>" : "") + "</div>";
    }).join("") + "</div>";
  }

  function articleHTML(a) {
    if (!a) return "";
    return '<a class="art' + (a.cover ? " has-cover" : "") + '" href="' + esc(a.url) + '" target="_blank" rel="noopener">' +
      (a.cover ? '<span class="art-cover"><img src="' + esc(a.cover) + '" alt="" loading="lazy"></span>' : '<span class="art-side">' + icon("doc") + "</span>") +
      '<span class="art-body"><div class="art-k">X Article</div><div class="art-t">' + esc(a.title || "Long-form article") + "</div>" +
      (a.preview ? '<div class="art-p">' + esc(a.preview) + "</div>" : "") +
      '<div class="art-l">Read on X ' + icon("ext") + "</div></span></a>";
  }

  function quoteHTML(q) {
    if (!q) return "";
    var initial = (q.name || q.handle || "?").trim().charAt(0).toUpperCase();
    return '<div class="quote"><div class="q-head"><span class="q-av">' + esc(initial) + "</span><b>" + esc(q.name || "") + "</b>" +
      "<span>@" + esc(q.handle || "") + (q.at ? " · " + shortDate(q.at) : "") + "</span></div>" +
      (q.html ? '<div class="q-text">' + q.html + "</div>" : "") + mediaHTML(q.media, true) + articleHTML(q.article) +
      '<a class="art-l" style="margin-top:10px" href="' + esc(q.url) + '" target="_blank" rel="noopener">Open quoted post ' + icon("ext") + "</a></div>";
  }

  function metricsHTML(p) {
    var m = p.m;
    function item(cls, ic, v, label) { return '<span class="m ' + cls + '" title="' + full(v) + " " + label + '">' + icon(ic) + '<span>' + compact(v) + "</span></span>"; }
    return '<div class="p-metrics">' + item("rp", "reply", m.replies, "replies") + item("rt", "repost", m.reposts, "reposts") +
      item("lk", "like", m.likes, "likes") + item("bm", "bookmark", m.bookmarks, "bookmarks") + item("views", "views", m.views, "views") +
      '<a class="vx" href="' + esc(p.url) + '" target="_blank" rel="noopener"><span>View on X</span>' + icon("ext") + "</a></div>";
  }

  function bodyHTML(p) {
    var co = state.company, c = p.c ? campaign(p.c) : null;
    return '<div class="p-grid">' + avatarImg("p-av") + '<div class="p-main">' +
      '<div class="p-head"><span class="p-name">' + esc(co.name) + '</span><span class="p-handle">@' + esc(co.handle) + '</span><span class="p-date">· ' + fmtDate(p.at) + "</span>" +
      (c ? '<span class="p-tag">' + esc(p.stage ? c.label + " · " + p.stage : c.label) + "</span>" : "") + "</div>" +
      (p.html ? '<div class="p-text">' + p.html + "</div>" : "") +
      mediaHTML(p.media) + articleHTML(p.article) + spaceHTML(p.space) + quoteHTML(p.quoted) + metricsHTML(p) + "</div></div>";
  }

  function spaceHTML(u) {
    if (!u) return "";
    var live = /\/i\/broadcasts\//.test(u);
    return '<a class="art space" href="' + esc(u) + '" target="_blank" rel="noopener"><span class="art-side">' + icon(live ? "play" : "mic") + "</span>" +
      '<span class="art-body"><div class="art-k">' + (live ? "X Live broadcast" : "X Space") + '</div><div class="art-t">' + (live ? "Watch on X" : "Listen on X") + "</div>" +
      '<div class="art-l">' + (live ? "Viewer" : "Listener") + " counts aren’t available from X " + icon("ext") + "</div></span></a>";
  }

  function postHTML(p, rank) {
    var t = "";
    if (p.thread && p.thread.length) {
      var open = p.id === FEATURED_THREAD;
      t = '<button type="button" class="thread-toggle" aria-expanded="' + open + '">' + icon("chev") +
        '<span>' + (open ? "Hide thread" : "Show thread") + " · " + p.thread.length + " more " + (p.thread.length === 1 ? "post" : "posts") + "</span></button>" +
        '<div class="thread"' + (open ? "" : " hidden") + ">" + p.thread.map(function (r) { return '<div class="t-item">' + bodyHTML(r) + "</div>"; }).join("") + "</div>";
    }
    return '<article class="post' + (rank ? " is-top" : "") + '" id="p-' + p.id + '">' + (rank ? '<span class="rank">#' + rank + "</span>" : "") + bodyHTML(p) + t + "</article>";
  }

  // ---------- feed ----------
  function campHead(c, list, idx) {
    var span = c ? fmtDate(c.start) + " – " + fmtDate(c.end) : "";
    return '<header class="camp-head"><p class="eyebrow">' + (c ? "Campaign " + String(idx + 1).padStart(2, "0") + " · " + span : "") + "</p>" +
      "<h3>" + esc(c ? c.title : "") + "</h3>" +
      '<div class="mini-stats"><span><b>' + list.length + "</b> posts</span><span><b>" + full(sum(list, "views")) + "</b> views</span>" +
      "<span><b>" + full(sum(list, "likes")) + "</b> likes</span><span><b>" + full(sum(list, "reposts")) + "</b> reposts</span></div>" +
      (c && c.note ? '<p class="camp-note">' + esc(c.note) + "</p>" : "") + "</header>";
  }

  function renderFeed() {
    var co = state.company, out = [];
    var cams = state.campaign === "all" ? co.campaigns : [campaign(state.campaign)];
    var total = 0;
    cams.forEach(function (c) {
      var list = postsFor(c.id).slice().sort(state.sort === "views" ? byViews : byDate);
      total += list.length;
      var idx = co.campaigns.indexOf(c);
      var top = topIds(c), rest = list, extra = "";
      var cstats = (co.stats || []).filter(function (s) { return s.c === c.id; });
      if (cstats.length) extra += numbersHTML(c, cstats);
      if (c.highlight) extra += highlightHTML(c);
      var body;
      if (top.length) {
        var tp = top.map(postById).filter(Boolean);
        rest = list.filter(function (p) { return top.indexOf(p.id) < 0; });
        body = '<div class="sub-head"><span class="sub-k">' + icon("spark") + "Top " + tp.length + '</span><span class="sub-s">by views</span></div>' +
          '<div class="posts">' + tp.map(function (p, i) { return postHTML(p, i + 1); }).join("") + "</div>" +
          (rest.length ? '<div class="sub-head"><span class="sub-k">All other posts</span><span class="sub-s">' + rest.length + " · " + (state.sort === "views" ? "most viewed" : "chronological") + "</span></div>" : "");
      } else body = "";
      var lim = limits[c.id] || (rest.length > PAGE_AT ? PAGE : rest.length);
      var shown = rest.slice(0, lim);
      body += '<div class="posts">' + shown.map(function (p) { return postHTML(p); }).join("") + "</div>";
      if (shown.length < rest.length) body += '<button type="button" class="more-btn" data-more="' + c.id + '">Show ' + Math.min(PAGE, rest.length - shown.length) + " more · " + (rest.length - shown.length) + " left</button>";
      out.push('<section class="camp-sec' + (c.highlight ? " is-hl" : "") + '" data-c="' + c.id + '">' + campHead(c, list, idx) + extra + body + "</section>");
    });
    $("#feed-list").innerHTML = out.join("") || '<p class="empty">No posts.</p>';
    var label = state.campaign === "all" ? "all campaigns" : campaign(state.campaign).label;
    $("#feed-count").innerHTML = "<b>" + total + "</b> posts<span class=\"lbl\"> · " + esc(label) + "</span>";
    $$(".seg-btn").forEach(function (b) { b.setAttribute("aria-checked", String(b.dataset.sort === state.sort)); });
    observeVideos();
  }

  var PAGE_AT = 120, PAGE = 40, limits = {};
  function postById(id) { return state.company.posts.filter(function (p) { return p.id === id; })[0]; }
  function topIds(c) { return (c && c.top5) || []; }

  function numbersHTML(c, stats) {
    var groups = [], by = {};
    stats.forEach(function (s) { if (!by[s.date]) { by[s.date] = []; groups.push(s.date); } by[s.date].push(s); });
    return '<div class="wide"><div class="numbers panel"><div class="numbers-head"><div><p class="eyebrow">Numbers</p><h4>As posted by @' + esc(state.company.handle) + "</h4></div>" +
      '<span class="panel-sub">Each figure links to its source post</span></div><ol class="tl">' +
      groups.map(function (dte) {
        return '<li class="tl-row"><span class="tl-date">' + fmtDate(dte) + '</span><div class="tl-grid">' + by[dte].map(function (s) {
          return '<a class="stat-tile" href="' + esc(s.url) + '" target="_blank" rel="noopener"><span class="st-v num">' + esc(s.value) + '</span><span class="st-m">' + esc(s.metric) + '</span><span class="st-l">Source post ' + icon("ext") + "</span></a>";
        }).join("") + "</div></li>";
      }).join("") + "</ol></div></div>";
  }

  function highlightHTML(c) {
    var films = postsFor(c.id).filter(function (p) { return p.media && p.media[0] && p.media[0].video; }).sort(byDate);
    if (!films.length) return "";
    var v = sum(postsFor(c.id), "views");
    return '<div class="wide"><div class="hl-banner"><div class="hl-head"><div><p class="eyebrow">' + icon("spark") + "Highlight</p><h4>The rebrand films</h4></div>" +
      '<div class="mini-stats"><span><b>' + films.length + "</b> films</span><span><b>" + full(v) + "</b> views</span></div></div>" +
      '<div class="hl-reel">' + films.map(function (p) {
        var m = p.media[0];
        return '<figure class="hl-film" data-id="' + p.id + '"><div class="hl-media"><video muted loop playsinline preload="none" poster="' + esc(m.src || "") + '" data-src="' + esc(m.video) + '"></video>' +
          '<button type="button" class="mute-btn" aria-label="Unmute">' + icon("sound-off") + "</button></div>" +
          '<figcaption><span>' + fmtDate(p.at) + '</span><span class="num">' + icon("views") + compact(p.m.views) + "</span></figcaption></figure>";
      }).join("") + "</div></div></div>";
  }

  var io = null;
  function observeVideos() {
    if (io) io.disconnect();
    if (!("IntersectionObserver" in window)) return;
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting && en.intersectionRatio >= 0.6) {
          if (!v.src) v.src = v.dataset.src;
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        } else if (!v.paused) v.pause();
      });
    }, { threshold: [0, 0.6] });
    $$("#feed-list video").forEach(function (v) { io.observe(v); });
  }

  function bindFeed() {
    $("#feed-list").addEventListener("click", function (e) {
      var tt = e.target.closest(".thread-toggle");
      if (tt) {
        var th = tt.nextElementSibling, open = th.hidden;
        th.hidden = !open; tt.setAttribute("aria-expanded", String(open));
        tt.querySelector("span").textContent = tt.querySelector("span").textContent.replace(open ? "Show" : "Hide", open ? "Hide" : "Show");
        if (open) observeVideos();
        return;
      }
      var more = e.target.closest(".more-btn");
      if (more) {
        var cid = more.dataset.more, sec = more.closest(".camp-sec"), y = more.getBoundingClientRect().top;
        limits[cid] = (limits[cid] || PAGE) + PAGE;
        renderFeed();
        return;
      }
      var mb = e.target.closest(".mute-btn");
      if (mb) {
        var v = mb.parentNode.querySelector("video");
        v.muted = !v.muted;
        mb.innerHTML = icon(v.muted ? "sound-off" : "sound-on");
        mb.setAttribute("aria-label", v.muted ? "Unmute" : "Mute");
        if (!v.src) v.src = v.dataset.src;
        if (v.paused) v.play();
        return;
      }
      var vid = e.target.closest(".mi.is-vid video, .hl-media video");
      if (vid) { if (!vid.src) vid.src = vid.dataset.src; if (vid.paused) vid.play(); else vid.pause(); }
    });
    $$(".seg-btn").forEach(function (b) {
      b.addEventListener("click", function () { state.sort = b.dataset.sort; writeHash(); renderFeed(); });
    });
  }

  // ---------- charts ----------
  function monthKeys() {
    var s = d(state.company.window.start), e = d(state.company.window.end), out = [];
    var y = s.getUTCFullYear(), m = s.getUTCMonth();
    while (y < e.getUTCFullYear() || (y === e.getUTCFullYear() && m <= e.getUTCMonth())) {
      out.push(y + "-" + String(m + 1).padStart(2, "0")); m++; if (m > 11) { m = 0; y++; }
    }
    return out;
  }
  function renderCharts() {
    var list = postsFor(state.campaign), keys = monthKeys();
    var vals = keys.map(function (k) { return list.filter(function (p) { return p.at.slice(0, 7) === k; }).reduce(function (a, p) { return a + n(p.m.views); }, 0); });
    var max = Math.max.apply(null, vals.concat([1]));
    var box = $("#month-chart"), W = Math.max(280, Math.round(box.clientWidth || 640)), H = W < 480 ? 220 : 260, top = 26, bottom = 30, chartH = H - top - bottom, gap = W < 480 ? 6 : 14, bw = (W - gap * (keys.length - 1)) / keys.length;
    var nice = Math.pow(10, Math.floor(Math.log10(max))), step = Math.ceil(max / nice / 4) * nice / 1, gmax = step * 4;
    if (gmax < max) gmax = max;
    var g = "";
    for (var i = 1; i <= 3; i++) { var gy = top + chartH - chartH * i / 4; g += '<line class="grid" x1="0" x2="' + W + '" y1="' + gy + '" y2="' + gy + '"/>'; }
    var every = Math.max(1, Math.ceil(44 / (bw + gap))), showVals = bw >= 28, rx = Math.min(6, Math.round(bw / 4)), imax = vals.indexOf(Math.max.apply(null, vals));
    var bars = keys.map(function (k, i) {
      var v = vals[i], h = v ? Math.max(3, chartH * v / gmax) : 0, x = i * (bw + gap), y = top + chartH - h;
      var mo = MONTHS[+k.slice(5) - 1], yr = k.slice(2, 4);
      return '<g class="col"><title>' + mo + " 20" + yr + ": " + full(v) + ' views</title><rect class="bar-bg" x="' + x + '" y="' + top + '" width="' + bw + '" height="' + chartH + '" rx="' + rx + '"/>' +
        (h ? '<rect class="bar" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + h + '" rx="' + rx + '"/>' : "") +
        ((showVals || i === imax) && v ? '<text class="val" x="' + (x + bw / 2) + '" y="' + (y - 8) + '" text-anchor="middle">' + compact(v) + "</text>" : "") +
        (i % every === 0 ? '<text class="lbl" x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + mo + (every > 1 || mo === "Jan" || i === 0 ? " ’" + yr : "") + "</text>" : "") + "</g>";
    }).join("");
    $("#month-chart").innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Monthly views"><defs><linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f26f7c"/><stop offset="1" stop-color="#b44a5c" stop-opacity=".75"/></linearGradient></defs>' + g + bars + "</svg>";
    $("#month-sub").textContent = (state.campaign === "all" ? "All campaigns" : campaign(state.campaign).label) + " · " + full(sum(list, "views")) + " views";

    var rows = state.company.campaigns.map(function (c) { return { c: c, v: sum(postsFor(c.id), "views") }; }).sort(function (a, b) { return b.v - a.v; });
    var cmax = rows[0] ? rows[0].v : 1;
    var el = $("#camp-chart");
    el.classList.toggle("has-sel", state.campaign !== "all");
    el.innerHTML = rows.map(function (r) {
      return '<button type="button" class="camp-row' + (r.c.id === state.campaign ? " sel" : "") + '" data-c="' + r.c.id + '" title="' + full(r.v) + ' views">' +
        '<span class="nm">' + esc(r.c.label) + '</span><span class="track"><span class="fill" style="transform:scaleX(' + (r.v / cmax).toFixed(4) + ')"></span></span>' +
        '<span class="vv">' + compact(r.v) + "</span></button>";
    }).join("");
  }

  // ---------- coverflow ----------
  var cf = { list: [], active: 0 };
  function cardHTML(p, i) {
    var c = campaign(p.c), m = (p.media || [])[0], hasVid = !!(m && m.video);
    var artCover = !m && p.article && p.article.cover;
    if (artCover) m = { t: "photo", src: p.article.cover };
    var isText = !m;
    var top = '<div class="cf-top"><span class="chip"><span class="dot"></span>' + esc(c.label) + "</span>" +
      '<span class="chip">' + shortDate(p.at) + " ’" + p.at.slice(2, 4) + "</span></div>";
    var metrics = '<div class="cf-metrics"><span title="' + full(p.m.likes) + ' likes">' + icon("like") + compact(p.m.likes) + "</span>" +
      '<span title="' + full(p.m.reposts) + ' reposts">' + icon("repost") + compact(p.m.reposts) + "</span>" +
      '<span title="' + full(p.m.replies) + ' replies">' + icon("reply") + compact(p.m.replies) + "</span>" +
      '<span class="v" title="' + full(p.m.views) + ' views">' + icon("views") + compact(p.m.views) + "</span></div>";
    var who = '<div class="cf-who"><img src="' + esc(state.company.avatar) + '" alt=""><b>' + esc(state.company.name) + "</b><span>@" + esc(state.company.handle) + "</span></div>";
    var inner;
    if (isText) {
      var q;
      if (p.article) {
        q = '<div class="cf-quote"><div class="kicker">' + icon("doc") + "X Article</div><h3>" + esc(p.article.title || "Long-form article") + "</h3>" +
          '<span class="readlink">Read on X ' + icon("ext") + "</span></div>";
      } else if (!p.plain && p.space) {
        var lv = /\/i\/broadcasts\//.test(p.space);
        q = '<div class="cf-quote"><div class="kicker">' + icon(lv ? "play" : "mic") + (lv ? "X Live broadcast</div><h3>Watch on X</h3></div>" : "X Space</div><h3>Listen on X</h3></div>");
      } else if (!p.plain && p.link) {
        q = '<div class="cf-quote"><div class="kicker">' + icon("ext") + "Link post</div><h3>" + esc(p.link) + "</h3></div>";
      } else {
        var txt = p.plain || (p.quoted ? p.quoted.html.replace(/<[^>]+>/g, " ") : "");
        q = '<div class="cf-quote"><span class="mark" aria-hidden="true">“</span><p>' + esc(txt) + "</p></div>";
      }
      inner = top + q + '<div class="cf-body">' + who + metrics + "</div>";
    } else {
      var media = hasVid
        ? '<video muted loop playsinline preload="none" poster="' + esc(m.src || "") + '" data-src="' + esc(m.video) + '"></video>'
        : '<img src="' + esc(m.src) + '" alt="" loading="lazy" decoding="async" draggable="false">';
      inner = '<div class="cf-media">' + media + '</div><div class="cf-shade"></div>' + top +
        (m.t !== "photo" ? '<span class="cf-play" aria-hidden="true">' + icon("play") + "</span>" : "") +
        (hasVid ? '<button type="button" class="cf-sound" aria-label="Unmute">' + icon("sound-off") + "</button>" : "") +
        '<div class="cf-body">' + who +
        (artCover ? '<div class="cf-art"><span class="kicker">' + icon("doc") + 'X Article</span><h3>' + esc(p.article.title || "Long-form article") + "</h3></div>"
          : (p.plain ? '<p class="cf-text">' + esc(p.plain) + "</p>" : "")) + metrics + "</div>";
    }
    return '<article class="cf-card' + (isText ? " is-text" : "") + (hasVid ? " has-video" : "") + '" data-i="' + i + '" data-id="' + p.id + '" aria-label="' + esc(c.label + ", " + fmtDate(p.at) + ", " + full(p.m.views) + " views") + '">' + inner + "</article>";
  }
  function renderPills() {
    var co = state.company;
    $("#pills").innerHTML = [{ id: "all", label: "All" }].concat(co.campaigns).map(function (c) {
      return '<button type="button" class="pill" role="tab" data-c="' + c.id + '" aria-selected="' + (c.id === state.campaign) + '">' + esc(c.label) + "</button>";
    }).join("");
  }
  function renderCarousel() {
    var cc = state.campaign === "all" ? null : campaign(state.campaign);
    var t5 = topIds(cc).map(postById).filter(Boolean);
    cf.list = t5.length ? t5 : postsFor(state.campaign).slice().sort(byViews).slice(0, 12);
    cf.active = 0;
    $("#cf-track").innerHTML = cf.list.map(cardHTML).join("");
    layoutCarousel();
  }
  function layoutCarousel() {
    var cards = $$(".cf-card"), N = cards.length;
    var cw = cards[0] ? cards[0].offsetWidth : 340;
    var mobile = window.innerWidth < 760;
    var steps = mobile ? [0, 0.74, 1.3, 1.75] : [0, 0.76, 1.38, 1.9];
    cards.forEach(function (el, i) {
      var o = i - cf.active;
      if (N > 2) { if (o > N / 2) o -= N; if (o < -N / 2) o += N; }
      var a = Math.abs(o), sg = o < 0 ? -1 : 1;
      var x = a === 0 ? 0 : sg * cw * (steps[Math.min(a, 3)] + (a > 3 ? (a - 3) * 0.4 : 0));
      var z = -a * 150, ry = a === 0 ? 0 : -sg * 34, sc = a === 0 ? 1 : 0.94;
      el.style.transform = "translate3d(" + x.toFixed(1) + "px,0," + z + "px) rotateY(" + ry + "deg) scale(" + sc + ")";
      el.style.opacity = a === 0 ? 1 : a === 1 ? 0.92 : a === 2 ? 0.6 : a === 3 ? 0.28 : 0;
      el.style.filter = a === 0 ? "none" : "brightness(" + (a === 1 ? 0.6 : 0.42) + ")";
      el.style.zIndex = String(20 - a);
      el.dataset.a = String(Math.min(a, 4));
      el.style.pointerEvents = a > 3 ? "none" : "auto";
      el.classList.toggle("is-active", a === 0);
      el.setAttribute("aria-hidden", String(a !== 0));
      var v = el.querySelector("video");
      if (v) {
        if (a === 0) {
          if (!v.src) v.src = v.dataset.src;
          var pr = v.play();
          el.classList.add("is-playing");
          if (pr && pr.catch) pr.catch(function () { el.classList.remove("is-playing"); });
        } else { if (!v.paused) v.pause(); el.classList.remove("is-playing"); }
      }
    });
    $("#cf-count").innerHTML = N ? "<b>" + (cf.active + 1) + "</b> / " + N : "";
  }
  function slideEvent(how) {
    var p = cf.list[cf.active];
    try { document.dispatchEvent(new CustomEvent("pf:slide", { detail: { id: p && p.id, index: cf.active + 1, campaign: state.campaign, how: how } })); } catch (e) {}
  }
  function go(delta, how) {
    var N = cf.list.length; if (!N) return;
    cf.active = (cf.active + delta + N) % N; layoutCarousel(); slideEvent(how || "button");
  }
  function jumpToPost(id) {
    var el = document.getElementById("p-" + id);
    if (!el) {
      var p = postById(id); if (!p) return;
      limits[p.c] = 100000; renderFeed();
      el = document.getElementById("p-" + id); if (!el) return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.add("flash");
    setTimeout(function () { el.classList.remove("flash"); }, 1800);
  }
  function bindCarousel() {
    $("#cf-prev").addEventListener("click", function () { go(-1); });
    $("#cf-next").addEventListener("click", function () { go(1); });
    var box = $("#cf");
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(-1, "key"); e.preventDefault(); }
      if (e.key === "ArrowRight") { go(1, "key"); e.preventDefault(); }
    });
    var sx = null, sy = 0, moved = false;
    box.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; moved = false; });
    box.addEventListener("pointermove", function (e) { if (sx !== null && Math.abs(e.clientX - sx) > 8) moved = true; });
    box.addEventListener("pointerup", function (e) {
      if (sx === null) return;
      var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { go(dx < 0 ? 1 : -1, "swipe"); }
    });
    box.addEventListener("pointercancel", function () { sx = null; });
    box.addEventListener("click", function (e) {
      if (moved) { moved = false; return; }
      var snd = e.target.closest(".cf-sound");
      if (snd) {
        var v = snd.parentNode.querySelector("video"); v.muted = !v.muted;
        snd.innerHTML = icon(v.muted ? "sound-off" : "sound-on"); snd.setAttribute("aria-label", v.muted ? "Unmute" : "Mute");
        return;
      }
      var card = e.target.closest(".cf-card"); if (!card) return;
      var i = +card.dataset.i;
      if (i !== cf.active) { cf.active = i; layoutCarousel(); slideEvent("card"); }
      else jumpToPost(card.dataset.id);
    });
    $("#pills").addEventListener("click", function (e) {
      var p = e.target.closest(".pill"); if (p) setCampaign(p.dataset.c, false);
    });
    var tabs = $("#tabs");
    function tabFade() {
      tabs.classList.toggle("fade-r", tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 4);
      tabs.classList.toggle("fade-l", tabs.scrollLeft > 4);
    }
    tabs.addEventListener("scroll", tabFade, { passive: true }); tabFade();
    window.addEventListener("resize", tabFade);
    var rt, lastW = window.innerWidth; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { layoutCarousel(); if (window.innerWidth !== lastW) { lastW = window.innerWidth; renderCharts(); } }, 120); });
  }

  // ---------- state changes ----------
  function setCampaign(id, scrollToFeed) {
    if (id !== "all" && !campaign(id)) id = "all";
    state.campaign = id; limits = {};
    writeHash(); syncTabs(); renderCarousel(); renderCharts(); renderFeed();
    if (scrollToFeed) {
      var feed = $("#feed"), navH = $("#nav").offsetHeight;
      if (window.scrollY > feed.offsetTop - navH - 20) window.scrollTo({ top: feed.offsetTop - navH, behavior: "smooth" });
    }
  }
  function setCompany(id) {
    state.company = DATA.companies.filter(function (c) { return c.id === id; })[0] || DATA.companies[0];
    state.campaign = "all";
    renderAll(); writeHash();
  }
  function renderAll() { renderNav(); renderHero(); renderPills(); renderCarousel(); renderCharts(); renderFeed(); syncTabs(); }

  function init() {
    if (!DATA.companies.length) return;
    readHash();
    state.company = DATA.companies.filter(function (c) { return c.id === state.companyId; })[0] || DATA.companies[0];
    if (state.campaign !== "all" && !campaign(state.campaign)) state.campaign = "all";
    renderAll();
    bindCompany(); bindCarousel(); bindFeed();
    $("#tabs").addEventListener("click", function (e) { var t = e.target.closest(".tab"); if (t) setCampaign(t.dataset.c, true); });
    $("#camp-chart").addEventListener("click", function (e) { var r = e.target.closest(".camp-row"); if (r) setCampaign(r.dataset.c === state.campaign ? "all" : r.dataset.c, false); });
    document.documentElement.style.setProperty("--nav-h", $("#nav").offsetHeight + "px");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
