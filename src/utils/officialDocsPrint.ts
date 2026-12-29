export interface OfficialDocPayload {
  kind:
    | 'teblig_tebellug'
    | 'gec_gelme_tutanagi'
    | 'veli_gezi_izni'
    | 'gorevlendirme_yazisi'
    | 'basari_sertifikasi'
    | 'denetim_tutanagi';
  title: string;
  dateTr: string;
  subjectText: string;
  bodyText: string;
  personName?: string;
  personClassOrTitle?: string;
  staffRows?: { name: string; title: string; signedAt?: string }[];
  tableHeaders?: string[];
  tableRows?: string[][];
  principalName?: string;
}

function escHtml(v: string): string {
  return String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printOfficialSchoolDocument(doc: OfficialDocPayload): void {
  const win = window.open('', '_blank', 'width=960,height=1100');
  if (!win) return;

  const principal = escHtml(doc.principalName || 'Okul Müdürü');
  const dateTr = escHtml(doc.dateTr);
  const title = escHtml(doc.title);
  const subjectText = escHtml(doc.subjectText);
  const bodyHtml = escHtml(doc.bodyText).replace(/\n/g, '<br/>');

  let innerSection = '';
  if (doc.kind === 'teblig_tebellug') {
    const rows = (doc.staffRows || [])
      .map(
        (r, i) => `
        <tr>
          <td style="text-align:center;">${i + 1}</td>
          <td>${escHtml(r.name)}</td>
          <td>${escHtml(r.title)}</td>
          <td style="text-align:center;">${escHtml(r.signedAt || dateTr)}</td>
          <td style="text-align:center; font-size:11px;">${r.signedAt ? 'Dijital Onaylı' : ''}</td>
        </tr>`
      )
      .join('');
    innerSection = `
      <p style="margin:14px 0;"><strong>Konu:</strong> ${subjectText}</p>
      <p style="line-height:1.6;">${bodyHtml}</p>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:42px;">Sıra</th>
            <th>Adı Soyadı</th>
            <th>Görevi / Branşı</th>
            <th style="width:115px;">Tarih / Saat</th>
            <th style="width:120px;">İmza / Onay</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="5" style="text-align:center;">Personel satırı bulunamadı</td></tr>'}</tbody>
      </table>`;
  } else if (doc.kind === 'denetim_tutanagi') {
    const headers = (doc.tableHeaders || []).map((h) => `<th>${escHtml(h)}</th>`).join('');
    const rows = (doc.tableRows || [])
      .map((row) => `<tr>${row.map((cell) => `<td>${escHtml(cell)}</td>`).join('')}</tr>`)
      .join('');
    innerSection = `
      <div style="display:flex; justify-content:space-between; margin:12px 0 14px; font-size:13px;">
        <div><strong>Belge:</strong> ${title}</div>
        <div><strong>Tarih:</strong> ${dateTr}</div>
      </div>
      <p style="margin:8px 0;"><strong>Konu:</strong> ${subjectText}</p>
      <p style="line-height:1.6; margin:10px 0;">${bodyHtml}</p>
      ${
        headers
          ? `<table class="doc-table"><thead><tr>${headers}</tr></thead><tbody>${rows || '<tr><td colspan="6" style="text-align:center;">Kayıt bulunamadı</td></tr>'}</tbody></table>`
          : ''
      }
      <div style="display:flex; justify-content:space-between; margin-top:44px; padding:0 16px;">
        <div style="text-align:center;"><p style="font-weight:700; margin:0;">Komisyon / Düzenleyen</p><p style="margin:24px 0 0;">İmza</p></div>
        <div style="text-align:center;"><p style="font-weight:700; margin:0;">Komisyon Üyesi</p><p style="margin:24px 0 0;">İmza</p></div>
        <div style="text-align:center;"><p style="font-weight:700; margin:0;">${principal}</p><p style="margin:4px 0 0; font-size:12px;">Okul Müdürü (Onay)</p></div>
      </div>`;
  } else if (doc.kind === 'basari_sertifikasi') {
    innerSection = `
      <div style="border:6px double #111827; padding:42px 34px; text-align:center; margin-top:24px; border-radius:16px;">
        <p style="font-size:12px; letter-spacing:2.5px; text-transform:uppercase; color:#4b5563;">T.C. PURSAKLAR KAYMAKAMLIĞI • KURUM KODU: 725531</p>
        <h1 style="font-size:28px; margin:12px 0 6px; letter-spacing:1px;">TURGUT ÖZAL ORTAOKULU</h1>
        <h2 style="font-size:22px; color:#0f766e; margin:10px 0 24px;">${title}</h2>
        <p style="font-size:18px; font-weight:700; margin:14px 0;">${escHtml(doc.personName || 'Örnek Sınıf / Öğrenci')}</p>
        ${doc.personClassOrTitle ? `<p style="font-size:14px; color:#374151; margin-bottom:18px;">${escHtml(doc.personClassOrTitle)}</p>` : ''}
        <p style="font-size:15px; line-height:1.8; max-width:560px; margin:0 auto 36px;">${bodyHtml}</p>
        <div style="display:flex; justify-content:space-between; margin-top:48px; padding:0 24px;">
          <div style="text-align:center;">
            <p style="font-weight:700; margin:0;">Tarih</p>
            <p style="margin:6px 0 0;">${dateTr}</p>
          </div>
          <div style="text-align:center;">
            <p style="font-weight:700; margin:0;">${principal}</p>
            <p style="margin:4px 0 0; font-size:12px;">Okul Müdürü</p>
          </div>
        </div>
      </div>`;
  } else if (doc.kind === 'veli_gezi_izni') {
    innerSection = `
      <h3 style="text-align:center; margin:18px 0;">${title}</h3>
      <p><strong>Turgut Özal Ortaokulu Müdürlüğüne</strong></p>
      <p style="line-height:1.8; text-indent:28px;">
        Okulunuz <strong>${escHtml(doc.personClassOrTitle || '........')}</strong> sınıfı öğrencilerinden
        <strong>${escHtml(doc.personName || '................................')}</strong>’in velisiyim.
        ${bodyHtml}
      </p>
      <p style="line-height:1.8; text-indent:28px;">
        Gereğini bilgilerinize arz ederim.
      </p>
      <div style="display:flex; justify-content:flex-end; margin-top:42px;">
        <div style="width:240px; text-align:center; line-height:1.7;">
          <div>${dateTr}</div>
          <div style="margin-top:16px;">Veli Adı Soyadı: ......................</div>
          <div>Telefon: ................................</div>
          <div>İmza: ...................................</div>
        </div>
      </div>`;
  } else {
    innerSection = `
      <div style="display:flex; justify-content:space-between; margin:16px 0 20px; font-size:13px;">
        <div><strong>Sayı:</strong> E-725531-${dateTr.replace(/\./g, '')}</div>
        <div><strong>Tarih:</strong> ${dateTr}</div>
      </div>
      <p style="margin:8px 0;"><strong>Konu:</strong> ${subjectText}</p>
      ${
        doc.personName
          ? `<p style="margin:8px 0;"><strong>İlgili Kişi / Öğrenci:</strong> ${escHtml(doc.personName)} ${
              doc.personClassOrTitle ? `(${escHtml(doc.personClassOrTitle)})` : ''
            }</p>`
          : ''
      }
      <div style="margin-top:20px; line-height:1.8; text-indent:28px;">${bodyHtml}</div>
      <div style="display:flex; justify-content:space-between; margin-top:64px; padding:0 16px;">
        <div style="text-align:center;">
          <p style="font-weight:700; margin:0;">Düzenleyen</p>
          <p style="margin:24px 0 0;">İmza</p>
        </div>
        <div style="text-align:center;">
          <p style="font-weight:700; margin:0;">${principal}</p>
          <p style="margin:4px 0 0; font-size:12px;">Okul Müdürü</p>
        </div>
      </div>`;
  }

  const letterhead =
    doc.kind === 'basari_sertifikasi'
      ? ''
      : `
      <div style="text-align:center; border-bottom:2px solid #111827; padding-bottom:10px; margin-bottom:16px;">
        <div style="font-size:13px; font-weight:700;">T.C.</div>
        <div style="font-size:13px; font-weight:700;">PURSAKLAR KAYMAKAMLIĞI</div>
        <div style="font-size:14px; font-weight:800; margin-top:2px;">Turgut Özal Ortaokulu Müdürlüğü</div>
        <div style="font-size:11px; color:#4b5563;">Tevfik İleri Mah. İlim Sk. No:14 Pursaklar/ANKARA • Kurum Kodu: 725531 • Tel: 0312 328 54 54</div>
      </div>`;

  win.document.write(`<!doctype html>
  <html lang="tr">
    <head>
      <meta charset="UTF-8" />
      <title>${title} - Turgut Özal Ortaokulu</title>
      <style>
        @page { size: A4 portrait; margin: 18mm; }
        body { font-family: "Times New Roman", Georgia, serif; color: #111827; margin: 0; padding: 12px; font-size: 13px; }
        .doc-table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
        .doc-table th, .doc-table td { border: 1px solid #374151; padding: 6px 8px; text-align: left; }
        .doc-table th { background: #f3f4f6; }
        .print-bar { display:flex; justify-content:flex-end; gap:8px; margin-bottom:14px; font-family:system-ui,sans-serif; }
        .print-btn { background:#111827; color:#fff; border:none; padding:8px 16px; border-radius:8px; cursor:pointer; font-weight:600; }
        @media print { .print-bar { display:none; } body { padding:0; } }
      </style>
    </head>
    <body>
      <div class="print-bar">
        <button class="print-btn" onclick="window.print()">A4 Yazdır / PDF Kaydet</button>
      </div>
      ${letterhead}
      ${innerSection}
    </body>
  </html>`);
  win.document.close();
}
