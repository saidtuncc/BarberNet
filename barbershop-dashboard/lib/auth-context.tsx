'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User, Session } from '@supabase/supabase-js';
import type { UserMembership, Branch, Organization, UserRole } from '@/types/db';

interface AuthState {
    user: User | null;
    session: Session | null;
    memberships: UserMembership[];
    currentOrg: Organization | null;
    currentRole: UserRole | null;
    allowedBranches: Branch[];
    allBranches: Branch[];
    loading: boolean;
    /** True when user is authenticated but has zero memberships — no role assigned */
    noMemberships: boolean;
    signOut: () => Promise<void>;
    refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
    user: null,
    session: null,
    memberships: [],
    currentOrg: null,
    currentRole: null,
    allowedBranches: [],
    allBranches: [],
    loading: true,
    noMemberships: false,
    signOut: async () => { },
    refresh: async () => { },
});

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [memberships, setMemberships] = useState<UserMembership[]>([]);
    const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
    const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
    const [allowedBranches, setAllowedBranches] = useState<Branch[]>([]);
    const [allBranches, setAllBranches] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);
    const [noMemberships, setNoMemberships] = useState(false);

    const supabase = createClient();

    const loadUserData = useCallback(async (userId: string) => {
        // Fetch memberships
        const { data: membershipData, error: membershipError } = await supabase
            .from('user_memberships')
            .select('user_id, org_id, branch_id, role, created_at')
            .eq('user_id', userId);

        if (membershipError) {
            console.error(
                `[AuthContext] user_memberships sorgusu başarısız.\n` +
                `  user_id: ${userId}\n` +
                `  Tablo: user_memberships\n` +
                `  Filtre: user_id = ${userId}\n` +
                `  Hata: ${membershipError.message} (code: ${membershipError.code})`
            );
        }

        const ms = (membershipData || []) as UserMembership[];
        setMemberships(ms);

        if (ms.length === 0) {
            // CRITICAL: Do NOT default to any role. Show blocking screen.
            console.error(
                `[AuthContext] Kullanıcı için yetkilendirme bulunamadı.\n` +
                `  user_id: ${userId}\n` +
                `  Sorgu: user_memberships WHERE user_id = '${userId}'\n` +
                `  Dönen kayıt: 0\n` +
                `  Olası sebepler: Kullanıcıya org/branch atanmamış veya RLS politikası sorguyu engelliyor.`
            );
            setCurrentRole(null);
            setCurrentOrg(null);
            setAllowedBranches([]);
            setAllBranches([]);
            setNoMemberships(true);
            setLoading(false);
            return;
        }

        setNoMemberships(false);

        // Determine role — org_admin > branch_manager
        const isAdmin = ms.some((m) => m.role === 'org_admin');
        const role: UserRole = isAdmin ? 'org_admin' : 'branch_manager';
        setCurrentRole(role);

        // Get org (assume single org for now)
        const orgId = ms[0].org_id;
        const { data: orgData } = await supabase
            .from('organizations')
            .select('id, name, created_at')
            .eq('id', orgId)
            .single();
        setCurrentOrg(orgData as Organization | null);

        // Fetch all branches for the org
        const { data: branchData } = await supabase
            .from('branches')
            .select('id, org_id, name, is_active, created_at')
            .eq('org_id', orgId)
            .order('name');
        const branches = (branchData || []) as Branch[];
        setAllBranches(branches);

        // Allowed branches for the user
        if (isAdmin) {
            setAllowedBranches(branches);
        } else {
            const allowedIds = new Set(
                ms.filter((m) => m.branch_id).map((m) => m.branch_id)
            );
            setAllowedBranches(branches.filter((b) => allowedIds.has(b.id)));
        }

        setLoading(false);
    }, [supabase]);

    const refresh = useCallback(async () => {
        if (user) {
            setLoading(true);
            await loadUserData(user.id);
        }
    }, [user, loadUserData]);

    useEffect(() => {
        // Get initial session
        supabase.auth.getSession().then(({ data: { session: s } }: { data: { session: Session | null } }) => {
            setSession(s);
            setUser(s?.user ?? null);
            if (s?.user) {
                loadUserData(s.user.id);
            } else {
                setLoading(false);
            }
        });

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event: string, s: Session | null) => {
                setSession(s);
                setUser(s?.user ?? null);
                if (s?.user) {
                    loadUserData(s.user.id);
                } else {
                    setMemberships([]);
                    setCurrentOrg(null);
                    setCurrentRole(null);
                    setAllowedBranches([]);
                    setAllBranches([]);
                    setNoMemberships(false);
                    setLoading(false);
                }
            }
        );

        return () => subscription.unsubscribe();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const signOut = async () => {
        await supabase.auth.signOut();
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                session,
                memberships,
                currentOrg,
                currentRole,
                allowedBranches,
                allBranches,
                loading,
                noMemberships,
                signOut,
                refresh,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
