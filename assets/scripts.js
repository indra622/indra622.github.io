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

  const word = document.getElementById('negation');
  if (word) {
    const result = document.getElementById('interpretation');
    word.disabled = false;
    result.textContent = '‘안’을 눌러 한 글자를 빼 보세요.';
    word.addEventListener('click', function () {
      const negative = word.getAttribute('aria-pressed') === 'false';
      word.setAttribute('aria-pressed', negative);
      word.textContent = negative ? '안' : '+';
      result.textContent = negative
        ? '나 밥 안 먹을래. ‘안’을 누르면 빠져요.'
        : '나 밥 먹을래. 빈칸을 누르면 ‘안’이 들어가요.';
    });
  }

  const comments = document.querySelector('.comments');
  if (comments) {
    comments.addEventListener('toggle', function () {
      const template = comments.querySelector('template');
      if (comments.open && template) {
        template.replaceWith(document.importNode(template.content, true));
      }
    });
  }
})();
