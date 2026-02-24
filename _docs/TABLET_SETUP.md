# Tablet Kurulum Rehberi

## Ön Koşullar
1. Kiosk token oluşturulmuş olmalı (bkz: `KIOSK_TOKENS.md`)
2. Edge Functions deploy edilmiş olmalı (`get_config`, `submit_sale`)
3. Tablet'te Chrome/Edge tarayıcı yüklü olmalı

## Kurulum (Her Tablet İçin)

### 1. Uygulamayı Aç
```
https://[DEPLOY_URL]/setup
```

### 2. PIN Gir
Kurulum PIN'ini girin (`.env.local` → `NEXT_PUBLIC_SETUP_PIN`).

### 3. Token Yapıştır
Supabase'den oluşturduğunuz kiosk token'ı yapıştırın.
Token, `get_config` Edge Function'a gönderilerek doğrulanır.

### 4. Kaydet
- Geçerli token → şube adı, berberler, paketler otomatik yüklenir
- Geçersiz token → "Token geçersiz" hatası

### 5. PWA Olarak Kur
Chrome: Menü → "Ana ekrana ekle" → Tam ekran kiosk modu

## Sıfırlama
1. `/setup` adresine git
2. PIN gir
3. "Mevcut Kurulumu Sıfırla" butonuna bas

## Ortam Değişkenleri
| Değişken | Açıklama |
|----------|----------|
| `NEXT_PUBLIC_EDGE_FUNCTION_BASE_URL` | Supabase Edge Function URL |
| `NEXT_PUBLIC_SETUP_PIN` | Kurulum PIN'i |
