# Tablet Ortam Değişkenleri

Tablet PWA için gerekli ortam değişkenleri. `.env.local` dosyasına yazılmalıdır.

## Değişkenler

| Değişken | Zorunlu | Açıklama |
|----------|---------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase proje URL'si |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon/publishable key (sadece read) |
| `NEXT_PUBLIC_EDGE_FUNCTION_BASE_URL` | ✅ | Edge Function base URL |
| `NEXT_PUBLIC_SETUP_PIN` | ✅ | Tablet kurulum ekranı PIN'i |

## Örnek

```env
# Supabase (okuma için)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxx

# Edge Function (yazma için)
NEXT_PUBLIC_EDGE_FUNCTION_BASE_URL=https://xxxx.supabase.co

# Tablet Setup PIN
NEXT_PUBLIC_SETUP_PIN=1234
```

## Notlar

- Anon key sadece barbers ve service_packages okumak için kullanılır
- Tüm yazma işlemleri Edge Function üzerinden gider
- Service role key ASLA client'a konmaz
- Setup PIN basit bir korumadır — fiziksel erişim zaten tablet'e sınırlıdır
