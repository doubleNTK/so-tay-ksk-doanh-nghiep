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

    /* ---------- Nhạc nền: mặc định tắt, chỉ phát khi người dùng bật ---------- */
    var audio = $('#nhac-nen');
    var musicButtons = $$('[data-music]');
    function syncMusic() {
      var on = !!audio && !audio.paused;
      musicButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        var state = $('[data-music-state]', b);
        if (state) { state.textContent = on ? 'Đang bật' : 'Đang tắt'; }
      });
    }
    if (audio) {
      audio.volume = 0.28;
      audio.addEventListener('play', syncMusic);
      audio.addEventListener('pause', syncMusic);
      musicButtons.forEach(function (b) {
        b.addEventListener('click', function () {
          if (audio.paused) {
            var started = audio.play();
            if (started && typeof started.catch === 'function') { started.catch(syncMusic); }
          } else {
            audio.pause();
          }
        });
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
