'use client';

import React from 'react';
import PanelShell from '@/components/panel/PanelShell';

/**
 * Instructor panel chrome — the same shell as the admin panel (src/components/panel/PanelShell.jsx),
 * with the instructor menu. An admin may also open this panel, so they get a way back.
 */
const BRAND = { name: 'ফজর একাডেমি', tagline: 'ইনস্ট্রাক্টর প্যানেল', href: '/instructor' };

const NAV_GROUPS = [
  {
    label: '',
    items: [{ href: '/instructor', label: 'আজকের ক্লাস', short: 'হোম', icon: 'dashboard', exact: true, primary: true }],
  },
  {
    label: 'ট্রেইনি',
    items: [
      { href: '/instructor/trainees', label: 'ট্রেইনি তালিকা', short: 'ট্রেইনি', icon: 'trainees', primary: true },
      { href: '/instructor/evaluations', label: 'মূল্যায়ন', icon: 'evaluations', primary: true },
    ],
  },
  {
    label: 'ক্লাস',
    items: [
      { href: '/instructor/live', label: 'লাইভ ক্লাস', short: 'লাইভ', icon: 'live', primary: true },
      { href: '/instructor/curriculum', label: 'কারিকুলাম', icon: 'courses' },
      { href: '/instructor/resources', label: 'রিসোর্স', icon: 'resources' },
    ],
  },
];

export default function InstructorLayoutClient({ user, isAdmin, waiting = 0, defaultOpen, children }) {
  const menuLinks = [
    ...(isAdmin ? [{ href: '/admin', label: 'অ্যাডমিন প্যানেল', icon: 'users' }] : []),
    { href: '/', label: 'ওয়েবসাইট দেখুন', icon: 'website', external: true },
  ];

  const navGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.map((item) => (item.href === '/instructor/evaluations' ? { ...item, count: waiting } : item)),
  }));

  return (
    <PanelShell
      brand={BRAND}
      navGroups={navGroups}
      user={user}
      menuLinks={menuLinks}
      defaultOpen={defaultOpen}
      // An admin visiting this panel manages notifications from the admin panel instead.
      pushTopics={isAdmin ? undefined : "অ্যাডমিনের নতুন নোটিশ"}
    >
      {children}
    </PanelShell>
  );
}
