/* Growth Portfolio: Contact me slide-over. Calendly + optional Value Exchange subscribe. */
(function () {
  "use strict";
  var KEY = "pf-contact";
  var CAL_URL = "https://calendly.com/shashank22sst/30min";
  var CAL_THEME = "?hide_gdpr_banner=1&hide_event_type_details=1&background_color=09090a&text_color=eceeea&primary_color=f26f7c";
  var SUB_ACTION = "https://thevalueexchange.substack.com/api/v1/free?nojs=true";
  var TARGETS = [
    "UGC and creator campaigns",
    "Social growth (X and other channels)",
    "Cult and community building",
    "Branding and narrative",
    "Rebrand or launch moment",
    "User acquisition",
    "Retention",
    "Product usage (DAU, WAU, MAU)",
    "Revenue",
    "Fundraising, TGE, or node-sale GTM",
    "Other"
  ];
  var ROLES = ["Founder", "Co-founder", "CEO", "CTO", "CMO / Head of Marketing", "Head of Growth", "Community Lead", "Investor", "Other"];
  var root, sheet, form, lastFocus, step = 1, booked = false;

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  function fire(name) {
    try { document.dispatchEvent(new CustomEvent("pf:contact", { detail: { event: name } })); } catch (e) {}
  }

  function load() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || "null") || {}; } catch (e) { return {}; }
  }
  function save(data) {
    try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }

  function readForm() {
    var targets = $all("input[name=target]:checked", form).map(function (i) { return i.value; });
    var otherOn = targets.indexOf("Other") >= 0;
    var other = ($("#cp-target-other") || {}).value || "";
    return {
      name: ($("#cp-name") || {}).value.trim(),
      designation: ($("#cp-role") || {}).value,
      project: ($("#cp-project") || {}).value.trim(),
      link: ($("#cp-link") || {}).value.trim(),
      targets: targets,
      targetOther: otherOn ? other.trim() : "",
      lookslike: ($("#cp-looks") || {}).value.trim(),
      email: ($("#cp-email") || {}).value.trim(),
      x: ($("#cp-x") || {}).value.trim(),
      telegram: ($("#cp-tg") || {}).value.trim(),
      newsletter: !!($("#cp-news") || {}).checked
    };
  }

  function persist() { save(readForm()); }

  function fillForm(d) {
    if (!d) return;
    if (d.name) $("#cp-name").value = d.name;
    if (d.designation) $("#cp-role").value = d.designation;
    if (d.project) $("#cp-project").value = d.project;
    if (d.link) $("#cp-link").value = d.link;
    if (d.lookslike) $("#cp-looks").value = d.lookslike;
    if (d.email) $("#cp-email").value = d.email;
    if (d.x) $("#cp-x").value = d.x;
    if (d.telegram) $("#cp-tg").value = d.telegram;
    $("#cp-news").checked = d.newsletter !== false;
    (d.targets || []).forEach(function (t) {
      var box = form.querySelector('input[name=target][value="' + t.replace(/"/g, "") + '"]');
      if (box) box.checked = true;
    });
    if (d.targetOther) $("#cp-target-other").value = d.targetOther;
    toggleOther();
  }

  function toggleOther() {
    var on = !!form.querySelector('input[name=target][value="Other"]:checked');
    var wrap = $("#cp-other-wrap");
    if (wrap) wrap.hidden = !on;
  }

  function summary(d) {
    var lines = [];
    if (d.designation) lines.push("Role: " + d.designation);
    if (d.project || d.link) {
      lines.push("Project: " + [d.project, d.link].filter(Boolean).join(" — "));
    }
    var t = (d.targets || []).map(function (x) {
      return x === "Other" && d.targetOther ? "Other (" + d.targetOther + ")" : x;
    });
    if (t.length) lines.push("Targets: " + t.join("; "));
    if (d.lookslike) lines.push("90 days: " + d.lookslike);
    if (d.x) lines.push("X: " + d.x);
    if (d.telegram) lines.push("Telegram: " + d.telegram);
    var s = lines.join("\n");
    return s.length > 1800 ? s.slice(0, 1790) + "…" : s;
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  function showErr(msg) {
    var el = $("#cp-err");
    el.textContent = msg || "";
    el.hidden = !msg;
    if (msg && el.scrollIntoView) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function validate() {
    var d = readForm();
    $all("[aria-invalid]", form).forEach(function (el) { el.removeAttribute("aria-invalid"); });
    if (!d.name) { $("#cp-name").setAttribute("aria-invalid", "true"); $("#cp-name").focus(); showErr("A name helps me know who I'm talking to."); return null; }
    if (!d.email || !validEmail(d.email)) { $("#cp-email").setAttribute("aria-invalid", "true"); $("#cp-email").focus(); showErr("I'll need a real email so the calendar invite can find you."); return null; }
    if (!d.targets.length) { showErr("Pick at least one thing you'd like to work on in the next 30–90 days."); $("#cp-targets").setAttribute("aria-invalid", "true"); $("#cp-targets").querySelector("input").focus(); return null; }
    if (d.targets.indexOf("Other") >= 0 && !d.targetOther) { $("#cp-target-other").setAttribute("aria-invalid", "true"); $("#cp-target-other").focus(); showErr("What's the other target?"); return null; }
    showErr("");
    return d;
  }

  function focusables() {
    return $all("a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])", sheet)
      .filter(function (el) { return el.offsetParent !== null && !el.closest("[hidden]"); });
  }

  function trap(e) {
    if (e.key !== "Tab") return;
    var list = focusables();
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function setStep(n) {
    step = n;
    $all(".cp-step", sheet).forEach(function (el) {
      el.hidden = el.getAttribute("data-step") !== String(n);
    });
    var title = $("#cp-title");
    if (title) title.textContent = n === 3 ? "You're booked" : n === 2 ? "Pick a time" : "Contact me";
    var back = $("#cp-back");
    if (back) back.hidden = n !== 2;
    if (n === 2 && back) back.focus();
    else if (n === 1) {
      var nm = $("#cp-name");
      if (nm) nm.focus();
    } else if (n === 3) {
      var done = $("#cp-done");
      if (done) done.focus();
    }
  }

  function openPanel() {
    lastFocus = document.activeElement;
    root.hidden = false;
    document.documentElement.classList.add("cp-open");
    requestAnimationFrame(function () { root.classList.add("is-open"); });
    booked = false;
    setStep(1);
    fillForm(load());
    fire("contact_open");
    var nm = $("#cp-name");
    if (nm) nm.focus();
  }

  function closePanel() {
    root.classList.remove("is-open");
    document.documentElement.classList.remove("cp-open");
    persist();
    setTimeout(function () {
      if (!root.classList.contains("is-open")) root.hidden = true;
    }, 280);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function subscribe(email) {
    var iframe = $("#cp-sub-fr");
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.name = "cp-sub-fr";
      iframe.id = "cp-sub-fr";
      iframe.title = "Value Exchange subscribe";
      iframe.setAttribute("aria-hidden", "true");
      iframe.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
      document.body.appendChild(iframe);
    }
    var f = document.createElement("form");
    f.method = "POST";
    f.action = SUB_ACTION;
    f.target = "cp-sub-fr";
    f.acceptCharset = "UTF-8";
    f.style.display = "none";
    function field(n, v) {
      var i = document.createElement("input");
      i.type = "hidden"; i.name = n; i.value = v; f.appendChild(i);
    }
    field("email", email);
    field("source", "embed");
    field("first_url", location.href);
    field("current_url", location.href);
    document.body.appendChild(f);
    f.submit();
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 3000);
    // also a no-cors fetch, same payload the official embed uses, in case the iframe is later blocked
    try {
      var body = new URLSearchParams({ email: email, source: "embed", first_url: location.href, current_url: location.href });
      fetch(SUB_ACTION, { method: "POST", mode: "no-cors", credentials: "omit", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body });
    } catch (e) {}
  }

  function loadWidget(cb) {
    if (window.Calendly && window.Calendly.initInlineWidget) return cb();
    var existing = document.querySelector('script[src*="assets.calendly.com/assets/external/widget.js"]');
    if (existing) {
      existing.addEventListener("load", cb);
      return;
    }
    var s = document.createElement("script");
    s.src = "https://assets.calendly.com/assets/external/widget.js";
    s.async = true;
    s.onload = cb;
    s.onerror = function () {
      $("#cp-cal").innerHTML = '<p class="cp-err" style="display:block">Calendly didn’t load. <a href="' + CAL_URL + '" target="_blank" rel="noopener">Open the booking page instead</a>.</p>';
    };
    document.head.appendChild(s);
  }

  function showCalendly(d) {
    var host = $("#cp-cal");
    host.innerHTML = "";
    loadWidget(function () {
      if (!window.Calendly) return;
      window.Calendly.initInlineWidget({
        url: CAL_URL + CAL_THEME,
        parentElement: host,
        prefill: {
          name: d.name,
          email: d.email,
          customAnswers: { a1: summary(d) }
        }
      });
    });
  }

  function onScheduled() {
    if (booked) return;
    booked = true;
    fire("contact_booked");
    setStep(3);
    $("#cp-done").focus();
  }

  function markup() {
    var roles = '<option value="">Select one</option>' + ROLES.map(function (r) {
      return '<option value="' + r + '">' + r + "</option>";
    }).join("");
    var boxes = TARGETS.map(function (t, i) {
      var id = "cp-t" + i;
      return '<label class="cp-check" for="' + id + '"><input type="checkbox" name="target" id="' + id + '" value="' + t + '"><span>' + t + "</span></label>";
    }).join("");
    return (
      '<div class="cp-overlay" data-cp-close tabindex="-1"></div>' +
      '<aside class="cp-sheet" role="dialog" aria-modal="true" aria-labelledby="cp-title" id="contact-panel">' +
        '<header class="cp-head">' +
          '<button type="button" class="cp-back" id="cp-back" hidden>Back</button>' +
          '<h2 class="cp-title" id="cp-title">Contact me</h2>' +
          '<button type="button" class="cp-x" data-cp-close aria-label="Close">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          "</button>" +
        "</header>" +
        '<div class="cp-step" data-step="1">' +
          '<p class="cp-intro">Tell me a bit about what you’re building so I show up to the call with ideas, not small talk.</p>' +
          '<form class="cp-form" id="cp-form" novalidate>' +
            '<div class="cp-fields">' +
            '<label class="cp-field"><span>Name <em>*</em></span><input id="cp-name" name="name" type="text" autocomplete="name" required></label>' +
            '<label class="cp-field"><span>Designation</span><select id="cp-role" name="designation">' + roles + "</select></label>" +
            '<div class="cp-row">' +
              '<label class="cp-field"><span>Project / company</span><input id="cp-project" name="project" type="text" autocomplete="organization"></label>' +
              '<label class="cp-field"><span>Link</span><input id="cp-link" name="link" type="text" inputmode="url" placeholder="https://" autocomplete="url"></label>' +
            "</div>" +
            '<fieldset class="cp-field" id="cp-targets">' +
              "<legend>What would the next 30–90 days be about? <em>*</em></legend>" +
              '<div class="cp-checks">' + boxes + "</div>" +
              '<div class="cp-other" id="cp-other-wrap" hidden><input id="cp-target-other" name="target_other" type="text" placeholder="A short note on the other target" maxlength="140"></div>' +
            "</fieldset>" +
            '<label class="cp-field"><span>What would a good 90 days look like? <small>optional one-liner</small></span><input id="cp-looks" name="lookslike" type="text" maxlength="280" placeholder="e.g. a tight UGC run and a community that actually talks"></label>' +
            '<label class="cp-field"><span>Email <em>*</em></span><input id="cp-email" name="email" type="email" autocomplete="email" inputmode="email" required></label>' +
            '<div class="cp-row">' +
              '<label class="cp-field"><span>X handle <small>optional</small></span><input id="cp-x" name="x" type="text" placeholder="@handle" autocomplete="off"></label>' +
              '<label class="cp-field"><span>Telegram <small>optional</small></span><input id="cp-tg" name="telegram" type="text" placeholder="@handle" autocomplete="off"></label>' +
            "</div>" +
            '<label class="cp-news" for="cp-news"><input type="checkbox" id="cp-news" name="newsletter" checked><span>Also subscribe me to <a href="https://thevalueexchange.substack.com" target="_blank" rel="noopener">Value Exchange</a>, my newsletter.</span></label>' +
            '</div><div class="cp-foot"><p class="cp-err" id="cp-err" role="alert" hidden></p>' +
            '<button type="submit" class="cp-go">Continue</button></div>' +
          "</form>" +
        "</div>" +
        '<div class="cp-step" data-step="2" hidden>' +
          '<p class="cp-intro">Grab a 30-minute slot. Your answers come with me.</p>' +
          '<div class="cp-cal" id="cp-cal"></div>' +
        "</div>" +
        '<div class="cp-step" data-step="3" hidden>' +
          '<div class="cp-thanks">' +
            "<p>Nice — you're on the calendar. I'll show up having actually read what you sent.</p>" +
            '<button type="button" class="cp-go" id="cp-done" data-cp-close>Close</button>' +
          "</div>" +
        "</div>" +
      "</aside>"
    );
  }

  function bind() {
    root = document.createElement("div");
    root.className = "cp-root";
    root.id = "contact-root";
    root.hidden = true;
    root.innerHTML = markup();
    document.body.appendChild(root);
    sheet = $("#contact-panel", root);
    form = $("#cp-form", root);

    document.addEventListener("click", function (e) {
      var openBtn = e.target.closest && e.target.closest("[data-contact-open], #contact-open, .nav-contact");
      if (openBtn) { e.preventDefault(); openPanel(); return; }
      if (e.target.closest && e.target.closest("[data-cp-close]")) { e.preventDefault(); closePanel(); }
    });
    document.addEventListener("keydown", function (e) {
      if (!root.classList.contains("is-open")) return;
      if (e.key === "Escape") { e.preventDefault(); closePanel(); }
      else trap(e);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = validate();
      if (!d) return;
      persist();
      if (d.newsletter && d.email) subscribe(d.email);
      $("#cp-back").hidden = false;
      setStep(2);
      showCalendly(d);
      fire("contact_continue");
    });
    form.addEventListener("input", persist);
    form.addEventListener("change", function () { toggleOther(); persist(); });
    $("#cp-back").addEventListener("click", function () {
      persist();
      $("#cp-cal").innerHTML = "";
      $("#cp-back").hidden = true;
      booked = false;
      setStep(1);
    });
    window.addEventListener("message", function (e) {
      var data = e.data;
      if (!data) return;
      var ev = typeof data === "string" ? data : data.event;
      if (ev === "calendly.event_scheduled") onScheduled();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
