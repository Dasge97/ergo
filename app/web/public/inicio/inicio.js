// Web de presentación: versión del instalador y selector de tema.
(function () {
  // versión y tamaño del último instalador publicado
  fetch('/api/descargas')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var u = d.ultima;
      if (!u) {
        document.querySelectorAll('[data-descarga]').forEach(function (a) { a.setAttribute('href', '#descargar'); });
        var f = document.querySelector('[data-version-final]');
        if (f) f.textContent = 'El instalador estará disponible muy pronto.';
        return;
      }
      var mb = Math.round(u.tamano / 1048576);
      var v = document.querySelector('[data-version]');
      if (v) v.textContent = 'Windows 10 y 11 · versión ' + u.version + ' · ' + mb + ' MB · se actualiza sola';
      var f2 = document.querySelector('[data-version-final]');
      if (f2) f2.textContent = 'Versión ' + u.version + ' · ' + mb + ' MB';
    })
    .catch(function () {});

  // tema: sistema, claro u oscuro (se recuerda; la aplicación usa la misma clave)
  var botones = document.querySelectorAll('[data-tema]');
  function pintar() {
    var t = localStorage.getItem('tema') || 'sistema';
    botones.forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.tema === t)); });
    var raiz = document.documentElement;
    if (t === 'claro') raiz.dataset.theme = 'light';
    else if (t === 'oscuro') raiz.dataset.theme = 'dark';
    else delete raiz.dataset.theme;
  }
  botones.forEach(function (b) {
    b.addEventListener('click', function () {
      localStorage.setItem('tema', b.dataset.tema);
      pintar();
    });
  });
  pintar();
})();
