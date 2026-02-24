# Raporlama Sorguları (Reporting Queries)

Bu belge, dashboard'un kullandığı temel SQL agrega sorgularını açıklar.

## 1. Net Ciro Hesaplama

```sql
SELECT
  SUM(CASE
    WHEN tx_type = 'sale' THEN amount_kurus
    WHEN tx_type IN ('refund', 'void') THEN -amount_kurus
    ELSE 0
  END) AS net_revenue_kurus
FROM transactions
WHERE org_id = :org_id
  AND created_at >= :from_date
  AND created_at <= :to_date
  AND (:branch_id IS NULL OR branch_id = :branch_id);
```

## 2. Ödeme Yöntemi Dağılımı (Ciro)

```sql
SELECT
  pay_method,
  SUM(CASE
    WHEN tx_type = 'sale' THEN amount_kurus
    ELSE -amount_kurus
  END) AS net_kurus
FROM transactions
WHERE org_id = :org_id
  AND created_at BETWEEN :from AND :to
GROUP BY pay_method;
```

## 3. Gider Toplamları

```sql
SELECT
  pay_method,
  SUM(amount_kurus) AS total_kurus
FROM expenses
WHERE org_id = :org_id
  AND created_at BETWEEN :from AND :to
  AND (:branch_id IS NULL OR branch_id = :branch_id)
GROUP BY pay_method;
```

## 4. Net Kâr

```
Net Kâr = Net Ciro (sorgu #1) - Toplam Gider (sorgu #3'teki SUM)
```

## 5. Şube Performansı

```sql
-- Ciro
SELECT branch_id,
  SUM(CASE WHEN tx_type='sale' THEN amount_kurus ELSE -amount_kurus END) AS net_rev,
  COUNT(*) FILTER (WHERE tx_type='sale') AS sales_count
FROM transactions
WHERE org_id = :org_id AND created_at BETWEEN :from AND :to
GROUP BY branch_id;

-- Gider
SELECT branch_id, SUM(amount_kurus) AS total_exp
FROM expenses
WHERE org_id = :org_id AND created_at BETWEEN :from AND :to
GROUP BY branch_id;
```

## 6. Berber Performansı

```sql
SELECT barber_id,
  SUM(CASE WHEN tx_type='sale' THEN amount_kurus ELSE -amount_kurus END) AS net_rev,
  COUNT(*) FILTER (WHERE tx_type='sale') AS sales_count,
  AVG(CASE WHEN tx_type='sale' THEN amount_kurus END) AS avg_ticket
FROM transactions
WHERE org_id = :org_id AND created_at BETWEEN :from AND :to
  AND (:branch_id IS NULL OR branch_id = :branch_id)
GROUP BY barber_id;
```

## 7. Günlük Ciro Trendi

```sql
SELECT
  (created_at AT TIME ZONE 'Europe/Istanbul')::date AS day,
  SUM(CASE WHEN tx_type='sale' THEN amount_kurus ELSE -amount_kurus END) AS net_kurus
FROM transactions
WHERE org_id = :org_id AND created_at BETWEEN :from AND :to
GROUP BY day
ORDER BY day;
```

## 8. İşlem Logları (Keyset Pagination)

```sql
SELECT t.*, b.name AS branch_name, br.name AS barber_name
FROM transactions t
  JOIN branches b ON b.id = t.branch_id
  JOIN barbers br ON br.id = t.barber_id
WHERE t.org_id = :org_id
  AND t.created_at BETWEEN :from AND :to
  AND (t.created_at, t.id) < (:cursor_created_at, :cursor_id)  -- keyset
ORDER BY t.created_at DESC, t.id DESC
LIMIT 31;  -- 30 + 1 to check hasMore
```

## Notlar

- Tüm tutarlar **kuruş** (1 TL = 100 kuruş) cinsindendir.
- Tarih filtreleri **Europe/Istanbul** zaman diliminde uygulanır.
- `void` işlemler `refund` gibi muamele görür (cirodan düşülür).
- Giderler berbere atfedilmez, sadece şube bazındadır.
