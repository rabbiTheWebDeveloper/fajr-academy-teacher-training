'use client';

import React from 'react';
import PanelShell from '@/components/panel/PanelShell';
import { useAdminAccess } from './AdminAccessContext';

/**
 * Admin panel chrome. The shell itself (sidebar, tab bar, user menu) is shared
 * with the instructor panel; this file only decides WHICH menu entries this admin sees:
 * each item names a permission module (src/lib/rbac.js) and is hidden without read access.
 */
const BRAND = { name: 'ফজর একাডেমি', tagline: 'অ্যাডমিন প্যানেল', href: '/admin' };

const NAV = [
  {
    label: '',
    items: [{ href: '/admin', label: 'আজকের কাজ', short: 'হোম', icon: 'dashboard', exact: true, primary: true }],
  },
  {
    label: 'মানুষ',
    items: [
      { href: '/admin/tots', label: 'ট্রেইনি', icon: 'trainees', module: 'tots', primary: true },
      { href: '/admin/leads', label: 'লিড', icon: 'leads', module: 'leads', primary: true, waiting: 'leads' },
      { href: '/admin/instructors', label: 'ইনস্ট্রাক্টর', icon: 'instructors', module: 'instructors' },
    ],
  },
  {
    label: 'টাকা',
    items: [{ href: '/admin/payments', label: 'পেমেন্ট', icon: 'payments', module: 'payments', primary: true, waiting: 'payments' }],
  },
  {
    label: 'ক্লাস',
    items: [
      { href: '/admin/courses', label: 'কোর্স', icon: 'courses', module: 'courses' },
      { href: '/admin/classes', label: 'শিডিউল', icon: 'calendar', module: 'classes' },
      { href: '/admin/evaluations', label: 'মূল্যায়ন', icon: 'evaluations', module: 'evaluations' },
    ],
  },
  {
    label: 'সিস্টেম',
    items: [
      { href: '/admin/users', label: 'অ্যাডমিন ও রোল', icon: 'users', module: 'users' },
      { href: '/admin/settings', label: 'সেটিংস', icon: 'settings', module: 'settings' },
    ],
  },
];

// Admins have no trainee (TOT) record, so there is no /dashboard link — the public site instead.
const MENU_LINKS = [
  { href: '/admin/user-setting', label: 'আমার অ্যাকাউন্ট', icon: 'userSetting' },
  { href: '/instructor', label: 'ইনস্ট্রাক্টর প্যানেল', icon: 'portal', external: true },
  { href: '/', label: 'ওয়েবসাইট দেখুন', icon: 'website', external: true },
];

export default function AdminLayoutClient({ adminUser, waiting = {}, defaultOpen, children }) {
  const { can } = useAdminAccess();

  const navGroups = NAV.map((group) => ({
    label: group.label,
    items: group.items
      .filter((item) => !item.module || can(item.module, 'read'))
      .map((item) => (item.waiting ? { ...item, count: waiting[item.waiting] || 0 } : item)),
  })).filter((group) => group.items.length > 0);

  return (
    <PanelShell
      brand={BRAND}
      navGroups={navGroups}
      user={{ name: adminUser.fullName, email: adminUser.email, roleLabel: adminUser.roleLabel }}
      menuLinks={MENU_LINKS}
      defaultOpen={defaultOpen}
      // Admins are notified about online payments only, so the bell is for those who may see payments.
      pushTopics={can("payments", "read") ? "নতুন অনলাইন পেমেন্টের খবর" : undefined}
      pushSetupHint={can("settings", "read")}
    >
      {children}
    </PanelShell>
  );
}
