# Edge Function Spesifikasyonu

## Fonksiyon: `submit_sale`

Tablet kiosk'tan gelen satış (ve opsiyonel gider) verilerini doğrulayıp veritabanına yazar.

## Doğrulama Sırası

```
1. branch_token → branch_kiosks tablosundan doğrula
   → token_hash eşleşmeli, is_active = true
   → org_id ve branch_id çıkar

2. branch_id payload ile eşleşmeli

3. barber_id doğrula:
   → barbers tablosunda var mı?
   → branch_id eşleşiyor mu?
   → is_active = true mi?

4. packages doğrula (her biri için):
   → service_packages tablosunda var mı?
   → org_id eşleşiyor mu?
   → is_active = true mi?
   → unit_price_kurus ≥ 0 mi?

5. total_amount_kurus = SUM(package.unit_price_kurus * qty) eşitliğini doğrula

6. pay_method ∈ {'cash', 'pos'}

7. Expense varsa:
   → amount_kurus > 0
   → note boş değil
```

## Veritabanı Yazma (Atomik Transaction)

```sql
BEGIN;

-- 1. Satış kaydı
INSERT INTO transactions (
  org_id, branch_id, barber_id, client_tx_id,
  amount_kurus, pay_method, tx_type, source
) VALUES (
  :org_id, :branch_id, :barber_id, :client_tx_id,
  :total_amount_kurus, :pay_method, 'sale', 'tablet'
)
ON CONFLICT (org_id, client_tx_id) DO NOTHING
RETURNING id;

-- Eğer insert yapılmadıysa (duplicate) → 409 döndür

-- 2. Paket detayları
INSERT INTO transaction_packages (
  transaction_id, package_id, qty, unit_price_kurus
) VALUES
  (:tx_id, :pkg1_id, :pkg1_qty, :pkg1_price),
  (:tx_id, :pkg2_id, :pkg2_qty, :pkg2_price),
  ...;

-- 3. Gider (opsiyonel)
IF expense EXISTS THEN
  INSERT INTO expenses (
    org_id, branch_id, amount_kurus, pay_method,
    source, note, entered_by_barber_id
  ) VALUES (
    :org_id, :branch_id, :expense_amount_kurus, :pay_method,
    'tablet', :expense_note, :barber_id
  );
END IF;

COMMIT;
```

## Hata Kodları

| HTTP | Durum | Açıklama |
|------|-------|----------|
| 200 | Başarılı | Satış kaydedildi |
| 400 | Validation hatası | Eksik/geçersiz alan |
| 401 | Token geçersiz | Kiosk token eşleşmedi |
| 409 | Duplicate | client_tx_id zaten var (idempotency) |
| 500 | Internal error | DB hatası |

## Token Doğrulama Pseudo-code

```
function validateToken(token, branch_id):
  hash = SHA256(token)
  row = SELECT * FROM branch_kiosks
    WHERE token_hash = hash
    AND branch_id = branch_id
    AND is_active = true
  if !row: return { error: 401 }
  return { org_id: row.org_id, branch_id: row.branch_id }
```

## Güvenlik Notları

- Edge Function service_role key kullanır (client'a asla açılmaz)
- Token plaintext olarak iletilir (HTTPS üzerinden)
- Token hash'i veritabanında saklanır (SHA-256)
- Rate limiting önerilir (opsiyonel)
