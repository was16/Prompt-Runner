"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { type ReactNode, useState } from "react";

import { signOutAction } from "@/app/(auth)/actions";
import { Icon, type IconName } from "@/components/icon";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { COOKIES } from "@/config/appearance";
import { remember } from "@/lib/remember";
import { cn } from "@/lib/utils";

type Entry = { href: string; label: string; icon: IconName; admin?: boolean };

const SETTINGS: Entry[] = [
  { href: "/admin/integrations", label: "Integrations", icon: "integrations", admin: true },
  { href: "/admin/users", label: "Users", icon: "users", admin: true },
  { href: "/admin/usage", label: "Usage", icon: "usage", admin: true },
  { href: "/settings/appearance", label: "Appearance", icon: "appearance" },
];

type Props = {
  email: string;
  /** Only hides links. Every page checks access itself. */
  admin: boolean;
  recent: { id: string; title: string }[];
  startCollapsed: boolean;
  children: ReactNode;
};

const within = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function AppShell({ email, admin, recent, startCollapsed, children }: Props) {
  const path = usePathname();
  const settings = SETTINGS.filter((entry) => admin || !entry.admin);
  const inSettings = settings.some(({ href }) => within(path, href));

  const [menuCollapsed, setMenuCollapsed] = useState(startCollapsed);
  // Settings has its own panel, so the menu starts as icons there without changing the saved choice.
  const [openInSettings, setOpenInSettings] = useState(false);
  const collapsed = inSettings ? !openInSettings : menuCollapsed;
  const toggle = () => {
    if (inSettings) {
      setOpenInSettings(collapsed);
      return;
    }
    setMenuCollapsed(!collapsed);
    remember(COOKIES.menu, collapsed ? "open" : "collapsed");
  };

  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  // Navigating changes the path, which closes the drawer.
  const drawerOpen = drawerPath === path;

  const main: Entry[] = [
    { href: "/runs", label: "History", icon: "history" },
    ...(admin ? [{ href: "/admin/templates", label: "Templates", icon: "template" } as const] : []),
    { href: settings[0].href, label: "Settings", icon: "settings" },
  ];
  const menu = (narrow: boolean) => (
    <>
      <Button asChild className="mb-2 w-full">
        <Link href="/" title={narrow ? "New run" : undefined} aria-label="New run">
          <Icon name="plus" />
          {!narrow && "New run"}
        </Link>
      </Button>
      <nav aria-label="Main" className="space-y-0.5">
        {main.map((entry) => (
          <NavLink
            key={entry.label}
            {...entry}
            narrow={narrow}
            current={entry.label === "Settings" ? inSettings : within(path, entry.href)}
          />
        ))}
      </nav>
      {!narrow && recent.length > 0 && (
        <nav aria-label="Recent runs" className="pt-4">
          <p className="px-2.5 pb-1.5 text-xs text-muted-foreground">Recent</p>
          {recent.map(({ id, title }) => (
            <Link
              key={id}
              href={`/runs/${id}`}
              aria-current={path === `/runs/${id}` ? "page" : undefined}
              className="block truncate rounded-md px-2.5 py-2 text-sm hover:bg-sidebar-hover aria-[current]:font-medium"
            >
              {title}
            </Link>
          ))}
        </nav>
      )}
      <div className={cn("mt-auto flex items-center gap-1 pt-4", narrow && "flex-col")}>
        {!narrow && <span className="min-w-0 flex-1 truncate pl-2.5 text-xs text-muted-foreground">{email}</span>}
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" size="icon" title="Sign out" aria-label="Sign out">
            <Icon name="signOut" />
          </Button>
        </form>
      </div>
    </>
  );

  return (
    <div className="flex flex-1 flex-col bg-sidebar md:flex-row">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b bg-sidebar px-3 py-2 md:hidden">
        <Dialog.Root open={drawerOpen} onOpenChange={(open) => setDrawerPath(open ? path : null)}>
          <Dialog.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open the menu">
              <Icon name="menu" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-20 bg-black/50" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-30 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-sidebar p-3 shadow-xl"
            >
              <div className="mb-3 flex items-center gap-2.5">
                <Logo />
                <Dialog.Title className="flex-1 text-base">Prompt Runner</Dialog.Title>
                <Dialog.Close asChild>
                  <Button variant="ghost" size="icon" aria-label="Close the menu">
                    <Icon name="menu" />
                  </Button>
                </Dialog.Close>
              </div>
              {menu(false)}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Link href="/" className="flex items-center gap-2 font-heading font-medium">
          <Logo />
          Prompt Runner
        </Link>
      </header>

      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-y-auto py-4 transition-[width] md:flex",
          collapsed ? "w-16 px-2.5" : "w-64 px-3",
        )}
      >
        <div className={cn("mb-3 flex items-center gap-2.5", collapsed && "flex-col")}>
          <Link
            href="/"
            aria-label="Prompt Runner"
            className="flex min-w-0 flex-1 items-center gap-2.5 font-heading text-base font-medium"
          >
            <Logo />
            {!collapsed && "Prompt Runner"}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label="Menu"
            title={collapsed ? "Expand the menu" : "Collapse the menu"}
          >
            <Icon name="menu" />
          </Button>
        </div>
        {menu(collapsed)}
      </aside>

      {inSettings && (
        <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 px-1 py-5 md:block">
          <p className="px-2.5 pb-3 font-heading text-lg font-medium">Settings</p>
          <nav aria-label="Settings" className="space-y-0.5">
            {settings.map((entry) => (
              <NavLink key={entry.href} {...entry} current={within(path, entry.href)} />
            ))}
          </nav>
        </aside>
      )}

      <div className="min-w-0 flex-1 bg-background md:my-2.5 md:mr-2.5 md:rounded-xl md:border">
        {inSettings && settings.length > 1 && (
          <nav aria-label="Settings" className="flex gap-1 overflow-x-auto border-b px-2 [scrollbar-width:none] md:hidden">
            {settings.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={within(path, href) ? "page" : undefined}
                className="border-b-2 border-transparent px-2.5 py-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground -outline-offset-2 aria-[current]:border-primary aria-[current]:text-accent-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-7 sm:px-8 md:py-9">{children}</main>
      </div>
    </div>
  );
}

function NavLink({
  href,
  label,
  icon,
  current,
  narrow = false,
}: Entry & { current: boolean; narrow?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      aria-label={label}
      title={narrow ? label : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground hover:bg-sidebar-hover hover:text-foreground",
        "aria-[current]:bg-accent aria-[current]:text-accent-foreground",
        narrow && "justify-center px-0",
      )}
    >
      <Icon name={icon} />
      {!narrow && label}
    </Link>
  );
}
