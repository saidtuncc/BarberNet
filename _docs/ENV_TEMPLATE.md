# Ortam Değişkenleri (Environment Variables)

## Kurulum

1. `barbershop-dashboard/.env.local.example` dosyasını kopyalayın:
   ```bash
   cp .env.local.example .env.local
   ```

2. Aşağıdaki değerleri Supabase projenizden alıp `.env.local` dosyasına yapıştırın.

## Değişkenler

| Değişken | Açıklama | Nereden Alınır |
|----------|----------|----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje URL'si | Supabase Dashboard → Settings → API → URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon (public) key | Supabase Dashboard → Settings → API → anon key |
| `NEXT_PUBLIC_APP_URL` | Uygulama URL'si | Geliştirme: `http://localhost:3000` |

## Şablon

```env
NEXT_PUBLIC_SUPABASE_URL=(BURAYA EKLE)
NEXT_PUBLIC_SUPABASE_ANON_KEY=(BURAYA EKLE)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Önemli Notlar

- **`service_role` key kullanmayın.** Dashboard sadece `anon` key kullanır; RLS politikaları güvenliği sağlar.
- Tüm `NEXT_PUBLIC_` başlıklı değişkenler istemci tarafında (tarayıcıda) görünür.
- `.env.local` dosyası `.gitignore`'da olmalı ve repo'ya eklenmemeli.
