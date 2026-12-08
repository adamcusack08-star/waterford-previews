/* The Ranch website. Reads menu.txt and hours.txt, so the owners only ever edit those two files. */
(function () {
  "use strict";

  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var BRUSHES = ["brush-orange", "brush-green", "brush-pink", "brush-blue", "brush-yellow"];

  function $(sel) { return document.querySelector(sel); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function load(file) {
    return fetch(file, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(file + " " + r.status);
      return r.text();
    });
  }
  // Lines that matter: no blanks, no # notes
  function contentLines(text) {
    return text.split(/\r?\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.charAt(0) !== "#"; });
  }

  /* ---------- Opening hours ---------- */

  function toMinutes(t) { var p = t.split(":"); return (+p[0]) * 60 + (+(p[1] || 0)); }
  function niceTime(t) {
    var m = toMinutes(t), h = Math.floor(m / 60), min = m % 60, suffix = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return h + (min ? ":" + String(min).padStart(2, "0") : "") + suffix;
  }

  function parseHours(text) {
    var week = {}, notice = "";
    contentLines(text).forEach(function (line) {
      var m = line.match(/^([A-Za-z]+)\s*:\s*(.*)$/);
      if (!m) return;
      var key = m[1].toLowerCase(), value = m[2].trim();
      if (key === "notice") { notice = value; return; }
      var day = DAYS.filter(function (d) { return d.toLowerCase() === key; })[0];
      if (!day) return;
      if (!value || /closed/i.test(value)) { week[day] = []; return; }
      week[day] = value.split(",").map(function (range) {
        var p = range.split("-").map(function (x) { return x.trim(); });
        return p.length === 2 ? { opens: p[0], closes: p[1] } : null;
      }).filter(Boolean);
    });
    return { week: week, notice: notice };
  }

  // Current day and time in Ireland, wherever the visitor is
  function dublinNow() {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Dublin", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date());
    var get = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
    return { day: get("weekday"), minutes: (+get("hour")) * 60 + (+get("minute")) };
  }

  function openStatus(week) {
    var now = dublinNow(), today = DAYS.indexOf(now.day);
    var todays = week[now.day] || [];
    for (var i = 0; i < todays.length; i++) {
      if (now.minutes >= toMinutes(todays[i].opens) && now.minutes < toMinutes(todays[i].closes)) {
        return { open: true, text: "Open now, until " + niceTime(todays[i].closes) };
      }
    }
    for (var d = 0; d < 7; d++) {
      var day = DAYS[(today + d) % 7], ranges = week[day] || [];
      for (var j = 0; j < ranges.length; j++) {
        if (d === 0 && toMinutes(ranges[j].opens) <= now.minutes) continue;
        var when = d === 0 ? "today" : d === 1 ? "tomorrow" : day;
        return { open: false, text: "Closed now, opens " + when + " at " + niceTime(ranges[j].opens) };
      }
    }
    return { open: false, text: "Call us for opening times" };
  }

  function renderHours(h) {
    var now = dublinNow();
    var rows = DAYS.map(function (day) {
      var r = h.week[day];
      var val = !r ? "Call to check" : r.length === 0 ? "Closed" :
        r.map(function (x) { return niceTime(x.opens) + " to " + niceTime(x.closes); }).join(", ");
      return '<tr' + (day === now.day ? ' class="today"' : "") + '><td>' + day + (day === now.day ? " (today)" : "") +
        "</td><td>" + esc(val) + "</td></tr>";
    });
    $("#hours-table tbody").innerHTML = rows.join("");

    var status = openStatus(h.week), el = $("#open-status");
    el.textContent = status.text;
    el.classList.add(status.open ? "is-open" : "is-closed");

    if (h.notice) {
      var n = $("#notice");
      n.textContent = h.notice;
      n.hidden = false;
    }
  }

  /* ---------- Menu ---------- */

  function parseMenu(text) {
    var menu = { updated: "", sections: [] }, current = null;
    contentLines(text).forEach(function (line) {
      if (/^UPDATED:/i.test(line)) { menu.updated = line.replace(/^UPDATED:/i, "").trim(); return; }
      if (line.indexOf("==") === 0) {
        current = { name: line.replace(/^=+/, "").trim(), note: "", dishes: [] };
        menu.sections.push(current);
        return;
      }
      if (!current) return;
      if (/^NOTE:/i.test(line)) { current.note = line.replace(/^NOTE:/i, "").trim(); return; }
      var p = line.split("|").map(function (x) { return x.trim(); });
      current.dishes.push({
        name: p[0], desc: p[1] || "", price: p[2] || "",
        allergens: (p[3] || "").split(/[ ,]+/).filter(Boolean),
        tags: (p[4] || "").toUpperCase().split(/[ ,]+/).filter(Boolean)
      });
    });
    return menu;
  }

  var TAG_NAMES = { GF: "Gluten free option", V: "Vegetarian", VG: "Vegan", HOT: "Spicy" };

  function dishHtml(d) {
    var tags = d.tags.map(function (t) {
      return '<span class="tag tag-' + esc(t) + '" title="' + esc(TAG_NAMES[t] || t) + '">' + esc(t) + "</span>";
    }).join("");
    var allergens = d.allergens.length ? '<span class="allergen-nums">Allergens: ' + esc(d.allergens.join(", ")) + "</span>" : "";
    return '<li class="dish" data-tags="' + esc(d.tags.join(" ")) + '">' +
      '<div class="dish-top"><span class="dish-name">' + esc(d.name) + "</span>" +
      (d.price ? '<span class="dish-price">' + esc(d.price) + "</span>" : "") + "</div>" +
      (d.desc ? '<p class="dish-desc">' + esc(d.desc) + "</p>" : "") +
      ((tags || allergens) ? '<div class="dish-meta">' + tags + allergens + "</div>" : "") + "</li>";
  }

  function renderMenu(menu) {
    var updated = $("#menu-updated");
    if (!menu.updated || /^not yet/i.test(menu.updated)) {
      updated.innerHTML = '<span class="gap">Add the new menu to menu.txt. The date goes on the UPDATED line.</span>';
    } else {
      updated.textContent = "Menu updated " + menu.updated;
    }

    var specials = menu.sections.filter(function (s) { return /special/i.test(s.name); })[0];
    var sections = menu.sections.filter(function (s) { return s !== specials; });

    var sb = $("#specials-body");
    if (specials && specials.dishes.length) {
      $("#specials-title").textContent = specials.name;
      sb.innerHTML = (specials.note ? '<p class="cat-note">' + esc(specials.note) + "</p>" : "") +
        '<ul class="dishes">' + specials.dishes.map(dishHtml).join("") + "</ul>";
    } else {
      sb.innerHTML = '<p class="gap">Weekly specials go here (your Instagram says "Specials weekly"). Add them under "This week\'s specials" in menu.txt and they show up here.</p>';
      $("#specials").classList.add("empty-section");
    }

    $("#menu-chips").innerHTML = sections.map(function (s) {
      return '<a href="#cat-' + slug(s.name) + '">' + esc(s.name) + "</a>";
    }).join("");

    $("#menu-body").innerHTML = sections.map(function (s, i) {
      var empty = !s.dishes.length;
      return '<section class="menu-cat' + (empty ? " empty-section" : "") + '" id="cat-' + slug(s.name) + '" aria-label="' + esc(s.name) + '">' +
        '<h3 class="brush ' + BRUSHES[i % BRUSHES.length] + '">' + esc(s.name) + "</h3>" +
        (s.note ? '<p class="cat-note">' + esc(s.note) + "</p>" : "") +
        (empty ? '<p class="gap">New ' + esc(s.name.toLowerCase()) + " go here. Add them to menu.txt.</p>"
               : '<ul class="dishes">' + s.dishes.map(dishHtml).join("") + "</ul>") +
        "</section>";
    }).join("");

    setupFilters(menu);
    setupChipHighlight();
  }

  function setupFilters(menu) {
    var anyTagged = menu.sections.some(function (s) {
      return s.dishes.some(function (d) { return /\b(GF|V|VG)\b/.test(d.tags.join(" ")); });
    });
    var box = $("#menu-filters");
    if (!anyTagged) return;
    box.hidden = false;
    box.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      var on = btn.getAttribute("aria-pressed") !== "true";
      box.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
      btn.setAttribute("aria-pressed", String(on));
      var want = on ? btn.dataset.filter : null;
      document.querySelectorAll(".dish").forEach(function (li) {
        var tags = " " + li.dataset.tags + " ";
        // vegan dishes are vegetarian too
        var match = !want || tags.indexOf(" " + want + " ") > -1 || (want === "V" && tags.indexOf(" VG ") > -1);
        li.classList.toggle("filtered-out", !match);
      });
    });
  }

  function setupChipHighlight() {
    if (!("IntersectionObserver" in window)) return;
    var chips = document.querySelectorAll("#menu-chips a");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        chips.forEach(function (c) {
          var active = c.getAttribute("href") === "#" + en.target.id;
          c.classList.toggle("active", active);
          if (active && c.scrollIntoView) c.parentNode.scrollLeft = c.offsetLeft - 16;
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll(".menu-cat").forEach(function (s) { io.observe(s); });
  }

  /* ---------- Search engine details (built from hours.txt, so they never go out of date) ---------- */

  function addStructuredData(h) {
    var spec = [];
    DAYS.forEach(function (day) {
      (h.week[day] || []).forEach(function (r) {
        spec.push({ "@type": "OpeningHoursSpecification", dayOfWeek: day, opens: r.opens, closes: r.closes });
      });
    });
    var data = {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: "The Ranch Restaurant",
      url: location.origin + location.pathname,
      logo: new URL("img/ranch-logo.png", location.href).href,
      telephone: "+353 51 386 422",
      email: "info@ranch.ie",
      servesCuisine: ["Burgers", "Pizza", "Pasta"],
      hasMenu: location.origin + location.pathname + "#menu",
      address: {
        "@type": "PostalAddress", streetAddress: "Strand Road, Tramore West", addressLocality: "Tramore",
        addressRegion: "Co. Waterford", postalCode: "X91 VW74", addressCountry: "IE"
      },
      geo: { "@type": "GeoCoordinates", latitude: 52.16094, longitude: -7.14852 },
      openingHoursSpecification: spec,
      sameAs: ["https://www.facebook.com/theranchtramore/", "https://www.instagram.com/ranch_restaurant/"]
    };
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  /* ---------- Preview bar: hide or show the yellow "to do" boxes ---------- */

  function setupPreviewToggle() {
    var btn = $(".preview-toggle");
    if (!btn) return;
    var hidden = false;
    try { hidden = localStorage.getItem("ranch-notes-hidden") === "1"; } catch (e) { /* storage blocked */ }
    function apply() {
      document.body.classList.toggle("notes-hidden", hidden);
      btn.setAttribute("aria-pressed", String(hidden));
      btn.textContent = hidden ? "Show the yellow boxes" : "Hide the yellow boxes";
    }
    btn.addEventListener("click", function () {
      hidden = !hidden;
      try { localStorage.setItem("ranch-notes-hidden", hidden ? "1" : "0"); } catch (e) { /* ignore */ }
      apply();
    });
    apply();
  }

  /* ---------- Start ---------- */

  document.getElementById("year").textContent = new Date().getFullYear();
  setupPreviewToggle();

  var shield = $(".map-shield");
  if (shield) shield.addEventListener("click", function () { shield.parentNode.classList.add("active"); });

  load("hours.txt").then(function (t) {
    var h = parseHours(t);
    renderHours(h);
    addStructuredData(h);
  }).catch(function () {
    $("#open-status").textContent = "Call (051) 386 422 for today's hours";
    $("#hours-table tbody").innerHTML = '<tr><td>Hours couldn\'t load. Please call (051) 386 422.</td></tr>';
  });

  load("menu.txt").then(function (t) { renderMenu(parseMenu(t)); }).catch(function () {
    $("#menu-body").innerHTML = '<div class="paper"><p>The menu couldn\'t load just now. Please call us on ' +
      '<a href="tel:+35351386422">(051) 386 422</a>.</p></div>';
  });
})();
