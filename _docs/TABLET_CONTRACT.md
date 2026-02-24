# Tablet Edge Function Sözleşmesi

## 1) POST /functions/v1/get_config

Token ile şube konfigürasyonunu, berberleri ve paketleri çeker.

### Request
```json
{
  "token": "hex-kiosk-token-string"
}
```

### Response (200)
```json
{
  "ok": true,
  "org_id": "uuid",
  "branch_id": "uuid",
  "branch_name": "Kadıköy Şube",
  "barbers": [
    { "id": "uuid", "name": "Ahmet", "is_active": true }
  ],
  "packages": [
    { "id": "uuid", "name": "Saç Kesimi", "price_kurus": 15000, "is_active": true, "sort_order": 1 }
  ]
}
```

### Hata Yanıtları
| HTTP | error | Açıklama |
|------|-------|----------|
| 400 | `token_required` | Token gönderilmedi |
| 401 | `invalid_token` | Token geçersiz veya devre dışı |
| 500 | `*_failed` | Sunucu hatası |

---

## 2) POST /functions/v1/submit_sale

Satış kaydı + opsiyonel gider oluşturur.

### Request
```json
{
  "token": "hex-kiosk-token-string",
  "client_tx_id": "uuid (idempotency)",
  "barber_id": "uuid",
  "package_ids": ["uuid", "uuid"],
  "pay_method": "cash | pos",
  "expense": {
    "client_expense_id": "uuid (idempotency)",
    "amount_tl": 50,
    "note": "Temizlik malzemesi"
  }
}
```

> `expense` opsiyoneldir. `amount_tl` tam sayı TL'dir (kuruş değil).

### Response (200)
```json
{
  "ok": true,
  "transaction_id": "uuid",
  "expense_id": "uuid | null"
}
```

### Hata Yanıtları
| HTTP | error | Açıklama |
|------|-------|----------|
| 400 | `*_required` | Eksik alan |
| 400 | `barber_inactive_or_missing` | Berber bulunamadı/pasif |
| 401 | `invalid_token` | Token geçersiz |
| 403 | `barber_not_in_branch` | Berber bu şubeye ait değil |
| 500 | `tx_insert_failed` | DB hatası |

## Idempotency

- `client_tx_id`: Her satış denemesinde aynı UUID. Retry'da değişmez.
- `client_expense_id`: Her gider denemesinde aynı UUID. Retry'da değişmez.
- DB'de duplicate insert → Edge Function mevcut kaydı döndürür (başarı sayılır).
