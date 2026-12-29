
    (function () {
      var KEY = 'theme-override';
      var root = document.documentElement;
      var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
      var chosen = null; // 저장소를 못 쓸 때도 이번 페이지에서 고른 값은 유지한다
      function valid(t) { return t === 'light' || t === 'dark'; }
      var siteTheme = {
        media: media,
        saved: function () {
          var t = chosen;
          try { t = window.localStorage.getItem(KEY) || chosen; } catch (e) {}
          if (!valid(t)) return null;
          if (t !== siteTheme.system()) return t;
          siteTheme.clear();
          return null;
        },
        system: function () { return media && media.matches ? 'dark' : 'light'; },
        apply: function (t) { root.setAttribute('data-theme', t); },
        clear: function () {
          chosen = null;
          try { window.localStorage.removeItem(KEY); } catch (e) {}
        },
        save: function (t) {
          if (t === siteTheme.system()) { siteTheme.clear(); return; }
          chosen = t;
          try { window.localStorage.setItem(KEY, t); } catch (e) {}
        }
      };
      siteTheme.apply(siteTheme.saved() || siteTheme.system());
      window.siteTheme = siteTheme;
    })();
  document.addEventListener('DOMContentLoaded', function(){
(function () {
  const theme = window.siteTheme;
  const toggle = document.getElementById('themeToggle');
  if (theme && toggle) {
    function apply(value) {
      theme.apply(value);
      toggle.setAttribute('aria-pressed', value === 'dark');
    }

    apply(theme.saved() || theme.system());
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      const value = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(value);
      theme.save(value);
    });

    if (theme.media && theme.media.addEventListener) {
      theme.media.addEventListener('change', function () {
        if (!theme.saved()) apply(theme.system());
      });
    }
  }

})();});
document.addEventListener('DOMContentLoaded',()=>{
 const toggle=document.querySelector('.navToggle');
 toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
});
