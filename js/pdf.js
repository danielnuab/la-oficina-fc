/* =========================================================
   PDF sin librerías (funciona también sin señal): páginas,
   rectángulos con o sin esquinas redondeadas, líneas, texto en
   Helvetica con tildes y ñ, e imágenes JPEG. Las medidas van en
   puntos (1/72 de pulgada) desde la esquina superior izquierda.
   ========================================================= */
(function () {
  // anchos de Helvetica y Helvetica-Bold (milésimas del tamaño) de los caracteres 32 a 126
  const ANCHOS = {
    n: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
      1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
      333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
    b: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
      975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
      333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584]
  };
  const ESPECIALES = { "°": 400, "·": 278, "–": 556, "—": 1000, "•": 350, "…": 1000, "º": 365, "ª": 370, "¿": 611, "¡": 333, "“": 333, "”": 333, "‘": 222, "’": 222 };
  // caracteres de WinAnsi fuera de Latin-1
  const WIN = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99 };
  const codigo = c => { const u = c.codePointAt(0); return u < 128 || (u >= 0xa0 && u <= 0xff) ? u : WIN[c] || 63; };
  const anchoCar = (c, negrita) => {
    const t = negrita ? ANCHOS.b : ANCHOS.n, u = c.codePointAt(0);
    if (u >= 32 && u <= 126) return t[u - 32];
    if (/[íìîïÍÌÎÏ]/.test(c)) return 278;
    if (ESPECIALES[c]) return ESPECIALES[c];
    const base = c.normalize("NFD")[0].codePointAt(0);
    return base >= 32 && base <= 126 ? t[base - 32] : 556;
  };
  const medir = (s, tam, negrita) => [...String(s)].reduce((w, c) => w + anchoCar(c, negrita), 0) * tam / 1000;
  // cadena literal de PDF en WinAnsi (los bytes fuera de ASCII van en octal: el contenido queda en ASCII)
  const cadena = s => "(" + [...String(s)].map(c => {
    const k = codigo(c);
    if (k === 40 || k === 41 || k === 92) return "\\" + String.fromCharCode(k);
    return k < 32 || k > 126 ? "\\" + k.toString(8).padStart(3, "0") : String.fromCharCode(k);
  }).join("") + ")";
  const num = v => { const s = (Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, ""); return s === "-0" ? "0" : s; };
  const color = hex => { const h = String(hex).replace("#", ""); return [0, 2, 4].map(i => num(parseInt(h.slice(i, i + 2), 16) / 255)).join(" "); };
  const bytesDe = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };

  LO.PDF = (ancho = 842, alto = 595) => {
    const paginas = [], imagenes = [];
    let cur = null;
    const Y = y => alto - y;
    const recortar = (s, tam, negrita, max) => {
      if (medir(s, tam, negrita) <= max) return s;
      let t = [...s];
      while (t.length && medir(t.join("") + "…", tam, negrita) > max) t.pop();
      return t.join("").trimEnd() + "…";
    };
    const api = {
      ancho, alto, medir,
      pagina() { cur = []; paginas.push(cur); return api; },
      rect(x, y, w, h, o = {}) {
        const r = Math.min(o.r || 0, w / 2, h / 2);
        let s = "";
        if (o.relleno) s += color(o.relleno) + " rg ";
        if (o.borde) s += color(o.borde) + " RG " + num(o.grosor || 0.6) + " w ";
        if (r > 0) {
          const k = r * 0.5523, x0 = x, x1 = x + w, y0 = Y(y + h), y1 = Y(y);
          s += `${num(x0 + r)} ${num(y0)} m ${num(x1 - r)} ${num(y0)} l ${num(x1 - r + k)} ${num(y0)} ${num(x1)} ${num(y0 + r - k)} ${num(x1)} ${num(y0 + r)} c `
            + `${num(x1)} ${num(y1 - r)} l ${num(x1)} ${num(y1 - r + k)} ${num(x1 - r + k)} ${num(y1)} ${num(x1 - r)} ${num(y1)} c `
            + `${num(x0 + r)} ${num(y1)} l ${num(x0 + r - k)} ${num(y1)} ${num(x0)} ${num(y1 - r + k)} ${num(x0)} ${num(y1 - r)} c `
            + `${num(x0)} ${num(y0 + r)} l ${num(x0)} ${num(y0 + r - k)} ${num(x0 + r - k)} ${num(y0)} ${num(x0 + r)} ${num(y0)} c h `;
        } else s += `${num(x)} ${num(Y(y + h))} ${num(w)} ${num(h)} re `;
        s += o.relleno && o.borde ? "B" : o.relleno ? "f" : "S";
        cur.push(s);
        return api;
      },
      linea(x1, y1, x2, y2, o = {}) {
        cur.push(`${color(o.color || "#000000")} RG ${num(o.grosor || 0.6)} w ${num(x1)} ${num(Y(y1))} m ${num(x2)} ${num(Y(y2))} l S`);
        return api;
      },
      // y es la línea base del texto; alin: "izq" (por defecto), "centro" o "der"; max recorta con "…"
      texto(t, x, y, o = {}) {
        const tam = o.tam || 10, b = !!o.negrita;
        const s = o.max ? recortar(String(t ?? ""), tam, b, o.max) : String(t ?? "");
        const w = medir(s, tam, b);
        const x0 = o.alin === "centro" ? x - w / 2 : o.alin === "der" ? x - w : x;
        cur.push(`BT /${b ? "F2" : "F1"} ${num(tam)} Tf ${color(o.color || "#000000")} rg ${num(x0)} ${num(Y(y))} Td ${cadena(s)} Tj ET`);
        return api;
      },
      // imagen JPEG (bytes) de pw × ph píxeles: devuelve el nombre para dibujarla con imagen()
      jpeg(bytes, pw, ph) { imagenes.push({ bytes, pw, ph }); return "Im" + imagenes.length; },
      imagen(nombre, x, y, w, h) { cur.push(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(Y(y + h))} cm /${nombre} Do Q`); return api; },
      bytes(titulo = "") {
        const objs = []; // cada objeto: [diccionario, flujo opcional (Uint8Array)]
        const nuevo = (dic, flujo) => { objs.push([dic, flujo]); return objs.length; };
        const catalogo = nuevo(""), arbol = nuevo("");
        const f1 = nuevo("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        const f2 = nuevo("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
        const ims = imagenes.map(im => nuevo(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`, im.bytes));
        const recursos = `<< /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >>${ims.length ? ` /XObject << ${ims.map((n, i) => `/Im${i + 1} ${n} 0 R`).join(" ")} >>` : ""} >>`;
        const hojas = paginas.map(p => {
          const flujo = bytesDe(p.join("\n"));
          const cont = nuevo(`<< /Length ${flujo.length} >>`, flujo);
          return nuevo(`<< /Type /Page /Parent ${arbol} 0 R /MediaBox [0 0 ${num(ancho)} ${num(alto)}] /Resources ${recursos} /Contents ${cont} 0 R >>`);
        });
        objs[catalogo - 1][0] = `<< /Type /Catalog /Pages ${arbol} 0 R >>`;
        objs[arbol - 1][0] = `<< /Type /Pages /Kids [${hojas.map(n => n + " 0 R").join(" ")}] /Count ${hojas.length} >>`;
        const info = nuevo(`<< /Title ${cadena(titulo)} /Producer (Panel de La Oficina FC) >>`);
        const trozos = []; let largo = 0; const pos = [];
        const poner = x => { const a = typeof x === "string" ? bytesDe(x) : x; trozos.push(a); largo += a.length; };
        poner("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
        objs.forEach(([dic, flujo], i) => {
          pos.push(largo);
          poner(`${i + 1} 0 obj\n${dic}\n`);
          if (flujo) { poner("stream\n"); poner(flujo); poner("\nendstream\n"); }
          poner("endobj\n");
        });
        const xref = largo;
        poner(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}`);
        poner(`trailer\n<< /Size ${objs.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
        const out = new Uint8Array(largo); let o = 0;
        trozos.forEach(a => { out.set(a, o); o += a.length; });
        return out;
      }
    };
    return api;
  };

  // carga una imagen y la devuelve como JPEG sobre un fondo de color (el JPEG no tiene transparencia)
  LO.PDF.jpegDe = (src, fondo, altoPx) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const h = altoPx || img.naturalHeight, w = Math.round(img.naturalWidth * h / img.naturalHeight);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d");
      x.fillStyle = fondo || "#ffffff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      const b64 = c.toDataURL("image/jpeg", 0.92).split(",")[1], bin = atob(b64);
      res({ bytes: bytesDe(bin), w, h });
    };
    img.onerror = () => rej(new Error("No se pudo cargar " + src));
    img.src = src;
  });
})();
