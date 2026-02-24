-- =====================================================
-- MYK Group Barbershop Dashboard — Veritabanı Başlangıç
-- Bu SQL'i Supabase Dashboard > SQL Editor'de çalıştırın
-- =====================================================

-- ========== 1. RLS POLİTİKALARI ==========
-- Kullanıcıların kendi verilerini okumasını sağlar

-- organizations: Üyeler kendi org'unu görebilir
CREATE POLICY IF NOT EXISTS "Üyeler kendi organizasyonunu görebilir"
  ON organizations FOR SELECT
  USING (
    id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Üyeler organizasyona veri ekleyebilir"
  ON organizations FOR INSERT
  WITH CHECK (true);

-- user_memberships: Kullanıcılar kendi üyeliklerini görebilir
CREATE POLICY IF NOT EXISTS "Kullanıcılar kendi üyeliklerini görebilir"
  ON user_memberships FOR SELECT
  USING (user_id = auth.uid());

-- branches: Kullanıcılar kendi org'unun şubelerini görebilir
CREATE POLICY IF NOT EXISTS "Üyeler şubeleri görebilir"
  ON branches FOR SELECT
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler şube oluşturabilir"
  ON branches FOR INSERT
  WITH CHECK (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler şube güncelleyebilir"
  ON branches FOR UPDATE
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

-- barbers: Org üyeleri berberleri görebilir
CREATE POLICY IF NOT EXISTS "Üyeler berberleri görebilir"
  ON barbers FOR SELECT
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler berber ekleyebilir"
  ON barbers FOR INSERT
  WITH CHECK (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler berber güncelleyebilir"
  ON barbers FOR UPDATE
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

-- transactions: Org üyeleri işlemleri görebilir
CREATE POLICY IF NOT EXISTS "Üyeler işlemleri görebilir"
  ON transactions FOR SELECT
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Üyeler işlem ekleyebilir"
  ON transactions FOR INSERT
  WITH CHECK (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

-- expenses: Org üyeleri giderleri görebilir
CREATE POLICY IF NOT EXISTS "Üyeler giderleri görebilir"
  ON expenses FOR SELECT
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Üyeler gider ekleyebilir"
  ON expenses FOR INSERT
  WITH CHECK (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

-- service_packages: Org üyeleri paketleri görebilir
CREATE POLICY IF NOT EXISTS "Üyeler paketleri görebilir"
  ON service_packages FOR SELECT
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler paket ekleyebilir"
  ON service_packages FOR INSERT
  WITH CHECK (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

CREATE POLICY IF NOT EXISTS "Yöneticiler paket güncelleyebilir"
  ON service_packages FOR UPDATE
  USING (
    org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
  );

-- transaction_packages: Org üyeleri görebilir
CREATE POLICY IF NOT EXISTS "Üyeler paket detaylarını görebilir"
  ON transaction_packages FOR SELECT
  USING (
    transaction_id IN (
      SELECT id FROM transactions
      WHERE org_id IN (SELECT org_id FROM user_memberships WHERE user_id = auth.uid())
    )
  );

-- user_memberships: Yöneticiler üyelik ekleyebilir
CREATE POLICY IF NOT EXISTS "Yöneticiler üyelik ekleyebilir"
  ON user_memberships FOR INSERT
  WITH CHECK (
    org_id IN (
      SELECT org_id FROM user_memberships WHERE user_id = auth.uid() AND role = 'org_admin'
    )
    OR user_id = auth.uid()
  );


-- ========== 2. TEMEL VERİ ==========

-- Organizasyon
INSERT INTO organizations (name) VALUES ('MYK Group')
ON CONFLICT DO NOTHING;

-- Admin üyeliği
INSERT INTO user_memberships (user_id, org_id, role)
SELECT
  '178727e7-160e-426f-bc4a-ec59e6d07b18',
  id,
  'org_admin'
FROM organizations WHERE name = 'MYK Group'
ON CONFLICT DO NOTHING;

-- Şube müdürü üyeliği (şubesiz, sonra şube atanacak)
-- Önce bir şube oluşturulmalı

-- Örnek şubeler
INSERT INTO branches (org_id, name)
SELECT id, 'Merkez Şube' FROM organizations WHERE name = 'MYK Group'
ON CONFLICT DO NOTHING;

INSERT INTO branches (org_id, name)
SELECT id, 'Kadıköy Şube' FROM organizations WHERE name = 'MYK Group'
ON CONFLICT DO NOTHING;

-- Şube müdürünü Kadıköy Şube'ye ata
INSERT INTO user_memberships (user_id, org_id, branch_id, role)
SELECT
  '909268d6-57b2-4dd0-bfba-816dba14f4a7',
  b.org_id,
  b.id,
  'branch_manager'
FROM branches b
JOIN organizations o ON o.id = b.org_id
WHERE o.name = 'MYK Group' AND b.name = 'Kadıköy Şube'
ON CONFLICT DO NOTHING;

-- Örnek berberler
INSERT INTO barbers (org_id, branch_id, name)
SELECT b.org_id, b.id, 'Ahmet'
FROM branches b JOIN organizations o ON o.id = b.org_id
WHERE o.name = 'MYK Group' AND b.name = 'Merkez Şube'
ON CONFLICT DO NOTHING;

INSERT INTO barbers (org_id, branch_id, name)
SELECT b.org_id, b.id, 'Mehmet'
FROM branches b JOIN organizations o ON o.id = b.org_id
WHERE o.name = 'MYK Group' AND b.name = 'Merkez Şube'
ON CONFLICT DO NOTHING;

INSERT INTO barbers (org_id, branch_id, name)
SELECT b.org_id, b.id, 'Can'
FROM branches b JOIN organizations o ON o.id = b.org_id
WHERE o.name = 'MYK Group' AND b.name = 'Kadıköy Şube'
ON CONFLICT DO NOTHING;

INSERT INTO barbers (org_id, branch_id, name)
SELECT b.org_id, b.id, 'Emre'
FROM branches b JOIN organizations o ON o.id = b.org_id
WHERE o.name = 'MYK Group' AND b.name = 'Kadıköy Şube'
ON CONFLICT DO NOTHING;

-- ========== 3. DOĞRULAMA ==========
SELECT 'organizations' AS tablo, count(*) AS kayit FROM organizations
UNION ALL
SELECT 'user_memberships', count(*) FROM user_memberships
UNION ALL
SELECT 'branches', count(*) FROM branches
UNION ALL
SELECT 'barbers', count(*) FROM barbers;
