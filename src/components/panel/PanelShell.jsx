'use client';

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  CalendarDays,
  ChevronsUpDown,
  CreditCard,
  ExternalLink,
  FolderOpen,
  GraduationCap,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PhoneCall,
  Settings,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  Video,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePanelTheme } from "./PanelThemeContext";
import { Avatar, bn } from "@/components/kit";
import { PanelChromeContext } from "./PanelContext";
import { forgetPushOnThisDevice } from "@/components/push/usePushNotifications";

/**
 * One shell for the admin and the instructor panel:
 *
 *   ≥ 1024px  navy sidebar (collapses to icons); each screen draws its own title with <PageHeader>
 *   < 1024px  a bottom tab bar, and the full menu as a slide-in sheet (the "মেনু" tab).
 *             Safe-area insets keep it clear of notches and home bars.
 *
 * The 1024 breakpoint matches `useIsMobile` (src/hooks/use-mobile.ts) and the media queries in
 * panel-theme.css. Nav items name their icon by key because the layouts are server components
 * and cannot pass component functions.
 */
const ICONS = {
  dashboard: LayoutDashboard,
  trainees: Users,
  payments: CreditCard,
  leads: PhoneCall,
  courses: BookOpen,
  calendar: CalendarDays,
  instructors: GraduationCap,
  evaluations: Award,
  users: ShieldCheck,
  userSetting: UserCog,
  settings: Settings,
  resources: FolderOpen,
  live: Video,
  website: Globe,
  portal: ExternalLink,
};

// Sidebar entry; the current page is a white pill on the navy rail.
const NAV_BUTTON =
  "h-[42px] gap-3 rounded-xl px-3 text-[0.9375rem] font-medium text-sidebar-foreground [&>svg]:size-[19px] " +
  "data-[active=true]:bg-white data-[active=true]:font-semibold data-[active=true]:text-[#101e4b] " +
  "data-[active=true]:hover:bg-white data-[active=true]:hover:text-[#101e4b]";

const MAX_TABS = 5; // tab bar slots, including "মেনু" when it is needed

/** Menu items of the user card at the foot of the sidebar. */
function UserMenuBody({ user, menuLinks, onLogout, isLight, toggleTheme }) {
  const item = "cursor-pointer gap-3 rounded-lg px-2.5 py-2.5 text-[0.9375rem]";
  return (
    <>
      <DropdownMenuLabel className="px-2.5 py-2">
        <span className="block truncate text-[0.9375rem] font-semibold">{user.name}</span>
        <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      {menuLinks.map((l) => {
        const Icon = ICONS[l.icon] || ExternalLink;
        return (
          <DropdownMenuItem key={l.href} asChild className={item}>
            <Link href={l.href} target={l.external ? "_blank" : undefined} rel={l.external ? "noopener noreferrer" : undefined}>
              <Icon className="size-[18px]" /> {l.label}
            </Link>
          </DropdownMenuItem>
        );
      })}
      <DropdownMenuItem onSelect={toggleTheme} className={item}>
        {isLight ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
        {isLight ? "ডার্ক মোড চালু করুন" : "লাইট মোড চালু করুন"}
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onLogout} variant="destructive" className={item}>
        <LogOut className="size-[18px]" /> লগআউট
      </DropdownMenuItem>
    </>
  );
}

function SidebarUserMenu(props) {
  const { isMobile } = useSidebar();
  const { user } = props;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg" className="gap-2.5 rounded-xl px-2.5 text-white hover:text-white data-[state=open]:bg-sidebar-accent data-[state=open]:text-white">
          <Avatar name={user.name} src={user.avatar} className="group-data-[collapsible=icon]:size-8!" />
          <div className="grid flex-1 text-left leading-tight">
            <span className="truncate text-sm font-semibold">{user.name}</span>
            <span className="truncate text-xs text-[#a9b4d8]">{user.roleLabel}</span>
          </div>
          <ChevronsUpDown className="ml-auto size-[17px]" />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={isMobile ? "top" : "right"} align="end" sideOffset={10} className="min-w-64 rounded-xl p-1.5">
        <UserMenuBody {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Phones and tablets in portrait: the tab bar. With few items they all fit; otherwise the items
 * marked `primary` get a tab and the rest live behind the "মেনু" tab, which opens the full menu.
 */
function MobileTabBar({ items, isActive }) {
  const { setOpenMobile } = useSidebar();
  const fitsAll = items.length <= MAX_TABS;
  const marked = items.filter((i) => i.primary);
  const tabs = fitsAll ? items : (marked.length >= 2 ? marked : items).slice(0, MAX_TABS - 1);
  const activeInTabs = tabs.some(isActive);
  const tab = (on) =>
    `relative flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 pt-2.5 pb-1.5 text-xs leading-tight ${on ? "font-semibold text-brand" : "font-medium text-ink-3"}`;

  return (
    <nav
      aria-label="প্রধান মেনু"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden"
    >
      <div className="mx-auto flex max-w-lg px-2">
        {tabs.map((item) => {
          const Icon = ICONS[item.icon] || LayoutDashboard;
          const active = isActive(item);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={tab(active)}>
              <Icon className="size-[23px]" strokeWidth={1.9} />
              <span className="max-w-full truncate">{item.short || item.label}</span>
              {item.count > 0 && <span className="absolute left-1/2 top-1.5 ml-1.5 min-w-[18px] rounded-md bg-sun px-1 text-center text-xs font-semibold leading-[18px] text-[#2e1f00]">{bn(item.count)}</span>}
            </Link>
          );
        })}
        {!fitsAll && (
          <button type="button" onClick={() => setOpenMobile(true)} aria-label="সম্পূর্ণ মেনু খুলুন" className={tab(!activeInTabs)}>
            <Menu className="size-[23px]" strokeWidth={1.9} />
            <span>মেনু</span>
          </button>
        )}
      </div>
    </nav>
  );
}

/**
 * @param brand        { name, tagline, href }
 * @param navGroups    [{ label, items: [{ href, label, short?, icon, exact?, primary?, count? }] }]
 *                       `short` = tab-bar label, `primary` = gets a tab on phones,
 *                       `count` = how many things wait there (gold badge)
 * @param user         { name, email, roleLabel, avatar? }
 * @param menuLinks    [{ href, label, icon, external? }]   extra entries in the user menu
 * @param defaultOpen  sidebar expanded on first paint (read from the shadcn cookie by the layout)
 * @param pushTopics   what this panel's push notifications are about (the bell in <PageHeader>)
 * @param pushSetupHint show the bell even when the server has no VAPID keys yet (admins)
 */
export default function PanelShell({ brand, navGroups, user, menuLinks = [], defaultOpen = true, contentClassName = "max-w-[1240px]", pushTopics, pushSetupHint = false, children }) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const { isLight, toggleTheme } = usePanelTheme();
  const [logoutError, setLogoutError] = useState("");
  const chrome = useMemo(() => ({ pushTopics, pushSetupHint }), [pushTopics, pushSetupHint]);

  const isActive = (item) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const allItems = navGroups.flatMap((g) => g.items);

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await forgetPushOnThisDevice(); // the next person on this device must not get this account's notifications
      // POST, not a link: a GET could be prefetched and log the user out silently.
      const res = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.push("/login");
      router.refresh();
    } catch {
      setLogoutError("লগআউট ব্যর্থ হয়েছে। আবার চেষ্টা করুন।");
      setTimeout(() => setLogoutError(""), 6000);
    }
  };

  const menuProps = { user, menuLinks, onLogout: handleLogout, isLight, toggleTheme };

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      className={`panel-root font-sans antialiased ${isLight ? "theme-light" : "theme-dark"}`}
    >
      <Sidebar collapsible="icon" variant="sidebar" className="border-r-0!">
        <SidebarHeader className="px-3.5 pb-3 pt-[max(1.375rem,env(safe-area-inset-top))] group-data-[collapsible=icon]:px-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild tooltip={brand.name} className="gap-3 rounded-xl text-white hover:bg-transparent hover:text-white active:bg-transparent active:text-white">
                <Link href={brand.href}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/fajr-logo.png" alt="" className="size-[38px] shrink-0 rounded-xl object-cover group-data-[collapsible=icon]:size-8" />
                  <div className="grid flex-1 text-left leading-tight">
                    <span className="text-[1.0625rem] font-bold">{brand.name}</span>
                    <span className="text-xs text-[#a9b4d8]">{brand.tagline}</span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent className="gap-0 px-1.5 group-data-[collapsible=icon]:px-0">
          {navGroups.map((group, gi) => (
            <SidebarGroup key={group.label || gi} className="py-0 [&+&]:pt-2">
              {group.label && <SidebarGroupLabel className="h-7 px-3 text-xs font-normal text-[#8f9bc4]">{group.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const Icon = ICONS[item.icon] || LayoutDashboard;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={isActive(item)} tooltip={item.label} className={NAV_BUTTON}>
                          <Link href={item.href}>
                            <Icon />
                            <span className="flex-1">{item.label}</span>
                            {item.count > 0 && (
                              <span className="ml-auto rounded-md bg-sun px-[7px] text-xs font-semibold leading-[21px] text-[#2e1f00] group-data-[collapsible=icon]:hidden">{bn(item.count)}</span>
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 group-data-[collapsible=icon]:px-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarUserMenu {...menuProps} />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail aria-label="সাইডবার ছোট / বড় করুন" title="সাইডবার ছোট / বড় করুন" />
      </Sidebar>

      <SidebarInset className="min-w-0 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        {/* The bottom padding keeps content clear of the tab bar on phones. */}
        <div className="panel-content flex-1 px-4 pb-[calc(6.5rem_+_env(safe-area-inset-bottom))] pt-[calc(1rem_+_env(safe-area-inset-top))] sm:px-6 sm:pt-6 lg:px-8 lg:pb-8 lg:pt-[1.625rem]">
          <PanelChromeContext.Provider value={chrome}>
            <div key={pathname} className={`panel-page mx-auto w-full ${contentClassName}`}>
              {children}
            </div>
          </PanelChromeContext.Provider>
        </div>

        <MobileTabBar items={allItems} isActive={isActive} />

        {logoutError && (
          <div
            role="alert"
            className="fixed inset-x-4 bottom-[calc(6rem_+_env(safe-area-inset-bottom))] z-80 rounded-xl bg-[#b4342c] px-4 py-3 text-sm font-semibold text-white shadow-2xl lg:inset-x-auto lg:bottom-6 lg:right-6 lg:max-w-sm"
          >
            {logoutError}
          </div>
        )}
      </SidebarInset>
    </SidebarProvider>
  );
}
