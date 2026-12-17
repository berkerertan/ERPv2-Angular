import { InnovativeTool, num, pct, str, tl } from './sector-innovations.models';

export const SECTOR_INNOVATIONS_B: InnovativeTool[] = [
  // =========================================================================
  // 7. KLİNİK, KUAFÖR & RANDEVU (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'kln-01-noshow-shield',
    sectorId: 'klinik-guzellik',
    order: 1,
    title: 'No-Show (Gelmeyen Danışan) Kayıp & Kapora Koruyucu',
    shortDesc: 'Son dakika iptal edilen randevuların yıllık gizli zararını ölçer ve ön kapora kuralıyla kurtarılacak geliri gösterir.',
    category: 'kar-maliyet',
    icon: 'event_busy',
    badge: 'Boş Koltuk Sıfır',
    fields: [
      { key: 'weeklyNoShows', label: 'Haftalık Gelmeyen / İptal Randevu', type: 'number', defaultValue: 7, min: 1 },
      { key: 'avgTicket', label: 'Ortalama İşlem Tutarı (₺)', type: 'number', defaultValue: 1850, min: 100 },
      { key: 'depositPct', label: 'Önerilen Kapora Oranı (%)', type: 'number', defaultValue: 25, min: 10, max: 50 }
    ],
    evaluate: (v) => {
      const noshows = Math.max(1, num(v, 'weeklyNoShows', 7));
      const avg = Math.max(100, num(v, 'avgTicket', 1850));
      const depPct = Math.max(10, num(v, 'depositPct', 25));
      const annualLoss = noshows * avg * 50;
      const saved = annualLoss * 0.78;
      return {
        kpis: [
          { label: 'Yıllık No-Show Kaybı', value: tl(annualLoss), tone: 'danger' },
          { label: 'Kapora ile Kurtarılacak Gelir', value: tl(saved), tone: 'lime' },
          { label: 'Randevu Başı Kapora', value: tl((avg * depPct) / 100), tone: 'info' }
        ],
        insight: `Haftada sadece ${noshows} boş kalan koltuk yılda ${tl(annualLoss)} ciro yakıyor! %${depPct} online kapora + 24 saat önce SMS teyidi no-show oranını %78 düşürür.`,
        insightTone: 'danger',
        whatsappMessage: `Merhaba, randevunuzun kesinleşmesi için ${tl((avg * depPct) / 100)} ön kapora (işlem tutarınızdan düşülecektir) iletmenizi rica ederiz. 24 saat öncesine kadar ücretsiz saat değişikliği yapabilirsiniz.`
      };
    }
  },
  {
    id: 'kln-02-chair-revpah',
    sectorId: 'klinik-guzellik',
    order: 2,
    title: 'Koltuk / Oda Doluluk & Saatlik Gelir (RevPAH) Analizi',
    shortDesc: 'Her koltuk veya tedavi odasının saatlik gelir üretme kapasitesini ve boş saat fırsatını hesaplar.',
    category: 'ai-tahmin',
    icon: 'chair',
    badge: 'Kapasite Zekâsı',
    fields: [
      { key: 'rooms', label: 'Koltuk / İşlem Odası Sayısı', type: 'number', defaultValue: 5, min: 1 },
      { key: 'openHours', label: 'Günlük Çalışma Saati', type: 'number', defaultValue: 10, min: 4, max: 16 },
      { key: 'occupancyPct', label: 'Ortalama Doluluk (%)', type: 'number', defaultValue: 64, min: 10, max: 100 },
      { key: 'hourlyRev', label: 'Dolu Saat Geliri (₺/Saat)', type: 'number', defaultValue: 1600, min: 200 }
    ],
    evaluate: (v) => {
      const rooms = Math.max(1, num(v, 'rooms', 5));
      const hrs = Math.max(4, num(v, 'openHours', 10));
      const occ = Math.min(100, Math.max(10, num(v, 'occupancyPct', 64))) / 100;
      const hrRev = Math.max(200, num(v, 'hourlyRev', 1600));
      const dailyRev = rooms * hrs * occ * hrRev;
      const unusedPotential = rooms * hrs * (0.85 - occ) * hrRev;
      return {
        kpis: [
          { label: 'Günlük Üretilen Ciro', value: tl(dailyRev), tone: 'lime' },
          { label: 'RevPAH (Saat Başı Oda Geliri)', value: `${tl(hrRev * occ)}/Saat`, tone: 'info' },
          { label: '%85 Dolulukta Ek Aylık Gelir', value: unusedPotential > 0 ? tl(unusedPotential * 26) : 'Tam Kapasite ✓', tone: 'warn' }
        ],
        insight: unusedPotential > 0
          ? `Salı–Çarşamba sabahları boş kalan koltuklara "%15 Erken Saat Fırsatı" uygulayarak ayda +${tl(unusedPotential * 26)} ek ciro çıkarabilirsiniz.`
          : `Doluluğunuz %85 üzerinde! Fiyat artışı veya yeni uzman/koltuk yatırımı zamanı geldi.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kln-03-package-net',
    sectorId: 'klinik-guzellik',
    order: 3,
    title: 'Çoklu Seans Paketi (6/8/10 Seans) Gerçek Net Kârı',
    shortDesc: 'Paket indirimi, her seanstaki sarf malzeme ve uzman primini düşüp paketin kârda kalıp kalmadığını test eder.',
    category: 'kar-maliyet',
    icon: 'card_giftcard',
    badge: 'Paket Koruyucu',
    fields: [
      { key: 'sessions', label: 'Paket Seans Sayısı', type: 'number', defaultValue: 8, min: 2, max: 24 },
      { key: 'pkgPrice', label: 'Toplam Paket Satış Fiyatı (₺)', type: 'number', defaultValue: 14500, min: 500 },
      { key: 'consumablePer', label: 'Seans Başı Sarf/Cihaz Maliyeti (₺)', type: 'number', defaultValue: 380, min: 0 },
      { key: 'specBonusPct', label: 'Uzman Prim Oranı (%)', type: 'number', defaultValue: 15, min: 0, max: 50 }
    ],
    evaluate: (v) => {
      const ses = Math.max(2, num(v, 'sessions', 8));
      const price = Math.max(500, num(v, 'pkgPrice', 14500));
      const cons = Math.max(0, num(v, 'consumablePer', 380)) * ses;
      const bonus = (price * Math.max(0, num(v, 'specBonusPct', 15))) / 100;
      const net = price - cons - bonus;
      return {
        kpis: [
          { label: 'Seans Başı Satış', value: tl(price / ses), tone: 'info' },
          { label: 'Toplam Sarf + Uzman Primi', value: tl(cons + bonus), tone: 'warn' },
          { label: 'Kliniğe Kalan Net Katkı', value: `${tl(net)} (${pct((net / price) * 100)})`, tone: net > price * 0.4 ? 'lime' : 'danger' }
        ],
        insight: `Paket peşin tahsilatla nakit akışını güçlendirir; seans başı net kârınız ${tl(net / ses)} olarak hesaplandı.`,
        insightTone: net > price * 0.4 ? 'lime' : 'warn'
      };
    }
  },
  {
    id: 'kln-04-kvkk-consent',
    sectorId: 'klinik-guzellik',
    order: 4,
    title: 'KVKK Aydınlatma & İşlem Onam Formu Yazdırıcı',
    shortDesc: 'Danışan bilgisi, alerji beyanı ve işlem risklerini içeren A4 imzalı KVKK + Onam formunu 5 saniyede basar.',
    category: 'otomasyon-belge',
    icon: 'assignment',
    badge: 'Yasal Koruma',
    fields: [
      { key: 'client', label: 'Danışan Adı Soyadı', type: 'text', defaultValue: 'Zeynep Arslan' },
      { key: 'procedure', label: 'Uygulanacak İşlem', type: 'text', defaultValue: 'Hydrafacial + Lazer Epilasyon (Tüm Bacak)' },
      { key: 'allergy', label: 'Alerji / Kronik İlaç Beyanı', type: 'text', defaultValue: 'Bilinen alerji / kan sulandırıcı kullanımı yok' }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Zeynep Arslan');
      const proc = str(v, 'procedure', 'Cilt Bakımı');
      const allergy = str(v, 'allergy', 'Yok');
      return {
        kpis: [
          { label: 'Danışan', value: client, tone: 'lime' },
          { label: 'Belge Tipi', value: 'KVKK + Aydınlatılmış Onam', tone: 'info' },
          { label: 'Durum', value: 'İmzaya Hazır (A4)', tone: 'neutral' }
        ],
        insight: `Her işlem öncesi imzalı onam formu ve alerji beyanı almak kliniği hukuki uyuşmazlıklardan %100 korur.`,
        insightTone: 'lime',
        printTitle: `KVKK & AYDINLATILMIŞ İŞLEM ONAM FORMU — ${client}`,
        printLines: [
          { label: 'Danışan Adı Soyadı', value: client },
          { label: 'Tarih', value: new Date().toLocaleDateString('tr-TR') },
          { label: 'Uygulanacak İşlem', value: proc },
          { label: 'Alerji / Sağlık Beyanı', value: allergy },
          { label: 'Onay Beyanı', value: 'İşlem öncesi bilgilendirildim, KVKK kapsamında kayıtlarıma onay veriyorum.' },
          { label: 'Danışan İmza / Uzman İmza', value: '________________________' }
        ]
      };
    }
  },
  {
    id: 'kln-05-consumable-dose',
    sectorId: 'klinik-guzellik',
    order: 5,
    title: 'Seans Başı Boya / Serum / Dolgu Sarf Maliyeti Ölçer',
    shortDesc: 'Tüp veya şişeden kullanılan ml/gr dozajına göre gerçek sarf maliyetini hesaplayıp gizli kâr kaçağını yakalar.',
    category: 'kar-maliyet',
    icon: 'science',
    badge: 'Gramaj Koruması',
    fields: [
      { key: 'bottlePrice', label: 'Ürün Şişe / Tüp Alış Fiyatı (₺)', type: 'number', defaultValue: 3400, min: 50 },
      { key: 'bottleMl', label: 'Toplam Hacim (ml / gr)', type: 'number', defaultValue: 250, min: 5 },
      { key: 'usedMl', label: '1 İşlemde Kullanılan Doz (ml / gr)', type: 'number', defaultValue: 35, min: 1 },
      { key: 'servicePrice', label: 'Müşteriye İşlem Fiyatı (₺)', type: 'number', defaultValue: 2200, min: 100 }
    ],
    evaluate: (v) => {
      const bPrice = Math.max(50, num(v, 'bottlePrice', 3400));
      const bMl = Math.max(5, num(v, 'bottleMl', 250));
      const uMl = Math.max(1, num(v, 'usedMl', 35));
      const sPrice = Math.max(100, num(v, 'servicePrice', 2200));
      const doseCost = (bPrice / bMl) * uMl;
      const ratio = (doseCost / sPrice) * 100;
      const usesPerBottle = Math.floor(bMl / uMl);
      return {
        kpis: [
          { label: 'Seans Başı Sarf Maliyeti', value: tl(doseCost), tone: ratio > 25 ? 'danger' : 'lime' },
          { label: '1 Şişeden Çıkan Seans', value: `${usesPerBottle} İşlem`, tone: 'info' },
          { label: 'Sarf / Gelir Oranı', value: pct(ratio), tone: ratio > 25 ? 'warn' : 'lime' }
        ],
        insight: `1 şişe üründen ${usesPerBottle} işlem çıkmalıdır; stok sayımında bundan az çıkıyorsa aşırı dozaj veya fire var demektir.`,
        insightTone: ratio > 25 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'kln-06-retention-radar',
    sectorId: 'klinik-guzellik',
    order: 6,
    title: 'Geri Çağırma Radarı — 45 Gündür Gelmeyen Danışan',
    shortDesc: 'Dip boya, cilt bakımı veya diş kontrol süresi gelen danışanları nazik ve kişisel WhatsApp mesajıyla geri kazandırır.',
    category: 'musteri-qr',
    icon: 'notifications_active',
    badge: 'Sadık Müşteri',
    fields: [
      { key: 'client', label: 'Danışan Adı', type: 'text', defaultValue: 'Elif Hanım' },
      { key: 'service', label: 'Son Yaptırdığı İşlem', type: 'text', defaultValue: 'Dip Boya & Keratin Bakım' },
      { key: 'daysAgo', label: 'Son Ziyaretten Geçen Gün', type: 'number', defaultValue: 48, min: 7 },
      { key: 'perk', label: 'Geri Dönüş İkramı', type: 'text', defaultValue: '%15 Sadakat İndirimi + Ücretsiz Fön' }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Elif Hanım');
      const svc = str(v, 'service', 'Cilt Bakımı');
      const days = Math.max(7, num(v, 'daysAgo', 48));
      const perk = str(v, 'perk', '%15 Sadakat İndirimi');
      return {
        kpis: [
          { label: 'Son Ziyaret', value: `${days} Gün Önce`, tone: days >= 45 ? 'warn' : 'info' },
          { label: 'Kazanma Olasılığı', value: '%62 Dönüş', tone: 'lime' },
          { label: 'Özel İkram', value: perk.slice(0, 22), tone: 'neutral' }
        ],
        insight: `Yeni müşteri bulmak reklamla 5 kat pahalıdır; 45 günü geçen danışanlara tek tıkla kişisel davet atmak aylık ciroyu %22 büyütür.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${client}, sizi özledik! Son "${svc}" işleminizin üzerinden ${days} gün geçti. Bu haftaya özel ${perk} ayrıcalığınızla size uygun bir saat ayıralım mı?`
      };
    }
  },
  {
    id: 'kln-07-tiered-bonus',
    sectorId: 'klinik-guzellik',
    order: 7,
    title: 'Uzman Kademeli Ciro Hedefli Prim Motoru',
    shortDesc: 'Taban maaş + hedef üstü artan kademeli prim oranıyla yıldız uzmanları motive eden adil bordro çıkarır.',
    category: 'kar-maliyet',
    icon: 'workspace_premium',
    badge: 'Yıldız Ekip',
    fields: [
      { key: 'specialist', label: 'Uzman Adı', type: 'text', defaultValue: 'Ece Uzman (Estetisyen)' },
      { key: 'baseSalary', label: 'Sabit Taban Maaş (₺)', type: 'number', defaultValue: 32000, min: 0 },
      { key: 'monthlyRev', label: 'Aylık Yaptığı İşlem Cirosu (₺)', type: 'number', defaultValue: 185000, min: 0 },
      { key: 'targetRev', label: 'Aylık Prim Eşiği (₺)', type: 'number', defaultValue: 120000, min: 10000 }
    ],
    evaluate: (v) => {
      const name = str(v, 'specialist', 'Ece Uzman');
      const base = Math.max(0, num(v, 'baseSalary', 32000));
      const rev = Math.max(0, num(v, 'monthlyRev', 185000));
      const target = Math.max(10000, num(v, 'targetRev', 120000));
      const baseBonus = Math.min(rev, target) * 0.08;
      const overBonus = Math.max(0, rev - target) * 0.16;
      const totalPay = base + baseBonus + overBonus;
      return {
        kpis: [
          { label: 'Kazanılan Toplam Prim', value: tl(baseBonus + overBonus), tone: 'lime' },
          { label: 'Toplam Aylık Hakediş', value: tl(totalPay), tone: 'info' },
          { label: 'Personel / Ciro Oranı', value: pct((totalPay / Math.max(1, rev)) * 100), tone: totalPay / Math.max(1, rev) > 0.35 ? 'warn' : 'lime' }
        ],
        insight: `${name} hedefi ${tl(Math.max(0, rev - target))} aşarak üst kademe (%16) primine hak kazandı!`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kln-08-aftercare-card',
    sectorId: 'klinik-guzellik',
    order: 8,
    title: 'Seans Sonrası Bakım Talimatı (Aftercare) & WhatsApp',
    shortDesc: 'İşlem sonrası ilk 48 saat dikkat edilecek kuralları danışana WhatsApp veya mini kart olarak sunar.',
    category: 'musteri-qr',
    icon: 'spa',
    badge: 'Sıfır Komplikasyon',
    fields: [
      { key: 'client', label: 'Danışan Adı', type: 'text', defaultValue: 'Merve Hanım' },
      {
        key: 'procType', label: 'Yapılan İşlem', type: 'select', defaultValue: 'lazer',
        options: [
          { value: 'lazer', label: 'Lazer Epilasyon (24-48 Saat Bakım)' },
          { value: 'cilt', label: 'Medikal Cilt Bakımı / Peeling' },
          { value: 'keratin', label: 'Keratin / Saç Boyama Bakımı' }
        ]
      }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Merve Hanım');
      const p = str(v, 'procType', 'lazer');
      const guides: Record<string, string> = {
        lazer: 'İlk 24 saat sıcak su/kese/sauna yapmayınız, 15 gün SPF 50 güneş kremi kullanınız ve tüyleri cımbızla almayınız.',
        cilt: 'İlk 24 saat makyaj yapmayınız, yüzünüzü ılık suyla yıkayıp nemlendirici + SPF 50 koruyucu uygulayınız.',
        keratin: 'İlk 48 saat saçınızı yıkamayınız ve toka/klips izi yapmayınız; devamında sülfatsız şampuan kullanınız.'
      };
      const text = guides[p] ?? guides['lazer'];
      return {
        kpis: [
          { label: 'Bakım Protokolü', value: p.toUpperCase(), tone: 'lime' },
          { label: 'Kritik Süre', value: 'İlk 48 Saat', tone: 'warn' },
          { label: 'Memnuniyet Etkisi', value: 'Şikayeti %70 Azaltır', tone: 'info' }
        ],
        insight: text,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${client}, bugün bizi tercih ettiğiniz için teşekkürler. İşleminizden en yüksek verimi almanız için: ${text} Sorunuz olursa buradayız.`,
        printTitle: `İŞLEM SONRASI BAKIM KARTI — ${client}`,
        printLines: [
          { label: 'Danışan', value: client },
          { label: 'Bakım Talimatları', value: text }
        ]
      };
    }
  },
  {
    id: 'kln-09-retail-upsell',
    sectorId: 'klinik-guzellik',
    order: 9,
    title: 'Ev Devam Ürünü (Şampuan / Serum) Çapraz Satış Hedefçisi',
    shortDesc: 'İşlem sonrası raf ürünü önermenin kira/sabit giderlere sağlayacağı ek kâr potansiyelini simüle eder.',
    category: 'kar-maliyet',
    icon: 'shopping_bag',
    badge: 'Raf Geliri',
    fields: [
      { key: 'dailyClients', label: 'Günlük Ortalama Danışan', type: 'number', defaultValue: 22, min: 1 },
      { key: 'convertPct', label: 'Ürün Alan Danışan Oranı (%)', type: 'number', defaultValue: 25, min: 5, max: 80 },
      { key: 'avgProductProfit', label: 'Ürün Başı Net Kâr (₺)', type: 'number', defaultValue: 340, min: 50 }
    ],
    evaluate: (v) => {
      const clients = Math.max(1, num(v, 'dailyClients', 22));
      const conv = Math.max(5, num(v, 'convertPct', 25)) / 100;
      const profit = Math.max(50, num(v, 'avgProductProfit', 340));
      const monthlyProfit = clients * conv * profit * 26;
      return {
        kpis: [
          { label: 'Günlük Raf Ürünü Satışı', value: `${Math.round(clients * conv)} Adet`, tone: 'info' },
          { label: 'Aylık Ek Net Kâr', value: tl(monthlyProfit), tone: 'lime' },
          { label: 'Yıllık Ek Kazanç', value: tl(monthlyProfit * 12), tone: 'lime' }
        ],
        insight: `Sadece her 4 danışandan 1'ine uzman önerisiyle ev devam ürünü satmak ek kira/personel gideri olmadan ayda ${tl(monthlyProfit)} net kâr getirir!`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'kln-10-appt-qr',
    sectorId: 'klinik-guzellik',
    order: 10,
    title: 'Online Randevu Onay & Konum Paylaşım Kartı',
    shortDesc: 'Randevu tarihi, uzman ve iptal politikasını içeren şık onay mesajı + canlı takip linki oluşturur.',
    category: 'musteri-qr',
    icon: 'location_on',
    badge: 'VIP Karşılama',
    fields: [
      { key: 'client', label: 'Danışan Adı', type: 'text', defaultValue: 'Selin Kaya' },
      { key: 'slot', label: 'Tarih & Saat', type: 'text', defaultValue: 'Yarın 14:30' },
      { key: 'specialist', label: 'Uzman', type: 'text', defaultValue: 'Dt. / Uzm. Deniz' }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Selin Kaya');
      const slot = str(v, 'slot', 'Yarın 14:30');
      const spec = str(v, 'specialist', 'Uzm. Deniz');
      const code = `RND-${Math.floor(1000 + (client.length * 137) % 8999)}`;
      return {
        kpis: [
          { label: 'Randevu Kodu', value: code, tone: 'lime' },
          { label: 'Zaman / Uzman', value: `${slot} · ${spec}`, tone: 'info' },
          { label: 'Durum', value: 'Onay Mesajı Hazır', tone: 'neutral' }
        ],
        insight: `Randevudan 1 gün önce onay mesajı göndermek hem geç kalmaları hem de unutulan randevuları en aza indirir.`,
        insightTone: 'lime',
        trackCode: code,
        whatsappMessage: `Merhaba ${client}, ${slot} tarihinde ${spec} ile randevunuz onaylanmıştır (Kod: ${code}). Canlı randevu kartınız: /track/${code}. Sizi bekliyoruz!`,
        bridge: { label: 'Randevu Takip Kartını Önizle', route: `/track/${code}`, icon: 'qr_code_2' }
      };
    }
  },

  // =========================================================================
  // 8. TEKSTİL, GİYİM & MAĞAZA (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'tek-01-sell-through',
    sectorId: 'tekstil-giyim',
    order: 1,
    title: 'Sezon Satış Hızı (Sell-Through %) & İndirim Zamanlayıcı',
    shortDesc: 'Sezon bitmeden elinizde ölü stok kalmaması için tam hangi haftada % kaç indirim yapmanız gerektiğini söyler.',
    category: 'ai-tahmin',
    icon: 'speed',
    badge: 'Ölü Stok Önleyici',
    fields: [
      { key: 'startStock', label: 'Sezon Başı Alınan Stok (Adet)', type: 'number', defaultValue: 240, min: 10 },
      { key: 'soldQty', label: 'Bugüne Kadar Satılan (Adet)', type: 'number', defaultValue: 105, min: 0 },
      { key: 'weeksLeft', label: 'Sezon Bitimine Kalan Hafta', type: 'number', defaultValue: 6, min: 1 },
      { key: 'weeklyPace', label: 'Mevcut Haftalık Satış Hızı (Adet)', type: 'number', defaultValue: 14, min: 1 }
    ],
    evaluate: (v) => {
      const start = Math.max(10, num(v, 'startStock', 240));
      const sold = Math.min(start, Math.max(0, num(v, 'soldQty', 105)));
      const rem = start - sold;
      const wks = Math.max(1, num(v, 'weeksLeft', 6));
      const pace = Math.max(1, num(v, 'weeklyPace', 14));
      const strPct = (sold / start) * 100;
      const projectedLeftover = Math.max(0, rem - wks * pace);
      const recDisc = projectedLeftover === 0 ? 0 : projectedLeftover > start * 0.25 ? 35 : 20;
      return {
        kpis: [
          { label: 'Satış Hızı (Sell-Through)', value: pct(strPct), tone: strPct >= 65 ? 'lime' : 'warn' },
          { label: 'Sezon Sonu Kalacak Tahmini Stok', value: `${projectedLeftover} Adet`, tone: projectedLeftover > 20 ? 'danger' : 'lime' },
          { label: 'Önerilen İndirim Aksiyonu', value: recDisc === 0 ? 'İndirimsiz Devam ✓' : `%${recDisc} Erken İndirim`, tone: recDisc > 0 ? 'warn' : 'lime' }
        ],
        insight: recDisc > 0
          ? `Bu hızla sezon sonunda ${projectedLeftover} adet elde kalacak! Şimdi %${recDisc} sezon ortası indirimi yapıp nakde dönün.`
          : `Harika hız! Ürün sezon bitmeden tam fiyattan tükenecek, indirim yapmayın.`,
        insightTone: recDisc > 0 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'tek-02-assortment-plan',
    sectorId: 'tekstil-giyim',
    order: 2,
    title: 'Asorti / Seri Koli (1S-2M-2L-1XL) Alım Planlayıcı',
    shortDesc: 'Toptancıdan seri koli alırken beden dağılımını, toplam maliyeti ve hedef etiket fiyatını tek ekranda hesaplar.',
    category: 'otomasyon-belge',
    icon: 'inventory_2',
    badge: 'Seri Planlama',
    fields: [
      { key: 'boxes', label: 'Alınacak Seri Koli Sayısı (6’lı)', type: 'number', defaultValue: 10, min: 1 },
      { key: 'unitCost', label: 'Adet Toptan Alış (₺)', type: 'number', defaultValue: 420, min: 20 },
      { key: 'markup', label: 'Mağaza Çarpanı (Örn: 2.6x)', type: 'number', defaultValue: 2.6, min: 1.2, max: 5, step: 0.1 }
    ],
    evaluate: (v) => {
      const boxes = Math.max(1, num(v, 'boxes', 10));
      const cost = Math.max(20, num(v, 'unitCost', 420));
      const mult = Math.max(1.2, num(v, 'markup', 2.6));
      const totalQty = boxes * 6;
      const totalCost = totalQty * cost;
      const tagPrice = Math.ceil((cost * mult) / 10) * 10 - 1;
      return {
        kpis: [
          { label: 'Beden Dağılımı', value: `${boxes}S · ${boxes * 2}M · ${boxes * 2}L · ${boxes}XL`, tone: 'info' },
          { label: 'Toplam Alım Bütçesi', value: tl(totalCost), tone: 'warn' },
          { label: 'Önerilen Etiket Fiyatı', value: tl(tagPrice), tone: 'lime' },
          { label: 'Tam Satış Brüt Kârı', value: tl(totalQty * (tagPrice - cost)), tone: 'lime' }
        ],
        insight: `${totalQty} adet seri alımında M ve L bedenleri %66 ağırlıkta dağılır; en hızlı dönen bedenler stoksuz kalmaz.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'tek-03-tailor-slip',
    sectorId: 'tekstil-giyim',
    order: 3,
    title: 'Tadilat / Terzi Fişi & Müşteri QR Teslim Takibi',
    shortDesc: 'Paça kısaltma veya daraltma için terziye verilecek fişi basar ve müşteriye QR teslim takip kodu üretir.',
    category: 'musteri-qr',
    icon: 'content_cut',
    badge: 'Terzi Takip',
    fields: [
      { key: 'customer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Emre Yıldız' },
      { key: 'garment', label: 'Ürün & İşlem', type: 'text', defaultValue: 'Lacivert Takım Pantolon — Paça 3cm Kısaltma' },
      { key: 'readyTime', label: 'Teslim Zamanı', type: 'text', defaultValue: 'Yarın 17:00' }
    ],
    evaluate: (v) => {
      const cust = str(v, 'customer', 'Emre Yıldız');
      const garment = str(v, 'garment', 'Pantolon Paça Kısaltma');
      const ready = str(v, 'readyTime', 'Yarın 17:00');
      const code = `TRZ-${Math.floor(1000 + (cust.length * 251) % 8999)}`;
      return {
        kpis: [
          { label: 'Tadilat Takip Kodu', value: code, tone: 'lime' },
          { label: 'Teslim Sözü', value: ready, tone: 'info' },
          { label: 'Karışma Riski', value: 'Sıfır (Barkodlu Fiş)', tone: 'neutral' }
        ],
        insight: `Fişin bir yarısını ürüne iğneleyip diğer yarısını müşteriye verin; hazır olunca tek tıkla WhatsApp gönderin.`,
        insightTone: 'lime',
        trackCode: code,
        whatsappMessage: `Merhaba ${cust}, tadilata bıraktığınız "${garment}" ürününüz ${ready} itibarıyla mağazamızdan teslim almaya hazırdır (Kod: ${code}). Canlı durum: /track/${code}`,
        printTitle: `TERZİ / TADİLAT FİŞİ — ${code}`,
        printLines: [
          { label: 'Takip Kodu', value: code },
          { label: 'Müşteri', value: cust },
          { label: 'Ürün & Tadilat Notu', value: garment },
          { label: 'Teslim Zamanı', value: ready }
        ],
        bridge: { label: 'Müşteri QR Takip Sayfası', route: `/track/${code}`, icon: 'qr_code_2' }
      };
    }
  },
  {
    id: 'tek-04-bogo-margin',
    sectorId: 'tekstil-giyim',
    order: 4,
    title: '"2. Üründe %50" / "3 Al 2 Öde" Gerçek Marj Simülatörü',
    shortDesc: 'Mağaza kampanyalarının gerçek efektif indirim oranını ve KDV sonrası elinize kalan net kârı hesaplar.',
    category: 'kar-maliyet',
    icon: 'local_offer',
    badge: 'Kampanya Testi',
    fields: [
      { key: 'tagPrice', label: 'Ürün Etiket Fiyatı (₺)', type: 'number', defaultValue: 1490, min: 50 },
      { key: 'unitCost', label: 'Ürün Alış Maliyeti (₺)', type: 'number', defaultValue: 560, min: 20 },
      {
        key: 'promo', label: 'Kampanya Kurgusu', type: 'select', defaultValue: '2nd50',
        options: [
          { value: '2nd50', label: '2. Üründe %50 İndirim (Efektif %25)' },
          { value: '3for2', label: '3 Al 2 Öde (Efektif %33.3)' },
          { value: 'flat30', label: 'Tüm Ürünlerde Net %30' }
        ]
      }
    ],
    evaluate: (v) => {
      const tag = Math.max(50, num(v, 'tagPrice', 1490));
      const cost = Math.max(20, num(v, 'unitCost', 560));
      const promo = str(v, 'promo', '2nd50');
      const qty = promo === '3for2' ? 3 : promo === '2nd50' ? 2 : 1;
      const basketRev = promo === '3for2' ? tag * 2 : promo === '2nd50' ? tag * 1.5 : tag * 0.7;
      const effDisc = (1 - basketRev / (tag * qty)) * 100;
      const netProfit = basketRev / 1.1 - cost * qty;
      return {
        kpis: [
          { label: 'Sepet Tahsilatı', value: tl(basketRev), tone: 'lime' },
          { label: 'Gerçek Efektif İndirim', value: pct(effDisc), tone: 'info' },
          { label: 'Sepet Net Brüt Kârı (KDV Hariç)', value: tl(netProfit), tone: netProfit > 0 ? 'lime' : 'danger' }
        ],
        insight: `"2. Üründe %50" kampanyası düz %30 indirimden hem daha kârlı (%25 efektif) hem de fiş başı adedi (UPT) 2'ye katlar!`,
        insightTone: netProfit > 0 ? 'lime' : 'danger'
      };
    }
  },
  {
    id: 'tek-05-broken-sizes',
    sectorId: 'tekstil-giyim',
    order: 5,
    title: 'Kırık Beden (Sadece XS / XXL Kalan) Tasfiye Fırsatı',
    shortDesc: 'Serisi bozulup rafta yer işgal eden kırık bedenlerin bağladığı nakdi hesaplayıp hızlı tasfiye fiyatı önerir.',
    category: 'ai-tahmin',
    icon: 'sell',
    badge: 'Nakit Açıcı',
    fields: [
      { key: 'brokenQty', label: 'Kırık Beden Toplam Adet', type: 'number', defaultValue: 85, min: 1 },
      { key: 'avgCost', label: 'Ortalama Birim Maliyet (₺)', type: 'number', defaultValue: 390, min: 20 },
      { key: 'clearPrice', label: 'Önerilen Fırsat Sepeti Fiyatı (₺)', type: 'number', defaultValue: 499, min: 20 }
    ],
    evaluate: (v) => {
      const qty = Math.max(1, num(v, 'brokenQty', 85));
      const cost = Math.max(20, num(v, 'avgCost', 390));
      const clear = Math.max(20, num(v, 'clearPrice', 499));
      const cashUnlocked = qty * clear;
      const netGain = qty * (clear - cost);
      return {
        kpis: [
          { label: 'Nakde Dönecek Tutar', value: tl(cashUnlocked), tone: 'lime' },
          { label: 'Maliyet Üstü Net Fark', value: tl(netGain), tone: netGain >= 0 ? 'info' : 'warn' },
          { label: 'Açılacak Askı Alanı', value: `${qty} Askı`, tone: 'neutral' }
        ],
        insight: `Kırık bedenleri "Tek Fiyat Fırsat Askısı (${tl(clear)})" ile 10 günde eritip ${tl(cashUnlocked)} nakdi yeni sezon hızlı dönen ürünlere aktarın.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'tek-06-hang-tag',
    sectorId: 'tekstil-giyim',
    order: 6,
    title: 'Toplu Barkod & Eski/Yeni Fiyat Askı Etiketi Yazdırıcı',
    shortDesc: 'Sezon indiriminde eski üstü çizili fiyat + yeni fiyat + beden içeren askı etiketini anında basar.',
    category: 'otomasyon-belge',
    icon: 'qr_code_2',
    badge: 'Mağaza Etiketi',
    fields: [
      { key: 'model', label: 'Model Adı', type: 'text', defaultValue: 'Oversize Keten Gömlek — Bej' },
      { key: 'size', label: 'Beden', type: 'text', defaultValue: 'M / 38' },
      { key: 'oldPrice', label: 'Eski Fiyat (₺)', type: 'number', defaultValue: 1690, min: 50 },
      { key: 'newPrice', label: 'İndirimli Yeni Fiyat (₺)', type: 'number', defaultValue: 1190, min: 50 }
    ],
    evaluate: (v) => {
      const model = str(v, 'model', 'Keten Gömlek');
      const size = str(v, 'size', 'M');
      const oldP = Math.max(50, num(v, 'oldPrice', 1690));
      const newP = Math.max(50, num(v, 'newPrice', 1190));
      const disc = Math.max(0, ((oldP - newP) / oldP) * 100);
      return {
        kpis: [
          { label: 'İndirim Oranı', value: pct(disc), tone: 'lime' },
          { label: 'Yeni Etiket Fiyatı', value: tl(newP), tone: 'lime' },
          { label: 'Etiket Beden', value: size, tone: 'info' }
        ],
        insight: `Askı etiketi yazdırmaya hazır (eski fiyat ${tl(oldP)} → yeni fiyat ${tl(newP)}, %${Math.round(disc)} indirim).`,
        insightTone: 'lime',
        printTitle: `ASKI / BARKOD ETİKETİ — ${model}`,
        printLines: [
          { label: 'Ürün', value: model },
          { label: 'Beden', value: size },
          { label: 'Önceki Fiyat', value: tl(oldP) },
          { label: 'İNDİRİMLİ FİYAT', value: `${tl(newP)} (-%${Math.round(disc)})` },
          { label: 'Barkod', value: '8691204008821' }
        ]
      };
    }
  },
  {
    id: 'tek-07-staff-upt',
    sectorId: 'tekstil-giyim',
    order: 7,
    title: 'Satış Danışmanı UPT (Fiş Başı Ürün) & Prim Analizi',
    shortDesc: 'Mağaza personelinin kombin satış başarısını (UPT) ölçüp hedef üstü satış primini hesaplar.',
    category: 'kar-maliyet',
    icon: 'groups',
    badge: 'Kombin Performansı',
    fields: [
      { key: 'staff', label: 'Satış Danışmanı', type: 'text', defaultValue: 'Damla K.' },
      { key: 'receipts', label: 'Aylık Fiş Sayısı', type: 'number', defaultValue: 185, min: 1 },
      { key: 'itemsSold', label: 'Toplam Satılan Ürün Adedi', type: 'number', defaultValue: 425, min: 1 },
      { key: 'revenue', label: 'Aylık Ciro (₺)', type: 'number', defaultValue: 380000, min: 1000 }
    ],
    evaluate: (v) => {
      const staff = str(v, 'staff', 'Damla K.');
      const r = Math.max(1, num(v, 'receipts', 185));
      const items = Math.max(1, num(v, 'itemsSold', 425));
      const rev = Math.max(1000, num(v, 'revenue', 380000));
      const upt = items / r;
      const bonusRate = upt >= 2.2 ? 0.03 : upt >= 1.6 ? 0.02 : 0.01;
      const bonus = rev * bonusRate;
      return {
        kpis: [
          { label: 'UPT (Fiş Başı Adet)', value: `${upt.toFixed(2)} Adet`, tone: upt >= 2.0 ? 'lime' : 'warn' },
          { label: 'Ortalama Sepet', value: tl(rev / r), tone: 'info' },
          { label: `Kazanılan Prim (${pct(bonusRate * 100)})`, value: tl(bonus), tone: 'lime' }
        ],
        insight: `${staff} fiş başına ${upt.toFixed(2)} ürün satarak kombin satışında ${upt >= 2 ? 'yüksek performans (%3 prim kademesi)' : 'gelişim alanı'} gösterdi.`,
        insightTone: upt >= 2 ? 'lime' : 'info'
      };
    }
  },
  {
    id: 'tek-08-voucher-save',
    sectorId: 'tekstil-giyim',
    order: 8,
    title: 'İade Yerine Hediye Çeki / Değişim Ciro Koruyucu',
    shortDesc: 'Nakit iade yerine değişim kartı verildiğinde kasada kalan parayı ve ortalama +30% ek harcamayı gösterir.',
    category: 'kar-maliyet',
    icon: 'autorenew',
    badge: 'Ciro Kurtarıcı',
    fields: [
      { key: 'monthlyReturns', label: 'Aylık İade / Değişim Talebi (₺)', type: 'number', defaultValue: 64000, min: 1000 },
      { key: 'voucherPct', label: 'Değişim Çekine Dönen Oran (%)', type: 'number', defaultValue: 65, min: 10, max: 100 }
    ],
    evaluate: (v) => {
      const ret = Math.max(1000, num(v, 'monthlyReturns', 64000));
      const pctConv = Math.min(100, Math.max(10, num(v, 'voucherPct', 65))) / 100;
      const retained = ret * pctConv;
      const upsell = retained * 0.28;
      return {
        kpis: [
          { label: 'Kasada Korunan Ciro', value: tl(retained), tone: 'lime' },
          { label: 'Değişimde Ek Satış (+%28)', value: tl(upsell), tone: 'info' },
          { label: 'Toplam Aylık Katkı', value: tl(retained + upsell), tone: 'lime' }
        ],
        insight: `Değişim çeki kullanan müşteriler mağazaya döndüğünde ortalama %28 daha yüksek tutarlı ürün alır; ayda ${tl(retained + upsell)} kasada kalır.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'tek-09-vip-size-wa',
    sectorId: 'tekstil-giyim',
    order: 9,
    title: 'VIP Müşteri Kişisel Beden Yeni Sezon WhatsApp Daveti',
    shortDesc: 'Müşterinin tam bedenine göre yeni gelen ürünleri sıcak bir butik diliyle WhatsApp’tan duyurur.',
    category: 'musteri-qr',
    icon: 'campaign',
    badge: 'Butik Satış',
    fields: [
      { key: 'client', label: 'VIP Müşteri', type: 'text', defaultValue: 'Aylin Hanım' },
      { key: 'size', label: 'Müşterinin Bedeni', type: 'text', defaultValue: '38 / M' },
      { key: 'collection', label: 'Yeni Gelen Parça', type: 'text', defaultValue: 'Kaşmir Karışımlı Trençkot (3 Renk)' }
    ],
    evaluate: (v) => {
      const client = str(v, 'client', 'Aylin Hanım');
      const size = str(v, 'size', '38 / M');
      const col = str(v, 'collection', 'Yeni Sezon Trençkot');
      return {
        kpis: [
          { label: 'Hedef Beden', value: size, tone: 'lime' },
          { label: 'Dönüşüm Oranı', value: '%38 Mağaza Ziyareti', tone: 'info' },
          { label: 'Durum', value: 'Mesaj Hazır', tone: 'neutral' }
        ],
        insight: `Kişisel beden hatırlayarak atılan WhatsApp davetleri genel reklam mesajlarından 6 kat daha fazla satış getirir.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${client}, mağazamıza yeni ulaşan "${col}" koleksiyonunda tam sizin bedeniniz (${size}) şu an stokta! İstediğiniz rengi size özel 24 saat ayıralım mı?`
      };
    }
  },
  {
    id: 'tek-10-garment-cost',
    sectorId: 'tekstil-giyim',
    order: 10,
    title: 'Kumaş Metrajı & Fason Dikim Birim Maliyet Hesaplayıcı',
    shortDesc: 'Kendi etiketini ürettiren butikler için kumaş + kesim/dikim + ütü-paket + aksesuar birim maliyetini hesaplar.',
    category: 'kar-maliyet',
    icon: 'straighten',
    badge: 'Private Label',
    fields: [
      { key: 'fabricPerUnitM', label: 'Adet Başı Kumaş Sarfiyatı (m)', type: 'number', defaultValue: 1.65, min: 0.3, step: 0.05 },
      { key: 'fabricPrice', label: 'Kumaş Metre Fiyatı (₺/m)', type: 'number', defaultValue: 185, min: 20 },
      { key: 'sewing', label: 'Fason Kesim + Dikim + Ütü/Paket (₺)', type: 'number', defaultValue: 210, min: 20 },
      { key: 'accessories', label: 'Düğme / Fermuar / Etiket (₺)', type: 'number', defaultValue: 45, min: 0 }
    ],
    evaluate: (v) => {
      const m = Math.max(0.2, num(v, 'fabricPerUnitM', 1.65));
      const fPrice = Math.max(10, num(v, 'fabricPrice', 185));
      const sew = Math.max(10, num(v, 'sewing', 210));
      const acc = Math.max(0, num(v, 'accessories', 45));
      const unitCost = m * fPrice * 1.05 + sew + acc;
      const recRetail = Math.ceil((unitCost * 2.7) / 10) * 10 - 1;
      return {
        kpis: [
          { label: 'Kumaş (%5 Fire Dahil)', value: tl(m * fPrice * 1.05), tone: 'info' },
          { label: 'Bitmiş Ürün Maliyeti', value: tl(unitCost), tone: 'warn' },
          { label: 'Önerilen Mağaza Fiyatı (2.7x)', value: tl(recRetail), tone: 'lime' }
        ],
        insight: `Adet başı ${tl(unitCost)} maliyetle kendi koleksiyonunuzu üretip ${tl(recRetail)} etiketten %63 brüt marj yakalayabilirsiniz.`,
        insightTone: 'lime'
      };
    }
  },

  // =========================================================================
  // 9. TEKNİK SERVİS & ELEKTRONİK (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'srv-01-qr-portal',
    sectorId: 'teknik-servis',
    order: 1,
    title: 'Canlı Müşteri QR Servis Takip Portalı (/track/:code)',
    shortDesc: 'Müşterinin günde 5 kez "cihazım ne oldu?" diye aramasını bitiren canlı QR takip kartı ve WhatsApp linki üretir.',
    category: 'musteri-qr',
    icon: 'qr_code_2',
    badge: 'Telefon Trafiği -%70',
    fields: [
      { key: 'trackCode', label: 'Servis Takip Kodu', type: 'text', defaultValue: 'SRV-8821' },
      { key: 'device', label: 'Cihaz Modeli', type: 'text', defaultValue: 'iPhone 15 Pro — Ekran & Pil Değişimi' },
      { key: 'customer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Mert Demir' }
    ],
    evaluate: (v) => {
      const code = str(v, 'trackCode', 'SRV-8821').toUpperCase();
      const dev = str(v, 'device', 'iPhone 15 Pro');
      const cust = str(v, 'customer', 'Mert Demir');
      return {
        kpis: [
          { label: 'Canlı Takip Kodu', value: code, tone: 'lime' },
          { label: 'Cihaz', value: dev.split('—')[0].trim(), tone: 'info' },
          { label: 'Portal Durumu', value: 'Aktif · 7/24 Açık', tone: 'lime' }
        ],
        insight: `Müşteri /track/${code} sayfasından cihazının tüm aşamalarını (Kabul → Arıza Tespit → Parça → Test → Teslime Hazır) canlı izleyebilir.`,
        insightTone: 'lime',
        trackCode: code,
        whatsappMessage: `Merhaba ${cust}, "${dev}" cihazınız servisimize kaydedildi (Kod: ${code}). Onarım aşamalarını anlık takip etmek için: /track/${code}`,
        bridge: { label: 'Müşteri Takip Ekranını Aç', route: `/track/${code}`, icon: 'qr_code_2' }
      };
    }
  },
  {
    id: 'srv-02-repair-vs-replace',
    sectorId: 'teknik-servis',
    order: 2,
    title: 'Onarım vs. Yeni Cihaz Karar & Teklif Asistanı',
    shortDesc: 'Tamir bedelini cihazın 2. el piyasa değeriyle kıyaslayıp müşteriye şeffaf ve güven veren tavsiye üretir.',
    category: 'ai-tahmin',
    icon: 'compare_arrows',
    badge: 'Müşteri Güveni',
    fields: [
      { key: 'deviceValue', label: 'Cihazın 2. El Piyasa Değeri (₺)', type: 'number', defaultValue: 26000, min: 500 },
      { key: 'repairQuote', label: 'Tamir Teklif Tutarı (₺)', type: 'number', defaultValue: 8400, min: 100 }
    ],
    evaluate: (v) => {
      const val = Math.max(500, num(v, 'deviceValue', 26000));
      const rep = Math.max(100, num(v, 'repairQuote', 8400));
      const ratio = (rep / val) * 100;
      const verdict = ratio <= 45 ? 'KESİNLİKLE ONARIM MANTIKLI' : ratio <= 65 ? 'SINIRDA — MÜŞTERİ TERCİHİ' : 'YENİ / 2. EL CİHAZ ÖNER';
      return {
        kpis: [
          { label: 'Onarım / Değer Oranı', value: pct(ratio), tone: ratio <= 45 ? 'lime' : ratio <= 65 ? 'warn' : 'danger' },
          { label: 'Tasarruf Edilen Tutar', value: tl(Math.max(0, val - rep)), tone: 'info' },
          { label: 'Şeffaf Tavsiye', value: verdict.split(' ')[0], tone: ratio <= 45 ? 'lime' : 'warn' }
        ],
        insight: `${verdict}. Onarım cihaz değerinin ${pct(ratio)}'i düzeyinde; müşteriye bu karşılaştırmayı sunmak teklif onay oranını %40 artırır.`,
        insightTone: ratio <= 45 ? 'lime' : 'warn'
      };
    }
  },
  {
    id: 'srv-03-mttr-rework',
    sectorId: 'teknik-servis',
    order: 3,
    title: 'Teknisyen MTTR (Onarım Hızı) & Tekrar Arıza Radarı',
    shortDesc: 'Teknisyenin aylık hızını ve garanti içi geri dönen (rework) cihaz oranını ölçüp kalite bazlı prim çıkarır.',
    category: 'ai-tahmin',
    icon: 'timer',
    badge: 'Kalite KPI',
    fields: [
      { key: 'tech', label: 'Teknisyen', type: 'text', defaultValue: 'Okan Usta (Anakart)' },
      { key: 'repaired', label: 'Aylık Tamamlanan Cihaz', type: 'number', defaultValue: 64, min: 1 },
      { key: 'rework', label: 'Garanti İçi Geri Dönen (Rework)', type: 'number', defaultValue: 2, min: 0 },
      { key: 'avgDays', label: 'Ortalama Onarım Süresi (Gün)', type: 'number', defaultValue: 2.4, min: 0.2, step: 0.2 }
    ],
    evaluate: (v) => {
      const tech = str(v, 'tech', 'Okan Usta');
      const rep = Math.max(1, num(v, 'repaired', 64));
      const rw = Math.max(0, num(v, 'rework', 2));
      const days = Math.max(0.2, num(v, 'avgDays', 2.4));
      const reworkPct = (rw / rep) * 100;
      const score = Math.max(0, Math.min(100, Math.round(100 - reworkPct * 4 - Math.max(0, days - 2) * 8)));
      return {
        kpis: [
          { label: 'Teknisyen Kalite Skoru', value: `${score} / 100`, tone: score >= 80 ? 'lime' : 'warn' },
          { label: 'Tekrar Arıza (Rework)', value: pct(reworkPct), tone: reworkPct <= 5 ? 'lime' : 'danger' },
          { label: 'Ortalama Onarım (MTTR)', value: `${days} Gün`, tone: days <= 3 ? 'info' : 'warn' }
        ],
        insight: `${tech} %${(100 - reworkPct).toFixed(1)} ilk seferde doğru onarım başarısıyla ${score >= 80 ? 'üst kalite primi' : 'kalite kontrol desteği'} bandında.`,
        insightTone: score >= 80 ? 'lime' : 'warn'
      };
    }
  },
  {
    id: 'srv-04-usd-part-quote',
    sectorId: 'teknik-servis',
    order: 4,
    title: 'Döviz Endeksli Yedek Parça + İşçilik Servis Fiyatlayıcı',
    shortDesc: 'Dolar bazlı ekran/anakart/IC parçasını güncel kura çevirip garanti risk payı + işçilikle güvenli teklif çıkarır.',
    category: 'kar-maliyet',
    icon: 'currency_exchange',
    badge: 'Kur Kalkanı',
    fields: [
      { key: 'partUsd', label: 'Parça Alış Maliyeti ($)', type: 'number', defaultValue: 85, min: 1 },
      { key: 'usdRate', label: 'Güncel Dolar Kuru (₺/$)', type: 'number', defaultValue: 39.2, min: 1, step: 0.1 },
      { key: 'labor', label: 'Teknisyen İşçilik (₺)', type: 'number', defaultValue: 1800, min: 100 },
      { key: 'riskPct', label: 'Garanti / Kırılma Risk Payı (%)', type: 'number', defaultValue: 10, min: 0, max: 30 }
    ],
    evaluate: (v) => {
      const partTl = Math.max(1, num(v, 'partUsd', 85)) * Math.max(1, num(v, 'usdRate', 39.2));
      const labor = Math.max(100, num(v, 'labor', 1800));
      const risk = Math.max(0, num(v, 'riskPct', 10));
      const costWithRisk = partTl * (1 + risk / 100);
      const customerQuote = Math.ceil(((costWithRisk * 1.25 + labor) * 1.2) / 50) * 50;
      const netProfit = customerQuote / 1.2 - costWithRisk;
      return {
        kpis: [
          { label: 'Parça + Risk Maliyeti', value: tl(costWithRisk), tone: 'warn' },
          { label: 'Müşteri Teklifi (KDV Dahil)', value: tl(customerQuote), tone: 'lime' },
          { label: 'Net Servis Kârı', value: tl(netProfit), tone: 'info' }
        ],
        insight: `OLED ekran/BGA işleminde %${risk} kırılma/garanti payı ayırmak tek bir talihsiz arızanın tüm haftalık kârı silmesini önler.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'srv-05-intake-damage',
    sectorId: 'teknik-servis',
    order: 5,
    title: 'Veri Yedekleme & Fiziksel Hasar Kabul Tutanağı',
    shortDesc: 'Cihaz kabulünde IMEI, şifre, veri kaybı sorumluluk reddi ve mevcut çizikleri imzalı A4 formda belgeler.',
    category: 'otomasyon-belge',
    icon: 'fact_check',
    badge: 'Sıfır İhtilaf',
    fields: [
      { key: 'customer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Caner Öz' },
      { key: 'imei', label: 'Cihaz & IMEI / Seri No', type: 'text', defaultValue: 'MacBook Pro M3 · SN:C02X9481' },
      { key: 'cosmetic', label: 'Mevcut Fiziksel Durum', type: 'text', defaultValue: 'Alt kasada çizik var, sıvı teması şüphesi, adaptör yok' }
    ],
    evaluate: (v) => {
      const cust = str(v, 'customer', 'Caner Öz');
      const imei = str(v, 'imei', 'MacBook Pro M3');
      const cosm = str(v, 'cosmetic', 'Temiz');
      return {
        kpis: [
          { label: 'Kabul Cihazı', value: imei.split('·')[0].trim(), tone: 'lime' },
          { label: 'Veri Yedek Maddesi', value: 'Müşteri Sorumluluğunda ✓', tone: 'warn' },
          { label: 'Form', value: 'A4 İmzaya Hazır', tone: 'info' }
        ],
        insight: `Sıvı temaslı veya anakart arızalı cihazlarda "veri kaybı ve anakartın tamamen kapanma riski" maddesini mutlaka imzalatın.`,
        insightTone: 'lime',
        printTitle: `TEKNİK SERVİS KABUL & VERİ SORUMLULUK FORMU`,
        printLines: [
          { label: 'Müşteri', value: cust },
          { label: 'Cihaz & Seri/IMEI', value: imei },
          { label: 'Fiziksel Durum / Aksesuar', value: cosm },
          { label: 'Veri Yedek Beyanı', value: 'Cihaz içi verilerin yedeğinden müşteri sorumludur.' },
          { label: 'Teslim Eden İmza', value: '________________________' }
        ]
      };
    }
  },
  {
    id: 'srv-06-abandoned-90d',
    sectorId: 'teknik-servis',
    order: 6,
    title: '90 Gün Teslim Alınmayan Cihaz Yasal Hatırlatma',
    shortDesc: 'Onarımı bitip aylarca rafta unutulan cihazlar için kibar ama hukuken kayıtlı teslim alma bildirimi üretir.',
    category: 'musteri-qr',
    icon: 'gavel',
    badge: 'Raf Temizliği',
    fields: [
      { key: 'customer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Hakan Bey' },
      { key: 'device', label: 'Cihaz & Servis No', type: 'text', defaultValue: 'Lenovo ThinkPad · SRV-7402' },
      { key: 'waitingDays', label: 'Hazır Olduğundan Beri Geçen Gün', type: 'number', defaultValue: 68, min: 15 },
      { key: 'balance', label: 'Kalan Servis Ücreti (₺)', type: 'number', defaultValue: 3200, min: 0 }
    ],
    evaluate: (v) => {
      const cust = str(v, 'customer', 'Hakan Bey');
      const dev = str(v, 'device', 'Lenovo ThinkPad');
      const days = Math.max(15, num(v, 'waitingDays', 68));
      const bal = Math.max(0, num(v, 'balance', 3200));
      const leftTo90 = Math.max(0, 90 - days);
      return {
        kpis: [
          { label: 'Rafta Bekleme', value: `${days} Gün`, tone: days >= 60 ? 'danger' : 'warn' },
          { label: '90 Gün Sınırına Kalan', value: `${leftTo90} Gün`, tone: leftTo90 <= 15 ? 'danger' : 'info' },
          { label: 'Bekleyen Tahsilat', value: tl(bal), tone: 'lime' }
        ],
        insight: `Yazılı WhatsApp/SMS hatırlatmalarının tarihini saklamak 90 gün sonunda doğabilecek uyuşmazlıklarda en güçlü delildir.`,
        insightTone: 'warn',
        whatsappMessage: `Sayın ${cust}, servisimizde işlemleri tamamlanan "${dev}" cihazınız ${days} gündür teslimatınızı beklemektedir (Kalan tutar: ${tl(bal)}). Servis şartlarımız gereği 90 günü aşan cihazlar için saklama sorumluluğumuz sona ereceğinden en kısa sürede teslim almanızı rica ederiz.`
      };
    }
  },
  {
    id: 'srv-07-refurb-margin',
    sectorId: 'teknik-servis',
    order: 7,
    title: '2. El / Yenilenmiş Cihaz Alım-Satım Kâr Hesaplayıcı',
    shortDesc: 'Alınan 2. el telefon/laptopun pil-ekran yenileme ve 6 ay garanti risk payıyla güvenli satış fiyatını hesaplar.',
    category: 'kar-maliyet',
    icon: 'devices',
    badge: '2. El Kârlılık',
    fields: [
      { key: 'buyPrice', label: '2. El Alış Fiyatı (₺)', type: 'number', defaultValue: 18500, min: 500 },
      { key: 'refurbCost', label: 'Pil / Ekran / Kasa Yenileme (₺)', type: 'number', defaultValue: 3200, min: 0 },
      { key: 'warrantyReserve', label: '6 Ay Garanti Risk Karşılığı (₺)', type: 'number', defaultValue: 1200, min: 0 },
      { key: 'targetProfit', label: 'Hedef Net Kâr (₺)', type: 'number', defaultValue: 4500, min: 500 }
    ],
    evaluate: (v) => {
      const totalCost = Math.max(500, num(v, 'buyPrice', 18500)) + Math.max(0, num(v, 'refurbCost', 3200)) + Math.max(0, num(v, 'warrantyReserve', 1200));
      const profit = Math.max(500, num(v, 'targetProfit', 4500));
      const sale = totalCost + profit;
      return {
        kpis: [
          { label: 'Toplam Yenileme Maliyeti', value: tl(totalCost), tone: 'warn' },
          { label: 'Önerilen Satış Fiyatı', value: tl(sale), tone: 'lime' },
          { label: 'Net Kâr Marjı', value: pct((profit / sale) * 100), tone: 'info' }
        ],
        insight: `IMEI sorgusu ve yazılı alım-satım gider pusulası ile ${tl(sale)} fiyatından güvenle satışa çıkarabilirsiniz.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'srv-08-b2b-sla',
    sectorId: 'teknik-servis',
    order: 8,
    title: 'Kurumsal Bakım Sözleşmesi (SLA) Teklifçisi',
    shortDesc: 'Ofislerdeki bilgisayar, yazıcı ve ağ cihazları için aylık sabit gelirli kurumsal bakım sözleşmesi hazırlar.',
    category: 'kar-maliyet',
    icon: 'verified_user',
    badge: 'Düzenli B2B Gelir',
    fields: [
      { key: 'company', label: 'Kurumsal Firma', type: 'text', defaultValue: 'Poyraz Mimarlık Ofisi' },
      { key: 'devices', label: 'Bakım Kapsamındaki Cihaz Sayısı', type: 'number', defaultValue: 18, min: 3 },
      { key: 'perDevice', label: 'Cihaz Başı Aylık Bedel (₺)', type: 'number', defaultValue: 550, min: 150 }
    ],
    evaluate: (v) => {
      const comp = str(v, 'company', 'Poyraz Mimarlık');
      const count = Math.max(3, num(v, 'devices', 18));
      const unit = Math.max(150, num(v, 'perDevice', 550));
      const monthly = count * unit;
      return {
        kpis: [
          { label: 'Aylık Sabit Sözleşme', value: tl(monthly), tone: 'lime' },
          { label: 'Yıllık Toplam Ciro', value: tl(monthly * 12), tone: 'info' },
          { label: 'SLA Müdahale Sözü', value: '4 Saat Uzak / 24 Saat Yerinde', tone: 'neutral' }
        ],
        insight: `Sadece 5 kurumsal bakım sözleşmesi atölyenin kira ve temel sabit giderlerini arıza beklemeden garantiye alır!`,
        insightTone: 'lime',
        printTitle: `KURUMSAL BAKIM & SLA TEKLİFİ — ${comp}`,
        printLines: [
          { label: 'Firma', value: comp },
          { label: 'Cihaz Adedi', value: `${count} Adet PC / Yazıcı / Ağ` },
          { label: 'Aylık Bakım Bedeli', value: `${tl(monthly)} + KDV` },
          { label: 'Yıllık Toplam', value: `${tl(monthly * 12)} + KDV` }
        ]
      };
    }
  },
  {
    id: 'srv-09-device-sticker',
    sectorId: 'teknik-servis',
    order: 9,
    title: 'Cihaz Üstü Mini İş Emri Yapıştırma Etiketi',
    shortDesc: 'Atölye masasında cihazların ve adaptörlerin karışmaması için mini barkodlu yapıştırma etiketi yazdırır.',
    category: 'otomasyon-belge',
    icon: 'label',
    badge: 'Sıfır Karışıklık',
    fields: [
      { key: 'code', label: 'İş Emri Kodu', type: 'text', defaultValue: 'SRV-8821' },
      { key: 'owner', label: 'Müşteri Soyadı / Tel Son 4', type: 'text', defaultValue: 'DEMİR · 4821' },
      { key: 'fault', label: 'Kısa Arıza Notu', type: 'text', defaultValue: 'Görüntü yok + Pil şişmiş' }
    ],
    evaluate: (v) => {
      const code = str(v, 'code', 'SRV-8821');
      const owner = str(v, 'owner', 'DEMİR · 4821');
      const fault = str(v, 'fault', 'Görüntü yok');
      return {
        kpis: [
          { label: 'Etiket Kodu', value: code, tone: 'lime' },
          { label: 'Müşteri', value: owner, tone: 'info' },
          { label: 'Boyut', value: '50×30mm Termal', tone: 'neutral' }
        ],
        insight: `Hem cihaza hem şarj adaptörüne aynı etiketten 2 kopya basıp yapıştırmak parça kaybını tamamen bitirir.`,
        insightTone: 'lime',
        printTitle: `CİHAZ ETİKETİ — ${code}`,
        printLines: [
          { label: 'KOD', value: code },
          { label: 'MÜŞTERİ', value: owner },
          { label: 'ARIZA', value: fault },
          { label: 'KABUL TARİHİ', value: new Date().toLocaleDateString('tr-TR') }
        ]
      };
    }
  },
  {
    id: 'srv-10-spare-reorder',
    sectorId: 'teknik-servis',
    order: 10,
    title: 'Yedek Parça Kritik Stok & Tedarik Noktası Uyarıcısı',
    shortDesc: 'Hızlı giden ekran/batarya/şarj soketi için tedarikçi kargo gününe göre tam sipariş zamanını hesaplar.',
    category: 'ai-tahmin',
    icon: 'warning_amber',
    badge: 'Parça Bekleme Sıfır',
    fields: [
      { key: 'partName', label: 'Yedek Parça', type: 'text', defaultValue: 'iPhone 13/14 OLED Ekran + Pil' },
      { key: 'weeklyUse', label: 'Haftalık Kullanım (Adet)', type: 'number', defaultValue: 9, min: 1 },
      { key: 'leadDays', label: 'Tedarikçi Teslim Süresi (Gün)', type: 'number', defaultValue: 4, min: 1 },
      { key: 'currentStock', label: 'Mevcut Stok (Adet)', type: 'number', defaultValue: 5, min: 0 }
    ],
    evaluate: (v) => {
      const part = str(v, 'partName', 'OLED Ekran');
      const wk = Math.max(1, num(v, 'weeklyUse', 9));
      const lead = Math.max(1, num(v, 'leadDays', 4));
      const stock = Math.max(0, num(v, 'currentStock', 5));
      const daily = wk / 7;
      const reorderPt = Math.ceil(daily * lead * 1.5);
      const orderQty = Math.max(0, Math.ceil(wk * 2 - stock));
      const urgent = stock <= reorderPt;
      return {
        kpis: [
          { label: 'Kritik Sipariş Noktası', value: `${reorderPt} Adet`, tone: 'info' },
          { label: 'Mevcut Stok Durumu', value: urgent ? `ACİL SİPARİŞ (${stock})` : `Yeterli (${stock})`, tone: urgent ? 'danger' : 'lime' },
          { label: 'Önerilen Sipariş Adedi', value: `${orderQty} Adet`, tone: 'lime' }
        ],
        insight: urgent
          ? `${part} stoğu (${stock}) kritik eşiğin (${reorderPt}) altında! Hemen ${orderQty} adet sipariş verin; müşteriyi parça bekletmeyin.`
          : `Stok güvenli seviyede (~${Math.round(stock / daily)} günlük stok var).`,
        insightTone: urgent ? 'danger' : 'lime',
        bridge: { label: '3D Depoda Parçayı Bul', route: '/warehouses', queryParams: { find: 'Ekran' }, icon: 'view_in_ar' }
      };
    }
  },

  // =========================================================================
  // 10. TOPTAN DAĞITIM & PLASİYER (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'top-01-dealer-rebate',
    sectorId: 'toptan-dagitim',
    order: 1,
    title: 'Bayi Kademeli Ciro Primi & Yıl Sonu İskonto Motoru',
    shortDesc: 'Bayinin ulaştığı ciro kademesine göre hak ettiği iskonto faturası tutarını ve sonraki kademeye kalanını hesaplar.',
    category: 'kar-maliyet',
    icon: 'emoji_events',
    badge: 'Bayi Motivasyonu',
    fields: [
      { key: 'dealer', label: 'Bayi Adı', type: 'text', defaultValue: 'Özkan Süpermarket Zinciri' },
      { key: 'ytdRev', label: 'Dönem İçi Gerçekleşen Ciro (₺)', type: 'number', defaultValue: 1650000, min: 10000 },
      { key: 'nextTier', label: 'Bir Üst Kademe Hedefi (₺)', type: 'number', defaultValue: 2000000, min: 50000 }
    ],
    evaluate: (v) => {
      const dealer = str(v, 'dealer', 'Özkan Market');
      const rev = Math.max(10000, num(v, 'ytdRev', 1650000));
      const next = Math.max(rev + 1000, num(v, 'nextTier', 2000000));
      const rate = rev >= 2000000 ? 6 : rev >= 1000000 ? 4 : 2;
      const rebate = (rev * rate) / 100;
      const gap = Math.max(0, next - rev);
      return {
        kpis: [
          { label: 'Aktif Prim Kademesi', value: `%${rate}`, tone: 'info' },
          { label: 'Hak Edilen Ciro Primi', value: tl(rebate), tone: 'lime' },
          { label: 'Üst Kademeye (%6) Kalan', value: tl(gap), tone: 'warn' }
        ],
        insight: `${dealer} sadece ${tl(gap)} daha alım yaparsa %6 kademesine çıkacak! Plasiyere bu mesajı vererek dönem sonu ek sipariş kapatın.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${dealer}, mevcut cironuzla ${tl(rebate)} (%${rate}) ciro primi kazandınız! Dönem bitmeden ${tl(gap)} ek siparişle %6 üst kademe primine geçebilirsiniz.`
      };
    }
  },
  {
    id: 'top-02-route-cost',
    sectorId: 'toptan-dagitim',
    order: 2,
    title: 'Araç Rota Yakıt & Durak Başı Teslimat Maliyeti',
    shortDesc: 'Günlük kilometre, mazot ve şoför giderinden tek bir bayiye uğramanın maliyetini ve minimum sipariş limitini çıkarır.',
    category: 'kar-maliyet',
    icon: 'local_gas_station',
    badge: 'Rota Kârlılığı',
    fields: [
      { key: 'dailyKm', label: 'Günlük Rut Mesafesi (km)', type: 'number', defaultValue: 195, min: 10 },
      { key: 'fuelPer100', label: 'Araç Tüketimi (L/100km)', type: 'number', defaultValue: 13.5, min: 5, step: 0.5 },
      { key: 'dieselPrice', label: 'Motorin Litre Fiyatı (₺)', type: 'number', defaultValue: 48.5, min: 20, step: 0.5 },
      { key: 'stops', label: 'Günlük Uğranan Bayi Sayısı', type: 'number', defaultValue: 16, min: 1 }
    ],
    evaluate: (v) => {
      const km = Math.max(10, num(v, 'dailyKm', 195));
      const cons = Math.max(5, num(v, 'fuelPer100', 13.5));
      const diesel = Math.max(20, num(v, 'dieselPrice', 48.5));
      const stops = Math.max(1, num(v, 'stops', 16));
      const fuelCost = (km / 100) * cons * diesel;
      const driverDay = 2600;
      const totalDay = fuelCost + driverDay;
      const perStop = totalDay / stops;
      const minOrder = Math.ceil((perStop / 0.08) / 100) * 100;
      return {
        kpis: [
          { label: 'Günlük Yakıt + Şoför Gideri', value: tl(totalDay), tone: 'warn' },
          { label: 'Durak Başı Lojistik Maliyeti', value: tl(perStop), tone: 'danger' },
          { label: 'Zarar Etmeyen Min. Bayi Siparişi', value: tl(minOrder), tone: 'lime' }
        ],
        insight: `Her bayi teslimatı size ${tl(perStop)} mâl oluyor! ${tl(minOrder)} altındaki küçük siparişleri haftada 2 yerine 1 sevkiyatla birleştirin.`,
        insightTone: 'warn'
      };
    }
  },
  {
    id: 'top-03-rep-collection-bonus',
    sectorId: 'toptan-dagitim',
    order: 3,
    title: 'Plasiyer Satış + Tahsilat Bazlı Adil Prim Motoru',
    shortDesc: 'Sadece fatura kesmeye değil, parayı tahsil etme başarısına bağlı prim hesaplayarak batık riskini önler.',
    category: 'kar-maliyet',
    icon: 'payments',
    badge: 'Tahsilat Disiplini',
    fields: [
      { key: 'rep', label: 'Plasiyer Adı', type: 'text', defaultValue: 'Serkan Aksoy (Anadolu)' },
      { key: 'sales', label: 'Aylık Net Satış (₺)', type: 'number', defaultValue: 1450000, min: 10000 },
      { key: 'collected', label: 'Vadesinde Tahsil Edilen (₺)', type: 'number', defaultValue: 1290000, min: 0 },
      { key: 'basePct', label: 'Tam Hedef Prim Oranı (%)', type: 'number', defaultValue: 2.0, min: 0.5, max: 8, step: 0.1 }
    ],
    evaluate: (v) => {
      const rep = str(v, 'rep', 'Serkan Aksoy');
      const sales = Math.max(10000, num(v, 'sales', 1450000));
      const coll = Math.max(0, num(v, 'collected', 1290000));
      const pctRate = Math.max(0.5, num(v, 'basePct', 2.0));
      const collRatio = Math.min(1.1, coll / sales);
      const bonus = (sales * (pctRate / 100)) * collRatio;
      return {
        kpis: [
          { label: 'Tahsilat Başarı Oranı', value: pct(collRatio * 100), tone: collRatio >= 0.85 ? 'lime' : 'danger' },
          { label: 'Hak Edilen Net Prim', value: tl(bonus), tone: 'lime' },
          { label: 'Tahsil Edilemeyen Bakiye', value: tl(Math.max(0, sales - coll)), tone: 'warn' }
        ],
        insight: `${rep} ${pct(collRatio * 100)} tahsilat oranıyla ${tl(bonus)} prim kazandı. Tahsilat bağlantılı prim batık alacakları %55 azaltır.`,
        insightTone: collRatio >= 0.85 ? 'lime' : 'warn'
      };
    }
  },
  {
    id: 'top-04-weighted-maturity',
    sectorId: 'toptan-dagitim',
    order: 4,
    title: 'Bayi Çek / Açık Hesap Ağırlıklı Ortalama Vade Hesaplayıcı',
    shortDesc: 'Karışık vadeli 3 çekin tek bir ağırlıklı ortalama vade gününü ve finansman yükünü saniyede bulur.',
    category: 'kar-maliyet',
    icon: 'calendar_month',
    badge: 'Finans Yönetimi',
    fields: [
      { key: 'c1', label: '30 Günlük Tutar (₺)', type: 'number', defaultValue: 60000, min: 0 },
      { key: 'c2', label: '60 Günlük Çek (₺)', type: 'number', defaultValue: 95000, min: 0 },
      { key: 'c3', label: '120 Günlük Çek (₺)', type: 'number', defaultValue: 115000, min: 0 }
    ],
    evaluate: (v) => {
      const c1 = Math.max(0, num(v, 'c1', 60000));
      const c2 = Math.max(0, num(v, 'c2', 95000));
      const c3 = Math.max(0, num(v, 'c3', 115000));
      const total = Math.max(1, c1 + c2 + c3);
      const avgDays = (c1 * 30 + c2 * 60 + c3 * 120) / total;
      const finCost = total * (avgDays / 30) * 0.04;
      return {
        kpis: [
          { label: 'Toplam Portföy', value: tl(total), tone: 'info' },
          { label: 'Ağırlıklı Ortalama Vade', value: `${Math.round(avgDays)} Gün`, tone: avgDays > 75 ? 'danger' : 'lime' },
          { label: 'Tahmini Finansman Maliyeti', value: tl(finCost), tone: 'warn' }
        ],
        insight: `Ortalama vade ${Math.round(avgDays)} gün çıktı. Tedarikçiye ödeme vadeniz bunun altındaysa nakit sıkışıklığı riski doğar!`,
        insightTone: avgDays > 75 ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'top-05-truck-volume',
    sectorId: 'toptan-dagitim',
    order: 5,
    title: 'Koli / Euro Palet & Araç Doluluk Planlayıcı',
    shortDesc: 'Sevk edilecek koli sayısından gereken Euro palet ve kamyon doluluk oranını çıkarır.',
    category: 'otomasyon-belge',
    icon: 'local_shipping',
    badge: 'Yükleme Planı',
    fields: [
      { key: 'cartons', label: 'Sevk Edilecek Toplam Koli', type: 'number', defaultValue: 260, min: 1 },
      { key: 'perPallet', label: '1 Palete Sığan Koli', type: 'number', defaultValue: 32, min: 4 },
      { key: 'truckCapPallets', label: 'Kamyon Palet Kapasitesi', type: 'number', defaultValue: 10, min: 2 }
    ],
    evaluate: (v) => {
      const cartons = Math.max(1, num(v, 'cartons', 260));
      const perPal = Math.max(4, num(v, 'perPallet', 32));
      const cap = Math.max(2, num(v, 'truckCapPallets', 10));
      const pallets = Math.ceil(cartons / perPal);
      const fillPct = Math.min(150, (pallets / cap) * 100);
      return {
        kpis: [
          { label: 'Gereken Euro Palet', value: `${pallets} Palet`, tone: 'info' },
          { label: 'Araç Doluluk Oranı', value: pct(fillPct), tone: fillPct > 100 ? 'danger' : 'lime' },
          { label: 'Kalan Boş Palet Yeri', value: fillPct > 100 ? `${pallets - cap} Palet TAŞTI!` : `${cap - pallets} Palet Boş`, tone: fillPct > 100 ? 'danger' : 'neutral' }
        ],
        insight: fillPct > 100
          ? `Yük araca sığmıyor (${pallets - cap} palet fazla)! İkinci araç çıkarın veya bir sonraki gün rotasına kaydırın.`
          : `Araç %${Math.round(fillPct)} verimli dolulukta; yükleme manifestosu yazdırmaya hazır.`,
        insightTone: fillPct > 100 ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'top-06-cold-chain',
    sectorId: 'toptan-dagitim',
    order: 6,
    title: 'Soğuk Zincir Araç Sıcaklık & Denetim Kayıt Fişi',
    shortDesc: 'Gıda ve süt/et dağıtımında frigorifik araç çıkış/teslim sıcaklığını kontrol edip denetime hazır form basar.',
    category: 'otomasyon-belge',
    icon: 'ac_unit',
    badge: 'Tarım Denetimi',
    fields: [
      { key: 'plate', label: 'Frigorifik Araç Plakası', type: 'text', defaultValue: '34 FRG 410' },
      { key: 'startTemp', label: 'Depo Çıkış Sıcaklığı (°C)', type: 'number', defaultValue: 3.2, min: -25, max: 20, step: 0.1 },
      { key: 'deliveryTemp', label: 'Bayi Teslim Sıcaklığı (°C)', type: 'number', defaultValue: 4.1, min: -25, max: 20, step: 0.1 },
      { key: 'maxLimit', label: 'Yasal Üst Sınır (°C)', type: 'number', defaultValue: 4.0, min: -18, max: 12, step: 0.5 }
    ],
    evaluate: (v) => {
      const plate = str(v, 'plate', '34 FRG 410').toUpperCase();
      const sT = num(v, 'startTemp', 3.2);
      const dT = num(v, 'deliveryTemp', 4.1);
      const lim = num(v, 'maxLimit', 4.0);
      const breach = dT > lim || sT > lim;
      return {
        kpis: [
          { label: 'Çıkış → Teslim Sıcaklığı', value: `${sT}°C → ${dT}°C`, tone: breach ? 'danger' : 'lime' },
          { label: 'Soğuk Zincir Durumu', value: breach ? 'SINIR AŞILDI!' : 'UYGUN ✓', tone: breach ? 'danger' : 'lime' },
          { label: 'Yasal Limit', value: `≤ ${lim}°C`, tone: 'info' }
        ],
        insight: breach
          ? `UYARI: Teslim sıcaklığı (${dT}°C) yasal limitin (${lim}°C) üzerine çıktı! Soğutucu ünite kapı contasını kontrol edin.`
          : `Soğuk zincir kesintisiz korundu. Gıda denetimi için imzalı kayıt fişini yazdırıp dosyalayın.`,
        insightTone: breach ? 'danger' : 'lime',
        printTitle: `SOĞUK ZİNCİR SICAKLIK KAYIT FORMU — ${plate}`,
        printLines: [
          { label: 'Araç Plakası', value: plate },
          { label: 'Çıkış / Teslim Sıcaklığı', value: `${sT}°C / ${dT}°C` },
          { label: 'Limit & Sonuç', value: `Limit ≤ ${lim}°C · ${breach ? 'İHLAL' : 'UYGUN'}` }
        ]
      };
    }
  },
  {
    id: 'top-07-hot-van-close',
    sectorId: 'toptan-dagitim',
    order: 7,
    title: 'Sıcak Satış (Araçtan Satış) Gün Sonu Yük Mutabakatı',
    shortDesc: 'Sabah yüklenen, gün içi satılan, iade alınan ve akşam araçta sayılan koliyi eşleştirip fire/kaçağı bulur.',
    category: 'otomasyon-belge',
    icon: 'checklist',
    badge: 'Araç Sayımı',
    fields: [
      { key: 'loaded', label: 'Sabah Yüklenen Koli', type: 'number', defaultValue: 180, min: 1 },
      { key: 'sold', label: 'Faturalanan / Satılan Koli', type: 'number', defaultValue: 142, min: 0 },
      { key: 'countedBack', label: 'Akşam Depoya Dönen Fiziki Koli', type: 'number', defaultValue: 36, min: 0 },
      { key: 'boxValue', label: 'Ortalama Koli Değeri (₺)', type: 'number', defaultValue: 720, min: 50 }
    ],
    evaluate: (v) => {
      const l = Math.max(1, num(v, 'loaded', 180));
      const s = Math.max(0, num(v, 'sold', 142));
      const c = Math.max(0, num(v, 'countedBack', 36));
      const val = Math.max(50, num(v, 'boxValue', 720));
      const expectedBack = l - s;
      const diff = c - expectedBack;
      return {
        kpis: [
          { label: 'Beklenen Kalan Koli', value: `${expectedBack} Koli`, tone: 'info' },
          { label: 'Sayım Farkı', value: `${diff >= 0 ? '+' : ''}${diff} Koli`, tone: diff === 0 ? 'lime' : 'danger' },
          { label: 'Farkın Parasal Değeri', value: tl(Math.abs(diff) * val), tone: diff === 0 ? 'lime' : 'danger' }
        ],
        insight: diff === 0
          ? `Araç yük mutabakatı tam! Şoför/plasiyer teslim tutanağını imzalayıp günü kapatabilirsiniz.`
          : `UYARI: ${Math.abs(diff)} koli (${tl(Math.abs(diff) * val)}) ${diff < 0 ? 'eksik' : 'fazla'} çıktı! Faturasız mal fazlası veya kırık tutanağını kontrol edin.`,
        insightTone: diff === 0 ? 'lime' : 'danger',
        printTitle: 'ARAÇ GÜN SONU YÜK MUTABAKAT TUTANAĞI',
        printLines: [
          { label: 'Yüklenen / Satılan', value: `${l} / ${s} Koli` },
          { label: 'Beklenen / Sayılan İade', value: `${expectedBack} / ${c} Koli` },
          { label: 'FARK', value: `${diff} Koli (${tl(Math.abs(diff) * val)})` }
        ]
      };
    }
  },
  {
    id: 'top-08-free-goods',
    sectorId: 'toptan-dagitim',
    order: 8,
    title: 'Mal Fazlası (10+1 / 20+3) Gerçek Birim Fiyat Çözücü',
    shortDesc: 'Toptan ticaretteki "10 Al 1 Bedava" tekliflerinin gerçek birim maliyetini ve kâr marjına etkisini çözer.',
    category: 'kar-maliyet',
    icon: 'redeem',
    badge: 'Kampanya Matematiği',
    fields: [
      { key: 'paidQty', label: 'Faturalanan Adet', type: 'number', defaultValue: 10, min: 1 },
      { key: 'freeQty', label: 'Bedelsiz Mal Fazlası Adedi', type: 'number', defaultValue: 2, min: 1 },
      { key: 'listPrice', label: 'Liste Birim Satış Fiyatı (₺)', type: 'number', defaultValue: 240, min: 1 },
      { key: 'unitCost', label: 'Bizim Alış Maliyetimiz (₺)', type: 'number', defaultValue: 165, min: 1 }
    ],
    evaluate: (v) => {
      const paid = Math.max(1, num(v, 'paidQty', 10));
      const free = Math.max(1, num(v, 'freeQty', 2));
      const list = Math.max(1, num(v, 'listPrice', 240));
      const cost = Math.max(1, num(v, 'unitCost', 165));
      const totalDelivered = paid + free;
      const effSaleUnit = (paid * list) / totalDelivered;
      const effDisc = (1 - effSaleUnit / list) * 100;
      const netProfit = paid * list - totalDelivered * cost;
      return {
        kpis: [
          { label: 'Efektif Birim Satış Fiyatı', value: tl(effSaleUnit), tone: 'info' },
          { label: 'Gerçek İskonto Oranı', value: pct(effDisc), tone: 'warn' },
          { label: 'Kampanyadan Net Kârımız', value: tl(netProfit), tone: netProfit > 0 ? 'lime' : 'danger' }
        ],
        insight: `${paid}+${free} mal fazlası bayiye ${pct(effDisc)} indirim sağlar; toplamda ${tl(netProfit)} brüt kâr bırakır.`,
        insightTone: netProfit > 0 ? 'lime' : 'danger'
      };
    }
  },
  {
    id: 'top-09-dormant-dealer',
    sectorId: 'toptan-dagitim',
    order: 9,
    title: 'Pasif / Siparişi Kesilen Bayi Geri Kazanım Mesajı',
    shortDesc: 'Son 30 gündür sipariş geçmeyen bayileri tespit edip özel geri dönüş teklifiyle WhatsApp’tan harekete geçirir.',
    category: 'musteri-qr',
    icon: 'chat',
    badge: 'Bayi Geri Kazanım',
    fields: [
      { key: 'dealer', label: 'Pasif Bayi Adı', type: 'text', defaultValue: 'Yılmaz Market — Kartal' },
      { key: 'daysSilent', label: 'Son Siparişten Geçen Gün', type: 'number', defaultValue: 34, min: 7 },
      { key: 'offer', label: 'Özel Geri Dönüş Teklifi', type: 'text', defaultValue: 'Bu hafta ilk siparişte %5 Ek İskonto + 45 Gün Vade' }
    ],
    evaluate: (v) => {
      const dealer = str(v, 'dealer', 'Yılmaz Market');
      const days = Math.max(7, num(v, 'daysSilent', 34));
      const offer = str(v, 'offer', '%5 Ek İskonto');
      return {
        kpis: [
          { label: 'Siparişsiz Süre', value: `${days} Gün`, tone: days >= 30 ? 'danger' : 'warn' },
          { label: 'Kayıp Riski', value: 'Rakibe Kayma Riski', tone: 'warn' },
          { label: 'Teklif', value: 'Mesaj Hazır ✓', tone: 'lime' }
        ],
        insight: `30 gün sipariş vermeyen bayi genellikle rakip distribütöre geçmektedir. Bugün arayıp özel teklif sunun.`,
        insightTone: 'warn',
        whatsappMessage: `Merhaba ${dealer} yetkilisi, ${days} gündür siparişinizi göremedik; her şey yolundadır umarız. Size özel "${offer}" tanımladık. Yarınki rut aracımız için eksikleriniz varsa hemen ekleyelim!`
      };
    }
  },
  {
    id: 'top-10-reconciliation-letter',
    sectorId: 'toptan-dagitim',
    order: 10,
    title: 'Resmi Cari Bakiye & BA/BS Mutabakat Mektubu Yazdırıcı',
    shortDesc: 'Ay sonu bayi bakiye anlaşmazlıklarını bitiren resmi imzalı cari mutabakat mektubunu tek tıkta basar.',
    category: 'otomasyon-belge',
    icon: 'description',
    badge: 'Ay Sonu Mutabakat',
    fields: [
      { key: 'dealer', label: 'Bayi Ünvanı & VKN', type: 'text', defaultValue: 'Güven Gıda Ltd. · VKN: 4120589102' },
      { key: 'period', label: 'Mutabakat Dönemi', type: 'text', defaultValue: 'Aralık 2026' },
      { key: 'balance', label: 'Borç Bakiyesi (₺)', type: 'number', defaultValue: 284500, min: 0 }
    ],
    evaluate: (v) => {
      const dealer = str(v, 'dealer', 'Güven Gıda Ltd.');
      const period = str(v, 'period', 'Aralık 2026');
      const bal = Math.max(0, num(v, 'balance', 284500));
      return {
        kpis: [
          { label: 'Mutabakat Bakiyesi', value: tl(bal), tone: 'lime' },
          { label: 'Dönem', value: period, tone: 'info' },
          { label: 'Durum', value: 'A4 + WhatsApp Hazır', tone: 'neutral' }
        ],
        insight: `Ay sonlarında düzenli mutabakat onayı almak yıl sonu cari ihtilaflarını ve unutulan faturaları %100 önler.`,
        insightTone: 'lime',
        whatsappMessage: `Sayın ${dealer}, ${period} dönemi itibarıyla kayıtlarımızda cari borç bakiyeniz ${tl(bal)} olarak görünmektedir. Mutabık iseniz "MUTABIKIZ" yazarak yanıtlayabilir misiniz?`,
        printTitle: `CARİ HESAP MUTABAKAT MEKTUBU — ${period}`,
        printLines: [
          { label: 'Cari Ünvan & VKN', value: dealer },
          { label: 'Mutabakat Tarihi', value: new Date().toLocaleDateString('tr-TR') },
          { label: 'Kayıtlarımızdaki Bakiye', value: `${tl(bal)} (BORÇ)` },
          { label: 'Kaşe & Yetkili İmza', value: '[ ] MUTABIKIZ   [ ] MUTABIK DEĞİLİZ' }
        ]
      };
    }
  },

  // =========================================================================
  // 11. ÜRETİM & ATÖLYE (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'urt-01-oee-calc',
    sectorId: 'uretim-atolye',
    order: 1,
    title: 'OEE (Genel Ekipman Etkinliği) Makine Verimlilik Motoru',
    shortDesc: 'Kullanılabilirlik × Performans × Kalite çarpımıyla tezgâhınızın gerçek verimliliğini (%85 dünya standardıyla) ölçer.',
    category: 'ai-tahmin',
    icon: 'precision_manufacturing',
    badge: 'Endüstri 4.0',
    fields: [
      { key: 'plannedMin', label: 'Planlanan Vardiya Süresi (dk)', type: 'number', defaultValue: 480, min: 60 },
      { key: 'downtimeMin', label: 'Arıza / Ayar Duruşu (dk)', type: 'number', defaultValue: 55, min: 0 },
      { key: 'producedQty', label: 'Üretilen Toplam Parça', type: 'number', defaultValue: 360, min: 1 },
      { key: 'scrapQty', label: 'Hatalı / Hurda Parça', type: 'number', defaultValue: 18, min: 0 }
    ],
    evaluate: (v) => {
      const planned = Math.max(60, num(v, 'plannedMin', 480));
      const down = Math.min(planned - 1, Math.max(0, num(v, 'downtimeMin', 55)));
      const runMin = planned - down;
      const prod = Math.max(1, num(v, 'producedQty', 360));
      const scrap = Math.min(prod, Math.max(0, num(v, 'scrapQty', 18)));
      const avail = runMin / planned;
      const idealCycleMin = 1.0;
      const perf = Math.min(1, (prod * idealCycleMin) / runMin);
      const qual = (prod - scrap) / prod;
      const oee = avail * perf * qual * 100;
      return {
        kpis: [
          { label: 'Toplam OEE Skoru', value: pct(oee), tone: oee >= 75 ? 'lime' : oee >= 60 ? 'warn' : 'danger' },
          { label: 'Kullanılabilirlik / Kalite', value: `${pct(avail * 100)} · ${pct(qual * 100)}`, tone: 'info' },
          { label: 'Dünya Standardı Farkı', value: `${oee >= 85 ? '+' : ''}${(oee - 85).toFixed(1)} Puan`, tone: oee >= 85 ? 'lime' : 'warn' }
        ],
        insight: oee < 70
          ? `OEE %${oee.toFixed(1)} ile düşük! En büyük kayıp ${down} dk duruşta; hızlı kalıp değiştirme (SMED) ile günlük +${Math.round(down * 0.5)} parça kazanabilirsiniz.`
          : `Sağlam atölye performansı (%${oee.toFixed(1)} OEE). Hurdayı (${scrap} ad) yarıya indirerek %85 dünya sınıfına ulaşabilirsiniz.`,
        insightTone: oee >= 75 ? 'lime' : 'warn'
      };
    }
  },
  {
    id: 'urt-02-mrp-bom',
    sectorId: 'uretim-atolye',
    order: 2,
    title: 'Reçete (BOM) & Hammadde İhtiyaç Patlatıcı (Mini MRP)',
    shortDesc: 'Müşteri sipariş adedini hammadde + fire oranıyla patlatıp depodaki stoktan düşerek tam satın alma listesi çıkarır.',
    category: 'otomasyon-belge',
    icon: 'account_tree',
    badge: 'Mini MRP',
    fields: [
      { key: 'orderQty', label: 'Üretilecek Sipariş Adedi', type: 'number', defaultValue: 250, min: 1 },
      { key: 'kgPerUnit', label: 'Birim Hammadde Sarfiyatı (kg)', type: 'number', defaultValue: 2.4, min: 0.1, step: 0.1 },
      { key: 'firePct', label: 'Üretim Firesi (%)', type: 'number', defaultValue: 6, min: 0, max: 30 },
      { key: 'inStockKg', label: 'Depodaki Mevcut Hammadde (kg)', type: 'number', defaultValue: 380, min: 0 }
    ],
    evaluate: (v) => {
      const qty = Math.max(1, num(v, 'orderQty', 250));
      const kg = Math.max(0.1, num(v, 'kgPerUnit', 2.4));
      const fire = Math.max(0, num(v, 'firePct', 6));
      const stock = Math.max(0, num(v, 'inStockKg', 380));
      const grossKg = qty * kg * (1 + fire / 100);
      const netBuyKg = Math.max(0, grossKg - stock);
      return {
        kpis: [
          { label: 'Brüt Hammadde İhtiyacı', value: `${Math.ceil(grossKg)} kg`, tone: 'info' },
          { label: 'Depo Karşılaması', value: `${Math.min(stock, Math.ceil(grossKg))} kg`, tone: 'neutral' },
          { label: 'Acil Satın Alınacak', value: netBuyKg > 0 ? `${Math.ceil(netBuyKg)} kg` : 'Stok Yeterli ✓', tone: netBuyKg > 0 ? 'warn' : 'lime' }
        ],
        insight: netBuyKg > 0
          ? `Üretime başlamadan önce tedarikçiden ${Math.ceil(netBuyKg)} kg hammadde siparişi açmanız gerekiyor.`
          : `Depodaki hammadde (${stock} kg) bu siparişi eksiksiz karşılar; üretime hemen start verilebilir!`,
        insightTone: netBuyKg > 0 ? 'warn' : 'lime',
        bridge: { label: 'Satın Alma Siparişi Oluştur', route: '/purchase-orders', icon: 'shopping_cart' }
      };
    }
  },
  {
    id: 'urt-03-machine-hourly',
    sectorId: 'uretim-atolye',
    order: 3,
    title: 'CNC / Tezgâh Gerçek Saatlik Maliyet & Fason Fiyatlayıcı',
    shortDesc: 'Makine amortismanı, elektrik kW, operatör ve kira payından fason iş alırken zarar etmeyen saat ücretini hesaplar.',
    category: 'kar-maliyet',
    icon: 'settings',
    badge: 'Tezgâh Tarifesi',
    fields: [
      { key: 'machineVal', label: 'Makine Yatırım Değeri (₺)', type: 'number', defaultValue: 2400000, min: 100000 },
      { key: 'operatorMo', label: 'Aylık Operatör + Elektrik + Kira Payı (₺)', type: 'number', defaultValue: 92000, min: 10000 },
      { key: 'workHrsMo', label: 'Aylık Çalışma Saati', type: 'number', defaultValue: 200, min: 50 },
      { key: 'marginPct', label: 'Hedef Kâr Marjı (%)', type: 'number', defaultValue: 30, min: 5, max: 100 }
    ],
    evaluate: (v) => {
      const mVal = Math.max(100000, num(v, 'machineVal', 2400000));
      const opMo = Math.max(10000, num(v, 'operatorMo', 92000));
      const hrs = Math.max(50, num(v, 'workHrsMo', 200));
      const margin = Math.max(5, num(v, 'marginPct', 30));
      const monthlyDepr = mVal / 60; // 5 yıl amortisman
      const costPerHr = (opMo + monthlyDepr) / hrs;
      const quotePerHr = costPerHr * (1 + margin / 100);
      return {
        kpis: [
          { label: 'Aylık Amortisman Payı', value: tl(monthlyDepr), tone: 'info' },
          { label: 'Gerçek Tezgâh Saat Maliyeti', value: `${tl(costPerHr)}/Saat`, tone: 'warn' },
          { label: 'Önerilen Fason Saat Fiyatı', value: `${tl(quotePerHr)}/Saat`, tone: 'lime' }
        ],
        insight: `Amortismanı hesaba katmayan atölyeler 5 yıl sonunda makineyi yenileyemez! Bu tezgâhta ${tl(costPerHr)}/saat altı her iş zarardır.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'urt-04-lot-qc-card',
    sectorId: 'uretim-atolye',
    order: 4,
    title: 'Parti / Lot İzlenebilirlik & Kalite Kontrol (KK) Kartı',
    shortDesc: 'ISO kalite denetimleri ve müşteri iadelerinde hangi operatörün hangi partiyi ürettiğini belgeleyen Lot etiketi basar.',
    category: 'otomasyon-belge',
    icon: 'verified',
    badge: 'ISO İzlenebilirlik',
    fields: [
      { key: 'lotNo', label: 'Parti / Lot No', type: 'text', defaultValue: 'LOT-202612-04' },
      { key: 'product', label: 'Mamul Ürün & Adet', type: 'text', defaultValue: 'Alüminyum Bağlantı Braketi · 400 Adet' },
      { key: 'operator', label: 'Operatör & Kalite Onay', type: 'text', defaultValue: 'Ali K. · KK Onaylı (Ölçüm ±0.05mm)' }
    ],
    evaluate: (v) => {
      const lot = str(v, 'lotNo', 'LOT-202612-04').toUpperCase();
      const prod = str(v, 'product', 'Alüminyum Braket · 400 Adet');
      const op = str(v, 'operator', 'Ali K.');
      return {
        kpis: [
          { label: 'Lot Kodu', value: lot, tone: 'lime' },
          { label: 'Kalite Durumu', value: 'GEÇTİ (PASS) ✓', tone: 'lime' },
          { label: 'İzlenebilirlik', value: 'QR + A4 Palet Kartı', tone: 'info' }
        ],
        insight: `Palet/koli üzerine Lot kartı yapıştırmak kurumsal müşterilerin (otomotiv/beyaz eşya yan sanayi) 1 numaralı denetim şartıdır.`,
        insightTone: 'lime',
        printTitle: `ÜRETİM LOT & KALİTE KONTROL KARTI — ${lot}`,
        printLines: [
          { label: 'LOT / PARTİ NO', value: lot },
          { label: 'ÜRETİM TARİHİ', value: new Date().toLocaleDateString('tr-TR') },
          { label: 'ÜRÜN & ADET', value: prod },
          { label: 'OPERATÖR & KK', value: op }
        ]
      };
    }
  },
  {
    id: 'urt-05-1d-nesting',
    sectorId: 'uretim-atolye',
    order: 5,
    title: 'Profil / Boru / Kereste 1D Kesim Optimizasyonu & Fire',
    shortDesc: '6 metrelik standart profil/çubuktan kaç parça çıkacağını, gereken boy sayısını ve kesin fire oranını hesaplar.',
    category: 'ai-tahmin',
    icon: 'linear_scale',
    badge: 'Kesim Tasarrufu',
    fields: [
      { key: 'barMm', label: 'Standart Boy Uzunluğu (mm)', type: 'number', defaultValue: 6000, min: 1000 },
      { key: 'pieceMm', label: 'Kesilecek Parça Boyu (mm)', type: 'number', defaultValue: 1380, min: 50 },
      { key: 'neededPieces', label: 'Gereken Toplam Parça Adedi', type: 'number', defaultValue: 96, min: 1 },
      { key: 'kerfMm', label: 'Testere Ağız Payı (mm)', type: 'number', defaultValue: 4, min: 0, max: 15 }
    ],
    evaluate: (v) => {
      const bar = Math.max(1000, num(v, 'barMm', 6000));
      const piece = Math.max(50, num(v, 'pieceMm', 1380));
      const need = Math.max(1, num(v, 'neededPieces', 96));
      const kerf = Math.max(0, num(v, 'kerfMm', 4));
      const perBar = Math.max(1, Math.floor((bar + kerf) / (piece + kerf)));
      const barsNeeded = Math.ceil(need / perBar);
      const scrapMmPerBar = bar - perBar * piece - (perBar - 1) * kerf;
      const scrapPct = ((barsNeeded * bar - need * piece) / (barsNeeded * bar)) * 100;
      return {
        kpis: [
          { label: '1 Boydan Çıkan Parça', value: `${perBar} Adet`, tone: 'info' },
          { label: 'Gereken Toplam Standart Boy', value: `${barsNeeded} Boy`, tone: 'lime' },
          { label: 'Toplam Kesim Firesi', value: `${pct(scrapPct)} (${scrapMmPerBar}mm/boy)`, tone: scrapPct > 12 ? 'danger' : 'lime' }
        ],
        insight: scrapPct > 12
          ? `Boy başına ${scrapMmPerBar} mm (${pct(scrapPct)}) artık parça çıkıyor! Bu artıkları kısa destek parçalarında değerlendirip hurda maliyetini düşürün.`
          : `Çok verimli kesim planı (${pct(scrapPct)} fire). Depodan ${barsNeeded} boy profil çekebilirsiniz.`,
        insightTone: scrapPct > 12 ? 'warn' : 'lime'
      };
    }
  },
  {
    id: 'urt-06-subcontract-recon',
    sectorId: 'uretim-atolye',
    order: 6,
    title: 'Fason Atölye Gönderim & Dönüş Fire Mutabakatı',
    shortDesc: 'Boyahane/galvaniz/CNC fasonuna gönderilen mal ile dönen sağlam ürün arasındaki kabul dışı fireyi yakalar.',
    category: 'otomasyon-belge',
    icon: 'sync_alt',
    badge: 'Fason Denetimi',
    fields: [
      { key: 'vendor', label: 'Fason Atölye', type: 'text', defaultValue: 'Yıldız Elektrostatik Boya' },
      { key: 'sentQty', label: 'Gönderilen Adet / Kg', type: 'number', defaultValue: 500, min: 1 },
      { key: 'returnedOk', label: 'Dönen Sağlam Ürün', type: 'number', defaultValue: 478, min: 0 },
      { key: 'allowedFirePct', label: 'Sözleşme Kabul Fire (%)', type: 'number', defaultValue: 2, min: 0, max: 15 }
    ],
    evaluate: (v) => {
      const vendor = str(v, 'vendor', 'Fason Atölye');
      const sent = Math.max(1, num(v, 'sentQty', 500));
      const ok = Math.max(0, num(v, 'returnedOk', 478));
      const allowed = Math.max(0, num(v, 'allowedFirePct', 2));
      const actualFire = Math.max(0, sent - ok);
      const actualPct = (actualFire / sent) * 100;
      const excessQty = Math.max(0, actualFire - Math.ceil((sent * allowed) / 100));
      return {
        kpis: [
          { label: 'Gerçekleşen Fire', value: `${actualFire} Ad (${pct(actualPct)})`, tone: excessQty > 0 ? 'danger' : 'lime' },
          { label: 'Sözleşme Aşan Fire', value: `${excessQty} Adet`, tone: excessQty > 0 ? 'danger' : 'lime' },
          { label: 'Mutabakat Durumu', value: excessQty > 0 ? 'KESİNTİ YAPILACAK' : 'ONAYLI ✓', tone: excessQty > 0 ? 'warn' : 'lime' }
        ],
        insight: excessQty > 0
          ? `${vendor} anlaşmalı %${allowed} fire sınırını ${excessQty} adet aştı! Hakediş faturasından hammadde bedelini mahsup edin.`
          : `Fason fire oranı (%${actualPct.toFixed(1)}) sözleşme sınırları içinde.`,
        insightTone: excessQty > 0 ? 'danger' : 'lime',
        printTitle: `FASON FİRE MUTABAKAT TUTANAĞI — ${vendor}`,
        printLines: [
          { label: 'Fason Firma', value: vendor },
          { label: 'Gönderilen / Dönen Sağlam', value: `${sent} / ${ok} Adet` },
          { label: 'Fiilî Fire / Kabul Fire', value: `${pct(actualPct)} / %${allowed}` },
          { label: 'Kesintiye Konu Fazla Fire', value: `${excessQty} Adet` }
        ]
      };
    }
  },
  {
    id: 'urt-07-leadtime-sim',
    sectorId: 'uretim-atolye',
    order: 7,
    title: 'İş Emri Termin (Teslim Tarihi) & Kapasite Simülatörü',
    shortDesc: 'Mevcut kuyruk + yeni sipariş süresine göre müşteriye mahcup olmayacağınız gerçekçi teslim tarihini verir.',
    category: 'ai-tahmin',
    icon: 'schedule',
    badge: 'Sözünde Teslim',
    fields: [
      { key: 'backlogHrs', label: 'Atölyede Bekleyen İş Yükü (Saat)', type: 'number', defaultValue: 64, min: 0 },
      { key: 'newJobHrs', label: 'Yeni Sipariş İşçilik Süresi (Saat)', type: 'number', defaultValue: 28, min: 1 },
      { key: 'dailyCapHrs', label: 'Günlük Atölye Kapasitesi (Saat)', type: 'number', defaultValue: 16, min: 4 }
    ],
    evaluate: (v) => {
      const back = Math.max(0, num(v, 'backlogHrs', 64));
      const job = Math.max(1, num(v, 'newJobHrs', 28));
      const cap = Math.max(4, num(v, 'dailyCapHrs', 16));
      const workDays = Math.ceil((back + job) / cap) + 1; // +1 gün KK/paket tamponu
      const delivery = new Date(Date.now() + workDays * 86400000).toLocaleDateString('tr-TR');
      return {
        kpis: [
          { label: 'Toplam Kuyruk + İş', value: `${back + job} Saat`, tone: 'info' },
          { label: 'Güvenli Teslim Süresi', value: `${workDays} İş Günü`, tone: 'lime' },
          { label: 'Önerilen Termin Tarihi', value: delivery, tone: 'lime' }
        ],
        insight: `+1 gün kalite kontrol ve paketleme tamponu dahil müşteriye ${delivery} termin tarihi vererek gecikme cezasını önleyin.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'urt-08-downtime-loss',
    sectorId: 'uretim-atolye',
    order: 8,
    title: 'Makine Arıza / Duruş Kayıp Maliyeti Ölçer',
    shortDesc: 'Plansız bir tezgâh arızasının kaçırılan üretim + boşta bekleyen operatör açısından gerçek TL maliyetini gösterir.',
    category: 'kar-maliyet',
    icon: 'error_outline',
    badge: 'Önleyici Bakım',
    fields: [
      { key: 'downHrs', label: 'Plansız Duruş Süresi (Saat)', type: 'number', defaultValue: 5, min: 0.5, step: 0.5 },
      { key: 'unitsPerHr', label: 'Saatlik Üretim Adedi', type: 'number', defaultValue: 45, min: 1 },
      { key: 'profitPerUnit', label: 'Parça Başı Brüt Katkı (₺)', type: 'number', defaultValue: 38, min: 1 },
      { key: 'repairBill', label: 'Acil Servis / Parça Masrafı (₺)', type: 'number', defaultValue: 4500, min: 0 }
    ],
    evaluate: (v) => {
      const hrs = Math.max(0.5, num(v, 'downHrs', 5));
      const uph = Math.max(1, num(v, 'unitsPerHr', 45));
      const ppu = Math.max(1, num(v, 'profitPerUnit', 38));
      const rep = Math.max(0, num(v, 'repairBill', 4500));
      const lostUnits = Math.round(hrs * uph);
      const lostProfit = lostUnits * ppu;
      const totalLoss = lostProfit + rep;
      return {
        kpis: [
          { label: 'Kaçırılan Üretim', value: `${lostUnits} Adet`, tone: 'warn' },
          { label: 'Kayıp Kâr + Tamir', value: tl(totalLoss), tone: 'danger' },
          { label: '1 Saat Duruşun Bedeli', value: `${tl(totalLoss / hrs)}/Saat`, tone: 'danger' }
        ],
        insight: `Tek bir ${hrs} saatlik arıza işletmeye ${tl(totalLoss)} kaybettirdi! Haftalık 15 dakikalık koruyucu bakım bu zararı %80 önler.`,
        insightTone: 'danger'
      };
    }
  },
  {
    id: 'urt-09-setup-tiers',
    sectorId: 'uretim-atolye',
    order: 9,
    title: 'Kalıp / Setup Maliyet Dağıtıcı (Kademeli Teklif)',
    shortDesc: 'Sabit kalıp/programlama maliyetini 50 vs. 250 vs. 1000 adet sipariş kırılımına bölüp müşteriyi büyük siparişe çeker.',
    category: 'kar-maliyet',
    icon: 'layers',
    badge: 'Büyük Sipariş',
    fields: [
      { key: 'setupCost', label: 'Sabit Kalıp / Ayar / CAM Maliyeti (₺)', type: 'number', defaultValue: 18000, min: 500 },
      { key: 'varCost', label: 'Değişken Birim Maliyet (₺/Adet)', type: 'number', defaultValue: 65, min: 1 },
      { key: 'marginPct', label: 'Hedef Kâr Marjı (%)', type: 'number', defaultValue: 35, min: 5, max: 100 }
    ],
    evaluate: (v) => {
      const setup = Math.max(500, num(v, 'setupCost', 18000));
      const vc = Math.max(1, num(v, 'varCost', 65));
      const m = 1 + Math.max(5, num(v, 'marginPct', 35)) / 100;
      const p50 = (setup / 50 + vc) * m;
      const p250 = (setup / 250 + vc) * m;
      const p1000 = (setup / 1000 + vc) * m;
      return {
        kpis: [
          { label: '50 Adet Birim Fiyat', value: tl(p50), tone: 'warn' },
          { label: '250 Adet Birim Fiyat', value: tl(p250), tone: 'info' },
          { label: '1.000 Adet Birim Fiyat', value: tl(p1000), tone: 'lime' }
        ],
        insight: `Müşteriye 3 kademeli fiyat sunmak (${tl(p50)} / ${tl(p250)} / ${tl(p1000)}) küçük siparişlerdeki ayar zararını engeller ve sipariş hacmini büyütür.`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'urt-10-isg-checklist',
    sectorId: 'uretim-atolye',
    order: 10,
    title: 'İSG & Tezgâh Günlük Bakım Vardiya Kontrol Kartı',
    shortDesc: 'Vardiya başında acil stop, yağ seviyesi ve KKD kontrolünü kayıt altına alıp makine başına asılacak formu basar.',
    category: 'otomasyon-belge',
    icon: 'health_and_safety',
    badge: 'İSG Uyumlu',
    fields: [
      { key: 'machine', label: 'Makine / Hat Adı', type: 'text', defaultValue: 'CNC Dik İşleme #2 (Mazak)' },
      { key: 'shift', label: 'Vardiya & Operatör', type: 'text', defaultValue: 'Gündüz (08:00-17:00) · Hasan Usta' }
    ],
    evaluate: (v) => {
      const m = str(v, 'machine', 'CNC #2');
      const s = str(v, 'shift', 'Gündüz Vardiyası');
      return {
        kpis: [
          { label: 'Tezgâh', value: m.split('(')[0].trim(), tone: 'lime' },
          { label: 'Kontrol Maddesi', value: '6 Kritik İSG + Yağ Kontrolü', tone: 'info' },
          { label: 'Durum', value: 'A4 Kart Hazır', tone: 'neutral' }
        ],
        insight: `Düzenli vardiya kontrol kartı hem iş kazalarını önler hem de İSG denetimlerinde resmi delil niteliği taşır.`,
        insightTone: 'lime',
        printTitle: `GÜNLÜK TEZGÂH & İSG KONTROL KARTI — ${m}`,
        printLines: [
          { label: 'Makine', value: m },
          { label: 'Vardiya & Operatör', value: s },
          { label: '1. Acil Stop & Güvenlik Kapısı', value: '[ ] SAĞLAM' },
          { label: '2. Kızak Yağı & Bor Yağı Seviyesi', value: '[ ] TAMAM' },
          { label: '3. KKD (Gözlük/Ayakkabı/Kulaklık)', value: '[ ] KULLANILIYOR' }
        ]
      };
    }
  },

  // =========================================================================
  // 12. E-TİCARET & PAZARYERİ (10 İnovatif Özellik)
  // =========================================================================
  {
    id: 'etc-01-mp-net-profit',
    sectorId: 'eticaret-pazaryeri',
    order: 1,
    title: 'Pazaryeri Gerçek Net Kâr & Başabaş Fiyat Motoru',
    shortDesc: 'Trendyol/HB/N11 komisyon, KDV mahsubu, kargo baremi, hizmet bedeli ve ambalaj sonrası gerçek kuruşu kuruşuna net kârı bulur.',
    category: 'kar-maliyet',
    icon: 'calculate',
    badge: 'Satıcıların 1 Numarası',
    fields: [
      { key: 'salePrice', label: 'Pazaryeri Satış Fiyatı (KDV Dahil ₺)', type: 'number', defaultValue: 649, min: 20 },
      { key: 'buyPrice', label: 'Ürün Alış Fiyatı (KDV Dahil ₺)', type: 'number', defaultValue: 265, min: 5 },
      { key: 'commPct', label: 'Kategori Komisyonu (%)', type: 'number', defaultValue: 21.5, min: 2, max: 40, step: 0.5 },
      { key: 'shipAndPkg', label: 'Kargo + Koli + Hizmet Bedeli (₺)', type: 'number', defaultValue: 96, min: 10 }
    ],
    evaluate: (v) => {
      const sale = Math.max(20, num(v, 'salePrice', 649));
      const buy = Math.max(5, num(v, 'buyPrice', 265));
      const commPct = Math.max(2, num(v, 'commPct', 21.5)) / 100;
      const shipPkg = Math.max(10, num(v, 'shipAndPkg', 96));
      const commAmt = sale * commPct;
      // Net ödenecek KDV = (Satış KDV - Alış KDV - Komisyon KDV - Kargo KDV)
      const saleVat = sale - sale / 1.2;
      const deductVat = (buy + commAmt + shipPkg) - (buy + commAmt + shipPkg) / 1.2;
      const netVatPay = Math.max(0, saleVat - deductVat);
      const netProfit = sale - buy - commAmt - shipPkg - netVatPay;
      const roi = (netProfit / buy) * 100;
      const margin = (netProfit / sale) * 100;
      return {
        kpis: [
          { label: 'Komisyon + Kargo Kesintisi', value: `-${tl(commAmt + shipPkg)}`, tone: 'warn' },
          { label: 'Net Ödenecek KDV', value: `-${tl(netVatPay)}`, tone: 'neutral' },
          { label: 'Cebe Kalan Net Kâr', value: tl(netProfit), tone: netProfit > 40 ? 'lime' : 'danger' },
          { label: 'Net Marj / ROI', value: `${pct(margin)} / ${pct(roi)}`, tone: margin >= 15 ? 'lime' : 'danger' }
        ],
        insight: netProfit <= 0
          ? `ZARARINA SATIŞ! Her siparişte ${tl(Math.abs(netProfit))} cebinizden gidiyor. Satış fiyatını en az ${tl(Math.ceil((buy + shipPkg) / (1 - commPct - 0.12)))} yapın.`
          : `Her siparişte tüm komisyon, kargo ve KDV sonrası net ${tl(netProfit)} (%${margin.toFixed(1)} marj) kazanıyorsunuz.`,
        insightTone: netProfit > 40 ? 'lime' : 'danger'
      };
    }
  },
  {
    id: 'etc-02-return-erosion',
    sectorId: 'eticaret-pazaryeri',
    order: 2,
    title: 'İade Oranı & Gizli Çift Yön Kargo Zarar Simülatörü',
    shortDesc: 'Özellikle giyim/ayakkabıda %15-%25 iade oranının gidiş+dönüş kargoyla aylık kârı nasıl erittiğini gösterir.',
    category: 'kar-maliyet',
    icon: 'assignment_return',
    badge: 'İade Gerçeği',
    fields: [
      { key: 'monthlyOrders', label: 'Aylık Sipariş Adedi', type: 'number', defaultValue: 650, min: 10 },
      { key: 'returnPct', label: 'İade Oranı (%)', type: 'number', defaultValue: 18, min: 1, max: 60 },
      { key: 'roundTripCost', label: '1 İadenin Gidiş+Dönüş Kargo+Koli Zararı (₺)', type: 'number', defaultValue: 145, min: 30 },
      { key: 'profitPerOk', label: 'Başarılı Sipariş Net Kârı (₺)', type: 'number', defaultValue: 115, min: 10 }
    ],
    evaluate: (v) => {
      const orders = Math.max(10, num(v, 'monthlyOrders', 650));
      const retPct = Math.min(60, Math.max(1, num(v, 'returnPct', 18))) / 100;
      const rtCost = Math.max(30, num(v, 'roundTripCost', 145));
      const okProf = Math.max(10, num(v, 'profitPerOk', 115));
      const retQty = Math.round(orders * retPct);
      const okQty = orders - retQty;
      const returnLoss = retQty * rtCost;
      const realNet = okQty * okProf - returnLoss;
      return {
        kpis: [
          { label: 'Aylık İade Adedi', value: `${retQty} Sipariş`, tone: 'warn' },
          { label: 'Çöpe Giden Kargo Zararı', value: `-${tl(returnLoss)}`, tone: 'danger' },
          { label: 'İadeler Sonrası Gerçek Aylık Kâr', value: tl(realNet), tone: realNet > 0 ? 'lime' : 'danger' }
        ],
        insight: `İade oranını ürün görsellerine gerçek beden tablosu + video ekleyerek sadece 5 puan düşürmek ayda ${tl(orders * 0.05 * (rtCost + okProf))} kurtarır!`,
        insightTone: returnLoss > okQty * okProf * 0.35 ? 'danger' : 'warn'
      };
    }
  },
  {
    id: 'etc-03-roas-acos',
    sectorId: 'eticaret-pazaryeri',
    order: 3,
    title: 'Pazaryeri Reklam (ROAS / ACOS) Kârlılık Sınırı',
    shortDesc: 'Trendyol / Meta reklamlarında zarara geçmeden harcayabileceğiniz maksimum ACOS % ve minimum ROAS hedefini bulur.',
    category: 'ai-tahmin',
    icon: 'ads_click',
    badge: 'Reklam Kalkanı',
    fields: [
      { key: 'salePrice', label: 'Ürün Satış Fiyatı (₺)', type: 'number', defaultValue: 790, min: 20 },
      { key: 'preAdProfit', label: 'Reklam Öncesi Net Kâr (₺)', type: 'number', defaultValue: 165, min: 5 },
      { key: 'currentRoas', label: 'Mevcut Reklam ROAS Değeriniz', type: 'number', defaultValue: 4.2, min: 0.5, max: 25, step: 0.1 }
    ],
    evaluate: (v) => {
      const sale = Math.max(20, num(v, 'salePrice', 790));
      const profit = Math.max(5, num(v, 'preAdProfit', 165));
      const curRoas = Math.max(0.5, num(v, 'currentRoas', 4.2));
      const maxAcos = (profit / sale) * 100;
      const minRoas = sale / profit;
      const adSpendPerOrder = sale / curRoas;
      const postAdProfit = profit - adSpendPerOrder;
      return {
        kpis: [
          { label: 'Başabaş Min. ROAS', value: `${minRoas.toFixed(2)}x`, tone: 'warn' },
          { label: 'Maksimum Güvenli ACOS', value: pct(maxAcos), tone: 'info' },
          { label: 'Mevcut ROAS ile Reklam Sonrası Kâr', value: tl(postAdProfit), tone: postAdProfit > 0 ? 'lime' : 'danger' }
        ],
        insight: postAdProfit <= 0
          ? `DURDUR! Mevcut ${curRoas}x ROAS başabaş sınırının (${minRoas.toFixed(2)}x) altında; reklam sattıkça ${tl(Math.abs(postAdProfit))}/sipariş zarar yazıyor!`
          : `Reklam kârlı! Mevcut ${curRoas}x ROAS ile reklam sonrası sipariş başı ${tl(postAdProfit)} net kâr kalıyor; bütçeyi ölçekleyebilirsiniz.`,
        insightTone: postAdProfit > 0 ? 'lime' : 'danger'
      };
    }
  },
  {
    id: 'etc-04-desi-optimizer',
    sectorId: 'eticaret-pazaryeri',
    order: 4,
    title: 'Kargo Desi / Barem Optimizasyonu ("2 cm Küçült, Kazan")',
    shortDesc: 'Koli ölçüsünün bir üst kargo baremine sınırda takılıp takılmadığını yakalayıp yıllık kargo tasarrufunu hesaplar.',
    category: 'kar-maliyet',
    icon: 'crop_free',
    badge: 'Koli Zekâsı',
    fields: [
      { key: 'w', label: 'Koli En (cm)', type: 'number', defaultValue: 32, min: 5 },
      { key: 'l', label: 'Koli Boy (cm)', type: 'number', defaultValue: 26, min: 5 },
      { key: 'h', label: 'Koli Yükseklik (cm)', type: 'number', defaultValue: 19, min: 2 },
      { key: 'monthlyShip', label: 'Aylık Bu Koliyle Gönderim', type: 'number', defaultValue: 400, min: 10 }
    ],
    evaluate: (v) => {
      const w = Math.max(5, num(v, 'w', 32));
      const l = Math.max(5, num(v, 'l', 26));
      const h = Math.max(2, num(v, 'h', 19));
      const monthly = Math.max(10, num(v, 'monthlyShip', 400));
      const rawDesi = (w * l * h) / 3000;
      const billedDesi = Math.ceil(rawDesi);
      const lowerDesi = Math.max(1, Math.floor(rawDesi));
      const fraction = rawDesi - lowerDesi;
      const targetH = Math.floor((lowerDesi * 3000) / (w * l));
      const annualSave = fraction > 0 && fraction < 0.4 ? monthly * 12 * 18 : 0;
      return {
        kpis: [
          { label: 'Gerçek / Faturalanan Desi', value: `${rawDesi.toFixed(2)} → ${billedDesi} Desi`, tone: fraction > 0 && fraction < 0.4 ? 'danger' : 'lime' },
          { label: 'Alt Barem İçin Hedef Yükseklik', value: `${targetH} cm (-${Math.max(0, h - targetH)} cm)`, tone: 'info' },
          { label: 'Yıllık Kargo Tasarruf Fırsatı', value: annualSave > 0 ? tl(annualSave) : 'Optimal Koli ✓', tone: annualSave > 0 ? 'lime' : 'neutral' }
        ],
        insight: annualSave > 0
          ? `YAKALANDI! Koli sadece ${fraction.toFixed(2)} desi yüzünden üst baremden faturalanıyor. Yüksekliği ${targetH} cm yaparsanız yılda ${tl(annualSave)} kargo cebinizde kalır!`
          : `Koli ölçünüz desi baremini verimli kullanıyor (${rawDesi.toFixed(2)} desi).`,
        insightTone: annualSave > 0 ? 'lime' : 'info'
      };
    }
  },
  {
    id: 'etc-05-flash-coupon',
    sectorId: 'eticaret-pazaryeri',
    order: 5,
    title: 'Flaş İndirim + Satıcı Kuponu Kâr Kalkanı',
    shortDesc: 'Sepette %15 + 50₺ kupon çakıştığında (stacking) ürünün zarara düşüp düşmeyeceğini önceden simüle eder.',
    category: 'kar-maliyet',
    icon: 'flash_on',
    badge: 'Kupon Çakışma Kalkanı',
    fields: [
      { key: 'listPrice', label: 'Liste Fiyatı (₺)', type: 'number', defaultValue: 890, min: 50 },
      { key: 'flashPct', label: 'Kampanya / Flaş İndirim (%)', type: 'number', defaultValue: 15, min: 0, max: 50 },
      { key: 'couponTl', label: 'Üstüne Binen Satıcı Kuponu (₺)', type: 'number', defaultValue: 50, min: 0 },
      { key: 'totalCost', label: 'Alış + Komisyon + Kargo Toplamı (₺)', type: 'number', defaultValue: 640, min: 20 }
    ],
    evaluate: (v) => {
      const list = Math.max(50, num(v, 'listPrice', 890));
      const flash = Math.max(0, num(v, 'flashPct', 15));
      const coup = Math.max(0, num(v, 'couponTl', 50));
      const cost = Math.max(20, num(v, 'totalCost', 640));
      const finalPrice = Math.max(1, list * (1 - flash / 100) - coup);
      const net = finalPrice - cost;
      return {
        kpis: [
          { label: 'Kupon Sonrası Müşteri Fiyatı', value: tl(finalPrice), tone: 'info' },
          { label: 'Kalan Net Kazanç', value: tl(net), tone: net > 30 ? 'lime' : 'danger' },
          { label: 'Toplam Efektif İndirim', value: pct((1 - finalPrice / list) * 100), tone: 'warn' }
        ],
        insight: net <= 0
          ? `ALARM! Flaş indirim + kupon çakışınca ürün ${tl(Math.abs(net))} zarara düşüyor! Kampanya öncesi satıcı kuponunu bu SKU'da kapatın.`
          : `Kampanya güvenli; çakışma sonrası dahi sipariş başı ${tl(net)} net kâr bırakıyor.`,
        insightTone: net <= 0 ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'etc-06-stockout-shield',
    sectorId: 'eticaret-pazaryeri',
    order: 6,
    title: 'Güvenlik Stoğu & Buybox Kayıp (Stockout) Önleyici',
    shortDesc: 'Çok satan üründe stok bitip algoritma sıralamasını kaybetmemek için tedarik gününe göre sipariş eşiğini belirler.',
    category: 'ai-tahmin',
    icon: 'inventory',
    badge: 'Algoritma Koruması',
    fields: [
      { key: 'dailySales', label: 'Ortalama Günlük Satış (Adet)', type: 'number', defaultValue: 18, min: 1 },
      { key: 'leadDays', label: 'Üretim / Tedarik Süresi (Gün)', type: 'number', defaultValue: 12, min: 1 },
      { key: 'currentStock', label: 'Mevcut Depo Stoğu (Adet)', type: 'number', defaultValue: 190, min: 0 },
      { key: 'campaignMult', label: 'Kampanya Pik Katsayısı (Örn: 1.4)', type: 'number', defaultValue: 1.4, min: 1, max: 4, step: 0.1 }
    ],
    evaluate: (v) => {
      const daily = Math.max(1, num(v, 'dailySales', 18));
      const lead = Math.max(1, num(v, 'leadDays', 12));
      const stock = Math.max(0, num(v, 'currentStock', 190));
      const mult = Math.max(1, num(v, 'campaignMult', 1.4));
      const safety = Math.ceil(daily * lead * mult);
      const daysLeft = Math.floor(stock / daily);
      const urgent = stock <= safety;
      return {
        kpis: [
          { label: 'Stok Yetecek Gün', value: `${daysLeft} Gün`, tone: daysLeft <= lead ? 'danger' : 'lime' },
          { label: 'Sipariş Verme Eşiği', value: `${safety} Adet`, tone: 'info' },
          { label: 'Durum', value: urgent ? 'HEMEN SİPARİŞ VER!' : 'Güvende ✓', tone: urgent ? 'danger' : 'lime' }
        ],
        insight: urgent
          ? `Mevcut stok (${stock}) tedarik süresinde (${lead} gün) kampanya pikiyle tükenebilir! Buybox ve sıralamayı kaybetmemek için bugün ${Math.max(50, safety * 2 - stock)} adet sipariş geçin.`
          : `Stok güvenli; ${daysLeft - lead} gün sonra yeni alım planlayabilirsiniz.`,
        insightTone: urgent ? 'danger' : 'lime'
      };
    }
  },
  {
    id: 'etc-07-micro-export',
    sectorId: 'eticaret-pazaryeri',
    order: 7,
    title: 'Mikro İhracat (ETGB / Amazon EU-US) KDV İadesi & Kâr',
    shortDesc: 'Yurtdışına %0 KDV ile satışta döviz geliri, yurtdışı ekspres kargo ve KDV iade avantajıyla net kazancı hesaplar.',
    category: 'kar-maliyet',
    icon: 'public',
    badge: 'E-İhracat',
    fields: [
      { key: 'saleEur', label: 'Yurtdışı Satış Fiyatı (€)', type: 'number', defaultValue: 49, min: 5 },
      { key: 'eurRate', label: 'Euro Kuru (₺/€)', type: 'number', defaultValue: 42.5, min: 10, step: 0.5 },
      { key: 'buyCostTl', label: 'Ürün Maliyeti (KDV Hariç ₺)', type: 'number', defaultValue: 480, min: 10 },
      { key: 'intlShipEur', label: 'DHL/PTS Yurtdışı Kargo (€)', type: 'number', defaultValue: 13.5, min: 2, step: 0.5 }
    ],
    evaluate: (v) => {
      const eur = Math.max(5, num(v, 'saleEur', 49));
      const rate = Math.max(10, num(v, 'eurRate', 42.5));
      const buy = Math.max(10, num(v, 'buyCostTl', 480));
      const shipTl = Math.max(2, num(v, 'intlShipEur', 13.5)) * rate;
      const revTl = eur * rate;
      const mpFee = revTl * 0.15;
      const net = revTl - buy - shipTl - mpFee;
      const vatRefund = buy * 0.2;
      return {
        kpis: [
          { label: 'Döviz Geliri (₺)', value: tl(revTl), tone: 'info' },
          { label: 'Net İhracat Kârı (%0 KDV)', value: tl(net), tone: net > 150 ? 'lime' : 'warn' },
          { label: 'ETGB KDV İade Avantajı', value: `+${tl(vatRefund)}`, tone: 'lime' }
        ],
        insight: `ETGB mikro ihracatla %0 KDV + %50 gelir vergisi istisnası avantajıyla tek pakette ${tl(net)} net döviz kârı elde edersiniz!`,
        insightTone: 'lime'
      };
    }
  },
  {
    id: 'etc-08-shipping-label',
    sectorId: 'eticaret-pazaryeri',
    order: 8,
    title: 'Termal Kargo Gönderi Etiketi & Paketleme Fişi',
    shortDesc: '10×10 cm termal yazıcıya uygun kargo etiketi ve alıcı için canlı takip kodu (/track/:code) üretir.',
    category: 'otomasyon-belge',
    icon: 'print',
    badge: '10×10 Termal',
    fields: [
      { key: 'orderNo', label: 'Sipariş / Kargo Kodu', type: 'text', defaultValue: 'TY-9481203' },
      { key: 'buyer', label: 'Alıcı & İl/İlçe', type: 'text', defaultValue: 'Deniz Karaca · İzmir / Bornova' },
      { key: 'carrier', label: 'Kargo Firması & Desi', type: 'text', defaultValue: 'HepsiJet · 3 Desi' }
    ],
    evaluate: (v) => {
      const no = str(v, 'orderNo', 'TY-9481203').toUpperCase();
      const buyer = str(v, 'buyer', 'Deniz Karaca');
      const carrier = str(v, 'carrier', 'HepsiJet · 3 Desi');
      return {
        kpis: [
          { label: 'Kargo Kodu', value: no, tone: 'lime' },
          { label: 'Taşıyıcı', value: carrier, tone: 'info' },
          { label: 'Format', value: 'Termal Etiket Hazır', tone: 'neutral' }
        ],
        insight: `Etiket ve koli içi paketleme fişi hazır; ayrıca alıcı /track/${no} üzerinden kargo ve paket durumunu canlı görebilir.`,
        insightTone: 'lime',
        trackCode: no,
        printTitle: `KARGO GÖNDERİ ETİKETİ — ${no}`,
        printLines: [
          { label: 'SİPARİŞ / BARKOD', value: no },
          { label: 'ALICI & ŞEHİR', value: buyer },
          { label: 'KARGO & DESİ', value: carrier },
          { label: 'CANLI TAKİP', value: `/track/${no}` }
        ],
        bridge: { label: 'Alıcı Takip Ekranını Aç', route: `/track/${no}`, icon: 'qr_code_2' }
      };
    }
  },
  {
    id: 'etc-09-review-invite',
    sectorId: 'eticaret-pazaryeri',
    order: 9,
    title: 'Teslimat Sonrası 5 Yıldız Yorum & Tekrar Alım Mesajı',
    shortDesc: 'Ürünü teslim alan müşteriye nazik teşekkür + sonraki alışverişe özel kupon göndererek mağaza puanını yükseltir.',
    category: 'musteri-qr',
    icon: 'star_rate',
    badge: 'Mağaza Puanı 9.8+',
    fields: [
      { key: 'buyer', label: 'Müşteri Adı', type: 'text', defaultValue: 'Ebru Hanım' },
      { key: 'product', label: 'Aldığı Ürün', type: 'text', defaultValue: 'Ergonomik Laptop Standı' },
      { key: 'coupon', label: 'Teşekkür Kupon Kodu', type: 'text', defaultValue: 'TEKRAR10' }
    ],
    evaluate: (v) => {
      const buyer = str(v, 'buyer', 'Ebru Hanım');
      const prod = str(v, 'product', 'Laptop Standı');
      const coup = str(v, 'coupon', 'TEKRAR10');
      return {
        kpis: [
          { label: 'Yorum Artış Etkisi', value: '+3.2x Fotoğraflı Yorum', tone: 'lime' },
          { label: 'Kupon Kodu', value: coup, tone: 'info' },
          { label: 'Olumsuz Yorum Filtresi', value: 'Önce Destek Hattı', tone: 'neutral' }
        ],
        insight: `Önce "bir sorununuz varsa hemen çözelim" demek 1 yıldızlı yorumları %60 engeller, memnun müşterileri 5 yıldıza yönlendirir.`,
        insightTone: 'lime',
        whatsappMessage: `Merhaba ${buyer}, "${prod}" siparişiniz teslim edildi; güzel günlerde kullanın! Herhangi bir sorunuz veya eksiğiniz olursa doğrudan bize yazabilirsiniz. Memnun kaldıysanız yorumunuz bizim için çok değerli. Sonraki alışverişinizde ${coup} koduyla %10 indiriminiz hazır!`
      };
    }
  },
  {
    id: 'etc-10-penalty-appeal',
    sectorId: 'eticaret-pazaryeri',
    order: 10,
    title: 'Pazaryeri Haksız Ceza / Desi Farkı İtiraz Dilekçesi',
    shortDesc: 'Yanlış kargo desi kesintisi veya haksız gecikme cezası için satıcı destek merkezine hazır kanıtlı itiraz metni yazar.',
    category: 'otomasyon-belge',
    icon: 'support_agent',
    badge: 'Kesinti Geri Al',
    fields: [
      { key: 'platform', label: 'Pazaryeri', type: 'text', defaultValue: 'Trendyol Satıcı Paneli' },
      { key: 'orderNo', label: 'Sipariş No', type: 'text', defaultValue: '9842104451' },
      { key: 'disputedTl', label: 'Haksız Kesilen Tutar (₺)', type: 'number', defaultValue: 285, min: 10 },
      { key: 'reason', label: 'İtiraz Gerekçesi', type: 'text', defaultValue: 'Ürün 2 desi olmasına rağmen kargo 7 desi faturalamış (koli ölçüsü 25x20x12cm)' }
    ],
    evaluate: (v) => {
      const plat = str(v, 'platform', 'Trendyol');
      const no = str(v, 'orderNo', '9842104451');
      const amt = Math.max(10, num(v, 'disputedTl', 285));
      const reason = str(v, 'reason', 'Desi ölçüm hatası');
      return {
        kpis: [
          { label: 'Geri İstenecek Tutar', value: tl(amt), tone: 'lime' },
          { label: 'İtiraz Kanalı', value: plat.split(' ')[0], tone: 'info' },
          { label: 'Belge', value: 'Kopyala / Yazdır Hazır', tone: 'neutral' }
        ],
        insight: `Desi ve haksız ceza itirazlarının düzenli takibi orta ölçekli bir e-ticaret mağazasına yılda ₺25.000–₺80.000 geri kazandırır!`,
        insightTone: 'lime',
        whatsappMessage: `${plat} Satıcı Destek Talebi — Sipariş No: ${no}. Hakediş ekstresinde kesilen ${tl(amt)} tutarındaki kesintiye itiraz ediyoruz. Gerekçe: ${reason}. Kargo fişi ve ürün ölçüm fotoğrafı ektedir. Tutarın cari hesabımıza iadesini rica ederiz.`,
        printTitle: `PAZARYERİ KESİNTİ İTİRAZ TALEBİ — #${no}`,
        printLines: [
          { label: 'Platform', value: plat },
          { label: 'Sipariş No', value: no },
          { label: 'İtiraz Edilen Kesinti', value: tl(amt) },
          { label: 'Gerekçe', value: reason }
        ]
      };
    }
  }
];
