-- =====================================================
-- MYK Group — RLS Düzeltmesi (Infinite Recursion Fix)
-- Bu SQL'i Supabase Dashboard > SQL Editor'de çalıştırın
-- =====================================================

-- ========== 1. ESKİ POLİTİKALARI TEMİZLE ==========
-- user_memberships
DROP POLICY IF EXISTS "Kullanıcılar kendi üyeliklerini görebilir" ON user_memberships;
DROP POLICY IF EXISTS "Yöneticiler üyelik ekleyebilir" ON user_memberships;

-- organizations
DROP POLICY IF EXISTS "Üyeler kendi organizasyonunu görebilir" ON organizations;
DROP POLICY IF EXISTS "Üyeler organizasyona veri ekleyebilir" ON organizations;

-- branches
DROP POLICY IF EXISTS "Üyeler şubeleri görebilir" ON branches;
DROP POLICY IF EXISTS "Yöneticiler şube oluşturabilir" ON branches;
DROP POLICY IF EXISTS "Yöneticiler şube güncelleyebilir" ON branches;

-- barbers
DROP POLICY IF EXISTS "Üyeler berberleri görebilir" ON barbers;
DROP POLICY IF EXISTS "Yöneticiler berber ekleyebilir" ON barbers;
DROP POLICY IF EXISTS "Yöneticiler berber güncelleyebilir" ON barbers;

-- transactions
DROP POLICY IF EXISTS "Üyeler işlemleri görebilir" ON transactions;
DROP POLICY IF EXISTS "Üyeler işlem ekleyebilir" ON transactions;

-- expenses
DROP POLICY IF EXISTS "Üyeler giderleri görebilir" ON expenses;
DROP POLICY IF EXISTS "Üyeler gider ekleyebilir" ON expenses;

-- service_packages
DROP POLICY IF EXISTS "Üyeler paketleri görebilir" ON service_packages;
DROP POLICY IF EXISTS "Yöneticiler paket ekleyebilir" ON service_packages;
DROP POLICY IF EXISTS "Yöneticiler paket güncelleyebilir" ON service_packages;

-- transaction_packages
DROP POLICY IF EXISTS "Üyeler paket detaylarını görebilir" ON transaction_packages;


-- ========== 2. SECURITY DEFINER HELPER FONKSİYONU ==========
-- Bu fonksiyon RLS bypass ile user_memberships'ten org_id'leri döner
-- Böylece diğer tabloların politikaları infinite recursion'a düşmez.

CREATE OR REPLACE FUNCTION public.get_my_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT org_id FROM user_memberships WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_branch_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT branch_id FROM user_memberships WHERE user_id = auth.uid() AND branch_id IS NOT NULL;
$$;


-- ========== 3. YENİ RLS POLİTİKALARI ==========

-- user_memberships: Doğrudan user_id = auth.uid() (kendi kendine alt sorgu YOK)
CREATE POLICY "users_read_own_memberships"
  ON user_memberships FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "users_insert_memberships"
  ON user_memberships FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- organizations: Helper fonksiyon ile
CREATE POLICY "members_read_org"
  ON organizations FOR SELECT
  USING (id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_org"
  ON organizations FOR INSERT
  WITH CHECK (true);

-- branches
CREATE POLICY "members_read_branches"
  ON branches FOR SELECT
  USING (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_branches"
  ON branches FOR INSERT
  WITH CHECK (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_update_branches"
  ON branches FOR UPDATE
  USING (org_id IN (SELECT get_my_org_ids()));

-- barbers
CREATE POLICY "members_read_barbers"
  ON barbers FOR SELECT
  USING (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_barbers"
  ON barbers FOR INSERT
  WITH CHECK (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_update_barbers"
  ON barbers FOR UPDATE
  USING (org_id IN (SELECT get_my_org_ids()));

-- transactions
CREATE POLICY "members_read_transactions"
  ON transactions FOR SELECT
  USING (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_transactions"
  ON transactions FOR INSERT
  WITH CHECK (org_id IN (SELECT get_my_org_ids()));

-- expenses
CREATE POLICY "members_read_expenses"
  ON expenses FOR SELECT
  USING (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_expenses"
  ON expenses FOR INSERT
  WITH CHECK (org_id IN (SELECT get_my_org_ids()));

-- service_packages
CREATE POLICY "members_read_packages"
  ON service_packages FOR SELECT
  USING (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_insert_packages"
  ON service_packages FOR INSERT
  WITH CHECK (org_id IN (SELECT get_my_org_ids()));

CREATE POLICY "members_update_packages"
  ON service_packages FOR UPDATE
  USING (org_id IN (SELECT get_my_org_ids()));

-- transaction_packages (join through transactions)
CREATE POLICY "members_read_tx_packages"
  ON transaction_packages FOR SELECT
  USING (
    transaction_id IN (
      SELECT id FROM transactions WHERE org_id IN (SELECT get_my_org_ids())
    )
  );


-- ========== 4. DOĞRULAMA ==========
SELECT 'RLS politikaları başarıyla güncellendi.' AS durum;

-- Tabloların RLS durumunu kontrol et
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('organizations','user_memberships','branches','barbers','transactions','expenses','service_packages','transaction_packages')
ORDER BY tablename;
