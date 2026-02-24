# Dashboard Kullanım Kılavuzu

## Genel Bilgi

Berber salonu zinciri yönetim paneli. Nakit/POS/IBAN gelir-gider takibi ve raporlama sistemi.

## Roller

| Rol | Açıklama | Yetkiler |
|-----|----------|----------|
| **Yönetici** (org_admin) | Tüm organizasyonu yönetir | Tüm şubeler, tüm veriler, kullanıcı yönetimi |
| **Şube Müdürü** (branch_manager) | Kendi şubesini yönetir | Atandığı şube(ler)in verileri |

## Sayfalar

### 1. Genel Bakış (`/`)
Ana KPI'lar: Toplam Ciro, Satış, İade, İptal, Gider, Net Kâr. Ödeme yöntemi dağılımı (Nakit/POS/IBAN). Günlük ciro trendi.

### 2. İşlem Logları (`/islem-loglari`)
Satış ve gider işlemlerinin birleşik zaman akışı. Filtreleme: tip, ödeme yöntemi, berber, tarih aralığı. Sayfalama.

### 3. Şube Performansı (`/sube-performansi`)
Şubelerin karşılaştırmalı performans tablosu: net ciro, satış sayısı, gider, kâr.

### 4. Berber Performansı (`/berber-performansi`)
Berberlerin satış katkısı, ortalama fiş tutarı. Giderler berbere atfedilmez.

### 5. Giderler (`/giderler`)
Gider listesi ve yeni gider ekleme. Ödeme yöntemi bazında toplam.

### 6. Menü / Paketler (`/menu`)
Hizmet paketleri CRUD. Fiyat değişiklikleri geçmiş işlemleri etkilemez.

### 7. Şubeler (`/subeler`)
Şube oluşturma, düzenleme, aktifleştirme/pasifleştirme.

### 8. Ayarlar (`/ayarlar`)
Hesap bilgileri, yetkiler, çıkış.

## Üst Bar

- **Şube Seçici**: Yönetici "Tüm Şubeler" + her şubeyi görebilir; müdür sadece kendi şubesini.
- **Tarih Aralığı**: Bugün, Dün, Bu Hafta, Bu Ay presetleri + özel tarih.
- **Arama**: Log kayıtlarında arama.

## Yerel Çalıştırma

```bash
cd barbershop-dashboard
cp .env.local.example .env.local
# .env.local'ı Supabase bilgileriyle doldurun
npm install
npm run dev
```

Tarayıcıda: http://localhost:3000
