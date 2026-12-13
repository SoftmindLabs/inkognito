/* Inkognito waitlist — 2-step form.
   No backend is connected. Submitting step 2 shows the thank-you state
   and a recap of the answers. To wire this up, POST `collect(form)` from
   `finish()` to your endpoint. */

(function () {
  'use strict';

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var FIELDS = [
    { key: 'email',     label: 'Email',             pick: function (w) { return val(w, 'email'); } },
    { key: 'firstName', label: 'First name',        pick: function (w) { return val(w, 'first_name'); } },
    { key: 'company',   label: 'Company',           pick: function (w) { return val(w, 'company'); } },
    { key: 'website',   label: 'Website',           pick: function (w) { return val(w, 'website'); } },
    { key: 'role',      label: 'Role',              pick: function (w) { return radio(w, 'role'); } },
    { key: 'revenue',   label: 'Annual revenue',    pick: function (w) { return val(w, 'revenue'); } },
    { key: 'challenge', label: 'Biggest challenge', pick: function (w) { return radio(w, 'challenge'); } }
  ];

  function val(wrap, name) {
    var el = wrap.querySelector('[name="' + name + '"]');
    return el ? el.value.trim() : '';
  }

  function radio(wrap, suffix) {
    var el = wrap.querySelector('[name="' + wrap.dataset.prefix + '-' + suffix + '"]:checked');
    return el ? el.value : '';
  }

  function collect(wrap) {
    var out = {};
    FIELDS.forEach(function (f) { out[f.key] = f.pick(wrap); });
    return out;
  }

  function recapText(wrap) {
    return FIELDS.map(function (f) {
      return f.label + ': ' + (f.pick(wrap) || '—');
    }).join('\n');
  }

  function setup(wrap) {
    var step1 = wrap.querySelector('[data-wl-s1]');
    var step2 = wrap.querySelector('[data-wl-s2]');
    var done = wrap.querySelector('[data-wl-done]');
    var stepLabel = wrap.querySelector('[data-wl-step]');
    var bar2 = wrap.querySelector('[data-wl-bar2]');
    var err = wrap.querySelector('[data-wl-err]');
    var email = wrap.querySelector('[name="email"]');
    var first = wrap.querySelector('[name="first_name"]');
    var company = wrap.querySelector('[name="company"]');
    var send = wrap.querySelector('[data-wl-send]');
    var back = wrap.querySelector('[data-wl-back]');
    var copy = wrap.querySelector('[data-wl-copy]');
    var recap = wrap.querySelector('[data-wl-recap]');

    function show(stage, label, filled) {
      [step1, step2, done].forEach(function (el) { el.hidden = el !== stage; });
      stepLabel.textContent = label;
      bar2.classList.toggle('is-on', filled);
    }

    function gate() {
      send.disabled = !(first.value.trim() && company.value.trim());
    }

    function fail(message) {
      err.textContent = message;
      err.hidden = false;
      email.focus();
    }

    step1.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!EMAIL.test(email.value.trim())) {
        fail('Enter a valid work email, like you@company.com.');
        return;
      }
      err.hidden = true;
      show(step2, 'Step 2 of 2', true);
      gate();
      first.focus();
    });

    [first, company].forEach(function (el) { el.addEventListener('input', gate); });

    back.addEventListener('click', function () {
      show(step1, 'Step 1 of 2', false);
      email.focus();
    });

    step2.addEventListener('submit', function (e) {
      e.preventDefault();
      if (send.disabled) { return; }
      finish();
    });

    function finish() {
      // Replace this block with your real signup call:
      // fetch('/api/waitlist', { method: 'POST', body: JSON.stringify(collect(wrap)) })
      recap.textContent = recapText(wrap);
      copy.textContent = 'Copy my answers';
      show(done, 'Complete', true);
    }

    copy.addEventListener('click', function () {
      var text = recapText(wrap);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          copy.textContent = 'Copied';
        }, function () {
          copy.textContent = 'Copy blocked — select the text above';
        });
      } else {
        copy.textContent = 'Copy blocked — select the text above';
      }
    });
  }

  document.querySelectorAll('[data-wl]').forEach(setup);
})();


/* Aurora glow — soft blue blobs that drift on their own and lean toward
   the cursor. Rendered at a fraction of the real size and blurred up by
   CSS, so it costs almost nothing. Glow colour is #6c7be9. */

(function () {
  'use strict';

  var canvas = document.getElementById('glow');
  if (!canvas || !canvas.getContext) { return; }

  var ctx = canvas.getContext('2d');
  var hero = canvas.parentNode;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var SCALE = 0.18;   // render resolution
  var EASE = 0.045;   // how lazily the glow follows the cursor

  var blobs = [
    { x: .14, y: .98, r: .44, c: '108,123,233', a: .30, dx: .034, dy: .015, ph: 0.0, lead: .22 },
    { x: .39, y: 1.06, r: .40, c: '93,110,224',  a: .26, dx: .028, dy: .019, ph: 1.7, lead: .17 },
    { x: .64, y: 1.02, r: .38, c: '120,138,240', a: .22, dx: .032, dy: .017, ph: 3.1, lead: .15 },
    { x: .88, y: .96, r: .42, c: '108,123,233', a: .26, dx: .026, dy: .021, ph: 4.6, lead: .20 },
    { x: .03, y: .78, r: .26, c: '134,156,242', a: .15, dx: .022, dy: .024, ph: 2.3, lead: .12 },
    { x: .98, y: .74, r: .26, c: '134,156,242', a: .13, dx: .024, dy: .020, ph: 5.2, lead: .11 }
  ];

  var w = 1, h = 1;
  var boost = 1;
  var at = { x: .5, y: .78 };
  var to = { x: .5, y: .78 };

  function resize() {
    w = Math.max(1, Math.round(canvas.offsetWidth * SCALE));
    h = Math.max(1, Math.round(canvas.offsetHeight * SCALE));
    canvas.width = w;
    canvas.height = h;
    // phones get a denser glow — there is no cursor to animate it,
    // so it has to carry on colour alone
    boost = canvas.offsetWidth <= 720 ? 1.75 : 1;
  }

  function paint(time) {
    ctx.clearRect(0, 0, w, h);

    at.x += (to.x - at.x) * EASE;
    at.y += (to.y - at.y) * EASE;

    var offX = at.x - .5;
    var offY = at.y - .5;
    var t = reduce ? 0 : time * 0.00022;

    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var cx = (b.x + Math.sin(t * 2 + b.ph) * b.dx + offX * b.lead) * w;
      var cy = (b.y + Math.cos(t * 1.6 + b.ph) * b.dy + offY * b.lead * .6) * h;
      var cr = b.r * w;

      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      g.addColorStop(0, 'rgba(' + b.c + ',' + Math.min(1, b.a * boost) + ')');
      g.addColorStop(1, 'rgba(' + b.c + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(hero);
  }
  resize();

  if (reduce) {
    paint(0);
    return;
  }

  window.addEventListener('pointermove', function (e) {
    var box = hero.getBoundingClientRect();
    if (!box.width || !box.height) { return; }
    to.x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    to.y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
  }, { passive: true });

  (function loop(time) {
    paint(time || 0);
    requestAnimationFrame(loop);
  })(0);
})();

