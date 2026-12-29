/* 리포트 내려받기: PDF(그림으로 그려 넣음)와 엑셀(.xlsx). 외부 프로그램 없이 기기 안에서 만듭니다. */
(function () {
  const enc = new TextEncoder();
  function join(parts) { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let i = 0; parts.forEach((p) => { o.set(p, i); i += p.length; }); return o; }
  function save(bytes, name, type) {
    const file = new File([bytes], name, { type: type });
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => { /* 닫음 */ }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // ---------- PDF: A4 그림(JPEG) 여러 장을 담음 ----------
  function pdf(canvases) {
    const parts = [], off = []; let len = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { off[n] = len; put(n + ' 0 obj\n'); body(); put('\nendobj\n'); };
    put('%PDF-1.4\n'); const N = canvases.length;
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => put('<< /Type /Pages /Count ' + N + ' /Kids [' + canvases.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>'));
    canvases.forEach((c, i) => {
      const p = 3 + i * 3, jpg = Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]), (x) => x.charCodeAt(0)), s = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(p, () => put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ' + (p + 1) + ' 0 R >> >> /Contents ' + (p + 2) + ' 0 R >>'));
      obj(p + 1, () => { put('<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n'); put(jpg); put('\nendstream'); });
      obj(p + 2, () => put('<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream'));
    });
    const x = len, T = 3 + N * 3;
    put('xref\n0 ' + T + '\n0000000000 65535 f \n'); for (let i = 1; i < T; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    put('trailer\n<< /Size ' + T + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF');
    return join(parts);
  }
  // ---------- 엑셀: 압축하지 않은 zip 안에 시트 파일을 담음 ----------
  const TB = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const le = (n, s) => { const o = new Uint8Array(s); for (let i = 0; i < s; i++) o[i] = (n / Math.pow(256, i)) & 255; return o; };
  function zip(files) {
    const out = [], cen = []; let pos = 0;
    files.forEach(([name, text]) => {
      const n = enc.encode(name), b = enc.encode(text), h = [le(20, 2), le(0x800, 2), le(0, 2), le(0, 2), le(0x5B21, 2), le(crc(b), 4), le(b.length, 4), le(b.length, 4), le(n.length, 2), le(0, 2)];
      const loc = join([le(0x04034b50, 4)].concat(h, [n, b]));
      cen.push(join([le(0x02014b50, 4), le(20, 2)].concat(h, [le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(pos, 4), n]))); out.push(loc); pos += loc.length;
    });
    const c = join(cen);
    return join(out.concat([c, le(0x06054b50, 4), le(0, 4), le(files.length, 2), le(files.length, 2), le(c.length, 4), le(pos, 4), le(0, 2)]));
  }
  const X = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = (i) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  function xlsx(sheets) { // [[시트 이름, [[값, …], …]], …]
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', R = M + 'officeDocument/2006/relationships';
    const f = [
      ['[Content_Types].xml', H + '<Types xmlns="' + M + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', H + '<Relationships xmlns="' + M + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', H + '<workbook xmlns="' + M + 'spreadsheetml/2006/main" xmlns:r="' + R + '"><sheets>' + sheets.map((s, i) => '<sheet name="' + X(s[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="' + M + 'package/2006/relationships">' + sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '</Relationships>']
    ];
    sheets.forEach((s, i) => f.push(['xl/worksheets/sheet' + (i + 1) + '.xml', H + '<worksheet xmlns="' + M + 'spreadsheetml/2006/main"><cols><col min="1" max="30" width="15" customWidth="1"/></cols><sheetData>' + s[1].map((row, r) => '<row r="' + (r + 1) + '">' + row.map((v, c) => v == null || v === '' ? '' : typeof v === 'number' && isFinite(v) ? '<c r="' + col(c) + (r + 1) + '"><v>' + v + '</v></c>' : '<c r="' + col(c) + (r + 1) + '" t="inlineStr"><is><t xml:space="preserve">' + X(v) + '</t></is></c>').join('') + '</row>').join('') + '</sheetData></worksheet>']));
    return zip(f);
  }
  window.CoachExport = {
    pdf: (cs, name) => save(pdf(cs), name, 'application/pdf'), xlsx: (sh, name) => save(xlsx(sh), name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), _pdf: pdf, _xlsx: xlsx
  };
})();
