import { InnovativeTool, num, pct, str, tl } from './sector-innovations.models';

export const SECTOR_INNOVATIONS_A: InnovativeTool[] = [
  // =========================================================================
  // 1. BAKKAL & MARKET (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'bkl-01-smart-order',
    sectorId: 'bakkal-market',
    order: 1,
    title: 'Ekmek / Süt / Su Akıllı Günlük Sipariş Tahmini',
    shortDesc: 'Hava durumu, hafta sonu ve dünkü fireye göre yarın tam kaç adet sipariş vereceğini hesaplar.',
    category: 'ai-tahmin',
    icon: 'wb_sunny',
    badge: 'Fire Önleyici',
    fields: [
      { key: 'baseDaily', label: 'Ortalama Günlük Satış (Adet)', type: 'number', defaultValue: 180, min: 10 },
      { key: 'yesterdayWaste', label: 'Dün Elde Kalan Fire (Adet)', type: 'number', defaultValue: 14, min: 0 },
      {
        key: 'weather', label: 'Yarın Hava / Gün Durumu', type: 'select', defaultValue: 'weekend',
        options: [
          { value: 'normal', label: 'Normal Hafta İçi (x1.00)' },
          { value: 'rain', label: 'Yağmurlu / Soğuk (x0.88)' },
          { value: 'hot', label: 'Çok Sıcak — Su/İçecek Pik (x1.22)' },
          { value: 'weekend', label: 'Hafta Sonu / Bayram Arifesi (x1.30)' }
        ]
      },
      { key: 'unitCost', label: 'Birim Alış Maliyeti (₺)', type: 'number', defaultValue: 11, min: 1 }
    ],
    evaluate: (v) => {
      const base = Math.max(1, num(v, 'baseDaily', 180));
      const waste = Math.max(0, num(v, 'yesterdayWaste', 14));
      const cost = Math.max(0.5, num(v, 'unitCost', 11));
      const multMap: Record<string, number> = { normal: 1, rain: 0.88, hot: 1.22, weekend: 1.3 };
      const mult = multMap[str(v, 'weather', 'weekend')] ?? 1;
      const adjusted = Math.max(5, Math.round((base - waste * 0.5) * mult));
      const savedWaste = Math.round(waste * cost);
      const totalOrderCost = adjusted * cost;
      return {
        kpis: [
          { label: 'Önerilen Yarın Siparişi', value: `${adjusted} Adet`, tone: 'lime' },
          { label: 'Sipariş Toplam Maliyeti', value: tl(totalOrderCost), tone: 'info' },
          { label: 'Önlenen Tahmini Fire', value: tl(savedWaste), tone: waste > 10 ? 'warn' : 'neutral' }
        ],
        insight: waste > base * 0.1
          ? `Dünkü fire oranınız ${pct((waste / base) * 100)} ile yüksek. Siparişi ${adjusted} adette tutarak aylık ~${tl(savedWaste * 26)} çöpe gitmesini önlersiniz.`
          : `Hava/gün katsayısına (x${mult}) göre ${adjusted} adet optimaldir; raf boşluğu yaşamadan fireyi %3 altında tutar.`,
        insightTone: waste > base * 0.1 ? 'warn' : 'lime',
        whatsappMessage: `Günaydın, yarın sabah teslimat için ${adjusted} adet ekmek/temel ürün siparişimizi rica ederiz. (Multifo Akıllı Sipariş)`,
        printTitle: 'Günlük Fırın / Süt Sipariş Fişi',
        printLines: [
          { label: 'Baz Ortalama', value: `${base} Adet` },
          { label: 'Dünkü Kalan Fire', value: `${waste} Adet` },
          { label: 'Önerilen Sipariş', value: `${adjusted} Adet` },
          { label: 'Tahmini Tutar', value: tl(totalOrderCost) }
        ]
      };
    }
  },
  {
    id: 'bkl-02-unit-price-label',
    sectorId: 'bakkal-market',
    order: 2,
    title: 'Birim Fiyat Zorunlu Raf Etiketi (₺/kg – ₺/L)',
    shortDesc: 'Ticaret Bakanlığı yönetmeliğine uygun kg/L birim fiyatını hesaplar ve yazdırılabilir raf etiketi üretir.',
    category: 'otomasyon-belge',
    icon: 'sell',
    badge: 'Yönetmelik Uyumlu',
    fields: [
      { key: 'product', label: 'Ürün Adı', type: 'text', defaultValue: 'Tam Yağlı Beyaz Peynir' },
      { key: 'gram', label: 'Ambalaj Gramajı (gr / ml)', type: 'number', defaultValue: 650, min: 1 },
      { key: 'price', label: 'Raf Satış Fiyatı (₺)', type: 'number', defaultValue: 189.9, min: 1 },
      { key: 'origin', label: 'Menşei', type: 'text', defaultValue: 'Türkiye' }
    ],
    evaluate: (v) => {
      const product = str(v, 'product', 'Tam Yağlı Beyaz Peynir');
      const gram = Math.max(1, num(v, 'gram', 650));
      const price = Math.max(0.5, num(v, 'price', 189.9));
      const origin = str(v, 'origin', 'Türkiye');
      const perKg = (price / gram) * 1000;
      return {
        kpis: [
          { label: 'Raf Satış Fiyatı', value: tl(price), tone: 'lime' },
          { label: 'Zorunlu Kg / Litre Birim Fiyat', value: `${tl(perKg)} / kg`, tone: 'info' },
          { label: 'Ambalaj / Menşei', value: `${gram}g · ${origin}`, tone: 'neutral' }
        ],
        insight: `Zabıta / Ticaret Bakanlığı denetimlerinde eksik birim fiyat cezası uygulanır. Etiket üzerine "${tl(perKg)}/kg" ibaresi otomatik eklendi.`,
        insightTone: 'lime',
        printTitle: `RAF ETİKETİ — ${product}`,
        printLines: [
          { label: 'Ürün Adı', value: product },
          { label: 'Satış Fiyatı (KDV Dahil)', value: tl(price) },
          { label: 'Birim Fiyat (1 kg / 1 L)', value: `${tl(perKg)} / kg` },
          { label: 'Net Miktar & Menşei', value: `${gram} gr · ${origin}` },
          { label: 'Fiyat Değişim Tarihi', value: new Date().toLocaleDateString('tr-TR') }
        ]
      };
    }
  },
  {
    id: 'bkl-03-credit-score-wa',
    sectorId: 'bakkal-market',
    order: 3,
    title: 'Veresiye Risk Skoru & Nazik WhatsApp Hatırlatıcı',
    shortDesc: 'Gecikme günü ve bakiye oranına göre risk puanı çıkarır; esnafı kırmayan nazik tahsilat mesajı yazar.',
    category: 'musteri-qr',
    icon: 'verified_user',
    badge: 'Tahsilat Hızlandırıcı',
    fields: [
      { key: 'customer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Ahmet Kaya (Kat 3)' },
      { key: 'balance', label: 'Açık Veresiye (₺)', type: 'number', defaultValue: 3450, min: 0 },
      { key: 'limit', label: 'Tanımlı Limit (₺)', type: 'number', defaultValue: 3000, min: 100 },
      { key: 'overdueDays', label: 'Son Ödemeden Geçen Gün', type: 'number', defaultValue: 38, min: 0 }
    ],
    evaluate: (v) => {
      const cust = str(v, 'customer', 'Ahmet Kaya');
      const bal = Math.max(0, num(v, 'balance', 3450));
      const lim = Math.max(100, num(v, 'limit', 3000));
      const days = Math.max(0, num(v, 'overdueDays', 38));
      const ratio = bal / lim;
      const score = Math.max(0, Math.min(100, Math.round(100 - ratio * 45 - days * 0.9)));
      const riskLabel = score >= 70 ? 'Güvenilir' : score >= 40 ? 'Takipte' : 'Kritik Limit Aşımı';
      return {
        kpis: [
          { label: 'Ödeme Güven Puanı', value: `${score} / 100`, tone: score >= 70 ? 'lime' : score >= 40 ? 'warn' : 'danger' },
          { label: 'Limit Kullanımı', value: pct(ratio * 100), tone: ratio > 1 ? 'danger' : 'info' },
          { label: 'Risk Durumu', value: riskLabel, tone: score < 40 ? 'danger' : 'neutral' }
        ],
        insight: score < 40
          ? `Limit aşıldı ve ${days} gündür ödeme yok. Yeni veresiye yazmadan önce kısmi tahsilat talep etmeniz önerilir.`
          : `Müşteri riski yönetilebilir düzeyde. Ay başı maaş gününde nazik hatırlatma ile tahsilat oranı %65 artar.`,
        insightTone: score < 40 ? 'danger' : 'lime',
        whatsappMessage: `Merhaba ${cust} Bey/Hanım, hayırlı günler dileriz. Hesap dönemimizi kapatırken mevcut bakiyenizin ${tl(bal)} olduğunu nazikçe hatırlatmak istedik. Müsait olduğunuzda uğrayabilir veya IBAN'a geçebilirsiniz. Teşekkürler.`
      };
    }
  },
  {
    id: 'bkl-04-mix-margin',
    sectorId: 'bakkal-market',
    order: 4,
    title: 'Sigara / İçecek Düşük Marj Kasa Kârlılık Analizi',
    shortDesc: 'Düşük marjlı tekel/tütün cirosu ile yüksek marjlı gıda/manav cirosu arasındaki gerçek net kârı ayırır.',
    category: 'kar-maliyet',
    icon: 'point_of_sale',
    badge: 'Gerçek Net Kâr',
    fields: [
      { key: 'lowMarginRev', label: 'Tütün / Tekel Cirosu (₺/Gün)', type: 'number', defaultValue: 18500, min: 0 },
      { key: 'highMarginRev', label: 'Gıda / Manav / Şarküteri (₺/Gün)', type: 'number', defaultValue: 14500, min: 0 },
      { key: 'cardSharePct', label: 'Kredi Kartı Oranı (%)', type: 'number', defaultValue: 55, min: 0, max: 100 },
      { key: 'posFeePct', label: 'POS Komisyonu (%)', type: 'number', defaultValue: 2.6, min: 0, max: 10, step: 0.1 }
    ],
    evaluate: (v) => {
      const low = Math.max(0, num(v, 'lowMarginRev', 18500));
      const high = Math.max(0, num(v, 'highMarginRev', 14500));
      const cardShare = Math.min(100, Math.max(0, num(v, 'cardSharePct', 55))) / 100;
      const posFee = Math.max(0, num(v, 'posFeePct', 2.6)) / 100;
      const gross = low * 0.045 + high * 0.26;
      const posCost = (low + high) * cardShare * posFee;
      const net = gross - posCost;
      const tobaccoCardNet = low * cardShare * (0.045 - posFee);
      return {
        kpis: [
          { label: 'Günlük Brüt Kâr', value: tl(gross), tone: 'info' },
          { label: 'POS Komisyon Kesintisi', value: `-${tl(posCost)}`, tone: 'danger' },
          { label: 'Gerçek Günlük Net Kâr', value: tl(net), tone: 'lime' },
          { label: 'Kartlı Tekel Net Kârı', value: tl(tobaccoCardNet), tone: tobaccoCardNet < 300 ? 'warn' : 'neutral' }
        ],
        insight: `Toplam cironun ${pct((low / Math.max(1, low + high)) * 100)}'i düşük marjlı tekel ürünlerinden geliyor; oysa kârın ${pct((high * 0.26 / Math.max(1, gross)) * 100)}'ini gıda/şarküteri üretiyor!`,
        insightTone: 'warn',
        bridge: { label: 'Hızlı Satış (POS) Ekranına Geç', route: '/pos', icon: 'point_of_sale' }
      };
    }
  },
  {
    id: 'bkl-05-skt-return',
    sectorId: 'bakkal-market',
    order: 5,
    title: 'SKT İade İrsaliyesi & Toptancı Mahsup Taslağı',
    shortDesc: 'İade garantili SKT yaklaşan ürünleri toptancı faturasından düşmek üzere resmi iade taslağı hazırlar.',
    category: 'otomasyon-belge',
    icon: 'assignment_return',
    badge: 'Sıfır Zayi',
    fields: [
      { key: 'supplier', label: 'Toptancı / Distribütör', type: 'text', defaultValue: 'Sütaş Bölge Distribütörü' },
      { key: 'itemCount', label: 'İade Edilecek Ürün Adedi', type: 'number', defaultValue: 24, min: 1 },
      { key: 'unitPrice', label: 'Birim Alış Fiyatı (₺)', type: 'number', defaultValue: 48.5, min: 1 },
      { key: 'vatRate', label: 'KDV Oranı (%)', type: 'number', defaultValue: 1, min: 1, max: 20 }
    ],
    evaluate: (v) => {
      const sup = str(v, 'supplier', 'Sütaş Bölge Distribütörü');
      const qty = Math.max(1, num(v, 'itemCount', 24));
      const price = Math.max(1, num(v, 'unitPrice', 48.5));
      const vat = Math.max(0, num(v, 'vatRate', 1));
      const sub = qty * price;
      const total = sub * (1 + vat / 100);
      return {
        kpis: [
          { label: 'İade Matrahı', value: tl(sub), tone: 'info' },
          { label: `KDV (%${vat})`, value: tl(total - sub), tone: 'neutral' },
          { label: 'Cariden Düşülecek Mahsup', value: tl(total), tone: 'lime' }
        ],
        insight: `${sup} plasiyeri geldiğinde teslim tutanağını imzalatıp tek tıkla İade Faturası keserek ${tl(total)} nakit kaybını önleyin.`,
        insightTone: 'lime',
        printTitle: `SKT İADE TUTANAĞI — ${sup}`,
        printLines: [
          { label: 'Tedarikçi', value: sup },
          { label: 'İade Adedi', value: `${qty} Adet` },
          { label: 'Birim Alış', value: tl(price) },
          { label: 'KDV Dahil Mahsup', value: tl(total) }
        ],
        bridge: { label: 'e-Fatura İade Taslağına Git', route: '/invoices/efatura', icon: 'receipt_long' }
      };
    }
  },
  {
    id: 'bkl-06-bundle-builder',
    sectorId: 'bakkal-market',
    order: 6,
    title: 'Komşu Sepet / İkili Kampanya Marj Testi',
    shortDesc: 'Çay+şeker veya kahvaltılık pakette indirim yaptığınızda kârın düşmemesi için gereken ekstra adedi hesaplar.',
    category: 'kar-maliyet',
    icon: 'local_offer',
    badge: 'Sepet Büyütücü',
    fields: [
      { key: 'normalPrice', label: 'Normal Toplam Satış (₺)', type: 'number', defaultValue: 320, min: 10 },
      { key: 'cost', label: 'Paket Toplam Alış (₺)', type: 'number', defaultValue: 235, min: 5 },
      { key: 'discountPct', label: 'Kampanya İndirimi (%)', type: 'number', defaultValue: 10, min: 1, max: 50 },
      { key: 'dailySold', label: 'Mevcut Günlük Satış (Adet)', type: 'number', defaultValue: 12, min: 1 }
    ],
    evaluate: (v) => {
      const normal = Math.max(1, num(v, 'normalPrice', 320));
      const cost = Math.max(1, num(v, 'cost', 235));
      const disc = Math.min(50, Math.max(1, num(v, 'discountPct', 10)));
      const sold = Math.max(1, num(v, 'dailySold', 12));
      const promoPrice = normal * (1 - disc / 100);
      const oldProfit = normal - cost;
      const newProfit = promoPrice - cost;
      const neededSales = newProfit > 0 ? Math.ceil((oldProfit * sold) / newProfit) : 999;
      return {
        kpis: [
          { label: 'Kampanya Fiyatı', value: tl(promoPrice), tone: 'lime' },
          { label: 'Paket Başı Net Kâr', value: tl(newProfit), tone: newProfit <= 0 ? 'danger' : 'info' },
          { label: 'Aynı Kâr İçin Gereken Satış', value: newProfit > 0 ? `${neededSales} Adet/Gün` : 'ZARARLI!', tone: newProfit <= 0 ? 'danger' : 'warn' }
        ],
        insight: newProfit <= 0
          ? `DİKKAT: %${disc} indirim ürünü maliyetin (${tl(cost)}) altına düşürüyor! İndirimi en fazla %${Math.max(1, Math.floor(((normal - cost) / normal) * 70))} yapın.`
          : `Günlük satışı ${sold} adetten ${neededSales} adede (+${neededSales - sold}) çıkarırsanız kampanya kârınızı korur ve müşteri trafiğini artırır.`,
        insightTone: newProfit <= 0 ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'bkl-07-mealcard-guard',
    sectorId: 'bakkal-market',
    order: 7,
    title: 'Yemek Kartı (Multinet/Sodexo/Ticket) Komisyon Koruyucu',
    shortDesc: 'Yemek kartı satışlarının aylık görünmeyen komisyon maliyetini ve brüt kâr erimesini ortaya çıkarır.',
    category: 'kar-maliyet',
    icon: 'credit_card',
    badge: 'Görünmeyen Gider',
    fields: [
      { key: 'monthlyMealRev', label: 'Aylık Yemek Kartı Cirosu (₺)', type: 'number', defaultValue: 95000, min: 0 },
      { key: 'feePct', label: 'Yemek Kartı Komisyonu (%)', type: 'number', defaultValue: 9.5, min: 1, max: 20, step: 0.5 },
      { key: 'avgMarginPct', label: 'Ortalama Market Marjı (%)', type: 'number', defaultValue: 22, min: 5, max: 60 }
    ],
    evaluate: (v) => {
      const rev = Math.max(0, num(v, 'monthlyMealRev', 95000));
      const fee = Math.max(0, num(v, 'feePct', 9.5));
      const margin = Math.max(1, num(v, 'avgMarginPct', 22));
      const monthlyCut = (rev * fee) / 100;
      const remainingMargin = margin - fee;
      return {
        kpis: [
          { label: 'Aylık Komisyon Kesintisi', value: tl(monthlyCut), tone: 'danger' },
          { label: 'Yıllık Toplam Kesinti', value: tl(monthlyCut * 12), tone: 'warn' },
          { label: 'Komisyon Sonrası Kalan Marj', value: pct(remainingMargin), tone: remainingMargin < 10 ? 'danger' : 'lime' }
        ],
        insight: `Yemek kartı müşterilerine düşük marjlı temel gıda yerine yüksek marjlı (%30+) şarküteri/kahvaltılık önermek aylık ${tl(monthlyCut * 0.4)} kârı geri kazandırır.`,
        insightTone: remainingMargin < 10 ? 'danger' : 'info'
      };
    }
  },
  {
    id: 'bkl-08-cooler-energy',
    sectorId: 'bakkal-market',
    order: 8,
    title: 'Sütlük & Dondurma Dolabı Gece Enerji Tasarrufu',
    shortDesc: 'Marketin en büyük gizli faturası olan soğutma dolaplarının aylık elektrik yükünü ve gece perdesi tasarrufunu ölçer.',
    category: 'kar-maliyet',
    icon: 'bolt',
    badge: 'Fatura Düşürücü',
    fields: [
      { key: 'coolerCount', label: 'Soğutucu / Dolap Sayısı', type: 'number', defaultValue: 6, min: 1 },
      { key: 'avgWatt', label: 'Dolap Başı Ortalama Güç (Watt)', type: 'number', defaultValue: 480, min: 100 },
      { key: 'kwhPrice', label: 'Ticari Elektrik Birim Fiyatı (₺/kWh)', type: 'number', defaultValue: 5.4, min: 1, step: 0.1 }
    ],
    evaluate: (v) => {
      const count = Math.max(1, num(v, 'coolerCount', 6));
      const watt = Math.max(50, num(v, 'avgWatt', 480));
      const kwhPrice = Math.max(1, num(v, 'kwhPrice', 5.4));
      const monthlyKwh = (count * watt * 24 * 30 * 0.65) / 1000;
      const monthlyBill = monthlyKwh * kwhPrice;
      const nightCurtainSaving = monthlyBill * 0.22;
      return {
        kpis: [
          { label: 'Aylık Soğutma Tüketimi', value: `${Math.round(monthlyKwh)} kWh`, tone: 'info' },
          { label: 'Aylık Elektrik Maliyeti', value: tl(monthlyBill), tone: 'warn' },
          { label: 'Gece Perdesi + LED Tasarrufu', value: `${tl(nightCurtainSaving)}/Ay`, tone: 'lime' }
        ],
        insight: `Açık sütlük dolaplarına gece perdesi çekmek ve kondenser peteklerini ayda 1 temizlemek yılda ${tl(nightCurtainSaving * 12)} cebinizde bırakır.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'bkl-09-shift-cash-count',
    sectorId: 'bakkal-market',
    order: 9,
    title: 'Kasa Bozuk Para & Vardiya Devir Sayım Asistanı',
    shortDesc: 'Banknot adetlerini hızlıca toplayıp kasa devir tutanağını 15 saniyede yazdırır.',
    category: 'otomasyon-belge',
    icon: 'payments',
    badge: '15 Sn Devir',
    fields: [
      { key: 'b200', label: '200 ₺ Banknot Adedi', type: 'number', defaultValue: 38, min: 0 },
      { key: 'b100', label: '100 ₺ Banknot Adedi', type: 'number', defaultValue: 45, min: 0 },
      { key: 'b50', label: '50 ₺ Banknot Adedi', type: 'number', defaultValue: 32, min: 0 },
      { key: 'coins', label: 'Küçük Banknot + Madeni Toplam (₺)', type: 'number', defaultValue: 1640, min: 0 }
    ],
    evaluate: (v) => {
      const b200 = Math.max(0, num(v, 'b200', 38));
      const b100 = Math.max(0, num(v, 'b100', 45));
      const b50 = Math.max(0, num(v, 'b50', 32));
      const coins = Math.max(0, num(v, 'coins', 1640));
      const total = b200 * 200 + b100 * 100 + b50 * 50 + coins;
      const reserve = 2500;
      const toSafe = Math.max(0, total - reserve);
      return {
        kpis: [
          { label: 'Sayılan Fiziki Nakit', value: tl(total), tone: 'lime' },
          { label: 'Ertesi Gün Kasa Avansı', value: tl(reserve), tone: 'info' },
          { label: 'Kasaya / Bankaya Alınacak', value: tl(toSafe), tone: 'neutral' }
        ],
        insight: `Kasa sayımı tamamlandı. Çekmecede ${tl(reserve)} bozuk para avansı bırakıp ${tl(toSafe)} tutarı ana kasaya aktarabilirsiniz.`,
        insightTone: 'lime',
        printTitle: 'VARDİYA KASA DEVİR TUTANAĞI',
        printLines: [
          { label: '200 ₺ × ' + b200, value: tl(b200 * 200) },
          { label: '100 ₺ × ' + b100, value: tl(b100 * 100) },
          { label: '50 ₺ × ' + b50, value: tl(b50 * 50) },
          { label: 'Küçük + Madeni', value: tl(coins) },
          { label: 'TOPLAM FİZİKİ NAKİT', value: tl(total) },
          { label: 'Bankaya / Ana Kasaya Alınan', value: tl(toSafe) }
        ]
      };
    }
  },
  {
    id: 'bkl-10-door-delivery',
    sectorId: 'bakkal-market',
    order: 10,
    title: 'Mahalle WhatsApp Kapıya Sipariş Fişi',
    shortDesc: 'Apartman/daire siparişini çırak/kurye teslim fişine ve müşteriye "yola çıktı" WhatsApp mesajına dönüştürür.',
    category: 'musteri-qr',
    icon: 'delivery_dining',
    badge: 'Mahalle Hızı',
    fields: [
      { key: 'customer', label: 'Komşu / Bina & Daire', type: 'text', defaultValue: 'Fatma Teyze · Çınar Apt D:8' },
      { key: 'items', label: 'Sipariş Özeti', type: 'text', defaultValue: '2 Ekmek, 19L Damacana, 1kg Domates' },
      { key: 'amount', label: 'Toplam Tutar (₺)', type: 'number', defaultValue: 265, min: 1 },
      {
        key: 'payType', label: 'Ödeme Şekli', type: 'select', defaultValue: 'kapida-nakit',
        options: [
          { value: 'kapida-nakit', label: 'Kapıda Nakit' },
          { value: 'kapida-pos', label: 'Seyyar POS (Kart)' },
          { value: 'veresiye', label: 'Veresiye Defterine Yaz' }
        ]
      }
    ],
    evaluate: (v) => {
      const cust = str(v, 'customer', 'Fatma Teyze · Çınar Apt D:8');
      const items = str(v, 'items', '2 Ekmek, 19L Damacana');
      const amt = Math.max(1, num(v, 'amount', 265));
      const pay = str(v, 'payType', 'kapida-nakit');
      const payLabel = pay === 'veresiye' ? 'Veresiye Defterine' : pay === 'kapida-pos' ? 'Seyyar POS' : 'Kapıda Nakit';
      return {
        kpis: [
          { label: 'Teslimat Tutarı', value: tl(amt), tone: 'lime' },
          { label: 'Ödeme Yöntemi', value: payLabel, tone: 'info' },
          { label: 'Tahmini Teslim', value: '12 Dakika', tone: 'neutral' }
        ],
        insight: `Sipariş fişi ve kapıya teslim mesajı hazır. Kurye yola çıkarken tek tıkla müşteriye bilgi geçebilirsiniz.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${cust}, siparişiniz (${items}) hazırlandı ve arkadaşımız yola çıktı. Toplam: ${tl(amt)} (${payLabel}). Afiyet olsun!`,
        printTitle: 'KAPIYA TESLİM SİPARİŞ FİŞİ',
        printLines: [
          { label: 'Adres / Müşteri', value: cust },
          { label: 'Ürünler', value: items },
          { label: 'Tutar', value: tl(amt) },
          { label: 'Tahsilat', value: payLabel }
        ]
      };
    }
  },

  // =========================================================================
  // 2. HIRDAVAT & NALBUR (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'hrd-01-fx-replacement',
    sectorId: 'hirdavat-nalbur',
    order: 1,
    title: 'Döviz Endeksli Yerine Koyma Maliyeti Koruyucu',
    shortDesc: 'Dolar/Euro arttığında eski alıştan satıp sermayeyi eritmemeniz için güncel yerine koyma fiyatını hesaplar.',
    category: 'kar-maliyet',
    icon: 'currency_exchange',
    badge: 'Sermaye Kalkanı',
    fields: [
      { key: 'buyUsd', label: 'Ürünün Döviz Maliyeti ($)', type: 'number', defaultValue: 42, min: 1 },
      { key: 'oldRate', label: 'Alış Günü Kuru (₺/$)', type: 'number', defaultValue: 34.5, min: 1, step: 0.1 },
      { key: 'newRate', label: 'Bugünkü Güncel Kur (₺/$)', type: 'number', defaultValue: 39.2, min: 1, step: 0.1 },
      { key: 'marginPct', label: 'Hedef Kâr Marjı (%)', type: 'number', defaultValue: 28, min: 5, max: 120 }
    ],
    evaluate: (v) => {
      const usd = Math.max(0.5, num(v, 'buyUsd', 42));
      const oldR = Math.max(1, num(v, 'oldRate', 34.5));
      const newR = Math.max(1, num(v, 'newRate', 39.2));
      const margin = Math.max(1, num(v, 'marginPct', 28));
      const oldCost = usd * oldR;
      const repCost = usd * newR;
      const safeSale = repCost * (1 + margin / 100);
      const erosion = repCost - oldCost;
      return {
        kpis: [
          { label: 'Eski Alış Maliyeti', value: tl(oldCost), tone: 'neutral' },
          { label: 'Bugün Yerine Koyma', value: tl(repCost), tone: 'warn' },
          { label: 'Önerilen Güvenli Raf Fiyatı', value: tl(safeSale), tone: 'lime' },
          { label: 'Birim Kur Farkı Riski', value: tl(erosion), tone: erosion > 0 ? 'danger' : 'lime' }
        ],
        insight: `Eski kurdan fiyatlandırma yaparsanız her satışta ${tl(erosion)} sermaye erimesi yaşarsınız. Yeni raf fiyatını KDV hariç ${tl(safeSale)} olarak güncelleyin.`,
        insightTone: erosion > 0 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'hrd-02-bolt-weight-count',
    sectorId: 'hirdavat-nalbur',
    order: 2,
    title: 'Dökme Civata / Somun Gramaj → Adet Çevirici',
    shortDesc: 'Tek tek saymadan terazi ağırlığından kaç adet civata/pul/somun olduğunu ve toplam tutarı saniyede bulur.',
    category: 'otomasyon-belge',
    icon: 'scale',
    badge: 'Sayım Zahmeti Sıfır',
    fields: [
      { key: 'item', label: 'Ürün Adı', type: 'text', defaultValue: 'M8x40 Altıköşe Civata (8.8)' },
      { key: 'sample100g', label: '100 Adet Numune Ağırlığı (gr)', type: 'number', defaultValue: 1850, min: 5 },
      { key: 'totalGrams', label: 'Terazideki Toplam Gramaj (gr)', type: 'number', defaultValue: 6475, min: 10 },
      { key: 'unitPrice', label: 'Adet Satış Fiyatı (₺)', type: 'number', defaultValue: 4.25, min: 0.05, step: 0.05 }
    ],
    evaluate: (v) => {
      const item = str(v, 'item', 'M8x40 Civata');
      const s100 = Math.max(1, num(v, 'sample100g', 1850));
      const totalG = Math.max(1, num(v, 'totalGrams', 6475));
      const price = Math.max(0.01, num(v, 'unitPrice', 4.25));
      const qty = Math.round((totalG / s100) * 100);
      const total = qty * price;
      return {
        kpis: [
          { label: 'Hesaplanan Adet', value: `${qty} Adet`, tone: 'lime' },
          { label: 'Birim Ağırlık', value: `${(s100 / 100).toFixed(1)} gr/ad`, tone: 'info' },
          { label: 'Toplam Satış Tutarı', value: tl(total), tone: 'lime' }
        ],
        insight: `${item} için ${(totalG / 1000).toFixed(2)} kg tartım tam ${qty} adede karşılık gelir. Tek tıkla POS kasasına geçebilirsiniz.`,
        insightTone: 'lime',
        bridge: { label: 'Hızlı Satış (POS) Ekranına Aktar', route: '/pos', icon: 'point_of_sale' }
      };
    }
  },
  {
    id: 'hrd-03-cut-scrap-pricer',
    sectorId: 'hirdavat-nalbur',
    order: 3,
    title: 'Kablo / Boru / Halat Kesim Fire & Parça Fiyatlayıcı',
    shortDesc: 'Rulo kesiminde elde kalan kısa parça (kırpıntı) zararını perakende metre fiyatına adil şekilde yansıtır.',
    category: 'kar-maliyet',
    icon: 'content_cut',
    badge: 'Kesim Kârı',
    fields: [
      { key: 'rollPrice', label: '100m Top Alış Fiyatı (₺)', type: 'number', defaultValue: 2600, min: 100 },
      { key: 'cutMeters', label: 'Müşterinin İstediği Metraj (m)', type: 'number', defaultValue: 17, min: 1 },
      { key: 'scrapRiskPct', label: 'Kırpıntı / Artık Fire Payı (%)', type: 'number', defaultValue: 12, min: 0, max: 40 },
      { key: 'targetMargin', label: 'Hedef Kâr Marjı (%)', type: 'number', defaultValue: 32, min: 5, max: 100 }
    ],
    evaluate: (v) => {
      const roll = Math.max(1, num(v, 'rollPrice', 2600));
      const meters = Math.max(1, num(v, 'cutMeters', 17));
      const scrap = Math.max(0, num(v, 'scrapRiskPct', 12));
      const margin = Math.max(1, num(v, 'targetMargin', 32));
      const effCostPerM = (roll / 100) * (1 + scrap / 100);
      const salePerM = effCostPerM * (1 + margin / 100);
      const total = salePerM * meters;
      return {
        kpis: [
          { label: 'Fire Dahil Metre Maliyeti', value: `${tl(effCostPerM)}/m`, tone: 'warn' },
          { label: 'Önerilen Kesim Metre Fiyatı', value: `${tl(salePerM)}/m`, tone: 'lime' },
          { label: `${meters}m Kesim Toplamı`, value: tl(total), tone: 'info' }
        ],
        insight: `Kesim satışında %${scrap} artık parça payı eklenmezse top sonundaki 6-8 metrelik kırpıntılar kârınızı sıfırlar.`,
        insightTone: 'info'
      };
    }
  },
  {
    id: 'hrd-04-site-load',
    sectorId: 'hirdavat-nalbur',
    order: 4,
    title: 'Şantiye Hızlı Malzeme Ağırlık & Araç Seçici',
    shortDesc: 'Çimento, boya, alçı ve demir profil kalemlerinin toplam tonajını çıkarıp hangi kamyonetin gideceğini söyler.',
    category: 'ai-tahmin',
    icon: 'local_shipping',
    badge: 'Sevkiyat Planı',
    fields: [
      { key: 'bags50', label: '25 kg Çuval (Alçı/Yapıştırıcı) Adet', type: 'number', defaultValue: 45, min: 0 },
      { key: 'buckets20', label: '20 kg Kova (Boya/Astar) Adet', type: 'number', defaultValue: 18, min: 0 },
      { key: 'extraKg', label: 'Profil / Kablo / Diğer (kg)', type: 'number', defaultValue: 320, min: 0 },
      { key: 'distanceKm', label: 'Şantiye Mesafesi (km)', type: 'number', defaultValue: 18, min: 1 }
    ],
    evaluate: (v) => {
      const totalKg = Math.max(0, num(v, 'bags50', 45)) * 25 + Math.max(0, num(v, 'buckets20', 18)) * 20 + Math.max(0, num(v, 'extraKg', 320));
      const km = Math.max(1, num(v, 'distanceKm', 18));
      const vehicle = totalKg <= 750 ? 'Panelvan / Doblo' : totalKg <= 1800 ? 'Kamyonet (3.5T)' : totalKg <= 7000 ? '6 Teker Kamyon' : '10 Teker / Vinçli Kamyon';
      const freight = Math.round(450 + km * 28 + (totalKg / 1000) * 180);
      return {
        kpis: [
          { label: 'Toplam Sevkiyat Ağırlığı', value: `${(totalKg / 1000).toFixed(2)} Ton`, tone: 'info' },
          { label: 'Uygun Sevkiyat Aracı', value: vehicle, tone: 'lime' },
          { label: 'Tahmini Nakliye Maliyeti', value: tl(freight), tone: 'warn' }
        ],
        insight: `${totalKg.toLocaleString('tr-TR')} kg yük için ${vehicle} gereklidir. Nakliye bedelini (${tl(freight)}) teklife ayrı satır olarak eklemeniz önerilir.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'hrd-05-check-maturity',
    sectorId: 'hirdavat-nalbur',
    order: 5,
    title: 'Müteahhit Vadeli Çek / Senet Vade Farkı Hesaplayıcı',
    shortDesc: '60-120 gün vadeli şantiye satışında aylık finansman maliyetini ekleyerek zarar etmeyen vadeli fiyatı bulur.',
    category: 'kar-maliyet',
    icon: 'event_note',
    badge: 'Vade Koruyucu',
    fields: [
      { key: 'cashPrice', label: 'Peşin Satış Tutarı (₺)', type: 'number', defaultValue: 85000, min: 100 },
      { key: 'days', label: 'Çek / Açık Hesap Vadesi (Gün)', type: 'number', defaultValue: 90, min: 15, max: 365 },
      { key: 'monthlyRate', label: 'Aylık Finansman Maliyeti (%)', type: 'number', defaultValue: 4.2, min: 0.5, max: 15, step: 0.1 }
    ],
    evaluate: (v) => {
      const cash = Math.max(100, num(v, 'cashPrice', 85000));
      const days = Math.max(1, num(v, 'days', 90));
      const rate = Math.max(0.1, num(v, 'monthlyRate', 4.2));
      const months = days / 30;
      const creditPrice = cash * Math.pow(1 + rate / 100, months);
      const diff = creditPrice - cash;
      return {
        kpis: [
          { label: 'Peşin Liste Fiyatı', value: tl(cash), tone: 'neutral' },
          { label: `${days} Gün Vadeli Net Fiyat`, value: tl(creditPrice), tone: 'lime' },
          { label: 'Eklenen Finansman Farkı', value: `+${tl(diff)} (${pct((diff / cash) * 100)})`, tone: 'warn' }
        ],
        insight: `90 gün vadeye peşin fiyat verirseniz ${tl(diff)} finansman zararı edersiniz. Müteahhite peşin ${tl(cash)} veya ${days} gün çekli ${tl(creditPrice)} teklif edin.`,
        insightTone: 'warn',
        whatsappMessage: `Merhaba, malzeme listeniz için peşin fiyatımız ${tl(cash)}, ${days} gün vadeli çekli fiyatımız ${tl(creditPrice)} + KDV'dir. Onayınızla hemen sevk edebiliriz.`
      };
    }
  },
  {
    id: 'hrd-06-tool-rental',
    sectorId: 'hirdavat-nalbur',
    order: 6,
    title: 'Hilti / Kırıcı-Delici Günlük Kira & Depozito Sözleşmesi',
    shortDesc: 'Kiralık makine gün sayısı, depozito ve gecikme şartlarıyla imzalı A4 emanet/kira tutanağı basar.',
    category: 'otomasyon-belge',
    icon: 'handyman',
    badge: 'İmzalı Tutanak',
    fields: [
      { key: 'renter', label: 'Usta / Firma Adı', type: 'text', defaultValue: 'Mustafa Usta — Tesisat' },
      { key: 'machine', label: 'Makine / Seri No', type: 'text', defaultValue: 'Hilti TE-70 Kırıcı · SN:4482' },
      { key: 'days', label: 'Kira Süresi (Gün)', type: 'number', defaultValue: 4, min: 1 },
      { key: 'dailyFee', label: 'Günlük Kira Bedeli (₺)', type: 'number', defaultValue: 650, min: 50 }
    ],
    evaluate: (v) => {
      const renter = str(v, 'renter', 'Mustafa Usta');
      const machine = str(v, 'machine', 'Hilti TE-70');
      const days = Math.max(1, num(v, 'days', 4));
      const fee = Math.max(50, num(v, 'dailyFee', 650));
      const total = days * fee;
      const deposit = Math.max(2000, fee * 4);
      return {
        kpis: [
          { label: 'Toplam Kira Bedeli', value: tl(total), tone: 'lime' },
          { label: 'Alınacak Depozito', value: tl(deposit), tone: 'warn' },
          { label: 'Gecikme Günlük Cezası', value: tl(fee * 1.25), tone: 'info' }
        ],
        insight: `Makineyi teslim ederken uç/çanta eksiksizliğini imzalı tutanakla kayıt altına alın; iade gününde depozitodan kira bedelini mahsup edin.`,
        insightTone: 'lime',
        printTitle: 'ELEKTRİKLİ EL ALETİ KİRA & EMANET SÖZLEŞMESİ',
        printLines: [
          { label: 'Teslim Alan Usta/Firma', value: renter },
          { label: 'Makine & Seri No', value: machine },
          { label: 'Kira Süresi & Günlük', value: `${days} Gün × ${tl(fee)} = ${tl(total)}` },
          { label: 'Alınan Depozito', value: tl(deposit) },
          { label: 'Hasar / Gecikme Şartı', value: 'Eksik aksesuar bedeli depozitodan düşülür.' }
        ]
      };
    }
  },
  {
    id: 'hrd-07-master-loyalty',
    sectorId: 'hirdavat-nalbur',
    order: 7,
    title: 'Usta Sadakat Puanı & Yönlendirme Primi',
    shortDesc: 'Dükkana düzenli malzeme aldıran elektrik/su/boya ustalarının aylık puan ve hediye/prim hakedişini yönetir.',
    category: 'musteri-qr',
    icon: 'stars',
    badge: 'Usta Bağlılığı',
    fields: [
      { key: 'masterName', label: 'Usta Adı', type: 'text', defaultValue: 'Kemal Usta (Elektrik)' },
      { key: 'monthlySales', label: 'Bu Ay Aldırdığı Ciro (₺)', type: 'number', defaultValue: 140000, min: 1000 },
      { key: 'rewardPct', label: 'Sadakat / Puan Oranı (%)', type: 'number', defaultValue: 3.5, min: 0.5, max: 15, step: 0.5 }
    ],
    evaluate: (v) => {
      const name = str(v, 'masterName', 'Kemal Usta');
      const rev = Math.max(0, num(v, 'monthlySales', 140000));
      const rate = Math.max(0.5, num(v, 'rewardPct', 3.5));
      const bonus = (rev * rate) / 100;
      const tier = rev >= 150000 ? 'Altın Usta' : rev >= 75000 ? 'Gümüş Usta' : 'Bronz Usta';
      return {
        kpis: [
          { label: 'Usta Seviyesi', value: tier, tone: 'info' },
          { label: 'Biriken Puan / Hakediş', value: tl(bonus), tone: 'lime' },
          { label: 'Altın Kademeye Kalan', value: rev >= 150000 ? 'Hedefe Ulaştı ✓' : tl(150000 - rev), tone: 'neutral' }
        ],
        insight: `${name} bu ay ${tl(bonus)} tutarında el aleti çeki veya nakit iskonto kazandı. WhatsApp ile müjdelemek dükkan sadakatini katlar.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${name}, bu ay mağazamızdan yapılan ${tl(rev)} alışverişle ${tl(bonus)} Usta Sadakat Puanınız birikti! İstediğiniz zaman takım/malzeme olarak kullanabilirsiniz.`
      };
    }
  },
  {
    id: 'hrd-08-cascade-discount',
    sectorId: 'hirdavat-nalbur',
    order: 8,
    title: 'Kademeli Toptancı İskonto (%40 + %10 + %5) Çözücü',
    shortDesc: 'Hırdavat kataloglarındaki karmaşık zincir iskontoları anında net alış maliyetine ve raf fiyatına çevirir.',
    category: 'kar-maliyet',
    icon: 'percent',
    badge: 'Katalog Çözücü',
    fields: [
      { key: 'listPrice', label: 'Katalog Liste Fiyatı (₺)', type: 'number', defaultValue: 1250, min: 1 },
      { key: 'd1', label: '1. İskonto (%)', type: 'number', defaultValue: 40, min: 0, max: 90 },
      { key: 'd2', label: '2. İskonto (%)', type: 'number', defaultValue: 10, min: 0, max: 90 },
      { key: 'd3', label: '3. Peşin/Ek İskonto (%)', type: 'number', defaultValue: 5, min: 0, max: 90 }
    ],
    evaluate: (v) => {
      const list = Math.max(1, num(v, 'listPrice', 1250));
      const d1 = Math.max(0, num(v, 'd1', 40));
      const d2 = Math.max(0, num(v, 'd2', 10));
      const d3 = Math.max(0, num(v, 'd3', 5));
      const netBuy = list * (1 - d1 / 100) * (1 - d2 / 100) * (1 - d3 / 100);
      const effDisc = (1 - netBuy / list) * 100;
      const recSale = netBuy * 1.35 * 1.2;
      return {
        kpis: [
          { label: 'Gerçek Net Alış (KDV Hariç)', value: tl(netBuy), tone: 'lime' },
          { label: 'Efektif Tek İskonto', value: pct(effDisc), tone: 'info' },
          { label: 'Önerilen Raf Fiyatı (%35 Kâr + KDV)', value: tl(recSale), tone: 'warn' }
        ],
        insight: `%${d1}+%${d2}+%${d3} toplamı %${d1 + d2 + d3} değil, efektif ${pct(effDisc)} eder! Yanlış hesaplama yapmadan gerçek alışınız ${tl(netBuy)} olarak hesaplandı.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'hrd-09-bin-barcode',
    sectorId: 'hirdavat-nalbur',
    order: 9,
    title: '3D Depo Küçük Göz (Bin) Barkod Etiketi',
    shortDesc: 'Civata, dirsek ve vana gözleri için raf adresli + kritik stoklu etiket basar ve 3D Depo’ya bağlar.',
    category: 'otomasyon-belge',
    icon: 'view_in_ar',
    badge: '3D Depo Köprüsü',
    fields: [
      { key: 'binCode', label: '3D Depo Raf/Göz Kodu', type: 'text', defaultValue: 'A-02 · Kat 2 · Göz C' },
      { key: 'product', label: 'Malzeme Adı', type: 'text', defaultValue: 'PPRC 25mm 90° Dirsek' },
      { key: 'minStock', label: 'Min. Yeniden Sipariş Stoğu', type: 'number', defaultValue: 150, min: 1 }
    ],
    evaluate: (v) => {
      const bin = str(v, 'binCode', 'A-02 · Kat 2 · Göz C');
      const prod = str(v, 'product', 'PPRC 25mm Dirsek');
      const minS = Math.max(1, num(v, 'minStock', 150));
      return {
        kpis: [
          { label: '3D Depo Adresi', value: bin, tone: 'lime' },
          { label: 'Kritik Sipariş Eşiği', value: `${minS} Adet`, tone: 'warn' },
          { label: 'Barkod Kodu', value: `BIN-${minS}25`, tone: 'info' }
        ],
        insight: `Yeni başlayan kalfa bile göz kodunu okutup malzemeyi 5 saniyede bulabilir. Etiketi çekmece önüne yapıştırın.`,
        insightTone: 'lime',
        printTitle: `DEPO GÖZ ETİKETİ — ${bin}`,
        printLines: [
          { label: 'Raf / Göz Adresi', value: bin },
          { label: 'Ürün Adı', value: prod },
          { label: 'Min. Sipariş Eşiği', value: `${minS} Adet` }
        ],
        bridge: { label: '3D Depoda Bu Ürünü Bul', route: '/warehouses', queryParams: { find: 'Kablo' }, icon: 'view_in_ar' }
      };
    }
  },
  {
    id: 'hrd-10-wa-quote',
    sectorId: 'hirdavat-nalbur',
    order: 10,
    title: 'Acil Şantiye Eksik Listesi → Tek Tık WhatsApp Teklif',
    shortDesc: 'Şantiyeden gelen eksik listesini KDV dahil hızlı teklif mesajına ve e-Fatura köprüsüne dönüştürür.',
    category: 'musteri-qr',
    icon: 'send',
    badge: 'Hızlı Kapanış',
    fields: [
      { key: 'site', label: 'Şantiye / Usta', type: 'text', defaultValue: 'Vadi Rezidans — Elektrik Şefliği' },
      { key: 'subtotal', label: 'Malzeme Ara Toplam (KDV Hariç ₺)', type: 'number', defaultValue: 24800, min: 100 },
      { key: 'deliveryMin', label: 'Teslim Süresi (Dakika)', type: 'number', defaultValue: 45, min: 10 }
    ],
    evaluate: (v) => {
      const site = str(v, 'site', 'Vadi Rezidans');
      const sub = Math.max(100, num(v, 'subtotal', 24800));
      const min = Math.max(10, num(v, 'deliveryMin', 45));
      const vat = sub * 0.2;
      const grand = sub + vat;
      return {
        kpis: [
          { label: 'KDV Hariç Tutar', value: tl(sub), tone: 'neutral' },
          { label: 'KDV (%20)', value: tl(vat), tone: 'info' },
          { label: 'Genel Toplam', value: tl(grand), tone: 'lime' }
        ],
        insight: `Hızlı teklif mesajı hazır. Onay geldiğinde tek tıkla e-Fatura ekranına geçip irsaliye/fatura kesebilirsiniz.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${site}, ilettiğiniz malzeme listesi stoklarımızda hazırdır. Ara Toplam: ${tl(sub)}, KDV (%20): ${tl(vat)}, Genel Toplam: ${tl(grand)}. Onayınızla ${min} dk içinde şantiyeye çıkarıyoruz.`,
        bridge: { label: 'e-Fatura Ekranına Aktar', route: '/invoices/efatura', icon: 'receipt_long' }
      };
    }
  },

  // =========================================================================
  // 3. OTO TAMİR & YEDEK PARÇA (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'oto-01-qr-track',
    sectorId: 'oto-tamir-yedek',
    order: 1,
    title: 'Dijital Ek İş Onay Linki & Müşteri QR Araç Takibi',
    shortDesc: 'Araç sahibinin telefonundan aracının aşamasını görüp ek masrafa onay verebileceği canlı takip kodu üretir.',
    category: 'musteri-qr',
    icon: 'qr_code_2',
    badge: 'Canlı QR Portal',
    fields: [
      { key: 'plate', label: 'Araç Plakası', type: 'text', defaultValue: '34 ABC 192' },
      { key: 'extraWork', label: 'Tespit Edilen Ek Arıza', type: 'text', defaultValue: 'Ön Fren Diski + Balata Değişimi' },
      { key: 'extraPrice', label: 'Ek İşlem Tutarı (KDV Dahil ₺)', type: 'number', defaultValue: 6450, min: 100 }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '34 ABC 192').toUpperCase();
      const work = str(v, 'extraWork', 'Ön Fren Diski + Balata');
      const price = Math.max(100, num(v, 'extraPrice', 6450));
      const code = `OTO-${plate.replace(/\s+/g, '')}`;
      return {
        kpis: [
          { label: 'Müşteri Takip Kodu', value: code, tone: 'lime' },
          { label: 'Onay Bekleyen Ek Tutar', value: tl(price), tone: 'warn' },
          { label: 'İtiraz Riski', value: 'Sıfır (Dijital Kayıt)', tone: 'info' }
        ],
        insight: `Müşteri "${code}" koduyla canlı durumu görebilir ve WhatsApp'tan yazılı onay vererek teslim anındaki fiyat tartışmalarını bitirir.`,
        insightTone: 'lime',
        trackCode: code,
        whatsappMessage: `Merhaba, ${plate} plakalı aracınızın kontrolünde "${work}" ihtiyacı tespit edildi. Tutar: ${tl(price)}. Canlı takip: /track/${code} — Onaylıyorsanız "ONAY" yazmanız yeterlidir.`,
        bridge: { label: 'Müşteri Canlı Takip Sayfasını Aç', route: `/track/${code}`, icon: 'qr_code_2' }
      };
    }
  },
  {
    id: 'oto-02-lift-hourly-rate',
    sectorId: 'oto-tamir-yedek',
    order: 2,
    title: 'Lift Verimliliği & Minimum İşçilik Saat Ücreti',
    shortDesc: 'Atölye kirası, usta maaşları ve lift sayısına göre zarar etmeden kazanmanız gereken asgari saatlik işçiliği bulur.',
    category: 'kar-maliyet',
    icon: 'speed',
    badge: 'Atölye Kârlılık',
    fields: [
      { key: 'monthlyOverhead', label: 'Aylık Sabit Gider (Kira+Maaş+Enerji ₺)', type: 'number', defaultValue: 265000, min: 10000 },
      { key: 'liftCount', label: 'Aktif Lift / İstasyon Sayısı', type: 'number', defaultValue: 4, min: 1 },
      { key: 'utilizationPct', label: 'Ortalama Lift Doluluk Oranı (%)', type: 'number', defaultValue: 72, min: 20, max: 100 },
      { key: 'targetProfitPct', label: 'Hedef Net Kâr Marjı (%)', type: 'number', defaultValue: 25, min: 5, max: 80 }
    ],
    evaluate: (v) => {
      const overhead = Math.max(10000, num(v, 'monthlyOverhead', 265000));
      const lifts = Math.max(1, num(v, 'liftCount', 4));
      const util = Math.max(20, Math.min(100, num(v, 'utilizationPct', 72))) / 100;
      const profit = Math.max(5, num(v, 'targetProfitPct', 25)) / 100;
      const billableHours = lifts * 26 * 8 * util;
      const breakEvenHourly = overhead / billableHours;
      const targetHourly = breakEvenHourly * (1 + profit);
      return {
        kpis: [
          { label: 'Aylık Faturalanabilir Saat', value: `${Math.round(billableHours)} Saat`, tone: 'info' },
          { label: 'Başabaş Saat Maliyeti', value: `${tl(breakEvenHourly)}/Saat`, tone: 'warn' },
          { label: 'Hedef İşçilik Saat Ücreti', value: `${tl(targetHourly)}/Saat`, tone: 'lime' }
        ],
        insight: `Lift başı ${tl(breakEvenHourly)}/saat altındaki işçilikler atölyeyi cepten yedirir. Standart bakım tarifesini ${tl(targetHourly)}/saat bazında belirleyin.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'oto-03-job-profit-bonus',
    sectorId: 'oto-tamir-yedek',
    order: 3,
    title: 'Parça + İşçilik Net İş Emri Kârı & Usta Primi',
    shortDesc: 'Her iş emrinde parça kârı, işçilik kazancı ve ustanın primini kuruşu kuruşuna ayırır.',
    category: 'kar-maliyet',
    icon: 'engineering',
    badge: 'Adil Prim',
    fields: [
      { key: 'partBuy', label: 'Yedek Parça Alış (₺)', type: 'number', defaultValue: 5400, min: 0 },
      { key: 'partSell', label: 'Yedek Parça Satış (₺)', type: 'number', defaultValue: 7800, min: 0 },
      { key: 'labor', label: 'İşçilik Tutarı (₺)', type: 'number', defaultValue: 4500, min: 0 },
      { key: 'techPct', label: 'Usta İşçilik Primi (%)', type: 'number', defaultValue: 18, min: 0, max: 50 }
    ],
    evaluate: (v) => {
      const buy = Math.max(0, num(v, 'partBuy', 5400));
      const sell = Math.max(0, num(v, 'partSell', 7800));
      const labor = Math.max(0, num(v, 'labor', 4500));
      const pctBonus = Math.max(0, num(v, 'techPct', 18));
      const partProfit = sell - buy;
      const techBonus = (labor * pctBonus) / 100;
      const netShop = partProfit + labor - techBonus;
      const totalInvoice = sell + labor;
      return {
        kpis: [
          { label: 'Parça Kârı', value: tl(partProfit), tone: 'info' },
          { label: 'Usta Hakediş Primi', value: tl(techBonus), tone: 'warn' },
          { label: 'Servise Kalan Net Kâr', value: tl(netShop), tone: 'lime' },
          { label: 'Net Kâr Marjı', value: pct((netShop / Math.max(1, totalInvoice)) * 100), tone: 'neutral' }
        ],
        insight: `Toplam ${tl(totalInvoice)} iş emrinden ustaya ${tl(techBonus)} prim ayrıldıktan sonra işletmeye ${tl(netShop)} net katkı kalır.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'oto-04-insurance-claim',
    sectorId: 'oto-tamir-yedek',
    order: 4,
    title: 'Kasko / Sigorta Hasar Dosyası & Eksper Takipçisi',
    shortDesc: 'Sigorta hasar tutarı, muafiyet ve tahsilat vadesini yönetip kurumsal hasar bilgi formu yazdırır.',
    category: 'otomasyon-belge',
    icon: 'shield',
    badge: 'Hasar Dosyası',
    fields: [
      { key: 'claimNo', label: 'Hasar Dosya No', type: 'text', defaultValue: '2026-KSK-88412' },
      { key: 'insurer', label: 'Sigorta Şirketi', type: 'text', defaultValue: 'Allianz Sigorta' },
      { key: 'approvedAmt', label: 'Eksper Onay Tutarı (₺)', type: 'number', defaultValue: 48500, min: 1000 },
      { key: 'waitDays', label: 'Ödeme Vadesi (Gün)', type: 'number', defaultValue: 45, min: 1 }
    ],
    evaluate: (v) => {
      const no = str(v, 'claimNo', '2026-KSK-88412');
      const ins = str(v, 'insurer', 'Allianz Sigorta');
      const amt = Math.max(1000, num(v, 'approvedAmt', 48500));
      const days = Math.max(1, num(v, 'waitDays', 45));
      const vatIncluded = amt * 1.2;
      const finCost = vatIncluded * (days / 30) * 0.038;
      return {
        kpis: [
          { label: 'Fatura Tutarı (KDV Dahil)', value: tl(vatIncluded), tone: 'lime' },
          { label: `${days} Gün Vade Finansman Yükü`, value: tl(finCost), tone: 'warn' },
          { label: 'Bugünkü Net Değer', value: tl(vatIncluded - finCost), tone: 'info' }
        ],
        insight: `${ins} (${no}) dosyası için evraklar tamamlandıysa faturayı bugün kesip ${days} günlük ödeme geri sayımını başlatın.`,
        insightTone: 'info',
        printTitle: `SİGORTA HASAR DOSYA ÖZETİ — ${no}`,
        printLines: [
          { label: 'Sigorta Şirketi', value: ins },
          { label: 'Dosya No', value: no },
          { label: 'Onaylı Tutar + KDV', value: tl(vatIncluded) },
          { label: 'Tahmini Tahsilat Süresi', value: `${days} Gün` }
        ],
        bridge: { label: 'Sigorta e-Faturası Kes', route: '/invoices/efatura', icon: 'receipt_long' }
      };
    }
  },
  {
    id: 'oto-05-maintenance-radar',
    sectorId: 'oto-tamir-yedek',
    order: 5,
    title: '10.000 km Bakım & TÜVTÜRK Muayene Hatırlatıcı',
    shortDesc: 'Araç kullanım hızına göre sonraki yağ bakım tarihini tahmin edip müşteriyi otomatik randevuya çağırır.',
    category: 'musteri-qr',
    icon: 'directions_car',
    badge: 'Tekrar Müşteri',
    fields: [
      { key: 'plate', label: 'Plaka & Müşteri', type: 'text', defaultValue: '34 KLM 502 · Selin Hanım' },
      { key: 'lastKm', label: 'Son Bakım KM', type: 'number', defaultValue: 92400, min: 0 },
      { key: 'dailyKm', label: 'Günlük Ortalama Sürüş (km)', type: 'number', defaultValue: 55, min: 5 },
      { key: 'intervalKm', label: 'Bakım Periyodu (km)', type: 'number', defaultValue: 10000, min: 5000 }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '34 KLM 502');
      const last = Math.max(0, num(v, 'lastKm', 92400));
      const daily = Math.max(5, num(v, 'dailyKm', 55));
      const interval = Math.max(5000, num(v, 'intervalKm', 10000));
      const nextKm = last + interval;
      const daysUntil = Math.round(interval / daily);
      const nextDate = new Date(Date.now() + daysUntil * 86400000).toLocaleDateString('tr-TR');
      return {
        kpis: [
          { label: 'Sonraki Bakım KM', value: `${nextKm.toLocaleString('tr-TR')} km`, tone: 'lime' },
          { label: 'Tahmini Bakım Tarihi', value: nextDate, tone: 'info' },
          { label: 'Kalan Süre', value: `${daysUntil} Gün`, tone: daysUntil < 30 ? 'warn' : 'neutral' }
        ],
        insight: `Müşteriyi bakım tarihi gelmeden 10 gün önce WhatsApp'tan hatırlatan servislerin sadık müşteri oranı %48 daha yüksektir.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${plate}, aracınızın ${nextKm.toLocaleString('tr-TR')} km periyodik bakım & ücretsiz 18 nokta kontrol zamanı yaklaştı (Tahmini: ${nextDate}). Size uygun bir randevu saati ayıralım mı?`
      };
    }
  },
  {
    id: 'oto-06-tire-hotel',
    sectorId: 'oto-tamir-yedek',
    order: 6,
    title: 'Lastik Oteli (Mevsimlik Saklama) Etiket & 3D Raf Kartı',
    shortDesc: 'Müşterinin yazlık/kışlık 4 lastiği için diş derinliği kayıtlı 4’lü etiket basar ve 3D Depo’ya bağlar.',
    category: 'otomasyon-belge',
    icon: 'tire_repair',
    badge: 'Ek Gelir Kanalı',
    fields: [
      { key: 'plate', label: 'Araç Plakası', type: 'text', defaultValue: '06 EYT 774' },
      { key: 'size', label: 'Lastik Ebadı & Marka', type: 'text', defaultValue: '205/55 R16 · Michelin Primacy' },
      { key: 'treadMm', label: 'Ölçülen Diş Derinliği (mm)', type: 'number', defaultValue: 5.4, min: 1, max: 10, step: 0.1 },
      { key: 'seasonFee', label: 'Sezonluk Saklama Ücreti (₺)', type: 'number', defaultValue: 1800, min: 0 }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '06 EYT 774').toUpperCase();
      const size = str(v, 'size', '205/55 R16');
      const tread = Math.max(0.5, num(v, 'treadMm', 5.4));
      const fee = Math.max(0, num(v, 'seasonFee', 1800));
      const safety = tread < 3 ? 'KRİTİK — Değişim Öner!' : tread < 4.5 ? 'Son 1 Sezon' : 'Sağlam';
      return {
        kpis: [
          { label: 'Diş Derinliği Durumu', value: `${tread} mm · ${safety}`, tone: tread < 3 ? 'danger' : 'lime' },
          { label: 'Sezon Saklama Geliri', value: tl(fee), tone: 'info' },
          { label: '3D Depo Raf Kodu', value: 'PAL-02 · Lastik', tone: 'neutral' }
        ],
        insight: tread < 3
          ? `Diş derinliği ${tread} mm ile yasal sınırın eşiğinde! Müşteriye yeni takım lastik teklifi sunarak ek satış yaratın.`
          : `4 adet lastik etiketi (Ön Sol/Sağ, Arka Sol/Sağ) yazdırmaya ve depoya almaya hazır.`,
        insightTone: tread < 3 ? 'danger' : 'lime',
        printTitle: `LASTİK OTELİ TESLİM & 4'LÜ ETİKET — ${plate}`,
        printLines: [
          { label: 'Plaka', value: plate },
          { label: 'Marka & Ebat', value: size },
          { label: 'Diş Derinliği', value: `${tread} mm (${safety})` },
          { label: 'Depo Konumu', value: 'PAL-02 · Lastik Bölümü' },
          { label: 'Sezon Bedeli', value: tl(fee) }
        ],
        bridge: { label: '3D Depoda Konumu Gör', route: '/warehouses', queryParams: { find: 'PAL' }, icon: 'view_in_ar' }
      };
    }
  },
  {
    id: 'oto-07-part-warranty',
    sectorId: 'oto-tamir-yedek',
    order: 7,
    title: 'Akü / Yedek Parça Garanti Belgesi & Seri Kaydı',
    shortDesc: 'Takılan akü, enjektör veya turbo için KM + seri numaralı resmi garanti belgesi yazdırır.',
    category: 'otomasyon-belge',
    icon: 'verified',
    badge: 'Güven Belgesi',
    fields: [
      { key: 'plate', label: 'Plaka', type: 'text', defaultValue: '34 MTF 202' },
      { key: 'part', label: 'Parça & Seri No', type: 'text', defaultValue: 'Varta 72Ah EFB Akü · SN:VT9941' },
      { key: 'mountKm', label: 'Montaj KM', type: 'number', defaultValue: 118500, min: 0 },
      { key: 'months', label: 'Garanti Süresi (Ay)', type: 'number', defaultValue: 24, min: 3, max: 60 }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '34 MTF 202').toUpperCase();
      const part = str(v, 'part', 'Varta 72Ah Akü');
      const km = Math.max(0, num(v, 'mountKm', 118500));
      const months = Math.max(3, num(v, 'months', 24));
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + months);
      return {
        kpis: [
          { label: 'Garanti Bitiş Tarihi', value: endDate.toLocaleDateString('tr-TR'), tone: 'lime' },
          { label: 'Montaj KM', value: `${km.toLocaleString('tr-TR')} km`, tone: 'info' },
          { label: 'Süre', value: `${months} Ay`, tone: 'neutral' }
        ],
        insight: `Garanti belgesi müşteride kurumsal güven yaratır; yanlış/haksız iade taleplerini seri no + montaj KM kaydıyla önler.`,
        insightTone: 'lime',
        printTitle: `PARÇA GARANTİ BELGESİ — ${plate}`,
        printLines: [
          { label: 'Araç Plakası', value: plate },
          { label: 'Parça & Seri No', value: part },
          { label: 'Montaj Tarihi / KM', value: `${new Date().toLocaleDateString('tr-TR')} · ${km.toLocaleString('tr-TR')} km` },
          { label: 'Garanti Bitiş', value: endDate.toLocaleDateString('tr-TR') }
        ]
      };
    }
  },
  {
    id: 'oto-08-obd-estimator',
    sectorId: 'oto-tamir-yedek',
    order: 8,
    title: 'OBD Arıza Kategorisi → Süre & Bütçe Rehberi',
    shortDesc: 'Müşteri kapıdan girer girmez yaygın arıza grupları için tahmini onarım saati ve bütçe bandı çıkarır.',
    category: 'ai-tahmin',
    icon: 'build',
    badge: 'Anında Ön Teklif',
    fields: [
      {
        key: 'faultType', label: 'Arıza / Bakım Grubu', type: 'select', defaultValue: 'triger',
        options: [
          { value: 'periyodik', label: 'Periyodik Yağ + 4 Filtre Bakımı' },
          { value: 'triger', label: 'Triger Seti + Devirdaim Değişimi' },
          { value: 'baski', label: 'Baskı Balata + Volan Seti' },
          { value: 'dpf', label: 'DPF / EGR Tıkanıklık & Temizlik' },
          { value: 'enjektor', label: 'Enjektör Revizyonu (4 Adet)' }
        ]
      },
      {
        key: 'segment', label: 'Araç Segmenti', type: 'select', defaultValue: 'c-seg',
        options: [
          { value: 'b-seg', label: 'Ekonomik (Clio/Egea/i20)' },
          { value: 'c-seg', label: 'Orta (Golf/Focus/Megane)' },
          { value: 'premium', label: 'Premium (BMW/Mercedes/Audi)' }
        ]
      }
    ],
    evaluate: (v) => {
      const fault = str(v, 'faultType', 'triger');
      const seg = str(v, 'segment', 'c-seg');
      const segMult = seg === 'premium' ? 1.85 : seg === 'b-seg' ? 0.8 : 1;
      const baseMap: Record<string, { hrs: number; min: number; max: number; note: string }> = {
        periyodik: { hrs: 1.5, min: 3800, max: 5600, note: 'Onaylı 5W-30 sentetik yağ ve OEM filtre dahil.' },
        triger: { hrs: 4.5, min: 11500, max: 16500, note: 'Devirdaim ve V kayışını birlikte değiştirmek tekrar işçilik riskini sıfırlar.' },
        baski: { hrs: 5.5, min: 16000, max: 24000, note: 'Volan boşluğu kontrol edilmeli; şanzıman yağı yenilenmelidir.' },
        dpf: { hrs: 3.0, min: 6500, max: 11000, note: 'Basınç sensörü testi ve yol adaptasyonu dahildir.' },
        enjektor: { hrs: 4.0, min: 14000, max: 22000, note: 'Test tezgahı kodlama raporu müşteriye teslim edilmelidir.' }
      };
      const row = baseMap[fault] ?? baseMap['triger'];
      const lo = Math.round((row.min * segMult) / 100) * 100;
      const hi = Math.round((row.max * segMult) / 100) * 100;
      return {
        kpis: [
          { label: 'Tahmini Lift Süresi', value: `${row.hrs} Saat`, tone: 'info' },
          { label: 'Ön Teklif Bandı', value: `${tl(lo)} – ${tl(hi)}`, tone: 'lime' },
          { label: 'Önerilen Teslim', value: row.hrs <= 3 ? 'Aynı Gün' : '1 İş Günü', tone: 'neutral' }
        ],
        insight: row.note,
        insightTone: 'info'
      };
    }
  },
  {
    id: 'oto-09-fleet-contract',
    sectorId: 'oto-tamir-yedek',
    order: 9,
    title: 'Kurumsal Filo Yıllık Bakım Sözleşmesi Teklifçisi',
    shortDesc: 'Şirket araç filolarına düzenli nakit akışı getiren yıllık bakım paketi teklifi hazırlar ve yazdırır.',
    category: 'kar-maliyet',
    icon: 'business',
    badge: 'Düzenli Gelir',
    fields: [
      { key: 'company', label: 'Kurumsal Müşteri', type: 'text', defaultValue: 'Yıldız Dağıtım A.Ş.' },
      { key: 'vehicles', label: 'Filo Araç Sayısı', type: 'number', defaultValue: 12, min: 2 },
      { key: 'servicesPerYr', label: 'Araç Başı Yıllık Bakım', type: 'number', defaultValue: 3, min: 1, max: 6 },
      { key: 'perService', label: 'Bakım Başı Birim Fiyat (₺)', type: 'number', defaultValue: 5800, min: 1500 }
    ],
    evaluate: (v) => {
      const comp = str(v, 'company', 'Yıldız Dağıtım A.Ş.');
      const count = Math.max(2, num(v, 'vehicles', 12));
      const perYr = Math.max(1, num(v, 'servicesPerYr', 3));
      const unit = Math.max(1000, num(v, 'perService', 5800));
      const disc = count >= 10 ? 12 : 7;
      const annual = count * perYr * unit * (1 - disc / 100);
      return {
        kpis: [
          { label: 'Yıllık Sözleşme Cirosu', value: tl(annual), tone: 'lime' },
          { label: 'Aylık Sabit Tahsilat', value: tl(annual / 12), tone: 'info' },
          { label: 'Uygulanan Filo İskontosu', value: `%${disc}`, tone: 'neutral' }
        ],
        insight: `${comp} ile ${count} araçlık anlaşma atölyenize aylık ${tl(annual / 12)} garantili nakit akışı sağlar.`,
        insightTone: 'lime',
        printTitle: `KURUMSAL FİLO BAKIM TEKLİFİ — ${comp}`,
        printLines: [
          { label: 'Müşteri', value: comp },
          { label: 'Filo Adedi', value: `${count} Araç × ${perYr} Bakım/Yıl` },
          { label: 'Filo İskontosu', value: `%${disc}` },
          { label: 'Yıllık Net Toplam', value: tl(annual) }
        ]
      };
    }
  },
  {
    id: 'oto-10-intake-form',
    sectorId: 'oto-tamir-yedek',
    order: 10,
    title: 'Araç Kabul Kaporta / Yakıt / Eşya Teslim Tutanağı',
    shortDesc: 'Aracı teslim alırken mevcut çizik, yakıt seviyesi ve KM’yi imzalı tutanakla sabitleyerek haksız hasar iddialarını önler.',
    category: 'otomasyon-belge',
    icon: 'fact_check',
    badge: 'Hukuki Koruma',
    fields: [
      { key: 'plate', label: 'Plaka', type: 'text', defaultValue: '34 TRK 908' },
      { key: 'km', label: 'Giriş KM', type: 'number', defaultValue: 142350, min: 0 },
      { key: 'fuel', label: 'Yakıt Seviyesi', type: 'select', defaultValue: '1/2', options: [
        { value: '1/4', label: 'Çeyrek Depo (1/4)' }, { value: '1/2', label: 'Yarım Depo (1/2)' }, { value: '3/4', label: 'Üç Çeyrek (3/4)' }, { value: 'Full', label: 'Dolu (Full)' }
      ] },
      { key: 'bodyNote', label: 'Mevcut Çizik / Hasar Notu', type: 'text', defaultValue: 'Sağ arka çamurlukta 8cm çizik, stepne mevcut' }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '34 TRK 908').toUpperCase();
      const km = Math.max(0, num(v, 'km', 142350));
      const fuel = str(v, 'fuel', '1/2');
      const note = str(v, 'bodyNote', 'Hasar tespit edilmedi');
      return {
        kpis: [
          { label: 'Kabul Plakası', value: plate, tone: 'lime' },
          { label: 'Giriş KM / Yakıt', value: `${km.toLocaleString('tr-TR')} km · ${fuel}`, tone: 'info' },
          { label: 'Tutanak Durumu', value: 'Yazdırmaya Hazır', tone: 'neutral' }
        ],
        insight: `Araç kabul anında müşteri imzası almak "bu çizik burada oldu" anlaşmazlıklarını %100 ortadan kaldırır.`,
        insightTone: 'lime',
        printTitle: `ARAÇ KABUL & KAPORTA TUTANAĞI — ${plate}`,
        printLines: [
          { label: 'Plaka', value: plate },
          { label: 'Giriş KM', value: `${km.toLocaleString('tr-TR')} km` },
          { label: 'Yakıt Durumu', value: fuel },
          { label: 'Mevcut Kaporta / Eşya Notu', value: note },
          { label: 'Teslim Eden / Teslim Alan İmza', value: '________________________' }
        ]
      };
    }
  },

  // =========================================================================
  // 4. BOYA & İNŞAAT MALZEMELERİ (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'boy-01-mantolama',
    sectorId: 'boya-insaat',
    order: 1,
    title: 'Dış Cephe Mantolama Komple Sistem Metrajı',
    shortDesc: 'Cephe m² girdisinden EPS levha, yapıştırıcı, sıva, file, dübel ve son kat boya tam malzeme listesi çıkarır.',
    category: 'ai-tahmin',
    icon: 'layers',
    badge: 'Komple Paket',
    fields: [
      { key: 'areaM2', label: 'Net Dış Cephe Alanı (m²)', type: 'number', defaultValue: 640, min: 20 },
      { key: 'unitPkgPrice', label: 'Ortalama m² Paket Fiyatı (₺/m²)', type: 'number', defaultValue: 465, min: 100 },
      { key: 'wastePct', label: 'Kesim & Uygulama Firesi (%)', type: 'number', defaultValue: 7, min: 0, max: 20 }
    ],
    evaluate: (v) => {
      const m2 = Math.max(20, num(v, 'areaM2', 640));
      const pkg = Math.max(100, num(v, 'unitPkgPrice', 465));
      const effM2 = Math.ceil(m2 * (1 + num(v, 'wastePct', 7) / 100));
      const glueBags = Math.ceil((effM2 * 4.5) / 25);
      const plasterBags = Math.ceil((effM2 * 4.5) / 25);
      const meshRolls = Math.ceil((effM2 * 1.1) / 50);
      const dowels = effM2 * 6;
      const total = effM2 * pkg;
      return {
        kpis: [
          { label: 'Yapıştırıcı + Sıva', value: `${glueBags + plasterBags} Çuval`, tone: 'info' },
          { label: 'Donatı Filesi / Dübel', value: `${meshRolls} Rulo · ${dowels} Ad`, tone: 'neutral' },
          { label: 'Paket Teklif Tutarı', value: tl(total), tone: 'lime' }
        ],
        insight: `${m2} m² cephe (fire dahil ${effM2} m²) için ${glueBags} çuval yapıştırıcı, ${plasterBags} çuval sıva, ${meshRolls} rulo file ve ${dowels} dübel gerekir.`,
        insightTone: 'lime',
        printTitle: `DIŞ CEPHE MANTOLAMA PAKET KEŞFİ (${m2} m²)`,
        printLines: [
          { label: 'Isı Yalıtım Levhası (EPS/Taşyünü)', value: `${effM2} m²` },
          { label: 'Levha Yapıştırıcısı (25 kg)', value: `${glueBags} Çuval` },
          { label: 'Isı Yalıtım Sıvası (25 kg)', value: `${plasterBags} Çuval` },
          { label: 'Donatı Filesi (50 m²/Rulo)', value: `${meshRolls} Rulo` },
          { label: 'Plastik Çivili Dübel', value: `${dowels} Adet` },
          { label: 'Tahmini Paket Toplamı', value: tl(total) }
        ]
      };
    }
  },
  {
    id: 'boy-02-room-paint',
    sectorId: 'boya-insaat',
    order: 2,
    title: 'İç Cephe Oda m² & Tavan Otomatik Kova Hesaplayıcı',
    shortDesc: 'Oda ölçülerinden pencere/kapı boşluğunu düşüp gereken 15L / 7.5L / 2.5L kova kombinasyonunu önerir.',
    category: 'kar-maliyet',
    icon: 'format_paint',
    badge: 'Eksik/Fazla Sıfır',
    fields: [
      { key: 'floorM2', label: 'Daire / Oda Taban Alanı (m²)', type: 'number', defaultValue: 95, min: 10 },
      { key: 'height', label: 'Tavan Yüksekliği (m)', type: 'number', defaultValue: 2.8, min: 2, max: 5, step: 0.1 },
      { key: 'coats', label: 'Kat Sayısı', type: 'number', defaultValue: 2, min: 1, max: 4 },
      { key: 'bucket15Price', label: '15L Kova Fiyatı (₺)', type: 'number', defaultValue: 2850, min: 500 }
    ],
    evaluate: (v) => {
      const floor = Math.max(10, num(v, 'floorM2', 95));
      const h = Math.max(2, num(v, 'height', 2.8));
      const coats = Math.max(1, num(v, 'coats', 2));
      const b15 = Math.max(500, num(v, 'bucket15Price', 2850));
      const wallArea = Math.round(floor * 2.65 * (h / 2.8));
      const liters = Math.ceil((wallArea * coats) / 13);
      const buckets15 = Math.floor(liters / 15);
      const remL = liters - buckets15 * 15;
      const buckets75 = remL > 5 ? 1 : 0;
      const buckets25 = remL > 0 && remL <= 5 ? Math.ceil(remL / 2.5) : 0;
      const estTotal = buckets15 * b15 + buckets75 * (b15 * 0.56) + buckets25 * (b15 * 0.24);
      return {
        kpis: [
          { label: 'Tahmini Duvar Alanı', value: `${wallArea} m²`, tone: 'info' },
          { label: 'Gereken Toplam Boya', value: `${liters} Litre`, tone: 'warn' },
          { label: 'Önerilen Kova Seti', value: `${buckets15}×15L + ${buckets75}×7.5L + ${buckets25}×2.5L`, tone: 'lime' },
          { label: 'Toplam Boya Tutarı', value: tl(estTotal), tone: 'lime' }
        ],
        insight: `${floor} m² daire için ${coats} kat uygulamada tam ${liters} litre boya yeterlidir; ayrıca ${Math.ceil(wallArea / 100)} adet 10L geçiş astarı önerilir.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'boy-03-tinting-pigment',
    sectorId: 'boya-insaat',
    order: 3,
    title: 'RAL / NCS Tinting Makinesi Pigment Maliyeti',
    shortDesc: 'Koyu renklerde makineden basılan yüksek pigment maliyetini kova fiyatına otomatik ekleyerek zararı önler.',
    category: 'kar-maliyet',
    icon: 'palette',
    badge: 'Gizli Maliyet',
    fields: [
      { key: 'basePrice', label: 'Baz Kova Fiyatı (15L ₺)', type: 'number', defaultValue: 2650, min: 200 },
      {
        key: 'shade', label: 'Renk Koyuluk Grubu', type: 'select', defaultValue: 'deep',
        options: [
          { value: 'pastel', label: 'Pastel / Açık Ton (Baz A · 40 ml)' },
          { value: 'medium', label: 'Orta Ton (Baz B · 180 ml)' },
          { value: 'deep', label: 'Koyu / Antrasit / Bordo (Baz C · 480 ml)' }
        ]
      },
      { key: 'mlCost', label: 'Pigment Birim Maliyeti (₺/ml)', type: 'number', defaultValue: 1.45, min: 0.2, step: 0.05 }
    ],
    evaluate: (v) => {
      const base = Math.max(200, num(v, 'basePrice', 2650));
      const shade = str(v, 'shade', 'deep');
      const mlCost = Math.max(0.2, num(v, 'mlCost', 1.45));
      const ml = shade === 'deep' ? 480 : shade === 'medium' ? 180 : 40;
      const pigmentCost = ml * mlCost;
      const finalPrice = base + pigmentCost * 1.35;
      return {
        kpis: [
          { label: 'Basılan Pigment', value: `${ml} ml`, tone: 'info' },
          { label: 'Pigment Maliyeti', value: tl(pigmentCost), tone: 'danger' },
          { label: 'Önerilen Renkli Satış Fiyatı', value: tl(finalPrice), tone: 'lime' }
        ],
        insight: `Koyu renklerde pigment maliyeti ${tl(pigmentCost)} tutar; bunu beyaz kova fiyatından verirseniz kârınızın tamamı silinir!`,
        insightTone: shade === 'deep' ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'boy-04-ceramic-pkg',
    sectorId: 'boya-insaat',
    order: 4,
    title: 'Seramik / Granit + Yapıştırıcı + Derz Dolgu Hesabı',
    shortDesc: 'Alan m² ve kesim firesine göre seramik kutusu, C2TE Flex yapıştırıcı çuvalı ve derz dolgusunu tek tıkta çıkarır.',
    category: 'ai-tahmin',
    icon: 'grid_on',
    badge: 'Eksiksiz Paket',
    fields: [
      { key: 'area', label: 'Kaplanacak Alan (m²)', type: 'number', defaultValue: 68, min: 5 },
      { key: 'boxM2', label: '1 Kutudaki Alan (m²)', type: 'number', defaultValue: 1.44, min: 0.5, step: 0.04 },
      { key: 'm2Price', label: 'Seramik m² Fiyatı (₺)', type: 'number', defaultValue: 490, min: 80 }
    ],
    evaluate: (v) => {
      const area = Math.max(5, num(v, 'area', 68));
      const boxM2 = Math.max(0.4, num(v, 'boxM2', 1.44));
      const price = Math.max(50, num(v, 'm2Price', 490));
      const effArea = area * 1.1;
      const boxes = Math.ceil(effArea / boxM2);
      const adhesiveBags = Math.ceil((effArea * 5) / 25);
      const groutKg = Math.ceil(effArea * 0.45);
      const total = boxes * boxM2 * price + adhesiveBags * 245 + groutKg * 42;
      return {
        kpis: [
          { label: 'Gereken Seramik (%10 Fire)', value: `${boxes} Kutu (${(boxes * boxM2).toFixed(1)} m²)`, tone: 'lime' },
          { label: 'Flex Yapıştırıcı (25 kg)', value: `${adhesiveBags} Çuval`, tone: 'info' },
          { label: 'Derz Dolgu', value: `${groutKg} kg`, tone: 'neutral' },
          { label: 'Komple Paket Tutarı', value: tl(total), tone: 'lime' }
        ],
        insight: `Aynı tonaj/kalibre kodundan (parti no) tek seferde ${boxes} kutu sevk etmek sonradan ton farkı şikayetini önler.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'boy-05-crane-freight',
    sectorId: 'boya-insaat',
    order: 5,
    title: 'Vinçli Nakliye & Kat Hamaliye Maliyet Dağıtıcı',
    shortDesc: 'Şantiye kamyon + vinç/hamaliye giderini ürün birim fiyatlarına otomatik yansıtarak gizli zararı önler.',
    category: 'kar-maliyet',
    icon: 'local_shipping',
    badge: 'Lojistik Koruması',
    fields: [
      { key: 'itemsQty', label: 'Toplam Çuval / Kova Adedi', type: 'number', defaultValue: 160, min: 1 },
      { key: 'truckCost', label: 'Nakliye / Vinç Ücreti (₺)', type: 'number', defaultValue: 4800, min: 0 },
      { key: 'floor', label: 'Taşınacak Kat (Asansörsüz)', type: 'number', defaultValue: 3, min: 0, max: 12 },
      { key: 'porterPerUnit', label: 'Kat/Birim Hamaliye (₺)', type: 'number', defaultValue: 8, min: 0 }
    ],
    evaluate: (v) => {
      const qty = Math.max(1, num(v, 'itemsQty', 160));
      const truck = Math.max(0, num(v, 'truckCost', 4800));
      const floor = Math.max(0, num(v, 'floor', 3));
      const porter = Math.max(0, num(v, 'porterPerUnit', 8));
      const porterTotal = qty * floor * porter;
      const totalLog = truck + porterTotal;
      const perUnitAdd = totalLog / qty;
      return {
        kpis: [
          { label: 'Toplam Hamaliye', value: tl(porterTotal), tone: 'warn' },
          { label: 'Toplam Lojistik Gideri', value: tl(totalLog), tone: 'danger' },
          { label: 'Birim Başı Eklenecek Pay', value: `+${tl(perUnitAdd)}/Adet`, tone: 'lime' }
        ],
        insight: `Her çuval/kova fiyatına +${tl(perUnitAdd)} nakliye+hamaliye payı eklemezseniz şantiye teslimatı kârınızı yer.`,
        insightTone: 'warn'
      };
    }
  },
  {
    id: 'boy-06-contractor-barter',
    sectorId: 'boya-insaat',
    order: 6,
    title: 'Müteahhit Barter / Vadeli Risk Simülatörü',
    shortDesc: 'Peşinat + çek vadesi + kredi riskini ölçerek müteahhit anlaşmasının nakit eşdeğerini hesaplar.',
    category: 'kar-maliyet',
    icon: 'account_balance',
    badge: 'Risk Kalkanı',
    fields: [
      { key: 'dealAmt', label: 'Anlaşma Tutarı (₺)', type: 'number', defaultValue: 450000, min: 10000 },
      { key: 'downPct', label: 'Peşinat Oranı (%)', type: 'number', defaultValue: 25, min: 0, max: 100 },
      { key: 'avgDays', label: 'Kalan Çek Ort. Vadesi (Gün)', type: 'number', defaultValue: 120, min: 15 }
    ],
    evaluate: (v) => {
      const deal = Math.max(10000, num(v, 'dealAmt', 450000));
      const down = Math.min(100, Math.max(0, num(v, 'downPct', 25))) / 100;
      const days = Math.max(1, num(v, 'avgDays', 120));
      const cashNow = deal * down;
      const deferred = deal - cashNow;
      const pvDeferred = deferred / Math.pow(1.04, days / 30);
      const pvTotal = cashNow + pvDeferred;
      const effDiscount = (1 - pvTotal / deal) * 100;
      return {
        kpis: [
          { label: 'Bugün Alınan Peşinat', value: tl(cashNow), tone: 'lime' },
          { label: 'Anlaşmanın Bugünkü Net Değeri', value: tl(pvTotal), tone: 'info' },
          { label: 'Gizli Vade İskontosu', value: pct(effDiscount), tone: effDiscount > 12 ? 'danger' : 'warn' }
        ],
        insight: `Bu anlaşma bugünkü parayla ${tl(pvTotal)} değerindedir (${pct(effDiscount)} gizli iskonto). Maliyetiniz bunun üzerindeyse peşinatı en az %40 isteyin.`,
        insightTone: effDiscount > 12 ? 'danger' : 'warn'
      };
    }
  },
  {
    id: 'boy-07-partial-delivery',
    sectorId: 'boya-insaat',
    order: 7,
    title: 'Şantiye Kısmi Sevkiyat & Hakediş Teslim İrsaliyesi',
    shortDesc: 'Toplam anlaşmadan bugüne kadar giden ve bugün çıkan paletleri özetleyip şantiye şefi imza formu basar.',
    category: 'otomasyon-belge',
    icon: 'local_mall',
    badge: 'İmzalı Sevk',
    fields: [
      { key: 'site', label: 'Şantiye Adı', type: 'text', defaultValue: 'Kuzey Park Konutları B Blok' },
      { key: 'contractQty', label: 'Toplam Anlaşma (Palet)', type: 'number', defaultValue: 40, min: 1 },
      { key: 'prevSent', label: 'Önceki Sevk Edilen (Palet)', type: 'number', defaultValue: 22, min: 0 },
      { key: 'todaySent', label: 'Bugün Çıkan (Palet)', type: 'number', defaultValue: 6, min: 1 }
    ],
    evaluate: (v) => {
      const site = str(v, 'site', 'Kuzey Park Konutları');
      const total = Math.max(1, num(v, 'contractQty', 40));
      const prev = Math.max(0, num(v, 'prevSent', 22));
      const today = Math.max(1, num(v, 'todaySent', 6));
      const cum = prev + today;
      const rem = Math.max(0, total - cum);
      const progress = Math.min(100, (cum / total) * 100);
      return {
        kpis: [
          { label: 'Tamamlanma Oranı', value: pct(progress), tone: 'lime' },
          { label: 'Toplam Sevk Edilen', value: `${cum} / ${total} Palet`, tone: 'info' },
          { label: 'Kalan Bakiye', value: `${rem} Palet`, tone: rem === 0 ? 'lime' : 'warn' }
        ],
        insight: `${site} şantiyesinde bugün ${today} palet çıkışıyla sevkiyat ${pct(progress)} seviyesine ulaştı. İmzalı teslim tutanağını yazdırmayı unutmayın.`,
        insightTone: 'lime',
        printTitle: `ŞANTİYE KISMİ SEVKİYAT TUTANAĞI — ${site}`,
        printLines: [
          { label: 'Şantiye', value: site },
          { label: 'Anlaşma Toplamı', value: `${total} Palet` },
          { label: 'Önceki + Bugün Sevk', value: `${prev} + ${today} = ${cum} Palet` },
          { label: 'Kalan Bakiye', value: `${rem} Palet` },
          { label: 'Şantiye Şefi İmza', value: '________________________' }
        ]
      };
    }
  },
  {
    id: 'boy-08-drywall',
    sectorId: 'boya-insaat',
    order: 8,
    title: 'Alçıpan Bölme Duvar (Levha + Profil + Vida) Metrajı',
    shortDesc: 'Duvar uzunluğu ve yüksekliğinden çift yüz alçıpan, DC/DU profil, vida ve derz bandı listesini anında çıkarır.',
    category: 'ai-tahmin',
    icon: 'architecture',
    badge: 'Kuru Yapı',
    fields: [
      { key: 'length', label: 'Duvar Uzunluğu (m)', type: 'number', defaultValue: 18, min: 1 },
      { key: 'height', label: 'Duvar Yüksekliği (m)', type: 'number', defaultValue: 3, min: 1.5, step: 0.1 },
      { key: 'doubleSide', label: 'Yüzey Tipi', type: 'select', defaultValue: '2', options: [
        { value: '1', label: 'Tek Yüz Giydirme' }, { value: '2', label: 'Çift Yüz Bölme Duvar' }
      ] }
    ],
    evaluate: (v) => {
      const len = Math.max(1, num(v, 'length', 18));
      const h = Math.max(1.5, num(v, 'height', 3));
      const sides = num(v, 'doubleSide', 2);
      const area = len * h;
      const boards = Math.ceil((area * sides * 1.08) / 3);
      const cProfiles = Math.ceil((len / 0.6 + 1) * (h / 3));
      const uProfiles = Math.ceil((len * 2) / 3);
      const screws = Math.ceil(area * sides * 18);
      return {
        kpis: [
          { label: 'Alçıpan Levha (120×250)', value: `${boards} Adet`, tone: 'lime' },
          { label: 'DC + DU Profil (3m)', value: `${cProfiles} DC + ${uProfiles} DU`, tone: 'info' },
          { label: 'Boru/Alçıpan Vidası', value: `${screws} Adet`, tone: 'neutral' }
        ],
        insight: `${area.toFixed(1)} m² duvar için ${boards} levha + ${cProfiles + uProfiles} profil + ${Math.ceil(area * 0.4)} kg derz dolgu alçısı gerekir.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'boy-09-waterproofing',
    sectorId: 'boya-insaat',
    order: 9,
    title: 'Su Yalıtımı & Rutubet Doğru Ürün Öneri Asistanı',
    shortDesc: 'Islak hacim / teras / temel alanına göre doğru çift bileşenli yalıtım sarfiyatı ve teknik öneri verir.',
    category: 'ai-tahmin',
    icon: 'water_drop',
    badge: 'Teknik Danışman',
    fields: [
      {
        key: 'surface', label: 'Uygulama Yüzeyi', type: 'select', defaultValue: 'teras',
        options: [
          { value: 'banyo', label: 'Banyo / Balkon Seramik Altı' },
          { value: 'teras', label: 'Açık Teras / Çatı (UV Dayanımlı)' },
          { value: 'bodrum', label: 'Bodrum / Negatif Su Basıncı' }
        ]
      },
      { key: 'm2', label: 'Uygulama Alanı (m²)', type: 'number', defaultValue: 48, min: 2 }
    ],
    evaluate: (v) => {
      const surf = str(v, 'surface', 'teras');
      const m2 = Math.max(2, num(v, 'm2', 48));
      const map: Record<string, { prod: string; kgM2: number; packKg: number; price: number }> = {
        banyo: { prod: 'Çift Bileşenli Tam Elastik (2K) Sürme Yalıtım', kgM2: 3.0, packKg: 30, price: 1450 },
        teras: { prod: 'UV Dayanımlı Poliüretan / Hibrit Likid Membran', kgM2: 1.8, packKg: 20, price: 3250 },
        bodrum: { prod: 'Kristalize Negatif Basınç Su Yalıtım Harcı', kgM2: 3.5, packKg: 25, price: 1850 }
      };
      const cfg = map[surf] ?? map['teras'];
      const packs = Math.ceil((m2 * cfg.kgM2) / cfg.packKg);
      return {
        kpis: [
          { label: 'Önerilen Teknik Sistem', value: cfg.prod.split(' ').slice(0, 3).join(' '), tone: 'info' },
          { label: 'Gereken Ambalaj (2 Kat)', value: `${packs} Set (${packs * cfg.packKg} kg)`, tone: 'lime' },
          { label: 'Tahmini Malzeme Tutarı', value: tl(packs * cfg.price), tone: 'warn' }
        ],
        insight: `Öneri: ${cfg.prod}. Köşe birleşimlerinde mutlaka pah bandı (${Math.ceil(Math.sqrt(m2) * 4)} m) kullanın.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'boy-10-pallet-deposit',
    sectorId: 'boya-insaat',
    order: 10,
    title: 'Euro Palet Depozito & Boş Palet Mahsup Fişi',
    shortDesc: 'Şantiyede kaybolan Euro palet zararını bitirmek için çıkış/iade depozito farkını hesaplayıp fiş basar.',
    category: 'otomasyon-belge',
    icon: 'inventory_2',
    badge: 'Palet Koruması',
    fields: [
      { key: 'contractor', label: 'Müteahhit / Şantiye', type: 'text', defaultValue: 'Demir Yapı İnşaat' },
      { key: 'sentPallets', label: 'Sevk Edilen Palet (Adet)', type: 'number', defaultValue: 28, min: 1 },
      { key: 'returnedPallets', label: 'İade Alınan Sağlam Palet', type: 'number', defaultValue: 19, min: 0 },
      { key: 'unitDeposit', label: 'Palet Depozito Bedeli (₺)', type: 'number', defaultValue: 480, min: 100 }
    ],
    evaluate: (v) => {
      const cust = str(v, 'contractor', 'Demir Yapı İnşaat');
      const sent = Math.max(1, num(v, 'sentPallets', 28));
      const ret = Math.max(0, num(v, 'returnedPallets', 19));
      const dep = Math.max(100, num(v, 'unitDeposit', 480));
      const open = Math.max(0, sent - ret);
      const openVal = open * dep;
      return {
        kpis: [
          { label: 'Şantiyede Kalan Palet', value: `${open} Adet`, tone: open > 0 ? 'warn' : 'lime' },
          { label: 'Açık Depozito Alacağı', value: tl(openVal), tone: open > 0 ? 'danger' : 'lime' },
          { label: 'İade Oranı', value: pct((ret / sent) * 100), tone: 'info' }
        ],
        insight: `${cust} şantiyesinde ${open} adet palet (${tl(openVal)}) halen açık. Hakediş kapatılmadan palet iadesi veya faturalama yapın.`,
        insightTone: open > 0 ? 'warn' : 'lime',
        printTitle: `EURO PALET DEPOZİTO MUTABAKATI — ${cust}`,
        printLines: [
          { label: 'Müteahhit', value: cust },
          { label: 'Çıkan / İade Palet', value: `${sent} Çıkan · ${ret} İade` },
          { label: 'Kalan Borç Palet', value: `${open} Adet × ${tl(dep)} = ${tl(openVal)}` }
        ]
      };
    }
  },

  // =========================================================================
  // 5. HUKUK & DANIŞMANLIK BÜROSU (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'huk-01-deadline-calc',
    sectorId: 'hukuk-danismanlik',
    order: 1,
    title: 'Kesin Süre (İstinaf / Temyiz / Cevap) Son Gün Hesaplayıcı',
    shortDesc: 'Tebliğ tarihine süre ekleyip hafta sonuna denk gelen son günü otomatik ilk iş gününe uzatır.',
    category: 'otomasyon-belge',
    icon: 'gavel',
    badge: 'Hak Kaybı Sıfır',
    fields: [
      { key: 'caseNo', label: 'Dosya Esas No', type: 'text', defaultValue: '2026/418 E. · 4. Asliye Ticaret' },
      { key: 'daysFromNow', label: 'Tebliğden Bugüne Geçen Gün', type: 'number', defaultValue: 3, min: 0 },
      {
        key: 'legalTerm', label: 'Yasal Süre Türü', type: 'select', defaultValue: '14',
        options: [
          { value: '7', label: '7 Gün (İcra İtiraz / Şikayet)' },
          { value: '14', label: '2 Hafta / 14 Gün (İstinaf / Cevap / Temyiz)' },
          { value: '30', label: '30 Gün (İdari Dava / İtiraz)' }
        ]
      }
    ],
    evaluate: (v) => {
      const caseNo = str(v, 'caseNo', '2026/418 E.');
      const passed = Math.max(0, num(v, 'daysFromNow', 3));
      const term = Math.max(1, num(v, 'legalTerm', 14));
      const due = new Date(Date.now() + (term - passed) * 86400000);
      let extended = false;
      if (due.getDay() === 6) { due.setDate(due.getDate() + 2); extended = true; }
      else if (due.getDay() === 0) { due.setDate(due.getDate() + 1); extended = true; }
      const remDays = Math.ceil((due.getTime() - Date.now()) / 86400000);
      return {
        kpis: [
          { label: 'Kesin Son Gün', value: due.toLocaleDateString('tr-TR'), tone: remDays <= 3 ? 'danger' : 'lime' },
          { label: 'Kalan Süre', value: `${remDays} Gün`, tone: remDays <= 3 ? 'danger' : 'warn' },
          { label: 'Hafta Sonu Uzaması', value: extended ? 'İlk İş Gününe Uzadı' : 'İş Günü', tone: 'info' }
        ],
        insight: `${caseNo} için son gün ${due.toLocaleDateString('tr-TR')} (23:59 UYAP). Adli tatil (20 Temmuz–31 Ağustos) ve resmi tatilleri ayrıca UYAP’tan teyit edin.`,
        insightTone: remDays <= 3 ? 'danger' : 'warn',
        printTitle: `KESİN SÜRE TAKİP KARTI — ${caseNo}`,
        printLines: [
          { label: 'Dosya', value: caseNo },
          { label: 'Yasal Süre', value: `${term} Gün` },
          { label: 'Hesaplanan Son Gün', value: due.toLocaleDateString('tr-TR') },
          { label: 'UYAP Çift Kontrol İmza', value: '[ ] Elle Doğrulandı' }
        ]
      };
    }
  },
  {
    id: 'huk-02-aaut-fee',
    sectorId: 'hukuk-danismanlik',
    order: 2,
    title: 'AAÜT Nispi Vekalet Ücreti & e-SMM Hesaplayıcı',
    shortDesc: 'Dava değeri üzerinden kademeli nispi vekalet ücretini, %20 stopajı ve %20 KDV’yi anında çıkarır.',
    category: 'kar-maliyet',
    icon: 'balance',
    badge: 'Tarife Motoru',
    fields: [
      { key: 'claimValue', label: 'Dava / İcra Konusu Değer (₺)', type: 'number', defaultValue: 850000, min: 10000 },
      { key: 'clientType', label: 'Müvekkil Türü', type: 'select', defaultValue: 'kurumsal', options: [
        { value: 'kurumsal', label: 'Kurumsal (%20 Stopajlı e-SMM)' },
        { value: 'bireysel', label: 'Bireysel (Stopajsız e-SMM)' }
      ] }
    ],
    evaluate: (v) => {
      const val = Math.max(10000, num(v, 'claimValue', 850000));
      const isCorp = str(v, 'clientType', 'kurumsal') === 'kurumsal';
      // Kademeli nispi vekalet hesabı
      let fee = 0;
      const tiers: [number, number][] = [[400000, 0.16], [400000, 0.15], [800000, 0.14], [1200000, 0.11], [Infinity, 0.08]];
      let rem = val;
      for (const [cap, rate] of tiers) {
        const slice = Math.min(rem, cap);
        fee += slice * rate;
        rem -= slice;
        if (rem <= 0) break;
      }
      fee = Math.max(30000, Math.round(fee));
      const stopaj = isCorp ? fee * 0.2 : 0;
      const kdv = fee * 0.2;
      const netCollect = fee - stopaj + kdv;
      return {
        kpis: [
          { label: 'Brüt Nispi Vekalet', value: tl(fee), tone: 'lime' },
          { label: 'Stopaj (%20) / KDV (%20)', value: `${tl(stopaj)} / ${tl(kdv)}`, tone: 'info' },
          { label: 'Müvekkilden Net Tahsil', value: tl(netCollect), tone: 'lime' }
        ],
        insight: `${tl(val)} değerindeki uyuşmazlıkta kademeli vekalet ücreti ${tl(fee)} brüttür. e-SMM kesimi için tek tıkla e-Arşiv/e-SMM ekranına geçebilirsiniz.`,
        insightTone: 'lime',
        bridge: { label: 'e-SMM / e-Arşiv Ekranına Aktar', route: '/invoices/earsiv', icon: 'receipt_long' }
      };
    }
  },
  {
    id: 'huk-03-severance-calc',
    sectorId: 'hukuk-danismanlik',
    order: 3,
    title: 'Kıdem & İhbar Tazminatı Hızlı Ön Hesap Motoru',
    shortDesc: 'İş hukuku görüşmesinde çalışma yılı ve brüt maaştan kıdem+ihbar tazminatını ve arabuluculuk bandını 5 saniyede verir.',
    category: 'ai-tahmin',
    icon: 'work_history',
    badge: 'İş Hukuku',
    fields: [
      { key: 'years', label: 'Çalışma Süresi (Yıl)', type: 'number', defaultValue: 6.5, min: 0.5, max: 40, step: 0.5 },
      { key: 'grossSalary', label: 'Giydirilmiş Brüt Maaş (₺)', type: 'number', defaultValue: 52000, min: 20000 },
      { key: 'ceiling', label: 'Güncel Kıdem Tavanı (₺)', type: 'number', defaultValue: 46655, min: 30000 }
    ],
    evaluate: (v) => {
      const yrs = Math.max(0.5, num(v, 'years', 6.5));
      const gross = Math.max(20000, num(v, 'grossSalary', 52000));
      const ceiling = Math.max(20000, num(v, 'ceiling', 46655));
      const baseKidem = Math.min(gross, ceiling);
      const kidem = baseKidem * yrs * 0.99241;
      const ihbarWeeks = yrs < 0.5 ? 2 : yrs < 1.5 ? 4 : yrs < 3 ? 6 : 8;
      const ihbar = (gross / 30) * (ihbarWeeks * 7) * 0.84;
      const total = kidem + ihbar;
      return {
        kpis: [
          { label: 'Net Kıdem Tazminatı', value: tl(kidem), tone: 'lime' },
          { label: `Net İhbar (${ihbarWeeks} Hafta)`, value: tl(ihbar), tone: 'info' },
          { label: 'Toplam Alacak Tahmini', value: tl(total), tone: 'lime' },
          { label: 'Arabuluculuk Uzlaşma Bandı', value: `${tl(total * 0.8)} – ${tl(total * 0.95)}`, tone: 'warn' }
        ],
        insight: gross > ceiling
          ? `Maaş kıdem tavanını (${tl(ceiling)}) aştığı için kıdem hesabı tavandan sınırlandırıldı. Yıllık izin ve fazla mesai ayrıca eklenir.`
          : `Ön görüşmede müvekkile net ${tl(total)} civarı toplam tazminat beklentisi sunabilirsiniz.`,
        insightTone: 'info'
      };
    }
  },
  {
    id: 'huk-04-court-fees',
    sectorId: 'hukuk-danismanlik',
    order: 4,
    title: 'Dava Harç & Gider Avansı Müvekkil Sunumu',
    shortDesc: 'Dava açılışında müvekkilden alınacak peşin nispi harç (¼) + tebligat + bilirkişi gider avansını yazdırır.',
    category: 'otomasyon-belge',
    icon: 'receipt_long',
    badge: 'Avans Formu',
    fields: [
      { key: 'client', label: 'Müvekkil Adı', type: 'text', defaultValue: 'Atlas Lojistik Ltd. Şti.' },
      { key: 'claimVal', label: 'Dava Değeri (₺)', type: 'number', defaultValue: 600000, min: 10000 },
      { key: 'expertFee', label: 'Tahmini Bilirkişi + Tebligat (₺)', type: 'number', defaultValue: 9500, min: 1500 }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Atlas Lojistik');
      const val = Math.max(10000, num(v, 'claimVal', 600000));
      const exp = Math.max(1500, num(v, 'expertFee', 9500));
      const nispiPesin = val * 0.06831 * 0.25;
      const fixedApp = 615;
      const totalAdvance = Math.round(nispiPesin + fixedApp + exp);
      return {
        kpis: [
          { label: 'Peşin Nispi Harç (¼)', value: tl(nispiPesin), tone: 'info' },
          { label: 'Başvurma + Gider Avansı', value: tl(fixedApp + exp), tone: 'neutral' },
          { label: 'Talep Edilecek Toplam Avans', value: tl(totalAdvance), tone: 'lime' }
        ],
        insight: `Dava açılmadan masraf avansının (${tl(totalAdvance)}) büro hesabına yatırılması büronun nakit çıkışını korur.`,
        insightTone: 'lime',
        whatsappMessage: `Sayın ${client}, dava açılışı için hesaplanan peşin harç (${tl(nispiPesin)}) ve gider avansı toplamı ${tl(totalAdvance)}'dir. Dekont sonrası aynı gün UYAP'tan açılış yapılacaktır.`,
        printTitle: `DAVA HARÇ & MASRAF AVANSI TALEP FORMU — ${client}`,
        printLines: [
          { label: 'Müvekkil', value: client },
          { label: 'Dava Değeri', value: tl(val) },
          { label: 'Peşin Nispi Harç (Binde 68.31 / 4)', value: tl(nispiPesin) },
          { label: 'Başvurma Harcı + Gider Avansı', value: tl(fixedApp + exp) },
          { label: 'TOPLAM AVANS', value: tl(totalAdvance) }
        ]
      };
    }
  },
  {
    id: 'huk-05-retainer-overage',
    sectorId: 'hukuk-danismanlik',
    order: 5,
    title: 'Kurumsal Danışmanlık (Retainer) Saat Aşım Takipçisi',
    shortDesc: 'Aylık sabit danışmanlık sözleşmesinde kota aşan saatleri yakalayıp ek fatura tutarını çıkarır.',
    category: 'kar-maliyet',
    icon: 'schedule',
    badge: 'Emek Koruması',
    fields: [
      { key: 'client', label: 'Kurumsal Müvekkil', type: 'text', defaultValue: 'Vega Teknoloji A.Ş.' },
      { key: 'quotaHrs', label: 'Sözleşme Aylık Kota (Saat)', type: 'number', defaultValue: 10, min: 1 },
      { key: 'usedHrs', label: 'Bu Ay Harcanan Efor (Saat)', type: 'number', defaultValue: 14.5, min: 0, step: 0.5 },
      { key: 'overageRate', label: 'Ek Saat Ücreti (₺/Saat)', type: 'number', defaultValue: 4500, min: 500 }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Vega Teknoloji');
      const quota = Math.max(1, num(v, 'quotaHrs', 10));
      const used = Math.max(0, num(v, 'usedHrs', 14.5));
      const rate = Math.max(500, num(v, 'overageRate', 4500));
      const over = Math.max(0, used - quota);
      const extraBill = over * rate;
      return {
        kpis: [
          { label: 'Kota Kullanımı', value: `${used} / ${quota} Saat`, tone: over > 0 ? 'warn' : 'lime' },
          { label: 'Aşan Efor', value: `${over} Saat`, tone: over > 0 ? 'danger' : 'neutral' },
          { label: 'Ek Faturalanacak Tutar', value: tl(extraBill), tone: 'lime' }
        ],
        insight: over > 0
          ? `${client} bu ay ${over} saat kota aşımı yaptı! Zaman çizelgesini ekleyip ${tl(extraBill)} + KDV ek makbuz kesin.`
          : `Kota dahilindesiniz (${(quota - used).toFixed(1)} saat kaldı).`,
        insightTone: over > 0 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'huk-06-mediation-split',
    sectorId: 'hukuk-danismanlik',
    order: 6,
    title: 'Arabuluculuk Anlaşma & Ücret Paylaşım Hesaplayıcı',
    shortDesc: 'Arabuluculukta anlaşma tutarı üzerinden nispi arabulucu ücretini ve tarafların payını hesaplar.',
    category: 'kar-maliyet',
    icon: 'handshake',
    badge: 'Hızlı Uzlaşma',
    fields: [
      { key: 'dealAmt', label: 'Anlaşma Tutarı (₺)', type: 'number', defaultValue: 380000, min: 10000 },
      { key: 'feePct', label: 'Arabuluculuk Tarife Oranı (%)', type: 'number', defaultValue: 6, min: 1, max: 12, step: 0.5 }
    ],
    evaluate: (v) => {
      const deal = Math.max(10000, num(v, 'dealAmt', 380000));
      const rate = Math.max(1, num(v, 'feePct', 6));
      const medFee = Math.max(6000, (deal * rate) / 100);
      const half = medFee / 2;
      return {
        kpis: [
          { label: 'Toplam Arabulucu Ücreti', value: tl(medFee), tone: 'info' },
          { label: 'Taraf Başı Pay (½)', value: tl(half), tone: 'lime' },
          { label: 'Dava Yoluna Göre Tasarruf', value: tl(deal * 0.12), tone: 'lime' }
        ],
        insight: `Aksi kararlaştırılmadıkça ${tl(medFee)} arabuluculuk ücreti taraflar arasında eşit (${tl(half)} + ${tl(half)}) paylaşılır.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'huk-07-poa-expiry',
    sectorId: 'hukuk-danismanlik',
    order: 7,
    title: 'Vekaletname & Süre Bitimi Evrak Alarmı',
    shortDesc: 'Süreli vekaletnamelerin bitiş tarihini takip edip müvekkile yenileme için noter bilgilerini WhatsApp’tan yollar.',
    category: 'otomasyon-belge',
    icon: 'folder_special',
    badge: 'Evrak Kalkanı',
    fields: [
      { key: 'client', label: 'Müvekkil Adı', type: 'text', defaultValue: 'Marmara Gıda A.Ş.' },
      { key: 'notaryInfo', label: 'Noter & Yevmiye No', type: 'text', defaultValue: 'Kadıköy 12. Noterliği · 18422' },
      { key: 'daysLeft', label: 'Bitişe Kalan Gün', type: 'number', defaultValue: 14, min: 0 }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Marmara Gıda A.Ş.');
      const notary = str(v, 'notaryInfo', 'Kadıköy 12. Noterliği');
      const left = Math.max(0, num(v, 'daysLeft', 14));
      return {
        kpis: [
          { label: 'Geçerlilik Kalan Gün', value: `${left} Gün`, tone: left <= 15 ? 'danger' : 'lime' },
          { label: 'Kayıtlı Noterlik', value: notary.split('·')[0].trim(), tone: 'info' },
          { label: 'Aksiyon', value: left <= 15 ? 'Acil Yenileme' : 'Takipte', tone: left <= 15 ? 'warn' : 'neutral' }
        ],
        insight: `Duruşma günü süresi dolmuş vekaletname ile işlem yapılamaz! ${client} yetkilisine noter bilgilerimizi hemen gönderin.`,
        insightTone: left <= 15 ? 'danger' : 'info',
        whatsappMessage: `Sayın ${client}, büromuzdaki süreli vekaletnamenizin (${notary}) geçerlilik süresine ${left} gün kalmıştır. Dosyalarınızın kesintisiz takibi için yenileme bilgilerini aşağıda paylaşıyoruz.`
      };
    }
  },
  {
    id: 'huk-08-rent-tufe',
    sectorId: 'hukuk-danismanlik',
    order: 8,
    title: 'Kira Artış (TÜFE 12 Aylık Ort.) & Tahliye Hesaplayıcı',
    shortDesc: 'Mevcut kira ve TÜFE oranıyla yeni yasal kirayı hesaplar; 5 yıllık kira tespit davası sınırını uyarır.',
    category: 'ai-tahmin',
    icon: 'trending_up',
    badge: 'Kira Hukuku',
    fields: [
      { key: 'currentRent', label: 'Mevcut Aylık Kira (₺)', type: 'number', defaultValue: 32000, min: 1000 },
      { key: 'tufePct', label: 'TÜFE 12 Aylık Ortalama (%)', type: 'number', defaultValue: 44.5, min: 1, max: 120, step: 0.1 },
      { key: 'leaseYear', label: 'Kira Sözleşmesi Kaçıncı Yıl?', type: 'number', defaultValue: 5, min: 1, max: 20 }
    ],
    evaluate: (v) => {
      const rent = Math.max(1000, num(v, 'currentRent', 32000));
      const tufe = Math.max(1, num(v, 'tufePct', 44.5));
      const yr = Math.max(1, num(v, 'leaseYear', 5));
      const nextRent = Math.round(rent * (1 + tufe / 100));
      const annualDiff = (nextRent - rent) * 12;
      return {
        kpis: [
          { label: 'Yeni Aylık Yasal Kira', value: tl(nextRent), tone: 'lime' },
          { label: 'Aylık Artış Tutarı', value: `+${tl(nextRent - rent)}`, tone: 'info' },
          { label: '5 Yıl Kira Tespit Hakkı', value: yr >= 5 ? 'AÇIK (TBK 344/3)' : `${5 - yr} Yıl Kaldı`, tone: yr >= 5 ? 'warn' : 'neutral' }
        ],
        insight: yr >= 5
          ? `5. kira yılı dolduğundan TÜFE sınırı olmaksızın emsal rayiç üzerinden Kira Tespit Davası açılabilir (yıllık fark: ${tl(annualDiff)}).`
          : `TBK m.344 gereği yasal tavan ${tl(nextRent)}'dir. İhtarname veya yeni dönem bildirimini yazılı gönderin.`,
        insightTone: yr >= 5 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'huk-09-hearing-wa',
    sectorId: 'hukuk-danismanlik',
    order: 9,
    title: 'Duruşma Sonrası Müvekkil Şeffaf Bilgi Notu',
    shortDesc: 'Müvekkilin "duruşma ne oldu?" diye aramasına gerek bırakmadan resmi dilde net bilgi mesajı oluşturur.',
    category: 'musteri-qr',
    icon: 'chat',
    badge: 'Müvekkil Memnuniyeti',
    fields: [
      { key: 'client', label: 'Müvekkil Adı', type: 'text', defaultValue: 'Ahmet Bey' },
      { key: 'caseNo', label: 'Mahkeme & Esas No', type: 'text', defaultValue: 'İstanbul 7. İş Mah. · 2025/612 E.' },
      { key: 'summary', label: 'Alınan Ara Karar Özeti', type: 'text', defaultValue: 'Bilirkişi raporu için dosya hesap uzmanına tevdi edildi' },
      { key: 'nextDate', label: 'Sonraki Duruşma Tarihi', type: 'text', defaultValue: '18.02.2027 · 10:30' }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Ahmet Bey');
      const cno = str(v, 'caseNo', '2025/612 E.');
      const sum = str(v, 'summary', 'Dosya bilirkişiye tevdi edildi');
      const next = str(v, 'nextDate', '18.02.2027 · 10:30');
      return {
        kpis: [
          { label: 'Dosya', value: cno.split('·')[1]?.trim() || cno, tone: 'info' },
          { label: 'Sonraki Duruşma', value: next, tone: 'lime' },
          { label: 'Durum', value: 'Mesaj Kopyalamaya Hazır', tone: 'neutral' }
        ],
        insight: `Duruşma salonundan çıkar çıkmaz bu mesajı paylaşmak büronuzun kurumsal itibarını zirveye taşır.`,
        insightTone: 'lime',
        whatsappMessage: `Sayın ${client}, ${cno} sayılı dosyanızın bugünkü duruşmasına katılım sağlandı. Ara karar: ${sum}. Bir sonraki duruşma ${next} tarihine ertelenmiştir. Gelişmeleri ayrıca paylaşacağız. İyi günler dileriz.`
      };
    }
  },
  {
    id: 'huk-10-case-profitability',
    sectorId: 'hukuk-danismanlik',
    order: 10,
    title: 'Dosya Kârlılık (Harcanan Saat vs. Vekalet) Analizi',
    shortDesc: 'Hangi dosya türünün büroya gerçek saatlik kazanç sağladığını, hangisinin vakit yediğini ortaya çıkarır.',
    category: 'kar-maliyet',
    icon: 'analytics',
    badge: 'Büro Stratejisi',
    fields: [
      { key: 'feeReceived', label: 'Alınan Toplam Vekalet (₺)', type: 'number', defaultValue: 95000, min: 1000 },
      { key: 'hoursSpent', label: 'Dosyaya Harcanan Toplam Saat', type: 'number', defaultValue: 38, min: 1 },
      { key: 'officeHourlyCost', label: 'Büro Saatlik Maliyeti (₺/Saat)', type: 'number', defaultValue: 1400, min: 200 }
    ],
    evaluate: (v) => {
      const fee = Math.max(1000, num(v, 'feeReceived', 95000));
      const hrs = Math.max(1, num(v, 'hoursSpent', 38));
      const costHr = Math.max(200, num(v, 'officeHourlyCost', 1400));
      const revPerHr = fee / hrs;
      const netProfit = fee - hrs * costHr;
      const margin = (netProfit / fee) * 100;
      return {
        kpis: [
          { label: 'Efektif Saatlik Gelir', value: `${tl(revPerHr)}/Saat`, tone: revPerHr > costHr * 1.5 ? 'lime' : 'warn' },
          { label: 'Dosya Net Kârı', value: tl(netProfit), tone: netProfit > 0 ? 'lime' : 'danger' },
          { label: 'Kârlılık Oranı', value: pct(margin), tone: margin >= 35 ? 'lime' : 'danger' }
        ],
        insight: netProfit <= 0
          ? `Bu dosya büro saat maliyetinin altında kalarak ${tl(Math.abs(netProfit))} zarar üretmiş! Benzer dosyalarda ücret tarifesini artırın.`
          : `Saat başı ${tl(revPerHr)} verimlilikle sağlıklı bir dosya. Bu dava kategorisinde uzmanlaşmak büro kârlılığını büyütür.`,
        insightTone: netProfit <= 0 ? 'danger' : 'lime'
      };
    }
  },

  // =========================================================================
  // 6. KAFE & RESTORAN (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'kaf-01-menu-engineering',
    sectorId: 'kafe-restoran',
    order: 1,
    title: 'Menü Mühendisliği (Yıldız / Yük Atı / Köpek) Analizi',
    shortDesc: 'Her menü ürününün porsiyon kârı ve satış hızını kıyaslayarak hangisinin fiyatını artırman gerektiğini söyler.',
    category: 'ai-tahmin',
    icon: 'restaurant_menu',
    badge: 'Menü Zekâsı',
    fields: [
      { key: 'item', label: 'Menü Ürünü', type: 'text', defaultValue: 'Trüflü Smash Burger' },
      { key: 'recipeCost', label: 'Reçete Maliyeti (₺)', type: 'number', defaultValue: 112, min: 5 },
      { key: 'menuPrice', label: 'Menü Satış Fiyatı (₺)', type: 'number', defaultValue: 340, min: 15 },
      { key: 'dailySold', label: 'Günlük Satış Adedi', type: 'number', defaultValue: 26, min: 1 }
    ],
    evaluate: (v) => {
      const item = str(v, 'item', 'Smash Burger');
      const cost = Math.max(1, num(v, 'recipeCost', 112));
      const price = Math.max(5, num(v, 'menuPrice', 340));
      const sold = Math.max(1, num(v, 'dailySold', 26));
      const foodCostPct = (cost / price) * 100;
      const contrib = price - cost;
      const cls = foodCostPct <= 32 && sold >= 15 ? '⭐ YILDIZ (Öne Çıkar)'
        : foodCostPct > 32 && sold >= 15 ? '🐎 YÜK ATI (Fiyat +10% Artır)'
        : foodCostPct <= 32 ? '🧩 BİLMECE (Garson Önersin)' : '⚠️ KÖPEK (Menüden Çıkar)';
      return {
        kpis: [
          { label: 'Menü Sınıfı', value: cls.split(' ')[1], tone: foodCostPct <= 32 ? 'lime' : 'warn' },
          { label: 'Food Cost Oranı', value: pct(foodCostPct), tone: foodCostPct > 35 ? 'danger' : 'lime' },
          { label: 'Aylık Brüt Katkı', value: tl(contrib * sold * 30), tone: 'info' }
        ],
        insight: `${item} → ${cls}. Günlük ${sold} adetle ayda ${tl(contrib * sold * 30)} brüt katkı üretiyor (hedef food cost ≤ %30).`,
        insightTone: foodCostPct > 35 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'kaf-02-online-platform-pricer',
    sectorId: 'kafe-restoran',
    order: 2,
    title: 'Yemeksepeti / Getir / Trendyol Komisyon Kâr Koruyucu',
    shortDesc: '%32–%38 online platform komisyonu + paketleme sonrası salon kârınızı koruyan minimum online fiyatı bulur.',
    category: 'kar-maliyet',
    icon: 'smartphone',
    badge: 'Komisyon Kalkanı',
    fields: [
      { key: 'dineInPrice', label: 'Salon Menü Fiyatı (₺)', type: 'number', defaultValue: 290, min: 20 },
      { key: 'packaging', label: 'Paket / Poşet / Sos Maliyeti (₺)', type: 'number', defaultValue: 22, min: 0 },
      { key: 'commPct', label: 'Platform + Kurye Komisyonu (%)', type: 'number', defaultValue: 34, min: 5, max: 55 }
    ],
    evaluate: (v) => {
      const salon = Math.max(20, num(v, 'dineInPrice', 290));
      const pkg = Math.max(0, num(v, 'packaging', 22));
      const comm = Math.min(60, Math.max(5, num(v, 'commPct', 34))) / 100;
      const minOnline = Math.ceil(((salon + pkg) / (1 - comm)) / 5) * 5;
      const ifSamePriceNet = salon * (1 - comm) - pkg;
      return {
        kpis: [
          { label: 'Salon Fiyatından Satarsan Ele Geçen', value: tl(ifSamePriceNet), tone: 'danger' },
          { label: 'Aynı Kazanç İçin Online Fiyat', value: tl(minOnline), tone: 'lime' },
          { label: 'Önerilen Fiyat Farkı', value: `+${tl(minOnline - salon)}`, tone: 'warn' }
        ],
        insight: `Salon fiyatıyla (${tl(salon)}) online satış yaparsanız elinize sadece ${tl(ifSamePriceNet)} geçer! Zarar etmemek için online menüde ${tl(minOnline)} veya içecekli kombo kullanın.`,
        insightTone: 'danger'
      };
    }
  },
  {
    id: 'kaf-03-portion-recipe',
    sectorId: 'kafe-restoran',
    order: 3,
    title: 'Gramajlı Reçete & Hedef %28 Food Cost Fiyatlayıcı',
    shortDesc: 'Ana malzeme, garnitür/sos ve pişirme firesini toplayıp ideal menü satış fiyatını çıkarır.',
    category: 'kar-maliyet',
    icon: 'soup_kitchen',
    badge: 'Reçete Motoru',
    fields: [
      { key: 'mainCost', label: 'Ana Hammadde (Et/Kahve/Süt ₺)', type: 'number', defaultValue: 68, min: 1 },
      { key: 'sideCost', label: 'Sos / Garnitür / Ekmek (₺)', type: 'number', defaultValue: 26, min: 0 },
      { key: 'cookWastePct', label: 'Pişirme / Hazırlık Firesi (%)', type: 'number', defaultValue: 10, min: 0, max: 35 },
      { key: 'targetFc', label: 'Hedef Food Cost (%)', type: 'number', defaultValue: 28, min: 15, max: 50 }
    ],
    evaluate: (v) => {
      const raw = Math.max(1, num(v, 'mainCost', 68)) + Math.max(0, num(v, 'sideCost', 26));
      const waste = Math.max(0, num(v, 'cookWastePct', 10));
      const fc = Math.max(15, num(v, 'targetFc', 28));
      const trueCost = raw * (1 + waste / 100);
      const recPrice = Math.ceil((trueCost / (fc / 100)) / 5) * 5;
      return {
        kpis: [
          { label: 'Fire Dahil Porsiyon Maliyeti', value: tl(trueCost), tone: 'warn' },
          { label: `Hedef %${fc} Menü Fiyatı`, value: tl(recPrice), tone: 'lime' },
          { label: 'Porsiyon Brüt Kârı', value: tl(recPrice - trueCost), tone: 'info' }
        ],
        insight: `Pişirme firesi (%${waste}) dahil 1 porsiyon size ${tl(trueCost)} mâl oluyor. Menü fiyatını en az ${tl(recPrice)} belirleyin.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kaf-04-qr-table-card',
    sectorId: 'kafe-restoran',
    order: 4,
    title: 'QR Masa Menü & Wi-Fi Masa Üstü Kartı Yazdırıcı',
    shortDesc: 'Her masa için şık QR menü kodu + Wi-Fi şifresi içeren yazdırılabilir masa kartı oluşturur.',
    category: 'musteri-qr',
    icon: 'table_restaurant',
    badge: 'Temassız Menü',
    fields: [
      { key: 'venue', label: 'Kafe / Restoran Adı', type: 'text', defaultValue: 'Multifo Roastery & Bistro' },
      { key: 'tableNo', label: 'Masa Kodu', type: 'text', defaultValue: 'BAHCE-04' },
      { key: 'wifiName', label: 'Wi-Fi Ağı', type: 'text', defaultValue: 'Multifo_Guest' },
      { key: 'wifiPass', label: 'Wi-Fi Şifresi', type: 'text', defaultValue: 'kahve2026' }
    ],
    evaluate: (v) => {
      const venue = str(v, 'venue', 'Multifo Bistro');
      const table = str(v, 'tableNo', 'BAHCE-04').toUpperCase();
      const wifi = str(v, 'wifiName', 'Multifo_Guest');
      const pass = str(v, 'wifiPass', 'kahve2026');
      const code = `MASA-${table}`;
      return {
        kpis: [
          { label: 'Masa QR Kodu', value: code, tone: 'lime' },
          { label: 'Wi-Fi Bilgisi', value: `${wifi} / ${pass}`, tone: 'info' },
          { label: 'Garson Çağrı Tasarrufu', value: '%35 Daha Hızlı Sipariş', tone: 'neutral' }
        ],
        insight: `Masa kartını yazdırıp akrilik standa yerleştirin; müşteriler menüyü ve sipariş durumunu anında görür.`,
        insightTone: 'lime',
        trackCode: code,
        printTitle: `${venue} — MASA ${table} QR MENÜ KARTI`,
        printLines: [
          { label: 'İşletme', value: venue },
          { label: 'Masa Kodu', value: table },
          { label: 'QR Menü / Sipariş Kodu', value: `/track/${code}` },
          { label: 'Wi-Fi Ağı', value: wifi },
          { label: 'Wi-Fi Şifresi', value: pass }
        ],
        bridge: { label: 'Canlı QR Sayfasını Önizle', route: `/track/${code}`, icon: 'qr_code_2' }
      };
    }
  },
  {
    id: 'kaf-05-tip-pool',
    sectorId: 'kafe-restoran',
    order: 5,
    title: 'Garson & Mutfak Bahşiş (Tip) Havuzu Adil Dağıtıcı',
    shortDesc: 'Günlük bahşiş kutusunu servis ve mutfak puan katsayısına göre şeffaf biçimde paylaştırıp tutanak basar.',
    category: 'otomasyon-belge',
    icon: 'volunteer_activism',
    badge: 'Ekip Motivasyonu',
    fields: [
      { key: 'totalTip', label: 'Günlük Toplam Bahşiş (₺)', type: 'number', defaultValue: 4800, min: 100 },
      { key: 'waiters', label: 'Servis / Garson Sayısı (1.0 Puan)', type: 'number', defaultValue: 4, min: 1 },
      { key: 'kitchen', label: 'Mutfak / Bar Sayısı (0.7 Puan)', type: 'number', defaultValue: 3, min: 0 }
    ],
    evaluate: (v) => {
      const tip = Math.max(0, num(v, 'totalTip', 4800));
      const w = Math.max(1, num(v, 'waiters', 4));
      const k = Math.max(0, num(v, 'kitchen', 3));
      const totalPts = w * 1.0 + k * 0.7;
      const waiterShare = tip / totalPts;
      const kitchenShare = waiterShare * 0.7;
      return {
        kpis: [
          { label: 'Garson Başı Pay', value: tl(waiterShare), tone: 'lime' },
          { label: 'Mutfak / Bar Başı Pay', value: tl(kitchenShare), tone: 'info' },
          { label: 'Toplam Dağıtılan', value: tl(tip), tone: 'neutral' }
        ],
        insight: `Şeffaf puan sistemi hem salon hem mutfak ekibinin hizmet hızını ve müşteri memnuniyetini artırır.`,
        insightTone: 'lime',
        printTitle: 'GÜNLÜK BAHŞİŞ (TİP) HAVUZU DAĞITIM TUTANAĞI',
        printLines: [
          { label: 'Toplam Bahşiş Havuzu', value: tl(tip) },
          { label: `Servis (${w} Kişi × 1.0 Puan)`, value: `${tl(waiterShare)} / kişi` },
          { label: `Mutfak/Bar (${k} Kişi × 0.7 Puan)`, value: `${tl(kitchenShare)} / kişi` }
        ]
      };
    }
  },
  {
    id: 'kaf-06-combo-test',
    sectorId: 'kafe-restoran',
    order: 6,
    title: 'Sabah Kahve + Kruvasan / Happy Hour Kombo Testi',
    shortDesc: 'Sakin saatlerde yapılan kombo kampanyasının sepet ortalamasına ve aylık net kâra katkısını hesaplar.',
    category: 'kar-maliyet',
    icon: 'local_cafe',
    badge: 'Ölü Saat Canlandırıcı',
    fields: [
      { key: 'comboPrice', label: 'Kombo Satış Fiyatı (₺)', type: 'number', defaultValue: 195, min: 20 },
      { key: 'comboCost', label: 'Kombo Toplam Maliyeti (₺)', type: 'number', defaultValue: 54, min: 5 },
      { key: 'dailyCombos', label: 'Günlük Hedef Kombo Adedi', type: 'number', defaultValue: 35, min: 1 }
    ],
    evaluate: (v) => {
      const price = Math.max(20, num(v, 'comboPrice', 195));
      const cost = Math.max(5, num(v, 'comboCost', 54));
      const qty = Math.max(1, num(v, 'dailyCombos', 35));
      const unitProfit = price - cost;
      const monthly = unitProfit * qty * 30;
      return {
        kpis: [
          { label: 'Kombo Brüt Kârı', value: tl(unitProfit), tone: 'lime' },
          { label: 'Food Cost Oranı', value: pct((cost / price) * 100), tone: 'info' },
          { label: 'Aylık Ek Brüt Kazanç', value: tl(monthly), tone: 'lime' }
        ],
        insight: `Sabah 08:30–11:30 arası satılacak ${qty} kombo, kirayı destekleyen aylık ${tl(monthly)} ek brüt kâr üretir!`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kaf-07-waste-radar',
    sectorId: 'kafe-restoran',
    order: 7,
    title: 'Mutfak Zayi / Bayat & İkram Maliyet Radarı',
    shortDesc: 'Günlük çöpe giden bayat ürün + personel yemeği + ikramın ciroya oranını ölçer (%3 üstü alarm verir).',
    category: 'kar-maliyet',
    icon: 'delete_outline',
    badge: 'Kaçak Önleyici',
    fields: [
      { key: 'dailyRev', label: 'Günlük Toplam Ciro (₺)', type: 'number', defaultValue: 38000, min: 1000 },
      { key: 'wasteCost', label: 'Günlük Zayi / Bayat Maliyeti (₺)', type: 'number', defaultValue: 1150, min: 0 },
      { key: 'compCost', label: 'İkram & Personel Yemeği (₺)', type: 'number', defaultValue: 680, min: 0 }
    ],
    evaluate: (v) => {
      const rev = Math.max(1000, num(v, 'dailyRev', 38000));
      const waste = Math.max(0, num(v, 'wasteCost', 1150));
      const comp = Math.max(0, num(v, 'compCost', 680));
      const total = waste + comp;
      const ratio = (total / rev) * 100;
      return {
        kpis: [
          { label: 'Ciroya Oranı', value: pct(ratio), tone: ratio > 3 ? 'danger' : 'lime' },
          { label: 'Aylık Toplam Kayıp', value: tl(total * 30), tone: ratio > 3 ? 'danger' : 'warn' },
          { label: 'Sektör Hedef Sınırı', value: '≤ %3,0', tone: 'info' }
        ],
        insight: ratio > 3
          ? `ALARM: Zayi+ikram oranı ${pct(ratio)} ile güvenli sınırın (%3) üzerinde! Aylık ${tl(total * 30)} gizli kaçak var; kapanıştan 1 saat önce %40 "Kurtar" indirimi uygulayın.`
          : `Zayi kontrolünüz sağlıklı (${pct(ratio)}). Aylık düzenli sayımla bu seviyeyi koruyun.`,
        insightTone: ratio > 3 ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'kaf-08-breakeven-checks',
    sectorId: 'kafe-restoran',
    order: 8,
    title: 'Başabaş (Break-Even) Günlük Adisyon Hedefi',
    shortDesc: 'Sabit giderlerinizi karşılamak için bugün kaç müşteri/adisyon kesmeniz gerektiğini canlı hedef olarak koyar.',
    category: 'ai-tahmin',
    icon: 'flag',
    badge: 'Günlük Hedef',
    fields: [
      { key: 'monthlyFixed', label: 'Aylık Sabit Gider (Kira+Personel+Fatura ₺)', type: 'number', defaultValue: 340000, min: 10000 },
      { key: 'avgCheck', label: 'Ortalama Adisyon Tutarı (₺)', type: 'number', defaultValue: 420, min: 50 },
      { key: 'grossMarginPct', label: 'Brüt Kâr Marjı (%)', type: 'number', defaultValue: 68, min: 20, max: 85 }
    ],
    evaluate: (v) => {
      const fixed = Math.max(10000, num(v, 'monthlyFixed', 340000));
      const check = Math.max(50, num(v, 'avgCheck', 420));
      const gm = Math.max(20, num(v, 'grossMarginPct', 68)) / 100;
      const dailyRevNeeded = (fixed / 30) / gm;
      const dailyChecks = Math.ceil(dailyRevNeeded / check);
      return {
        kpis: [
          { label: 'Günlük Başabaş Cirosu', value: tl(dailyRevNeeded), tone: 'warn' },
          { label: 'Günde En Az Adisyon', value: `${dailyChecks} Adisyon`, tone: 'lime' },
          { label: 'Kâra Geçiş Eşiği', value: `${dailyChecks + 1}. Adisyondan İtibaren`, tone: 'info' }
        ],
        insight: `Her gün ilk ${dailyChecks} adisyon işletmenin masraflarını öder; ${dailyChecks + 1}. adisyondan sonraki her satış doğrudan cebinize net kâr yazar!`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kaf-09-reservation-wa',
    sectorId: 'kafe-restoran',
    order: 9,
    title: 'Masa Rezervasyon & Kapora WhatsApp Teyit Mesajı',
    shortDesc: 'Kalabalık grup rezervasyonlarında son dakika iptalini önleyen profesyonel teyit ve kapora mesajı üretir.',
    category: 'musteri-qr',
    icon: 'event_available',
    badge: 'Boş Masa Sıfır',
    fields: [
      { key: 'guest', label: 'Misafir Adı', type: 'text', defaultValue: 'Burak Bey' },
      { key: 'pax', label: 'Kişi Sayısı', type: 'number', defaultValue: 8, min: 1 },
      { key: 'time', label: 'Tarih & Saat', type: 'text', defaultValue: 'Cuma 20:00' },
      { key: 'deposit', label: 'Ön Kapora (₺)', type: 'number', defaultValue: 1000, min: 0 }
    ],
    evaluate: (v) => {
      const guest = str(v, 'guest', 'Burak Bey');
      const pax = Math.max(1, num(v, 'pax', 8));
      const time = str(v, 'time', 'Cuma 20:00');
      const dep = Math.max(0, num(v, 'deposit', 1000));
      return {
        kpis: [
          { label: 'Rezervasyon', value: `${pax} Kişi · ${time}`, tone: 'lime' },
          { label: 'Alınacak Kapora', value: tl(dep), tone: 'info' },
          { label: 'No-Show Riski', value: dep > 0 ? 'Çok Düşük (%4)' : 'Yüksek (%28)', tone: dep > 0 ? 'lime' : 'warn' }
        ],
        insight: `6+ kişilik masalarda küçük bir kapora almak Cuma/Cumartesi akşamı boş kalan masa zararını %85 azaltır.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${guest}, ${time} için ${pax} kişilik masanız ayrılmıştır. Rezervasyonunuzun kesinleşmesi için ${tl(dep)} kaporayı (hesaptan düşülecektir) iletebilirsiniz. Sizi ağırlamaktan mutluluk duyarız!`
      };
    }
  },
  {
    id: 'kaf-10-shift-reconcile',
    sectorId: 'kafe-restoran',
    order: 10,
    title: 'Vardiya Sonu Kasa + Yemek Kartı + Kurye Mutabakatı',
    shortDesc: 'Salon nakit, POS, yemek kartı ve kurye üstündeki nakit parayı tek raporda kapatıp termal devir fişi basar.',
    category: 'otomasyon-belge',
    icon: 'summarize',
    badge: 'Temiz Kapanış',
    fields: [
      { key: 'zTotal', label: 'Adisyon Sistemi Toplam Satış (₺)', type: 'number', defaultValue: 44500, min: 0 },
      { key: 'cashPos', label: 'Sayılan Nakit + Banka POS (₺)', type: 'number', defaultValue: 31200, min: 0 },
      { key: 'mealAndOnline', label: 'Yemek Kartı + Online Ödeme (₺)', type: 'number', defaultValue: 10800, min: 0 },
      { key: 'courierCash', label: 'Kuryeden Alınan Nakit (₺)', type: 'number', defaultValue: 2350, min: 0 }
    ],
    evaluate: (v) => {
      const z = Math.max(0, num(v, 'zTotal', 44500));
      const cp = Math.max(0, num(v, 'cashPos', 31200));
      const mo = Math.max(0, num(v, 'mealAndOnline', 10800));
      const cc = Math.max(0, num(v, 'courierCash', 2350));
      const actual = cp + mo + cc;
      const diff = actual - z;
      return {
        kpis: [
          { label: 'Sistem Beklenen', value: tl(z), tone: 'neutral' },
          { label: 'Fiili Toplam Tahsilat', value: tl(actual), tone: 'info' },
          { label: 'Kasa Farkı (Açık/Fazla)', value: `${diff >= 0 ? '+' : ''}${tl(diff)}`, tone: Math.abs(diff) <= 50 ? 'lime' : 'danger' }
        ],
        insight: Math.abs(diff) <= 50
          ? `Vardiya kasası tam mutabık (${diff >= 0 ? '+' : ''}${tl(diff)}). Termal devir fişini yazdırıp imzalayın.`
          : `DİKKAT: ${tl(Math.abs(diff))} kasa ${diff < 0 ? 'açığı' : 'fazlası'} var! İptal edilen adisyonları ve kurye üstündeki fişleri kontrol edin.`,
        insightTone: Math.abs(diff) <= 50 ? 'lime' : 'danger',
        printTitle: 'RESTORAN VARDİYA KASA KAPANIŞ RAPORU',
        printLines: [
          { label: 'Sistem Satış Toplamı', value: tl(z) },
          { label: 'Nakit + Banka POS', value: tl(cp) },
          { label: 'Yemek Kartı + Online', value: tl(mo) },
          { label: 'Kurye Nakit Teslimi', value: tl(cc) },
          { label: 'FARK', value: `${diff >= 0 ? '+' : ''}${tl(diff)}` }
        ]
      };
    }
  }
];
