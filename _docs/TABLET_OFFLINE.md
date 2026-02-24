# Tablet Offline Queue Stratejisi

## Genel Bakış
Tablet, ağ bağlantısı kesilse bile satış kaydedebilir.
Başarısız gönderimler IndexedDB'de saklanır ve otomatik retry yapılır.

## Queue Yapısı (IndexedDB)

| Alan | Tip | Açıklama |
|------|-----|----------|
| `id` | string | `q_` + client_tx_id |
| `client_tx_id` | uuid | Satış idempotency key |
| `client_expense_id` | uuid \| null | Gider idempotency key |
| `payload` | object | submit_sale body |
| `created_at_local` | ISO string | Yerel kayıt zamanı |
| `retry_count` | number | Deneme sayısı |
| `status` | pending \| synced | Durum |

## Retry Stratejisi

```
Bekleme süreleri: 2s → 4s → 8s → 16s → 32s → 60s (max)
```

- Üstel geri çekilme (exponential backoff)
- `online` event'inde anında retry
- Başarılı → IndexedDB'den sil
- Duplicate (409) → başarı say, sil
- Başarısız → retry_count++ ve tekrar dene

## Idempotency Kuralları

1. **client_tx_id** ilk denemede üretilir, retry'larda aynı kalır
2. **client_expense_id** aynı şekilde sabit kalır
3. Edge Function duplicate tespit ederse mevcut kaydı döndürür
4. Tablet 409'u başarı olarak kabul eder

## UI Gösterimi

- Header'da `Bekleyen: N` badge gösterilir (N > 0 ise)
- Yeşil/kırmızı online/offline dot
- Başarısız gönderimde: `Kaydedildi (Beklemede)` toast mesajı
- Berber açısından: her zaman ✅ görür, senkron arka planda yapılır

## Veri Kaybı Önleme

- IndexedDB tarayıcı kapansa bile kalıcıdır
- Tablet yeniden açıldığında queue otomatik işlenir
- Her payload tam (token, barber, packages, expense) saklanır
