'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type React from 'react';

type StepRequirement = {
  path: string;
  requiredKeys: string[];
  fallback: string;
};

const STEP_REQUIREMENTS: StepRequirement[] = [
  {
    path: '/room',
    requiredKeys: ['selectedStartDate', 'selectedEndDate'],
    fallback: '/date',
  },
  {
    path: '/package',
    requiredKeys: ['selectedStartDate', 'selectedEndDate', 'selectedRooms', 'peopleCount'],
    fallback: '/room',
  },
  {
    path: '/selection',
    requiredKeys: ['selectedStartDate', 'selectedEndDate', 'selectedRooms', 'selectedPackages'],
    fallback: '/package',
  },
  {
    path: '/air-port',
    requiredKeys: ['selectedStartDate', 'selectedEndDate', 'selectedRooms', 'selectedPackages'],
    fallback: '/selection',
  },
  {
    path: '/information',
    requiredKeys: ['selectedStartDate', 'selectedEndDate', 'selectedRooms', 'selectedPackages'],
    fallback: '/selection',
  },
];

const isPresent = (key: string) => {
  const value = localStorage.getItem(key);
  if (!value) return false;

  if (key === 'selectedRooms' || key === 'selectedPackages') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) && parsed.length > 0;
    } catch {
      return false;
    }
  }

  return true;
};

/**
 * Browser history can restore a later route without restoring the localStorage
 * values that made that route valid. Never render a step that cannot be
 * completed with the current booking.
 *
 * The redirect passes `scroll: false`: the guard must never move the page.
 */
export default function BookingFlowGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();

  useEffect(() => {
    const requirement = STEP_REQUIREMENTS.find((step) => step.path === pathname);
    if (!requirement) return;

    const validate = () => {
      const missing = requirement.requiredKeys.some((key) => !isPresent(key));
      if (missing) router.replace(requirement.fallback, { scroll: false });
    };

    validate();
    window.addEventListener('popstate', validate);
    window.addEventListener('pageshow', validate);
    return () => {
      window.removeEventListener('popstate', validate);
      window.removeEventListener('pageshow', validate);
    };
  }, [pathname, router]);

  return children;
}
