/* Growth Portfolio: light PostHog custom events.
   Autocapture already records every click, pageview, pageleave (time on page + scroll depth) and replay;
   these named events only add the "which brand / which post / which section" detail. */
(function () {
  "use strict";
  if (!window.posthog) return; // not loaded (file:// or offline copy)
  var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  var brand = page === "index" ? null : page;
  function cap(name, props) {
    props = props || {};
    props.page = page;
    if (brand && !props.brand) props.brand = brand;
    try { window.posthog.capture(name, props); } catch (e) {} // look up each time: the stub is replaced once the library loads
  }
  function postIdOf(el) {
    var c = el && el.closest("[data-id]");
    if (c) return c.getAttribute("data-id");
    var p = el && el.closest("[id^='p-']");
    return p ? p.id.slice(2) : null;
  }
  function sectionOf(el) {
    var s = el.closest("section[id], [id='showcase'], [id='traction'], [id='feed'], header");
    return s ? (s.id || s.tagName.toLowerCase()) : null;
  }

  // ---- one delegated click listener (capture phase: runs before app handlers re-render the clicked node)
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // brand card / brand switcher
    var card = t.closest(".co-card");
    if (card) {
      var a = card.querySelector(".co-link");
      var b = a ? (a.getAttribute("href") || "").replace(/\.html.*$/, "") : null;
      if (!t.closest("a[href*='x.com']")) cap("brand_card_clicked", { target_brand: b, source: "brand_grid" });
    }
    var opt = t.closest(".company-opt");
    if (opt) cap("brand_card_clicked", { target_brand: opt.getAttribute("data-co") || (opt.getAttribute("href") || "").replace(/\.html.*$/, ""), source: "switcher" });

    // outbound to X
    var link = t.closest("a[href]");
    if (link) {
      var href = link.getAttribute("href") || "";
      if (/^https?:\/\/(www\.)?(x|twitter)\.com\//i.test(href)) {
        var m = href.match(/\/status\/(\d+)/), cm = href.match(/\/i\/communities\/(\d+)/);
        cap("outbound_x_click", {
          post_id: m ? m[1] : null,
          target_type: m ? "post" : cm ? "community" : /\/i\/(spaces|broadcasts)\//.test(href) ? "space" : "profile",
          community_id: cm ? cm[1] : null,
          section: sectionOf(link), url: href
        });
      }
    }

    // filters, sort, paging
    var f = t.closest(".tab[data-c], .pill[data-c], .camp-row[data-c], .seg-btn[data-sort], .more-btn[data-more]");
    if (f) {
      var kind = f.classList.contains("tab") ? "campaign_tab" : f.classList.contains("pill") ? "carousel_filter"
        : f.classList.contains("camp-row") ? "chart_row" : f.classList.contains("seg-btn") ? "sort" : "show_more";
      cap("filter_used", { filter: kind, value: f.getAttribute("data-c") || f.getAttribute("data-sort") || f.getAttribute("data-more") });
      if (window.__pfWatch) setTimeout(window.__pfWatch, 700);
    }

    // user-started video playback / sound (autoplaying muted loops are not counted)
    var snd = t.closest(".cf-sound, .mute-btn, .film-sound");
    var vidEl = snd ? snd.parentNode.querySelector("video") : t.closest(".mi.is-vid video, .hl-media video, .film video");
    if (vidEl) {
      var surface = t.closest(".cf-card") ? "carousel" : t.closest(".film") ? "landing_films" : t.closest(".hl-film") ? "rebrand_reel" : "feed";
      var film = t.closest(".film"), pid = postIdOf(vidEl), fb = film ? film.getAttribute("data-brand") : null;
      setTimeout(function () { // read the state after the app has toggled it
        var action = snd ? (vidEl.muted ? null : "sound_on") : (vidEl.paused ? null : "play");
        if (action) cap("video_played", { post_id: pid, surface: surface, action: action, film_brand: fb });
      }, 0);
    }
  }, true);

  // carousel slide changes (dispatched by app.js only for user navigation)
  document.addEventListener("pf:slide", function (e) {
    var d = e.detail || {};
    cap("carousel_slide_viewed", { post_id: d.id, index: d.index, campaign: d.campaign, how: d.how });
  });


  document.addEventListener("pf:contact", function (e) {
    var ev = e.detail && e.detail.event;
    if (ev === "contact_open" || ev === "contact_continue" || ev === "contact_booked") cap(ev);
  });

  // highlight sections seen (once per page view, when the section reaches the upper 60% of the screen)
  if ("IntersectionObserver" in window) {
    var seen = {};
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (!x.isIntersecting) return;
        var key = x.target.getAttribute("data-track") || x.target.id;
        if (seen[key]) return;
        seen[key] = 1; io.unobserve(x.target);
        cap("highlight_section_viewed", { section: key });
      });
    }, { rootMargin: "0px 0px -40% 0px", threshold: 0 });
    function watch() {
      ["brands", "films", "launches", "money", "product", "ugc", "showcase", "traction"].forEach(function (id) {
        var el = document.getElementById(id); if (el) io.observe(el);
      });
      document.querySelectorAll(".hl-banner, .numbers").forEach(function (el) {
        if (!el.getAttribute("data-track")) el.setAttribute("data-track", el.classList.contains("hl-banner") ? "rebrand_highlight" : "numbers_timeline");
        io.observe(el);
      });
    }
    window.__pfWatch = watch;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(watch, 300); });
    else setTimeout(watch, 300);
  }
})();
