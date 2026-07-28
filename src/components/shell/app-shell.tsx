"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { StatusBar } from "./status-bar";
import { Breadcrumbs } from "./breadcrumbs";
import { CommandMenu } from "./command-menu";

export type ShellUser = {
  name: string;
  nameMr: string;
  roleName: string;
  roleCode: string;
  permissions: string[];
};

export function AppShell({
  user,
  orgName,
  fyCode,
  fyLocked,
  workDate,
  notificationCount,
  children,
}: {
  user: ShellUser;
  orgName: string;
  fyCode: string;
  fyLocked: boolean;
  workDate: string;
  notificationCount: number;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem("ams.sidebar") === "collapsed");
  }, []);

  function toggle() {
    setCollapsed((c) => {
      localStorage.setItem("ams.sidebar", c ? "expanded" : "collapsed");
      return !c;
    });
  }

  return (
    <div className="min-h-screen">
      <Sidebar permissions={user.permissions} collapsed={collapsed} onToggle={toggle} />
      <div
        className={cn(
          "flex min-h-screen flex-col pb-7 transition-all duration-200",
          collapsed ? "pl-[72px]" : "pl-[260px]"
        )}
      >
        <Topbar user={user} orgName={orgName} notificationCount={notificationCount} />
        <Breadcrumbs />
        <main className="mx-auto w-full max-w-content flex-1 px-6 pb-6">{children}</main>
      </div>
      <StatusBar
        userName={user.name}
        userNameMr={user.nameMr}
        orgName={orgName}
        workDate={workDate}
        fyCode={fyCode}
        fyLocked={fyLocked}
      />
      <CommandMenu permissions={user.permissions} />
    </div>
  );
}
