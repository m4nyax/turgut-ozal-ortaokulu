import QRCode from 'qrcode';
import { QrTokenKind } from '@/types';

export const QR_KIND_LABELS: Record<QrTokenKind, string> = {
  duty_checkin: 'Nöbet Bölgesi Kontrol Noktası',
  meeting_attendance: 'Toplantı Katılım Yoklaması',
  task_close: 'Saha İş Emri Kapanış Onayı',
  task_report_location: 'Mekan Bazlı Arıza & Saha Etiketi',
  visitor_pass: 'Ana Kapı Ziyaretçi Geçiş Kartı',
  exam_envelope: 'Sınav Evrak Zarfı Teslim & İade',
  request_delivery: 'Evrak / Malzeme Teslim-Tesellüm',
  facility_checkin: 'Ortak Mekan / Laboratuvar Kapı Onayı',
  library_book: 'Kütüphane Kitap Barkod / QR Etiketi',
};

export const QR_KIND_INSTRUCTIONS: Record<QrTokenKind, string> = {
  duty_checkin:
    'Nöbetçi öğretmen telefon kamerasıyla veya uygulama içi QR okuyucu ile bu kodu okutarak nöbet kontrol kaydını anında Nöbet Defterine işler.',
  meeting_attendance:
    'Toplantı katılımcıları telefon kamerasını bu QR koda tutarak imza sirküsüne gerek kalmadan canlı toplantı yoklamasına katılır.',
  task_close:
    'Teknik/destek personeli arızayı yerinde giderdiğinde bu QR kodu okutarak iş emrini sahada onaylı şekilde kapatır.',
  task_report_location:
    'Öğretmenler okuttuğunda bu derslik/mekan otomatik seçili arıza formu açılır; hizmetli/teknik personel okuttuğunda bu mekandaki açık arızalar yerinde kapatılır.',
  visitor_pass:
    'Görüşülen personel okuttuğunda görüşme doğrulanır; çıkışta Ana Kapı Güvenliği okuttuğunda ziyaretçi çıkışı otomatik tamamlanır.',
  exam_envelope:
    '1. okutmada sınav zarfının gözetmene teslim edildiği, sınav bitiminde 2. okutmada cevap zarfının idareye iade edildiği kayda geçer.',
  request_delivery:
    'Onaylanan fotokopi, malzeme veya resmi evrak teslim edilirken okutularak teslim-tesellüm kaydı tamamlanır.',
  facility_checkin:
    'Fen Laboratuvarı, Bilişim Sınıfı veya Çok Amaçlı Salon kapısındaki QR okutulduğunda rezervasyon kullanımı anında onaylanır.',
  library_book:
    'Kütüphane kitabının üzerindeki QR veya ISBN okutulduğunda doğrudan ödünç-iade ekranı o kitapla açılır.',
};

export function buildQrDeepLink(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://turgutozal.duckdns.org';
  return `${origin}/qr/${encodeURIComponent(code.trim().toUpperCase())}`;
}

export function buildPublicExamLink(publicCode: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://turgutozal.duckdns.org';
  return `${origin}/p/${encodeURIComponent((publicCode || 'AKTIF').trim().toUpperCase())}`;
}

export interface PrintableQrPosterItem {
  code: string;
  url: string;
  badge: string;
  title: string;
  subtitle?: string;
  instruction?: string;
}

/**
 * Opens a clean A4 print window supporting either:
 * - 1 Full-Page A4 Wall Poster (for Duty Corridors, Smartboards, Public Exam Schedule Board)
 * - Multi-card A4 Door/Equipment Labels (2 or 4 cards per A4 page for Classrooms / Smartboards)
 */
export async function printQrPostersA4(
  items: PrintableQrPosterItem[],
  options?: {
    schoolTitle?: string;
    governorateTitle?: string;
    cardsPerPage?: 1 | 2 | 4;
  }
): Promise<boolean> {
  if (items.length === 0) return false;
  const cardsPerPage = options?.cardsPerPage || (items.length === 1 ? 1 : 4);
  const governorate = options?.governorateTitle || 'T.C. PURSAKLAR KAYMAKAMLIĞI';
  const school = options?.schoolTitle || 'Turgut Özal Ortaokulu Müdürlüğü';

  // Open synchronously inside the click gesture so iOS Safari / Chrome popup blockers never block it
  const win = window.open('', '_blank', 'width=920,height=1080');
  if (!win) return false;
  try {
    win.document.open();
    win.document.write(
      '<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8" /><title>QR Hazırlanıyor...</title></head><body style="font-family:system-ui,sans-serif;padding:32px;text-align:center;color:#0f172a">A4 QR baskısı hazırlanıyor...</body></html>'
    );
    win.document.close();
  } catch {
    // ignore placeholder write failure
  }

  const rendered = await Promise.all(
    items.map(async (item) => {
      const dataUrl = await QRCode.toDataURL(item.url, {
        width: cardsPerPage === 1 ? 420 : 240,
        margin: 2,
        color: { dark: '#0A0A0A', light: '#FFFFFF' },
      });
      return { ...item, dataUrl };
    })
  );

  const pages: (typeof rendered)[] = [];
  for (let i = 0; i < rendered.length; i += cardsPerPage) {
    pages.push(rendered.slice(i, i + cardsPerPage));
  }

  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const gridCss =
    cardsPerPage === 1
      ? 'grid-template-columns: 1fr; grid-template-rows: 1fr;'
      : cardsPerPage === 2
      ? 'grid-template-columns: 1fr; grid-template-rows: repeat(2, 1fr); gap: 12mm;'
      : 'grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(2, 1fr); gap: 8mm;';

  const pagesHtml = pages
    .map(
      (pageItems, pIdx) => `
      <section class="sheet ${pIdx < pages.length - 1 ? 'page-break' : ''}">
        ${pageItems
          .map(
            (card) => `
            <div class="card card-${cardsPerPage}">
              <div class="header">
                <div class="gov">${esc(governorate)}</div>
                <div class="school">${esc(school)}</div>
                <div class="badge">${esc(card.badge)}</div>
              </div>

              <div class="main">
                <h1 class="title">${esc(card.title)}</h1>
                ${card.subtitle ? `<p class="subtitle">${esc(card.subtitle)}</p>` : ''}
                <div class="qr-box">
                  <img src="${card.dataUrl}" alt="QR" />
                </div>
                <div class="manual-box">
                  <span class="manual-label">DOĞRULAMA KODU</span>
                  <strong class="manual-code">${esc(card.code)}</strong>
                </div>
              </div>

              <div class="footer">
                <p class="instr">${esc(
                  card.instruction ||
                    'Telefonunuzun kamerasını QR koda tutun veya Turgut Özal Ortaokulu uygulamasından okutun.'
                )}</p>
                <div class="url">${esc(card.url)}</div>
              </div>
            </div>
          `
          )
          .join('')}
      </section>
    `
    )
    .join('');

  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <title>${esc(school)} — QR Poster & Etiket Baskısı</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      color: #0A0A0A;
      background: #F4F5F7;
      padding: 12px;
    }
    .toolbar {
      max-width: 190mm;
      margin: 0 auto 12px;
      padding: 10px 14px;
      background: #111113;
      color: #FFF;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
    }
    .toolbar button {
      background: #CCFF00;
      color: #0A0A0A;
      border: 0;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 800;
      cursor: pointer;
    }
    .sheet {
      width: 190mm;
      height: 276mm;
      margin: 0 auto 12px;
      background: #FFFFFF;
      display: grid;
      ${gridCss}
    }
    .page-break { page-break-after: always; }
    .card {
      border: 2.5px solid #0A0A0A;
      border-radius: 16px;
      padding: ${cardsPerPage === 1 ? '14mm 12mm' : '6mm'};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
    }
    .gov { font-size: ${cardsPerPage === 1 ? '12px' : '9px'}; font-weight: 700; letter-spacing: 0.12em; color: #475569; }
    .school { font-size: ${cardsPerPage === 1 ? '18px' : '11px'}; font-weight: 800; margin-top: 2px; }
    .badge {
      display: inline-block;
      margin-top: ${cardsPerPage === 1 ? '10px' : '5px'};
      padding: ${cardsPerPage === 1 ? '5px 14px' : '3px 9px'};
      background: #CCFF00;
      color: #0A0A0A;
      border: 1.5px solid #0A0A0A;
      border-radius: 999px;
      font-size: ${cardsPerPage === 1 ? '12px' : '9px'};
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .title {
      font-size: ${cardsPerPage === 1 ? '28px' : '15px'};
      font-weight: 900;
      line-height: 1.2;
      margin-bottom: 4px;
    }
    .subtitle {
      font-size: ${cardsPerPage === 1 ? '14px' : '10px'};
      color: #334155;
      margin-bottom: ${cardsPerPage === 1 ? '14px' : '6px'};
    }
    .qr-box {
      display: inline-flex;
      padding: ${cardsPerPage === 1 ? '12px' : '6px'};
      border: 3px solid #0A0A0A;
      border-radius: 16px;
      background: #FFFFFF;
      margin: ${cardsPerPage === 1 ? '8px auto' : '4px auto'};
    }
    .qr-box img {
      width: ${cardsPerPage === 1 ? '280px' : cardsPerPage === 2 ? '165px' : '132px'};
      height: ${cardsPerPage === 1 ? '280px' : cardsPerPage === 2 ? '165px' : '132px'};
      display: block;
    }
    .manual-box {
      margin-top: ${cardsPerPage === 1 ? '10px' : '4px'};
    }
    .manual-label {
      display: block;
      font-size: ${cardsPerPage === 1 ? '10px' : '8px'};
      font-weight: 700;
      letter-spacing: 0.14em;
      color: #64748B;
    }
    .manual-code {
      font-size: ${cardsPerPage === 1 ? '26px' : '15px'};
      font-weight: 900;
      letter-spacing: 0.22em;
    }
    .footer {
      border-top: 1px dashed #CBD5E1;
      padding-top: ${cardsPerPage === 1 ? '10px' : '5px'};
    }
    .instr {
      font-size: ${cardsPerPage === 1 ? '12px' : '8.5px'};
      color: #334155;
      line-height: 1.35;
    }
    .url {
      margin-top: 3px;
      font-size: ${cardsPerPage === 1 ? '10px' : '7.5px'};
      color: #64748B;
      font-family: monospace;
    }
    @media print {
      body { background: #FFF; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { margin: 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${esc(school)}</strong> • ${items.length} adet QR A4 yazdırmaya hazır</span>
    <button onclick="window.print()">A4 Yazdır / PDF Kaydet</button>
  </div>
  ${pagesHtml}
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
  return true;
}
