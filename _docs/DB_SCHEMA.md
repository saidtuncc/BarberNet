# Veritabanı Şeması (Database Schema)

## Tablolar

### organizations
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | Organizasyon ID |
| name | text | Organizasyon adı |
| created_at | timestamptz | Oluşturulma tarihi |

### branches
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | Şube ID |
| org_id | uuid FK | Organizasyon |
| name | text | Şube adı |
| is_active | bool | Aktif mi? |
| created_at | timestamptz | Oluşturulma tarihi |

### barbers
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | Berber ID |
| org_id | uuid FK | Organizasyon |
| branch_id | uuid FK | Şube |
| name | text | Berber adı |
| is_active | bool | Aktif mi? |
| created_at | timestamptz | Oluşturulma tarihi |

### user_memberships
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| user_id | uuid | Kullanıcı |
| org_id | uuid | Organizasyon |
| branch_id | uuid (nullable) | Şube (null = tüm şubeler, org_admin) |
| role | user_role | Rol |
| created_at | timestamptz | Oluşturulma |

### transactions
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | İşlem ID |
| org_id | uuid FK | Organizasyon |
| branch_id | uuid FK | Şube |
| barber_id | uuid FK | Berber |
| client_tx_id | uuid | İstemci tarafı ID (idempotency) |
| amount_kurus | int | Tutar (kuruş, >0) |
| extra_amount_kurus | int (nullable) | Ekstra tutar (≥0) |
| pay_method | payment_method | Ödeme yöntemi |
| tx_type | tx_type | İşlem tipi (sale/refund/void) |
| source | tx_source | Kaynak (tablet/dashboard) |
| created_at | timestamptz | Tarih |
| created_by | uuid (nullable) | Oluşturan kullanıcı |
| note | text (nullable) | Not |

**Unique constraint:** `(org_id, client_tx_id)`

### expenses
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | Gider ID |
| org_id | uuid FK | Organizasyon |
| branch_id | uuid FK | Şube |
| amount_kurus | int | Tutar (kuruş, >0) |
| pay_method | payment_method | Ödeme yöntemi |
| source | tx_source | Kaynak |
| created_at | timestamptz | Tarih |
| created_by | uuid (nullable) | Oluşturan |
| note | text (nullable) | Açıklama |

### service_packages
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| id | uuid PK | Paket ID |
| org_id | uuid FK | Organizasyon |
| name | text | Paket adı |
| price_kurus | int | Fiyat (≥0) |
| is_active | bool | Aktif mi? |
| sort_order | int | Sıralama |
| created_at | timestamptz | Oluşturulma |

**Unique constraint:** `(org_id, name)`

### transaction_packages
| Kolon | Tip | Açıklama |
|-------|-----|----------|
| transaction_id | uuid FK | İşlem (cascade delete) |
| package_id | uuid FK | Paket (restrict delete) |
| qty | int | Adet |
| unit_price_kurus | int | Anlık fiyat (snapshot) |
| created_at | timestamptz | Oluşturulma |

**PK:** `(transaction_id, package_id)`

## Enum Tipler

| Enum | Değerler |
|------|----------|
| payment_method | `cash`, `pos`, `iban` |
| tx_type | `sale`, `refund`, `void` |
| tx_source | `tablet`, `dashboard` |
| user_role | `org_admin`, `branch_manager`, `terminal` |

## Net Gelir Hesaplama Kuralı

```
Net Ciro = SUM(sale.amount_kurus) - SUM(refund.amount_kurus) - SUM(void.amount_kurus)
Net Kâr  = Net Ciro - Toplam Gider
```

- `void` işlemler `refund` gibi cirodan düşülür.
- Giderler şube bazındadır, berbere atfedilmez.
- `transaction_packages.unit_price_kurus` anlık fiyat snapshot'ıdır; paket fiyat değişiklikleri geçmişi etkilemez.

## Zaman Dilimi

- Tüm tarihler `timestamptz` olarak saklanır.
- Gösterim ve filtreleme **Europe/Istanbul** (UTC+3) ile yapılır.
