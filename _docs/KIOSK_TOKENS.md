# Kiosk Token Yönetimi

## Tablo: `branch_kiosks`

```sql
CREATE TABLE IF NOT EXISTS public.branch_kiosks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id),
  branch_id uuid NOT NULL REFERENCES branches(id),
  token_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_branch_kiosks_token ON branch_kiosks(token_hash);
CREATE INDEX idx_branch_kiosks_branch ON branch_kiosks(branch_id);

-- RLS
ALTER TABLE branch_kiosks ENABLE ROW LEVEL SECURITY;

-- Sadece service_role erişebilir (Edge Function)
-- Anon/authenticated kullanıcılar bu tabloyu göremez
```

## Token Oluşturma

Her şube için bir kiosk token oluşturun:

```sql
-- 1. Rastgele token üret (SQL ile)
SELECT encode(gen_random_bytes(32), 'hex') AS new_token;
-- Sonuç: "a1b2c3d4e5f6..." (64 karakter hex string)

-- 2. Token'ı kaydet (hash'leyerek)
INSERT INTO branch_kiosks (org_id, branch_id, token_hash)
VALUES (
  'ORG_ID_BURAYA',
  'BRANCH_ID_BURAYA',
  encode(sha256(decode('TOKEN_BURAYA', 'hex')), 'hex')
);
```

### Hızlı Yöntem (Tüm Şubeler İçin)

```sql
-- Tüm aktif şubeler için token oluştur
DO $$
DECLARE
  b RECORD;
  raw_token TEXT;
BEGIN
  FOR b IN SELECT id, org_id, name FROM branches WHERE is_active = true LOOP
    raw_token := encode(gen_random_bytes(32), 'hex');
    INSERT INTO branch_kiosks (org_id, branch_id, token_hash)
    VALUES (b.org_id, b.id, encode(sha256(decode(raw_token, 'hex')), 'hex'));
    RAISE NOTICE 'Şube: % | Token: %', b.name, raw_token;
  END LOOP;
END $$;
```

> ⚠️ Token'ları not edin! Hash'lenmiş hali DB'de saklanır, plaintext tekrar elde edilemez.

## Token Kullanımı

1. Supabase SQL Editor'de token oluşturun
2. Her tablet'in `/setup` sayfasında ilgili token'ı yapıştırın
3. Tablet, Edge Function'a her istekte bu token'ı gönderir
4. Edge Function, token'ı SHA-256 hash'leyip `branch_kiosks` tablosunda arar

## Token Döndürme (Rotation)

Bir şubenin token'ını yenilemek için:

```sql
-- 1. Eski token'ı devre dışı bırak
UPDATE branch_kiosks SET is_active = false
WHERE branch_id = 'BRANCH_ID';

-- 2. Yeni token oluştur
INSERT INTO branch_kiosks (org_id, branch_id, token_hash)
VALUES ('ORG_ID', 'BRANCH_ID', encode(sha256(decode('YENI_TOKEN', 'hex')), 'hex'));
```

Ardından tablet'in `/setup` sayfasına gidip yeni token'ı girin.

## Güvenlik Kuralları

- Token plaintext olarak SADECE tablet localStorage'da saklanır
- DB'de SHA-256 hash olarak saklanır
- HTTPS üzerinden iletilir
- Her şube için ayrı token
- Token sızdırılırsa: devre dışı bırak + yenisini oluştur
