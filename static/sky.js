/* Небо из полутоновых точек (halftone): синий фон, кремовые облака.
   Рисуется один раз и при загрузке «расцветает» точками. */
(function () {
  var canvas = document.getElementById("sky");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var DENIM = "#29508a";
  var NAVY = "#0f233c";
  var SILVER = "#b9bdc4";
  var CREAM = "#efe8c8";
  var TAU = Math.PI * 2;

  // Облака из округлых «кучек»: центр (доли ширины/высоты окна),
  // радиус (в условных единицах U) и сплюснутость по вертикали.
  var BLOBS = [
    [0.90, 0.10, 1.00, 0.80],
    [0.77, 0.22, 0.45, 0.85],
    [0.97, 0.27, 0.50, 0.85],
    [0.08, 0.06, 0.75, 0.80],
    [0.19, 0.17, 0.38, 0.85],
    [0.05, 0.46, 0.95, 0.85],
    [0.19, 0.56, 0.42, 0.85],
    [0.96, 0.62, 0.90, 0.85],
    [0.82, 0.73, 0.42, 0.85],
    [0.22, 0.99, 1.30, 0.75],
    [0.42, 1.04, 0.55, 0.85],
    [0.86, 1.02, 1.00, 0.75]
  ];

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, U = 200, dpr = 1, cell = 8, cells = null, count = 0;

  function hash(x, y) {
    var h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y);
    var u = smooth(x - xi), v = smooth(y - yi);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) {
    var s = 0, amp = 0.5, f = 1;
    for (var i = 0; i < 4; i++) { s += amp * vnoise(x * f, y * f); f *= 2; amp *= 0.5; }
    return s;
  }

  // Плотность облака в точке (0..1): мягкие эллипсы плюс шум для «барашков».
  function density(x, y) {
    var d = 0;
    for (var i = 0; i < BLOBS.length; i++) {
      var b = BLOBS[i];
      var rad = U * b[2];
      var dx = (x - b[0] * W) / rad, dy = (y - b[1] * H) / (rad * b[3]);
      var r2 = dx * dx + dy * dy;
      if (r2 < 1 && 1 - r2 > d) d = 1 - r2;
    }
    if (d === 0) return 0;
    var n = fbm(x / 95 + 13.7, y / 95 + 5.3);
    var v = d * 1.35 + (n - 0.5) * 1.7 - 0.22;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function build() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    U = Math.min(Math.max(W * 0.2, 90), 300); // масштаб облаков
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cell = W < 520 ? 6 : 8;
    var rowH = cell * 0.866;
    var rows = Math.ceil(H / rowH) + 1;
    var cols = Math.ceil(W / cell) + 1;
    cells = new Float32Array(rows * cols * 4);
    var n = 0;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = c * cell + (r % 2 ? cell / 2 : 0);
        var y = r * rowH;
        var mottle = fbm(x / 90 + 40, y / 90 + 7);
        // тёмные точки неба: крупнее у верхнего края
        var base = cell * (0.10 + 0.14 * (1 - y / H)) * (0.7 + 0.6 * mottle);
        cells[n++] = x;
        cells[n++] = y;
        cells[n++] = base;
        cells[n++] = density(x, y);
      }
    }
    count = n / 4;
  }

  function draw(p) {
    var i, x, y, v, r, o;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = DENIM;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = NAVY;
    ctx.beginPath();
    for (i = 0; i < count; i++) {
      o = i * 4; r = cells[o + 2];
      if (r < 0.3) continue;
      x = cells[o]; y = cells[o + 1];
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();

    ctx.fillStyle = SILVER;
    ctx.beginPath();
    for (i = 0; i < count; i++) {
      o = i * 4; v = cells[o + 3];
      if (v < 0.06) continue;
      r = cell * 0.62 * Math.sqrt(Math.min(1, v * 1.5)) * p;
      if (r < 0.4) continue;
      x = cells[o]; y = cells[o + 1];
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();

    ctx.fillStyle = CREAM;
    ctx.beginPath();
    for (i = 0; i < count; i++) {
      o = i * 4; v = cells[o + 3];
      if (v < 0.28) continue;
      r = cell * 0.66 * Math.sqrt(Math.min(1, (v - 0.25) / 0.75)) * p;
      if (r < 0.4) continue;
      x = cells[o]; y = cells[o + 1];
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    }
    ctx.fill();
  }

  build();
  if (reduce) {
    draw(1);
  } else {
    var t0 = null, DUR = 2000;
    draw(0);
    window.requestAnimationFrame(function frame(ts) {
      if (t0 === null) t0 = ts;
      var t = Math.min(1, (ts - t0) / DUR);
      draw(1 - Math.pow(1 - t, 3));
      if (t < 1) window.requestAnimationFrame(frame);
    });
  }

  // Перерисовка при смене ширины; адресная строка на мобильных не в счёт.
  var lastW = W, lastH = H, timer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (w === lastW && Math.abs(h - lastH) < 200) return;
      lastW = w; lastH = h;
      build();
      draw(1);
    }, 150);
  });
})();
