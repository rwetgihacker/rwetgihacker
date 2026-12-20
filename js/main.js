/* ==========================================================================
   RWETGI - main.js
   Search, mobile menu, small page helpers. No frameworks, no build step.
   ========================================================================== */

(function () {
  "use strict";

  var body = document.body;
  var ROOT = body.getAttribute("data-root") || "";   // "" on the homepage, "../" in folders

  /* --- Category pages the search reads through. Add new folders here. --- */
  var SOURCES = [
    "hackthebox/",
    "zeropointsecurity/",
    "alteredsecurity/",
    "thesecopsgroups/",
    "portswigger/"
  ];

  /* =============================== search =============================== */

  var index = null;
  var pending = null;

  function loadIndex() {
    if (index) { return Promise.resolve(index); }
    if (pending) { return pending; }

    pending = Promise.all(SOURCES.map(function (src) {
      return fetch(ROOT + src)
        .then(function (r) { return r.ok ? r.text() : ""; })
        .catch(function () { return ""; });
    })).then(function (pages) {
      var items = [];

      pages.forEach(function (html, i) {
        if (!html) { return; }
        var doc = new DOMParser().parseFromString(html, "text/html");
        var base = ROOT + SOURCES[i];

        Array.prototype.forEach.call(doc.querySelectorAll(".product"), function (el) {
          var titleEl = el.querySelector(".product-title");
          var brand = el.querySelector(".product-brand");
          var prices = el.querySelectorAll(".price-value");

          // strip the badge ("Latest", "Updated") so it stays out of the results
          var title = "";
          if (titleEl) {
            var copy = titleEl.cloneNode(true);
            Array.prototype.forEach.call(copy.querySelectorAll(".badge"), function (b) {
              b.parentNode.removeChild(b);
            });
            title = copy.textContent;
          }

          var priceText = Array.prototype.map.call(prices, function (p) {
            return p.textContent.trim();
          }).join(" / ");

          items.push({
            title: title.replace(/\s+/g, " ").trim(),
            brand: brand ? brand.textContent.trim() : "",
            price: priceText,
            keys: (el.getAttribute("data-keys") || "").toLowerCase(),
            url: base + (el.id ? "#" + el.id : "")
          });
        });
      });

      index = items;
      return items;
    });

    return pending;
  }

  function find(q) {
    var query = q.trim().toLowerCase();
    if (!query || !index) { return []; }
    var tokens = query.split(/\s+/);

    var hits = index.filter(function (item) {
      var hay = (item.title + " " + item.brand + " " + item.keys + " " + item.price).toLowerCase();
      return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
    });

    // exact / prefix matches on the exam code come first
    hits.sort(function (a, b) {
      return b.keys.split(" ").filter(function (k) { return query === k; }).length -
             a.keys.split(" ").filter(function (k) { return query === k; }).length;
    });

    return hits;
  }

  function render(box, items, q) {
    box.innerHTML = "";

    if (!q.trim()) { box.hidden = true; return; }
    box.hidden = false;

    if (!items.length) {
      var empty = document.createElement("p");
      empty.className = "result-empty";
      empty.textContent = 'No exam found for "' + q + '". Try CPTS, CWES, CRTO, CRTP, BSCP…';
      box.appendChild(empty);
      return;
    }

    items.slice(0, 8).forEach(function (item) {
      var a = document.createElement("a");
      a.className = "result";
      a.href = item.url;
      a.setAttribute("role", "option");

      var t = document.createElement("span");
      t.className = "result-title";
      t.textContent = item.title;

      var m = document.createElement("span");
      m.className = "result-meta";
      m.textContent = item.brand + (item.price ? "  ·  " + item.price : "");

      a.appendChild(t);
      a.appendChild(m);
      box.appendChild(a);
    });
  }

  function initSearch(form) {
    var input = form.querySelector(".search-input");
    var box = form.querySelector(".search-results");
    if (!input || !box) { return; }

    var timer = null;
    var blurTimer = null;

    function run() {
      var q = input.value;
      clearTimeout(timer);
      if (!q.trim()) { box.hidden = true; return; }
      timer = setTimeout(function () {
        loadIndex().then(function () { render(box, find(q), q); });
      }, 110);
    }

    input.addEventListener("input", run);

    input.addEventListener("focus", function () {
      clearTimeout(blurTimer);
      if (input.value.trim()) { run(); }
    });

    input.addEventListener("blur", function () {
      blurTimer = setTimeout(function () { box.hidden = true; }, 160);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { box.hidden = true; input.blur(); }
      if (e.key === "ArrowDown") {
        var first = box.querySelector(".result");
        if (first) { e.preventDefault(); first.focus(); }
      }
      if (e.key === "Enter") {
        var hit = box.querySelector(".result");
        if (hit) { e.preventDefault(); window.location.href = hit.href; }
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var hit = box.querySelector(".result");
      if (hit) { window.location.href = hit.href; }
      else { window.location.hash = "search"; }
    });

    box.addEventListener("keydown", function (e) {
      var list = Array.prototype.slice.call(box.querySelectorAll(".result"));
      var pos = list.indexOf(document.activeElement);
      if (e.key === "ArrowDown" && pos < list.length - 1) { e.preventDefault(); list[pos + 1].focus(); }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (pos > 0) { list[pos - 1].focus(); } else { input.focus(); }
      }
      if (e.key === "Escape") { box.hidden = true; input.focus(); }
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll(".search"), initSearch);

  /* ?q=something  - used by the search box in the header and by search engines */
  (function () {
    var q = new URLSearchParams(window.location.search).get("q");
    if (!q) { return; }
    var input = document.getElementById("q-home") || document.querySelector(".search-input");
    if (!input) { return; }
    input.value = q;
    input.focus();
    input.dispatchEvent(new Event("input"));
    var target = document.getElementById("search");
    if (target) { target.scrollIntoView({ block: "center" }); }
  })();

  /* "/" focuses the search, like on every other site people trust */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) { return; }
    var el = document.activeElement;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) { return; }
    var input = document.getElementById("q-home") || document.querySelector(".search-input");
    if (input) { e.preventDefault(); input.focus(); input.select(); }
  });

  /* ============================ mobile menu ============================= */

  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  if (header && toggle) {
    toggle.addEventListener("click", function () {
      var open = header.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    document.addEventListener("click", function (e) {
      if (header.classList.contains("nav-open") && !header.contains(e.target)) {
        header.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && header.classList.contains("nav-open")) {
        header.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ======================= missing image fallback ======================= */
  /* Keeps a dashed "image missing" box instead of a broken-image icon.
     Only applies to category / product logo tiles, never the site logo. */
  function markMissing(img) {
    if (!img || !img.getAttribute("src") || !img.closest) { return; }
    var slot = img.closest(".cat-thumb, .prod-thumb");
    if (slot) { slot.classList.add("no-img"); }
  }

  document.addEventListener("error", function (e) {
    var el = e.target;
    if (el && el.tagName === "IMG") { markMissing(el); }
  }, true);

  Array.prototype.forEach.call(document.querySelectorAll("img"), function (img) {
    if (img.complete && img.naturalWidth === 0) { markMissing(img); }
  });

  /* ============================ small stuff ============================= */

  var year = document.getElementById("year");
  if (year) { year.textContent = String(new Date().getFullYear()); }

})();
