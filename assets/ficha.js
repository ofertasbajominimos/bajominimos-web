const $ = id => document.getElementById(id);
const euros = n => n == null ? "" : n.toLocaleString("es-ES", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " €";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const dias = {};
window.__dia = (d, l) => { dias[d] = l; };
window.__indice = (l, a) => { window.__ultimoDia = l[0] && l[0].dia; };
let o = Object.assign({}, OFERTA);

function tema(t) { document.documentElement.dataset.tema = t; try { localStorage.setItem("tema", t); } catch (e) {} }
(function () { let t = null; try { t = localStorage.getItem("tema"); } catch (e) {}
  tema(t || (matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "oscuro"));
  $("tema").onclick = () => tema(document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro"); })();

const enlaceTienda = x => (x.w || x.u);          // siempre el ID propio de la web (ver la web principal)
const base = x => x.pk != null ? x.pk : x.p;          // precio de lista al publicar (ver la web principal)
const cambio = x => x.pa != null && base(x) != null && Math.abs(x.pa - base(x)) > 0.01;
const precioAhora = x => (x.pa != null && cambio(x)) ? x.pa : x.p;
const agotada = x => x.ok === 0;
const subio = x => cambio(x) && x.pa > base(x) * 1.02;
function pct(x) {
  const ref = cambio(x) ? (x.ba || x.b) : x.b;
  if (cambio(x)) return ref && ref > x.pa ? Math.round((1 - x.pa / ref) * 100) : 0;
  return x.d ? Math.round(x.d) : (x.b && x.p && x.b > x.p ? Math.round((1 - x.p / x.b) * 100) : 0);
}
function cuandoTxt(iso) {
  const d = iso.slice(0, 10), hoy = new Date().toISOString().slice(0, 10);
  return (d === hoy ? "hoy " : iso.slice(8, 10) + "/" + iso.slice(5, 7) + " ") + iso.slice(11, 16);
}

function pintarFicha() {
  const p = pct(o), ahora = precioAhora(o), cam = cambio(o), termin = agotada(o) || subio(o);
  $("f-img").src = o.i || ""; $("f-titulo").textContent = o.h1 || o.tf || o.n;
  $("f-frase").textContent = o.fr || "";
  $("f-amz").textContent = o.tf && o.tf !== (o.h1 || o.tf) ? o.tf : "";
  $("f-cola").textContent = COLAS[o.c] || "Otros"; $("f-marca").textContent = o.m || "";
  $("f-dto").textContent = p >= 5 && !termin ? "-" + p + "%" : ""; $("f-dto").hidden = !(p >= 5 && !termin);
  $("f-ahora").textContent = euros(ahora);
  const ref = cam ? (o.ba || o.b) : o.b;
  $("f-antes").textContent = ref && ref > ahora ? euros(ref) : "";
  $("f-ahorras").textContent = ref && ref > ahora ? "Ahorras " + euros(ref - ahora) : "";
  const e = $("f-estado"); e.hidden = !termin && !(cam && o.pa < base(o) * 0.98);
  e.className = "estado" + (agotada(o) ? "" : subio(o) ? " sube" : " baja");
  e.textContent = agotada(o) ? "AGOTADA" : subio(o) ? "OFERTA TERMINADA · HA SUBIDO" : "HA BAJADO DE PRECIO";
  document.querySelector(".ficha-foto").classList.toggle("terminada", termin);
  $("f-etq").innerHTML = [termin ? (o.mi === "hist" ? "<span>ERA MÍNIMO HISTÓRICO AL PUBLICAR</span>" : o.mi === "90" ? "<span>ERA MÍN. 3 MESES AL PUBLICAR</span>" : "")
    : o.mi === "hist" ? '<span class="oro">MÍNIMO HISTÓRICO</span>' : o.mi === "90" ? "<span>MÍN. 3 MESES</span>" : "",
    o.pr ? "<span>PRIME</span>" : "", ...(o.rs || []).filter(x => !/m[ií]n(imo|\.)\s*(hist|3 meses)|^prime$/i.test(x)).map(x => "<span>" + esc(x) + "</span>")].join("");
  const av = [];
  if (o.pc && !cam) av.push('<div class="aviso cupon">Con cupón: ' + euros(o.pc) + "</div>");
  else if (o.dc && !cam) av.push('<div class="aviso cupon">Cupón del ' + Math.round(o.dc) + " % en la página</div>");
  if (o.ti) av.push('<div class="aviso cupon">' + esc(o.ti) + "</div>");
  if (o.ta) av.push('<div class="aviso">' + (/talla/i.test(o.ta) ? "" : "Tallas al mismo precio: ") + esc(o.ta) + "</div>");
  (o.av || []).forEach(a => { if (!/cup[oó]n|talla/i.test(a)) av.push('<div class="aviso">' + esc(a) + "</div>"); });
  $("f-avisos").innerHTML = av.join("");
  const pub = o.dia + "T" + o.t;
  $("f-nota").textContent = (o.tc ? "Precio comprobado en Amazon " + cuandoTxt(o.tc) + (cam ? " · al publicar: " + euros(o.p) : "")
                                   : "Precio al publicar (" + cuandoTxt(pub) + "). Puede haber cambiado") + " · Publicada " + cuandoTxt(pub);
  $("f-ir").href = enlaceTienda(o);
  if (termin) $("f-ir").textContent = "Ver en Amazon ↗";
}

// ---- gráfica ----
let rango = 90;
const DIA = 86400000;
function puntos() {
  const s = OFERTA.serie; if (!s || !s.s || s.s.length < 2) return [];
  const t0 = Date.parse(s.d0 + "T00:00:00");
  return s.s.map(([d, p]) => ({t: t0 + d * DIA, p}));
}
function pintarGrafica() {
  const pts = puntos(), svg = $("grafica");
  const ahoraT = Date.now();
  if (!pts.length) {
    svg.parentElement.hidden = true; $("rangos").hidden = true; $("resumen").hidden = true; $("cifras4").hidden = true;
    $("nota-hist").textContent = "Todavía no tenemos historial de precios de este producto (puede ser nuevo o no estar en nuestra base de datos).";
    return;
  }
  const primero = pts[0].t, desde = Math.max(primero, ahoraT - rango * DIA);
  // precio vigente al inicio de la ventana + cambios dentro
  let previo = pts[0].p; pts.forEach(q => { if (q.t <= desde) previo = q.p; });
  const ventana = [{t: desde, p: previo}, ...pts.filter(q => q.t > desde)];
  // 04/12/2026 (usuario): el historial de Keepa es el del día de publicar. Si después hemos comprobado en Amazon que el precio ha
  // cambiado, se añade ese escalón a la hora de la comprobación (si no, la línea seguía plana en el precio de la oferta hasta hoy).
  const tcT = o.tc ? Date.parse(o.tc) : 0, pubT = Date.parse(o.dia + "T" + o.t);
  const conCheck = cambio(o) && tcT > Math.max(pts[pts.length - 1].t, pubT, desde);
  if (conCheck) ventana.push({t: tcT, p: o.pa});
  ventana.push({t: ahoraT, p: ventana[ventana.length - 1].p});
  const W = 800, H = 320, ML = 58, MR = 14, MT = 16, MB = 32;
  const ps = ventana.map(q => q.p);
  let mn = Math.min(...ps), mx = Math.max(...ps);
  const hoyP = precioAhora(o);
  mn = Math.min(mn, hoyP); mx = Math.max(mx, hoyP);
  const holg = (mx - mn) * 0.12 || mx * 0.1 || 1;
  const y0 = Math.max(0, mn - holg), y1 = mx + holg;
  const X = t => ML + (t - desde) / (ahoraT - desde || 1) * (W - ML - MR);
  const Y = p => MT + (1 - (p - y0) / (y1 - y0)) * (H - MT - MB);
  // línea escalonada
  let d = "M" + X(ventana[0].t) + " " + Y(ventana[0].p);
  for (let i = 1; i < ventana.length; i++) d += " H" + X(ventana[i].t) + " V" + Y(ventana[i].p);
  const area = d + " V" + (H - MB) + " H" + X(ventana[0].t) + " Z";
  // media ponderada por tiempo
  let sum = 0; for (let i = 0; i < ventana.length - 1; i++) sum += ventana[i].p * (ventana[i + 1].t - ventana[i].t);
  const media = sum / (ahoraT - desde || 1);
  let g = "";
  for (let k = 0; k <= 4; k++) {
    const v = y0 + (y1 - y0) * k / 4, yy = Y(v);
    g += `<line x1="${ML}" x2="${W - MR}" y1="${yy}" y2="${yy}" class="rej"/><text x="${ML - 8}" y="${yy + 4}" class="eje" text-anchor="end">${Math.round(v)} €</text>`;
  }
  for (let k = 0; k <= 4; k++) {
    const t = desde + (ahoraT - desde) * k / 4, f = new Date(t);
    g += `<text x="${X(t)}" y="${H - 10}" class="eje" text-anchor="${k === 0 ? "start" : k === 4 ? "end" : "middle"}">${String(f.getDate()).padStart(2, "0")}/${String(f.getMonth() + 1).padStart(2, "0")}</text>`;
  }
  const pmin = ventana.find(q => q.p === Math.min(...ps));
  svg.innerHTML = `<defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--azul2)" stop-opacity=".35"/><stop offset="1" stop-color="var(--azul2)" stop-opacity="0"/></linearGradient></defs>
    ${g}<path d="${area}" fill="url(#gr)"/><path d="${d}" class="linea"/>
    <line x1="${ML}" x2="${W - MR}" y1="${Y(media)}" y2="${Y(media)}" class="media"/>
    <text x="${W - MR - 4}" y="${Y(media) - 5}" class="eje" text-anchor="end">media ${euros(media)}</text>
    <circle cx="${X(Math.min(Math.max(pmin.t, desde), ahoraT))}" cy="${Y(pmin.p)}" r="5" class="pmin"/>
    <circle cx="${X(ahoraT)}" cy="${Y(hoyP)}" r="6" class="phoy"/>
    <line id="cur" x1="0" x2="0" y1="${MT}" y2="${H - MB}" class="cursor" visibility="hidden"/>`;
  const minV = Math.min(...ps), maxV = Math.max(...ps);
  const dif = media ? Math.round((1 - hoyP / media) * 100) : 0;
  $("resumen").textContent = dif > 0 ? `Hoy está un ${dif} % por debajo de su precio medio de los últimos ${rangoTxt(desde)}.`
                           : dif < 0 ? `Hoy está un ${-dif} % por encima de su precio medio de los últimos ${rangoTxt(desde)}.`
                           : `Hoy está en su precio medio de los últimos ${rangoTxt(desde)}.`;
  // 03/12/2026: el precio de hoy con «descuento al tramitar el pedido» no está en Keepa (Keepa solo ve el precio de la ficha): se dice
  // claramente, para que no parezca que el precio de hoy está por debajo del mínimo sin motivo.
  const tram = !cambio(o) && hoyP === o.p ? (o.av || []).find(a => /al tramitar/i.test(a)) : null;
  if (tram) $("resumen").textContent = $("resumen").textContent.replace(/\.$/, "") + ", contando el descuento al tramitar el pedido.";
  // 03/12/2026: lo mismo con «Suscríbete y ahorra» (Keepa tampoco lo registra)
  const sus = !tram && !cambio(o) && hoyP === o.p && (o.av || []).some(a => /suscr[ií]bete/i.test(a));
  if (sus) $("resumen").textContent = $("resumen").textContent.replace(/\.$/, "") + ", con Suscríbete y ahorra.";
  $("cifras4").innerHTML = [[tram ? "Hoy (al tramitar)" : sus ? "Hoy (con suscripción)" : "Hoy", hoyP], ["Mínimo", minV], ["Media", media], ["Máximo", maxV]]
    .map(([t, v]) => `<div><small>${t}</small><b>${euros(v)}</b></div>`).join("");
  $("nota-hist").textContent = (tram ? "Hoy: " + euros(hoyP) + " con el " + tram.replace(/^Descuento de /, "descuento de ").replace(/ el pedido$/, " el pedido") +
      (o.pk ? " (en la ficha de Amazon, " + euros(o.pk) + ")" : "") +
      ". Keepa no registra los descuentos al tramitar el pedido, por eso el precio de hoy queda por debajo de la línea y del mínimo. " : "") +
    (sus ? "Hoy: " + euros(hoyP) + " con Suscríbete y ahorra" + (o.pk ? " (sin suscripción, " + euros(o.pk) + ")" : "") +
      ". Keepa no registra el precio de Suscríbete y ahorra, por eso el precio de hoy queda por debajo de la línea y del mínimo. " : "") +
    "Datos desde el " + new Date(primero).toLocaleDateString("es-ES") + ". Precio del vendedor Amazon o del vendedor nuevo más barato. Fuente: Keepa." +
    (conCheck ? " El historial de Keepa llega hasta que se publicó la oferta (" + cuandoTxt(o.dia + "T" + o.t) +
      "); el último escalón es el precio que comprobamos en Amazon " + cuandoTxt(o.tc) + "." : "");
  // cursor
  const tip = $("tip"), cur = $("cur");
  svg.onmousemove = ev => {
    const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W;
    if (x < ML || x > W - MR) return;
    const t = desde + (x - ML) / (W - ML - MR) * (ahoraT - desde);
    let p = ventana[0].p; ventana.forEach(q => { if (q.t <= t) p = q.p; });
    cur.setAttribute("x1", x); cur.setAttribute("x2", x); cur.setAttribute("visibility", "visible");
    tip.hidden = false; tip.innerHTML = `<b>${euros(p)}</b><br>${new Date(t).toLocaleDateString("es-ES")}`;
    tip.style.left = Math.min(Math.max((ev.clientX - r.left), 60), r.width - 60) + "px";
  };
  svg.onmouseleave = () => { tip.hidden = true; cur.setAttribute("visibility", "hidden"); };
}
function rangoTxt(desde) { const d = Math.round((Date.now() - desde) / DIA); return d >= 360 ? "12 meses" : d + " días"; }
function pintarRangos() {
  const pts = puntos(); if (!pts.length) return;
  const disp = Math.round((Date.now() - pts[0].t) / DIA);
  const opciones = [30, 90, 180, 365].filter(r => r <= disp + 15 || r === 30);
  if (!opciones.includes(rango)) rango = opciones[opciones.length - 1];
  $("rangos").innerHTML = opciones.map(r => `<button class="chip ${r === rango ? "on" : ""}" data-r="${r}">${r === 365 ? "1 año" : r + " días"}</button>`).join("");
  $("rangos").querySelectorAll(".chip").forEach(b => b.onclick = () => { rango = +b.dataset.r; pintarRangos(); pintarGrafica(); });
}

$("f-compartir").onclick = async () => {
  const url = location.href, titulo = o.n;
  try { if (navigator.share) { await navigator.share({title: titulo, url}); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(url); $("f-compartir").textContent = "Enlace copiado"; setTimeout(() => $("f-compartir").textContent = "Compartir", 2000); } catch (e) {}
};

const SIN_PESO = new Set(["para", "con", "sin", "hombre", "mujer", "unisex", "pack", "paquete", "negro", "blanco", "azul", "rojo", "verde", "gris", "color", "colores", "talla", "tallas", "edicion", "nuevo", "nueva", "original", "juego", "set", "unidades", "pulgadas"]);
const CATEGORIAS_PAGINA = ["moda", "hogar", "belleza", "tecnologia", "deporte", "alimentacion", "juguetes"];
const norma = t => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const palabras = t => new Set(norma(t).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^\d+$/.test(w) && !SIN_PESO.has(w)));
function parecida(x, marca, pal) {
  if (marca && norma(x.m).trim() === marca) return true;
  let comunes = 0;
  for (const w of palabras(x.n)) if (pal.has(w) && ++comunes >= 2) return true;
  return false;
}
function relacionadas() {
  const marca = norma(o.m).trim(), pal = palabras(o.n);
  const lista = Object.values(dias).flat().filter(x => x.c === o.c && x.a !== o.a && x.ok !== 0 && !(x.pa != null && x.pa > x.p * 1.02) && parecida(x, marca, pal));
  lista.sort((a, b) => (b.dia + b.t).localeCompare(a.dia + a.t));
  const vistos = new Set(), top = [];
  for (const x of lista) { if (!vistos.has(x.a) && top.length < 4) { vistos.add(x.a); top.push(x); } }
  if (!top.length) {
    if (CATEGORIAS_PAGINA.includes(o.c) && COLAS[o.c]) {
      $("rel-titulo").hidden = true;
      $("relacionadas").innerHTML = `<p class="rel-mas"><a href="../categoria/${o.c}.html">Ver más ofertas de ${esc(COLAS[o.c])}</a></p>`;
      $("relacionadas-sec").hidden = false;
    }
    return;
  }
  $("relacionadas").innerHTML = top.map(x => {
    const p = x.d ? Math.round(x.d) : (x.b && x.p && x.b > x.p ? Math.round((1 - x.p / x.b) * 100) : 0), ahora = precioAhora(x);
    return `<article class="tarjeta"><a class="foto" href="${esc(x.a)}.html">${x.i ? `<img loading="lazy" src="${esc(x.i)}" alt="" referrerpolicy="no-referrer">` : ""}${p >= 5 ? `<span class="dto">-${p}%</span>` : ""}</a>
      <div class="cuerpo"><a class="titulo" href="${esc(x.a)}.html">${esc(x.n)}</a>
      <div class="precios"><span class="ahora">${euros(ahora)}</span>${x.b && x.b > ahora ? `<span class="antes">${euros(x.b)}</span>` : ""}</div></div></article>`;
  }).join("");
  $("relacionadas-sec").hidden = false;
}

function cargar(src) { return new Promise(r => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = r; document.head.appendChild(s); }); }
(async () => {
  pintarFicha(); pintarRangos(); pintarGrafica();
  await cargar("../data/indice.js");
  const cargas = [cargar("../data/dia-" + o.dia + ".js")];
  if (window.__ultimoDia && window.__ultimoDia !== o.dia) cargas.push(cargar("../data/dia-" + window.__ultimoDia + ".js"));
  await Promise.all(cargas);
  const fresco = (dias[o.dia] || []).find(x => x.a === o.a && x.t === o.t);
  if (fresco) { o = Object.assign({}, OFERTA, fresco); pintarFicha(); pintarRangos(); pintarGrafica(); }
  relacionadas();
})();
