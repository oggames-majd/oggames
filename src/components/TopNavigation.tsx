import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  ChevronDown,
  Globe,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Shield,
  X,
} from 'lucide-react';
import type { BrandSettings, CategoryKey, DemoUserProfile } from '../types/marketplace';
import { DEMO_MESSAGES, DEMO_NOTIFICATIONS, NAV_CATEGORIES } from '../data/demoData';

interface TopNavigationProps {
  activeCategory: CategoryKey;
  onSelectCategory: (cat: CategoryKey, game?: string) => void;
  language: 'EN' | 'PT' | 'ES';
  onChangeLanguage: (lang: 'EN' | 'PT' | 'ES') => void;
  userProfile: DemoUserProfile;
  isAuthenticated: boolean;
  isAdmin: boolean;
  userEmail?: string | null;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onSignOut: () => void;
  isAdminOpen: boolean;
  brand: BrandSettings;
  availableGamesByCategory: Record<Exclude<CategoryKey, 'home'>, string[]>;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  activeCategory,
  onSelectCategory,
  language,
  onChangeLanguage,
  userProfile,
  isAuthenticated,
  isAdmin,
  userEmail,
  onOpenAuth,
  onOpenProfile,
  onOpenAdmin,
  onSignOut,
  isAdminOpen,
  brand,
  availableGamesByCategory,
}) => {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleMenu = (key: string) => {
    setOpenDropdown((prev) => (prev === key ? null : key));
  };

  const userInitials = userProfile.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full h-[54px] bg-gradient-to-r from-[#241957] via-[#171138] to-[#241957] border-b border-[#3a2a82]/80 shadow-[0_4px_24px_rgba(7,4,22,0.65)]"
    >
      <div className="relative w-full h-full flex items-center justify-between">
        {/* LEFT BRAND WING — seamless angled background so zero dark gap appears */}
        <div className="relative h-full shrink-0 flex items-center">
          <div
            aria-hidden="true"
            className="nav-brand-wing-bg absolute inset-y-0 left-0 -right-5 bg-gradient-to-r from-[#5d33e8] via-[#6b41f5] to-[#5a32e3] pointer-events-none"
          />
          <button
            type="button"
            onClick={() => {
              onSelectCategory('home');
              setOpenDropdown(null);
              setMobileMenuOpen(false);
            }}
            className="relative z-10 h-full flex items-center gap-2.5 pl-4 sm:pl-6 pr-5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
            aria-label={`${brand.siteName} Home`}
          >
            {brand.logoUrl ? (
              <img
                src={brand.logoUrl}
                alt={brand.siteName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain rounded"
              />
            ) : (
              <svg
                width="28"
                height="24"
                viewBox="0 0 36 28"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
              >
                <path
                  d="M18 3L29 8L26 20L18 25L10 20L7 8L18 3Z"
                  fill="#16103a"
                  fillOpacity="0.45"
                  stroke="#F5A623"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M13 13.5H17M15 11.5V15.5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="21.5" cy="12" r="1.4" fill="#F5A623" />
                <circle cx="23.5" cy="15" r="1.4" fill="#28C79C" />
                <path d="M2 8L7 10L6 14L1 11L2 8Z" fill="#F5A623" />
                <path d="M34 8L29 10L30 14L35 11L34 8Z" fill="#F5A623" />
              </svg>
            )}
            <span
              style={{ fontFamily: 'var(--font-display)' }}
              className="text-[22px] sm:text-[24px] font-extrabold tracking-[0.06em] uppercase text-white leading-none whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
            >
              {brand.siteName}
            </span>
          </button>
        </div>

        {/* CENTER NAVIGATION — visible on tablet (md+) & desktop with crisp centered divisions */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex flex-1 min-w-0 h-full items-center justify-center px-3 lg:px-6 xl:px-10 relative"
        >
          <div className="relative h-full flex items-center justify-center gap-0 lg:gap-1 xl:gap-2 px-3 lg:px-5">
            {/* Subtle angled center divider ticks framing nav links on tablet & desktop */}
            <span
              aria-hidden="true"
              className="hidden lg:block absolute left-0 top-1/2 -translate-y-1/2 w-[1.5px] h-5 bg-[#6a48e8]/60 rotate-[20deg] rounded-full"
            />
            <span
              aria-hidden="true"
              className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2 w-[1.5px] h-5 bg-[#6a48e8]/60 -rotate-[20deg] rounded-full"
            />

            {NAV_CATEGORIES.map((item) => {
              const isActive = !isAdminOpen && activeCategory === item.key;
              const isOpen = openDropdown === item.key;
              const dynamicGames =
                item.key !== 'home' && availableGamesByCategory[item.key]?.length
                  ? availableGamesByCategory[item.key]
                  : item.games || [];

              return (
                <div key={item.key} className="relative h-[54px] flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.hasDropdown) {
                        toggleMenu(item.key);
                      } else {
                        onSelectCategory(item.key);
                        setOpenDropdown(null);
                      }
                    }}
                    className={`relative h-full px-1.5 md:px-2 lg:px-3 xl:px-3.5 flex items-center gap-0.5 lg:gap-1 text-[11.5px] lg:text-[12.5px] xl:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:text-[#f5a623] ${
                      isActive
                        ? 'text-white'
                        : 'text-[#d8d2f8]/85 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.hasDropdown && (
                      <ChevronDown
                        className={`w-3 h-3 lg:w-3.5 lg:h-3.5 text-[#a99fe0] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#f5a623]' : ''
                        }`}
                      />
                    )}
                    {isActive && (
                      <span className="absolute bottom-[4px] left-2 right-2 h-[2.5px] rounded-full bg-[#f5a623]" />
                    )}
                  </button>

                  {item.hasDropdown && isOpen && (
                    <div className="absolute top-[calc(100%+2px)] left-0 w-52 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] py-1.5 z-50 animate-reconstruct">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(item.key);
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-3.5 py-2 text-[12.5px] font-semibold text-[#f5a623] hover:bg-[#2a2060] transition-colors flex items-center justify-between"
                      >
                        <span>All {item.label}</span>
                        <span className="text-[11px]">»</span>
                      </button>
                      <div className="my-1 border-t border-[#2f2563]" />
                      {dynamicGames.map((game) => (
                        <button
                          key={game}
                          type="button"
                          onClick={() => {
                            onSelectCategory(item.key, game);
                            setOpenDropdown(null);
                          }}
                          className="w-full text-left px-3.5 py-1.5 text-[12.5px] text-[#e1dcff] hover:bg-[#2b2163] hover:text-white transition-colors"
                        >
                          {game}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* RIGHT UTILITY WING — clip-path ONLY on background layer so Player One is NEVER clipped */}
        <div className="relative h-full shrink-0 flex items-center">
          <div
            aria-hidden="true"
            className="nav-right-wing-bg absolute inset-y-0 right-0 -left-5 bg-gradient-to-l from-[#562fd9] via-[#623ae8] to-[#562fd9] pointer-events-none"
          />

          <div className="relative z-10 h-full flex items-center gap-1 sm:gap-2 pl-4 pr-3 sm:pr-4 xl:pr-5">
            {/* Language */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => toggleMenu('lang')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
                aria-label="Change language"
                title={`Language: ${language}`}
              >
                <Globe className="w-[17px] h-[17px]" />
              </button>
              {openDropdown === 'lang' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-32 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] py-1 z-50 animate-reconstruct">
                  {(['EN', 'PT', 'ES'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        onChangeLanguage(lang);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-[12.5px] transition-colors flex items-center justify-between ${
                        language === lang
                          ? 'text-[#f5a623] font-semibold bg-[#281e59]'
                          : 'text-[#e1dcff] hover:bg-[#2a2060]'
                      }`}
                    >
                      <span>
                        {lang === 'EN' ? 'English' : lang === 'PT' ? 'Português' : 'Español'}
                      </span>
                      <span className="text-[11px] opacity-80">{lang}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => toggleMenu('notif')}
                className="relative w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
                aria-label="Notifications"
              >
                <Bell className="w-[17px] h-[17px] fill-white/95" />
              </button>
              {openDropdown === 'notif' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] p-2 z-50 animate-reconstruct">
                  <p className="px-2 py-1 text-[12px] font-semibold text-[#f5a623]">
                    Notifications
                  </p>
                  <div className="my-1 border-t border-[#2f2563]" />
                  {DEMO_NOTIFICATIONS.map((n) => (
                    <div
                      key={n.id}
                      className="px-2 py-2 rounded-md hover:bg-[#261c54] transition-colors"
                    >
                      <p className="text-[12px] text-white leading-snug">{n.title}</p>
                      <p className="text-[11px] text-[#9b93cc] mt-0.5">{n.time}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Messages */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => toggleMenu('mail')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
                aria-label="Messages"
              >
                <Mail className="w-[17px] h-[17px]" />
              </button>
              {openDropdown === 'mail' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] p-2 z-50 animate-reconstruct">
                  <p className="px-2 py-1 text-[12px] font-semibold text-[#f5a623]">
                    Messages
                  </p>
                  <div className="my-1 border-t border-[#2f2563]" />
                  {DEMO_MESSAGES.map((m) => (
                    <div
                      key={m.id}
                      className="px-2 py-2 rounded-md hover:bg-[#261c54] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-semibold text-white truncate">
                          {m.sender}
                        </p>
                        <span className="text-[10.5px] text-[#9b93cc] shrink-0">{m.time}</span>
                      </div>
                      <p className="text-[11.5px] text-[#bcb5e6] mt-0.5 leading-snug">
                        {m.snippet}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* User Auth Trigger / Authenticated Dropdown */}
            <div className="relative shrink-0">
              {!isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#1a133d]/85 hover:bg-[#241b54] border border-[#f5a623]/75 text-white text-[12px] font-semibold transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#f5a623]" />
                  <span>Entrar</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggleMenu('user')}
                    className={`flex items-center gap-2 rounded-full border pl-1 pr-2.5 py-1 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623] ${
                      isAdminOpen
                        ? 'bg-[#f5a623]/20 border-[#f5a623] text-white'
                        : 'bg-[#1a133d]/85 hover:bg-[#22194f] border-white/30 text-white'
                    }`}
                  >
                    <div className="w-6 h-6 rounded-full bg-[#6d45f2] border border-[#f5a623]/80 overflow-hidden flex items-center justify-center shrink-0">
                      {userProfile.avatarUrl ? (
                        <img
                          src={userProfile.avatarUrl}
                          alt={userProfile.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-white leading-none">
                          {userInitials || 'U'}
                        </span>
                      )}
                    </div>
                    <span className="text-[12px] font-semibold text-white whitespace-nowrap max-w-[92px] truncate hidden sm:inline">
                      {userProfile.name}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-white/85 shrink-0 hidden sm:inline transition-transform duration-150 ${
                        openDropdown === 'user' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openDropdown === 'user' && (
                    <div className="absolute right-0 top-[calc(100%+10px)] w-56 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.88)] p-1.5 z-50 animate-reconstruct">
                      <div className="px-3 py-2 border-b border-[#2f2563] mb-1">
                        <p className="text-[12.5px] font-semibold text-white truncate">
                          {userProfile.name}
                        </p>
                        {userEmail && (
                          <p className="text-[11px] text-[#9b93cc] truncate">{userEmail}</p>
                        )}
                        <p className="text-[11px] text-[#f5a623] font-semibold tabular-nums mt-0.5">
                          Nível {userProfile.level} · {userProfile.purchases + userProfile.topups} Pedidos
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          onOpenProfile();
                        }}
                        className="w-full text-left px-3 py-2 rounded-[7px] text-[12.5px] text-[#e6e0ff] hover:bg-[#2b2163] transition-colors"
                      >
                        Meu Perfil e Pedidos
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            onOpenAdmin();
                          }}
                          className="w-full text-left px-3 py-2 rounded-[7px] text-[12.5px] font-semibold text-[#f5a623] hover:bg-[#f5a623]/15 transition-colors flex items-center gap-2"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>{isAdminOpen ? 'Sair do ADM Studio' : 'Abrir ADM Studio'}</span>
                        </button>
                      )}
                      <div className="my-1 border-t border-[#2f2563]" />
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          onSignOut();
                        }}
                        className="w-full text-left px-3 py-2 rounded-[7px] text-[12.5px] text-red-200 hover:bg-red-500/15 transition-colors flex items-center gap-2"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Terminar sessão</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Mobile Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden w-8 h-8 rounded-md flex items-center justify-center text-white hover:bg-white/15 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden absolute top-[54px] inset-x-0 bg-[#161135] border-b border-[#4e36bd] shadow-2xl px-4 py-3 z-50 animate-reconstruct">
          <div className="flex flex-col gap-1">
            {NAV_CATEGORIES.map((item) => {
              const isActive = !isAdminOpen && activeCategory === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onSelectCategory(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`text-left px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors flex items-center justify-between ${
                    isActive
                      ? 'bg-[#623be6]/30 text-[#f5a623]'
                      : 'text-[#e2dcff] hover:bg-[#231b54]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="text-[11px]">Active</span>}
                </button>
              );
            })}
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  onOpenAuth();
                  setMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2.5 rounded-lg text-[13.5px] font-semibold text-[#f5a623] bg-[#f5a623]/10 hover:bg-[#f5a623]/20 transition-colors flex items-center gap-2 mt-1"
              >
                <LogIn className="w-4 h-4" />
                <span>Entrar / Criar conta</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onOpenProfile();
                    setMobileMenuOpen(false);
                  }}
                  className="text-left px-3 py-2.5 rounded-lg text-[13.5px] font-medium text-[#e2dcff] hover:bg-[#231b54] transition-colors mt-1"
                >
                  Meu Perfil e Pedidos
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAdmin();
                      setMobileMenuOpen(false);
                    }}
                    className="text-left px-3 py-2.5 rounded-lg text-[13.5px] font-semibold text-[#f5a623] bg-[#f5a623]/10 hover:bg-[#f5a623]/20 transition-colors flex items-center gap-2"
                  >
                    <Shield className="w-4 h-4" />
                    <span>{isAdminOpen ? 'Voltar à Loja' : 'Abrir ADM Studio'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setMobileMenuOpen(false);
                  }}
                  className="text-left px-3 py-2.5 rounded-lg text-[13.5px] font-medium text-red-200 hover:bg-red-500/15 transition-colors flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Terminar sessão</span>
                </button>
              </>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-[#2f2563] flex items-center justify-between">
            <span className="text-[12px] text-[#9b93cc]">Language</span>
            <div className="flex items-center gap-1">
              {(['EN', 'PT', 'ES'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangeLanguage(lang)}
                  className={`px-2.5 py-1 rounded text-[11.5px] font-semibold transition-colors ${
                    language === lang
                      ? 'bg-[#f5a623] text-[#140f30]'
                      : 'bg-[#241b52] text-[#d5cff7]'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
