import React, { useRef, useState, useEffect } from "react";
import { Home, Wallet, Users, Calendar } from "lucide-react";

interface TabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  component: React.ReactNode;
}

export function SwipeableAppLayout({ tabs }: { tabs: TabItem[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState(0);

  // Deteksi halaman saat pengguna menggeser layar
  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    const newIndex = Math.round(scrollLeft / width);
    if (newIndex !== activeTab && newIndex >= 0 && newIndex < tabs.length) {
      setActiveTab(newIndex);
    }
  };

  // Navigasi saat tombol menu bawah diketuk
  const scrollToTab = (index: number) => {
    if (!containerRef.current) return;
    const width = containerRef.current.clientWidth;
    containerRef.current.scrollTo({
      left: width * index,
      behavior: "smooth",
    });
    setActiveTab(index);
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-background">
      {/* Container Horizontal untuk Swipe Kanan-Kiri */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex h-full w-full overflow-x-auto overflow-y-hidden snap-x snap-mandatory scroll-smooth no-scrollbar"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {tabs.map((tab, idx) => (
          <div
            key={tab.id}
            className="h-full w-full min-w-full shrink-0 snap-start overflow-y-auto pb-28"
          >
            {tab.component}
          </div>
        ))}
      </div>

      {/* Bilah Navigasi Bawah */}
      <nav className="fixed inset-x-0 bottom-4 mx-auto flex max-w-md justify-between rounded-3xl bg-plum p-2 text-white shadow-xl" style={{ width: "calc(100% - 2rem)" }}>
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === idx;
          return (
            <button
              key={tab.id}
              onClick={() => scrollToTab(idx)}
              className={`flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] transition-colors ${
                isActive ? "bg-white font-semibold text-plum" : "text-white/70"
              }`}
            >
              <Icon className="size-5" />
              {tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
