/* Sổ tay khám sức khỏe doanh nghiệp – Phòng khám Đa khoa Hoàng Gia
   JavaScript thuần, không dùng thư viện. Trang vẫn đọc được đầy đủ khi tắt JavaScript;
   nếu tệp này gặp lỗi, trang tự quay về chế độ không JavaScript để không ẩn mất nội dung. */
(function () {
  'use strict';

  var root = document.documentElement;
  try {
    start();
  } catch (err) {
    root.className = 'no-js';
    if (window.console && console.error) { console.error(err); }
  }

  function start() {
    var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
    var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var store = {
      get: function (k) { try { return window.sessionStorage.getItem(k); } catch (err) { return null; } },
      set: function (k, v) { try { window.sessionStorage.setItem(k, v); } catch (err) { /* bỏ qua khi trình duyệt chặn lưu trữ */ } }
    };

    /* ---------- Cuộn tới một mục, có tính chiều cao thanh đầu trang ---------- */
    function goTo(hash, push) {
      var target = hash && hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
      if (!target) { return; }
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      /* chuyển tiêu điểm tới mục vừa mở để người dùng bàn phím và trình đọc màn hình đọc tiếp từ đó */
      if (!target.hasAttribute('tabindex')) { target.setAttribute('tabindex', '-1'); }
      try { target.focus({ preventScroll: true }); } catch (err) { /* trình duyệt cũ: bỏ qua */ }
      if (push !== false && window.history && history.pushState) { history.pushState(null, '', hash); }
    }

    /* ---------- Thanh tiến độ đọc, bóng đầu trang ---------- */
    var header = $('#dau-trang');
    var bar = $('#tien-do');
    var dialog = $('#muc-luc');
    var current = null;
    var ticking = false;

    function paint() {
      ticking = false;
      var max = root.scrollHeight - window.innerHeight;
      var y = window.pageYOffset || root.scrollTop || 0;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      if (bar) { bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; }
      if (header) { header.classList.toggle('is-scrolled', y > 8); }
    }
    function onScroll() {
      if (!ticking) { ticking = true; window.requestAnimationFrame(paint); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    paint();

    /* ---------- Nhận biết chương đang đọc ---------- */
    var spyLinks = $$('[data-spy]');
    function setCurrent(id) {
      if (id === current) { return; }
      current = id;
      musicFollow();
      spyLinks.forEach(function (a) {
        if (a.getAttribute('data-spy') === id) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); }
      });
    }
    setCurrent('trang-bia');
    if ('IntersectionObserver' in window) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { setCurrent(en.target.id); } });
      }, { rootMargin: '-42% 0px -56% 0px', threshold: 0 });
      $$('[data-section]').forEach(function (s) { spy.observe(s); });
    }

    /* ---------- Mục lục (ngăn kéo) ---------- */
    var openers = $$('[data-open-toc]');
    var closeTimer = null;

    function setExpanded(on) {
      openers.forEach(function (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    }
    function openToc() {
      if (!dialog || dialog.open) { return; }
      dialog.classList.remove('is-closing');
      if (typeof dialog.showModal === 'function') { dialog.showModal(); } else { dialog.setAttribute('open', ''); }
      root.classList.add('is-locked');
      setExpanded(true);
      var here = $('.toc__ch[aria-current]', dialog);
      if (here && here.scrollIntoView) { here.scrollIntoView({ block: 'nearest' }); }
    }
    function closeToc(after) {
      if (!dialog || !dialog.open) { if (after) { after(); } return; }
      var finish = function () {
        window.clearTimeout(closeTimer);
        dialog.removeEventListener('animationend', onEnd);
        dialog.classList.remove('is-closing');
        if (typeof dialog.close === 'function') { dialog.close(); } else { dialog.removeAttribute('open'); }
        root.classList.remove('is-locked');
        setExpanded(false);
        if (after) { after(); }
      };
      var onEnd = function (ev) { if (ev.target === dialog) { finish(); } };
      if (reduceMotion.matches) { finish(); return; }
      dialog.classList.add('is-closing');
      dialog.addEventListener('animationend', onEnd);
      closeTimer = window.setTimeout(finish, 320);
    }
    if (dialog) {
      openers.forEach(function (b) { b.addEventListener('click', openToc); });
      $$('[data-close-toc]', dialog).forEach(function (b) { b.addEventListener('click', function () { closeToc(); }); });
      dialog.addEventListener('cancel', function (ev) { ev.preventDefault(); closeToc(); });          /* phím Esc */
      dialog.addEventListener('click', function (ev) { if (ev.target === dialog) { closeToc(); } });  /* bấm ra ngoài */
      dialog.addEventListener('click', function (ev) {
        var a = ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
        if (!a) { return; }
        ev.preventDefault();
        var hash = a.getAttribute('href');
        closeToc(function () { goTo(hash); });
      });
    }

    /* ---------- Thẻ chọn gói ở chương Danh mục khám ---------- */
    var section = $('#danh-muc-kham');
    var tablist = $('#chon-goi');
    var tabs = tablist ? $$('[role="tab"]', tablist) : [];
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });

    function selectTab(i, focus) {
      if (i < 0 || i >= tabs.length) { return; }
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) { panels[j].classList.toggle('is-active', on); }
      });
      if (section) { section.setAttribute('data-view', tabs[i].getAttribute('data-view') || 'pkg'); }
      musicFollow();
      /* đưa thẻ đang chọn vào giữa dải thẻ trên điện thoại (chỉ cuộn ngang, không cuộn trang) */
      var t = tabs[i];
      if (tablist.scrollWidth > tablist.clientWidth) {
        var left = t.offsetLeft - (tablist.clientWidth - t.offsetWidth) / 2;
        if (tablist.scrollTo) { tablist.scrollTo({ left: left, behavior: reduceMotion.matches ? 'auto' : 'smooth' }); } else { tablist.scrollLeft = left; }
      }
      if (focus) { t.focus({ preventScroll: true }); }
    }
    function tabIndexOfPanel(id) {
      for (var i = 0; i < panels.length; i++) { if (panels[i] && panels[i].id === id) { return i; } }
      return -1;
    }
    if (tablist) {
      tabs.forEach(function (t, i) { t.addEventListener('click', function () { selectTab(i); }); });
      tablist.addEventListener('keydown', function (ev) {
        var i = tabs.indexOf(document.activeElement);
        if (i < 0) { return; }
        var next = ev.key === 'ArrowRight' ? (i + 1) % tabs.length
          : ev.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
          : ev.key === 'Home' ? 0
          : ev.key === 'End' ? tabs.length - 1 : -1;
        if (next < 0) { return; }
        ev.preventDefault();
        selectTab(next, true);
      });
      /* Liên kết "Xem danh mục khám" trên từng thẻ gói: mở đúng thẻ rồi cuộn tới */
      document.addEventListener('click', function (ev) {
        var a = ev.target.closest ? ev.target.closest('a[data-tab]') : null;
        if (!a) { return; }
        var i = tabIndexOfPanel('danh-muc-' + a.getAttribute('data-tab'));
        if (i < 0) { return; }
        ev.preventDefault();
        selectTab(i);
        goTo('#danh-muc-kham');
      });
      /* Mở trang bằng liên kết trỏ thẳng vào danh mục của một gói, ví dụ #danh-muc-chu-tich */
      var fromHash = function () {
        var i = tabIndexOfPanel((window.location.hash || '').slice(1));
        if (i >= 0) { selectTab(i); goTo('#danh-muc-kham', false); }
      };
      window.addEventListener('hashchange', fromHash);
      fromHash();
    }

    /* ---------- Chọn đối tượng: Nam / Nữ độc thân / Nữ có gia đình (dùng chung cho mọi bảng) ---------- */
    var subjectInputs = $$('.seg input');
    function setSubject(v) {
      v = String(v);
      root.setAttribute('data-subject', v);
      subjectInputs.forEach(function (r) { r.checked = r.value === v; });
      store.set('doi-tuong', v);
    }
    var saved = store.get('doi-tuong');
    if (saved === '0' || saved === '1' || saved === '2') { setSubject(saved); }
    subjectInputs.forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) { setSubject(r.value); } });
    });

    /* ---------- Chỉ xem hạng mục khác nhau giữa các đối tượng ---------- */
    var diffOnly = $('[data-diff-only]');
    if (diffOnly && section) {
      diffOnly.addEventListener('change', function () { section.classList.toggle('diff-only', diffOnly.checked); });
    }

    /* ---------- Nhạc nền: mặc định tắt, chỉ phát khi người dùng bật ----------
       Mỗi gói có một bản nhạc riêng (assets/audio/goi-*.wav). Đang xem thẻ gói ở chương
       "Các gói khám" hoặc đang mở danh mục của một gói thì phát bản của gói đó; các chỗ
       khác (và bảng So sánh 4 gói) phát bản nhạc chung. Đổi bản thì nhạc chuyển dần (crossfade). */
    var audio = $('#nhac-nen');
    var musicButtons = $$('[data-music]');
    var TRACKS = {
      'chung': audio ? audio.getAttribute('src') : 'assets/audio/nhac-nen.mp3',
      'nhan-vien': 'assets/audio/goi-nhan-vien.wav',
      'truong-phong': 'assets/audio/goi-truong-phong.wav',
      'giam-doc': 'assets/audio/goi-giam-doc.wav',
      'chu-tich': 'assets/audio/goi-chu-tich.wav'
    };
    var LEVEL = 0.28;
    var musicOn = false;
    var engine = null;
    var followTimer = null;
    var cardsHere = [];   /* thẻ gói đang nằm ở giữa màn hình */
    var cardHover = null; /* thẻ gói đang trỏ chuột (màn hình rộng, nhiều thẻ cùng hàng) */

    function trackWanted() {
      if (current === 'cac-goi-kham') {
        if (cardHover) { return cardHover; }
        if (cardsHere.length === 1) { return cardsHere[0]; }
      }
      if (current === 'danh-muc-kham') {
        for (var i = 0; i < tabs.length; i++) {
          if (tabs[i].getAttribute('aria-selected') === 'true') {
            var k = (tabs[i].getAttribute('aria-controls') || '').replace(/^danh-muc-/, '');
            if (k !== 'chung' && TRACKS[k]) { return k; }
          }
        }
      }
      return 'chung';
    }
    /* được gọi khi đổi chương, đổi thẻ gói, cuộn qua thẻ gói; chờ một nhịp để khỏi đổi nhạc liên tục khi cuộn nhanh */
    function musicFollow(now) {
      if (!engine || !musicOn) { return; }
      window.clearTimeout(followTimer);
      var go = function () { if (musicOn) { engine.fadeTo(trackWanted()); } };
      if (now === true) { go(); } else { followTimer = window.setTimeout(go, 450); }
    }

    /* Cách 1: Web Audio (mặc định). Điều chỉnh âm lượng bằng GainNode nên chuyển nhạc mượt cả trên iPhone. */
    function webAudioEngine(AC) {
      var ctx = null;
      var buffers = {};
      var voices = {};
      var playing = null;
      function load(key) {
        if (!buffers[key]) {
          buffers[key] = window.fetch(TRACKS[key]).then(function (r) {
            if (!r.ok) { throw new Error('Không tải được ' + TRACKS[key]); }
            return r.arrayBuffer();
          }).then(function (ab) {
            return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); });
          });
          buffers[key].catch(function () { delete buffers[key]; });
        }
        return buffers[key];
      }
      function ramp(g, v, sec) {
        var t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(v, t + sec);
      }
      function release(key, sec) {
        var v = voices[key];
        if (!v) { return; }
        delete voices[key];
        ramp(v.gain, 0, sec);
        window.setTimeout(function () {
          try { v.src.stop(); } catch (err) { /* đã dừng */ }
          v.src.disconnect(); v.gain.disconnect();
        }, sec * 1000 + 120);
      }
      return {
        on: function () {
          if (!ctx) {
            ctx = new AC();
            /* iPhone: phát cả khi gạt công tắc im lặng, như thẻ <audio> */
            try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; } } catch (err) { /* bỏ qua */ }
          }
          if (ctx.resume) { ctx.resume(); }
        },
        off: function () {
          playing = null;
          Object.keys(voices).forEach(function (k) { release(k, 0.4); });
          window.setTimeout(function () { if (!musicOn && ctx && ctx.suspend) { ctx.suspend(); } }, 600);
        },
        fadeTo: function (key) {
          if (key === playing) { return; }
          playing = key;
          Object.keys(voices).forEach(function (k) { if (k !== key) { release(k, 1.6); } });
          load(key).then(function (buf) {
            if (!musicOn || playing !== key || voices[key]) { return; }
            var g = ctx.createGain();
            g.gain.value = 0;
            g.connect(ctx.destination);
            var src = ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;
            src.connect(g);
            src.start(0);
            voices[key] = { src: src, gain: g };
            ramp(g, LEVEL, 1.4);
          }).catch(function (err) {
            if (window.console && console.warn) { console.warn(err); }
            if (playing === key) { playing = null; }
            if (key !== 'chung') { engine.fadeTo('chung'); } else { setMusic(false); }
          });
        },
        pause: function () { if (ctx && ctx.suspend) { ctx.suspend(); } },
        resume: function () { if (ctx && ctx.resume) { ctx.resume(); } }
      };
    }

    /* Cách 2: thẻ <audio> (khi mở thẳng tệp index.html trên máy, Web Audio không đọc được tệp). */
    function elementEngine() {
      var els = {};
      var playing = null;
      function el(key) {
        if (!els[key]) {
          var a = key === 'chung' && audio ? audio : new Audio(TRACKS[key]);
          a.loop = true;
          els[key] = a;
        }
        return els[key];
      }
      function volTo(a, v, ms, thenPause) {
        window.clearInterval(a._fade);
        var from = a.volume;
        var t0 = Date.now();
        a._fade = window.setInterval(function () {
          var k = Math.min(1, (Date.now() - t0) / ms);
          a.volume = from + (v - from) * k;
          if (k >= 1) { window.clearInterval(a._fade); if (thenPause) { a.pause(); } }
        }, 50);
      }
      return {
        on: function () {
          /* "mồi" mọi bản trong lúc người dùng vừa bấm, để sau này đổi bản không bị trình duyệt chặn */
          Object.keys(TRACKS).forEach(function (k) {
            var a = el(k);
            if (a.paused && k !== playing) {
              a.volume = 0;
              var p = a.play();
              if (p && typeof p.then === 'function') { p.then(function () { if (k !== playing) { a.pause(); } }, function () {}); } else if (k !== playing) { a.pause(); }
            }
          });
        },
        off: function () {
          playing = null;
          Object.keys(els).forEach(function (k) { volTo(els[k], 0, 400, true); });
        },
        fadeTo: function (key) {
          if (key === playing) { return; }
          playing = key;
          Object.keys(els).forEach(function (k) { if (k !== key && !els[k].paused) { volTo(els[k], 0, 1400, true); } });
          var a = el(key);
          if (a.paused) {
            var p = a.play();
            if (p && typeof p.catch === 'function') { p.catch(function () { if (playing === key) { setMusic(false); } }); }
          }
          volTo(a, LEVEL, 1400);
        },
        pause: function () { if (playing && els[playing]) { els[playing].pause(); } },
        resume: function () { if (playing && els[playing]) { els[playing].play(); } }
      };
    }

    function syncMusic() {
      musicButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', musicOn ? 'true' : 'false');
        var state = $('[data-music-state]', b);
        if (state) { state.textContent = musicOn ? 'Đang bật' : 'Đang tắt'; }
      });
    }
    function setMusic(on) {
      if (on === musicOn) { return; }
      musicOn = on;
      if (on) { engine.on(); musicFollow(true); } else { window.clearTimeout(followTimer); engine.off(); }
      syncMusic();
    }

    if (audio && musicButtons.length) {
      var AC = window.AudioContext || window.webkitAudioContext;
      engine = AC && window.fetch && window.location.protocol !== 'file:' ? webAudioEngine(AC) : elementEngine();
      musicButtons.forEach(function (b) {
        b.addEventListener('click', function () { setMusic(!musicOn); });
      });
      /* tạm dừng khi chuyển sang ứng dụng/thẻ khác, phát tiếp khi quay lại */
      document.addEventListener('visibilitychange', function () {
        if (!musicOn) { return; }
        if (document.hidden) { engine.pause(); } else { engine.resume(); }
      });
      /* thẻ gói nào đang ở giữa màn hình */
      var cards = $$('#cac-goi-kham article[id^="goi-"]');
      if ('IntersectionObserver' in window) {
        var cardSpy = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            var k = en.target.id.replace(/^goi-/, '');
            var at = cardsHere.indexOf(k);
            if (en.isIntersecting && at < 0) { cardsHere.push(k); }
            if (!en.isIntersecting && at >= 0) { cardsHere.splice(at, 1); }
          });
          musicFollow();
        }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
        cards.forEach(function (c) { cardSpy.observe(c); });
      }
      cards.forEach(function (c) {
        var k = c.id.replace(/^goi-/, '');
        c.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse') { cardHover = k; musicFollow(); } });
        c.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse' && cardHover === k) { cardHover = null; musicFollow(); } });
      });
      syncMusic();
    }

    /* ---------- Hiệu ứng xuất hiện khi cuộn (nhẹ, chỉ một lần) ---------- */
    var reveals = $$('.reveal');
    if ('IntersectionObserver' in window && !reduceMotion.matches) {
      var seen = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('is-in'); seen.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      reveals.forEach(function (el) { seen.observe(el); });
    } else {
      reveals.forEach(function (el) { el.classList.add('is-in'); });
    }
  }
})();
