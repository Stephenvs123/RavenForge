(function () {
  "use strict";

  document.documentElement.classList.add("js");

  // Footer year
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  // Header shadow on scroll
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile navigation
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  function closeNav() {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", "false");
    nav.classList.remove("is-open");
  }
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeNav();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeNav();
    });
  }

  // Highlight the nav link of the section in view, and reveal elements on scroll
  if ("IntersectionObserver" in window) {
    var links = {};
    document.querySelectorAll('.site-nav a[href^="#"]:not(.btn)').forEach(function (a) {
      links[a.getAttribute("href").slice(1)] = a;
    });
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = links[entry.target.id];
        if (link && entry.isIntersecting) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove("is-active"); });
          link.classList.add("is-active");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { sectionObserver.observe(s); });

    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach(function (el, i) {
      el.style.transitionDelay = (i % 4) * 70 + "ms";
      revealObserver.observe(el);
    });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-visible"); });
  }

  // ---------- Contact form ----------
  var form = document.getElementById("contact-form");
  if (!form) return;

  var statusEl = form.querySelector(".form-status");
  var button = form.querySelector('button[type="submit"]');
  var label = button.querySelector(".btn-label");
  var startedAt = Date.now();

  // Load Cloudflare Turnstile only when a site key has been set
  var ts = form.querySelector(".cf-turnstile");
  if (ts && ts.getAttribute("data-sitekey")) {
    var s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  } else if (ts) {
    ts.remove();
  }

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.classList.remove("is-success", "is-error");
    if (kind) statusEl.classList.add("is-" + kind);
  }

  // Result of a no-JavaScript submission redirected back here
  var params = new URLSearchParams(window.location.search);
  if (params.has("sent")) setStatus("Thanks, your message has been sent. We'll be in touch soon.", "success");
  if (params.has("error")) setStatus("Sorry, something went wrong sending your message. Please try again or email us directly.", "error");

  function clearErrors() {
    form.querySelectorAll(".field.has-error").forEach(function (f) {
      f.classList.remove("has-error");
      var err = f.querySelector(".field-error");
      if (err) err.remove();
      var input = f.querySelector("input, textarea");
      if (input) input.removeAttribute("aria-invalid");
    });
  }

  function showError(input, msg) {
    var field = input.closest(".field");
    field.classList.add("has-error");
    input.setAttribute("aria-invalid", "true");
    var err = document.createElement("span");
    err.className = "field-error";
    err.id = input.id + "-error";
    err.textContent = msg;
    input.setAttribute("aria-describedby", err.id);
    field.appendChild(err);
  }

  function validate() {
    clearErrors();
    var ok = true;
    var name = form.elements.name;
    var email = form.elements.email;
    var message = form.elements.message;
    if (!name.value.trim()) { showError(name, "Please enter your name."); ok = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { showError(email, "Please enter a valid email address."); ok = false; }
    if (message.value.trim().length < 10) { showError(message, "Please tell us a little more (at least 10 characters)."); ok = false; }
    if (!ok) {
      var first = form.querySelector(".has-error input, .has-error textarea");
      if (first) first.focus();
    }
    return ok;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setStatus("");
    if (!validate()) return;

    var data = new FormData(form);
    data.append("elapsed", String(Date.now() - startedAt));

    button.disabled = true;
    label.textContent = "Sending...";

    fetch(form.action, {
      method: "POST",
      body: data,
      headers: { Accept: "application/json" }
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok, body: body };
        });
      })
      .then(function (r) {
        if (r.ok && r.body.ok) {
          form.reset();
          startedAt = Date.now();
          setStatus("Thanks, your message has been sent. We'll be in touch soon.", "success");
        } else {
          setStatus(r.body.error || "Sorry, something went wrong. Please try again or email us directly.", "error");
        }
      })
      .catch(function () {
        setStatus("Could not reach the server. Please check your connection and try again.", "error");
      })
      .then(function () {
        button.disabled = false;
        label.textContent = "Send message";
        if (window.turnstile && ts && ts.isConnected) window.turnstile.reset();
      });
  });
})();
