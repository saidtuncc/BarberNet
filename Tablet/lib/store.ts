import type { BranchConfig, Barber, ServicePackage } from './types';

const CONFIG_KEY = 'tablet_branch_config';
const BARBERS_KEY = 'tablet_barbers_cache';
const PACKAGES_KEY = 'tablet_packages_cache';

/* ----- Branch Config ----- */

export function getBranchConfig(): BranchConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setBranchConfig(config: BranchConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function clearBranchConfig(): void {
  localStorage.removeItem(CONFIG_KEY);
  localStorage.removeItem(BARBERS_KEY);
  localStorage.removeItem(PACKAGES_KEY);
}

/* ----- Barbers & Packages Cache ----- */

export function getCachedBarbers(): Barber[] {
  try {
    const raw = localStorage.getItem(BARBERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function setCachedBarbers(barbers: Barber[]): void {
  localStorage.setItem(BARBERS_KEY, JSON.stringify(barbers));
}

export function getCachedPackages(): ServicePackage[] {
  try {
    const raw = localStorage.getItem(PACKAGES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function setCachedPackages(packages: ServicePackage[]): void {
  localStorage.setItem(PACKAGES_KEY, JSON.stringify(packages));
}
