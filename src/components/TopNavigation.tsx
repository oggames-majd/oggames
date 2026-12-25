import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Bell,
  ChevronDown,
  Globe,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Search,
  Shield,
  X,
} from 'lucide-react';
import type {
  BrandSettings,
  CategoryKey,
  DemoUserProfile,
  MarketplaceProduct,
} from '../types/marketplace';
import { DEMO_MESSAGES, DEMO_NOTIFICATIONS, NAV_CATEGORIES } from '../data/demoData';
import { sanitizeHttpUrl } from '../lib/safeUrl';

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
  /** Products available for the header smart search dropdown. */
  searchableProducts: MarketplaceProduct[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectProduct: (product: MarketplaceProduct) => void;
}

const XTwitterIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

function smartMatch(query: string, p: MarketplaceProduct): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const hay = `${p.title} ${p.game} ${p.categoryTag} ${p.summaryLine} ${p.description}`.toLowerCase();
  if (hay.includes(q)) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((t) => hay.includes(t));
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
  searchableProducts,
  searchQuery,
  onSearchChange,
  onSelectProduct,
}) => {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const safeTwitterUrl = sanitizeHttpUrl(brand.twitterUrl);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return [];
    return searchableProducts.filter((p) => smartMatch(q, p)).slice(0, 6);
  }, [searchQuery, searchableProducts]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
        setSearchFocused(false);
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
      className="sticky top-0 z-40 w-full h-[56px] bg-gradient-to-r from-[#241957] via-[#171138] to-[#241957] border-b border-[#3a2a82]/80 shadow-[0_4px_24px_rgba(7,4,22,0.65)]"
    >
      <div className="relative w-full h-full flex items-center justify-between gap-2">
        {/* LEFT BRAND WING + X (Twitter) BUTTON */}
        <div className="relative h-full shrink-0 flex items-center">
          <div
            aria-hidden="true"
            className="nav-brand-wing-bg absolute inset-y-0 left-0 -right-5 bg-gradient-to-r from-[#5d33e8] via-[#6b41f5] to-[#5a32e3] pointer-events-none"
          />
          <div className="relative z-10 h-full flex items-center gap-2 pl-3 sm:pl-4 pr-4 shrink-0">
            {/* Clickable X (Twitter) social icon configured in Admin */}
            {safeTwitterUrl ? (
              <a
                href={safeTwitterUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Siga-nos no X (Twitter)"
                aria-label="Abrir perfil no X (Twitter)"
                className="w-7 h-7 rounded-full bg-black/45 hover:bg-black border border-white/25 hover:border-[#f5a623] text-white flex items-center justify-center transition-all shrink-0 shadow-sm"
              >
                <XTwitterIcon className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (isAdmin) onOpenAdmin();
                }}
                title={
                  isAdmin
                    ? 'Configure o link do X no ADM Studio → Marca & Social'
                    : 'X (Twitter) em breve'
                }
                aria-label="X (Twitter)"
                className="w-7 h-7 rounded-full bg-black/30 border border-white/20 text-white/80 hover:text-white flex items-center justify-center transition-all shrink-0"
              >
                <XTwitterIcon className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onSelectCategory('home');
                setOpenDropdown(null);
                setMobileMenuOpen(false);
              }}
              className="h-full flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5a623]"
              aria-label={`${brand.siteName} Início`}
            >
              {brand.logoUrl ? (
                <img
                  src={brand.logoUrl}
                  alt={brand.siteName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 sm:w-7 sm:h-7 object-contain rounded"
                />
              ) : (
                <svg
                  width="25"
                  height="22"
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
                className="text-[19px] sm:text-[22px] font-extrabold tracking-[0.06em] uppercase text-white leading-none whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
              >
                {brand.siteName}
              </span>
            </button>
          </div>
        </div>

        {/* CENTER: TIGHT NAV LINKS + SMART SEARCH BAR */}
        <div className="hidden md:flex flex-1 min-w-0 h-full items-center justify-center gap-2 lg:gap-4 px-2 lg:px-4">
          <nav aria-label="Navegação principal" className="h-full flex items-center shrink-0">
            {NAV_CATEGORIES.map((item) => {
              const isActive = !isAdminOpen && activeCategory === item.key;
              const isOpen = openDropdown === item.key;
              const dynamicGames =
                item.key !== 'home' && availableGamesByCategory[item.key]?.length
                  ? availableGamesByCategory[item.key]
                  : item.games || [];

              return (
                <div key={item.key} className="relative h-[56px] flex items-center">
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
                    className={`relative h-full px-1.5 lg:px-2.5 flex items-center gap-0.5 text-[11.5px] lg:text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:text-[#f5a623] ${
                      isActive ? 'text-white' : 'text-[#d8d2f8]/85 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.hasDropdown && (
                      <ChevronDown
                        className={`w-3 h-3 text-[#a99fe0] transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-[#f5a623]' : ''
                        }`}
                      />
                    )}
                    {isActive && (
                      <span className="absolute bottom-[4px] left-1.5 right-1.5 h-[2.5px] rounded-full bg-[#f5a623]" />
                    )}
                  </button>

                  {item.hasDropdown && isOpen && (
                    <div className="absolute top-[calc(100%+2px)] left-0 w-48 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] py-1.5 z-50 animate-reconstruct">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(item.key);
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-3.5 py-2 text-[12.5px] font-semibold text-[#f5a623] hover:bg-[#2a2060] transition-colors flex items-center justify-between"
                      >
                        <span>Ver tudo: {item.label}</span>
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
          </nav>

          {/* Intelligent Search Bar with Magnifying Glass */}
          <div className="relative flex-1 max-w-[290px] min-w-[140px]">
            <div
              className={`flex items-center h-[34px] rounded-full px-3 bg-[#0f0b27]/95 border transition-colors ${
                searchFocused
                  ? 'border-[#f5a623] shadow-[0_0_0_2px_rgba(245,166,35,0.2)]'
                  : 'border-[#5038be]/80 hover:border-[#765cf0]'
              }`}
            >
              <Search className="w-3.5 h-3.5 text-[#f5a623] shrink-0 mr-2" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchFocused(false);
                  } else if (e.key === 'Enter' && searchResults.length === 1) {
                    onSelectProduct(searchResults[0]);
                    setSearchFocused(false);
                  }
                }}
                placeholder="Pesquisar jogos, contas..."
                aria-label="Pesquisar produtos"
                className="w-full bg-transparent text-[12px] text-white placeholder-[#8e85c4] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Limpar pesquisa"
                  className="text-[#9f96d4] hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] min-w-[280px] rounded-[12px] bg-[#1a143d] border border-[#5a3fd1] shadow-[0_18px_42px_rgba(0,0,0,0.88)] p-1.5 z-50 animate-reconstruct">
                {searchResults.length > 0 ? (
                  <div className="space-y-1">
                    {searchResults.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct(p);
                          setSearchFocused(false);
                        }}
                        className="w-full flex items-center gap-2.5 p-2 rounded-[8px] hover:bg-[#2a2062] text-left transition-colors"
                      >
                        <img
                          src={p.imageUrl}
                          alt={p.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-[7px] object-cover shrink-0 border border-[#4a36a3]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12px] font-semibold text-white truncate">
                            {p.title}
                          </p>
                          <p className="text-[10.5px] text-[#a79ed4] truncate">
                            {p.game} · {p.categoryTag}
                          </p>
                        </div>
                        <span className="text-[12px] font-extrabold text-[#f5a623] tabular-nums shrink-0">
                          {p.price} {p.currency}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="px-3 py-3 text-[12px] text-[#a79ed4] text-center">
                    Nenhum produto encontrado para &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT UTILITY WING */}
        <div className="relative h-full shrink-0 flex items-center">
          <div
            aria-hidden="true"
            className="nav-right-wing-bg absolute inset-y-0 right-0 -left-5 bg-gradient-to-l from-[#562fd9] via-[#623ae8] to-[#562fd9] pointer-events-none"
          />

          <div className="relative z-10 h-full flex items-center gap-1 sm:gap-1.5 pl-4 pr-3 sm:pr-4">
            {/* Language */}
            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => toggleMenu('lang')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Mudar idioma"
                title={`Idioma: ${language}`}
              >
                <Globe className="w-[16px] h-[16px]" />
              </button>
              {openDropdown === 'lang' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-32 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] py-1 z-50 animate-reconstruct">
                  {(['PT', 'EN', 'ES'] as const).map((lang) => (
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
            <div className="relative hidden xl:block">
              <button
                type="button"
                onClick={() => toggleMenu('notif')}
                className="relative w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Notificações"
              >
                <Bell className="w-[16px] h-[16px] fill-white/95" />
              </button>
              {openDropdown === 'notif' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] p-2 z-50 animate-reconstruct">
                  <p className="px-2 py-1 text-[12px] font-semibold text-[#f5a623]">
                    Notificações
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
            <div className="relative hidden xl:block">
              <button
                type="button"
                onClick={() => toggleMenu('mail')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/95 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Mensagens"
              >
                <Mail className="w-[16px] h-[16px]" />
              </button>
              {openDropdown === 'mail' && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-64 rounded-[10px] bg-[#1a143d] border border-[#5239c4] shadow-[0_14px_34px_rgba(6,3,18,0.85)] p-2 z-50 animate-reconstruct">
                  <p className="px-2 py-1 text-[12px] font-semibold text-[#f5a623]">
                    Mensagens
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
                  className="flex items-center gap-1.5 h-8 px-3 rounded-full bg-[#1a133d]/85 hover:bg-[#241b54] border border-[#f5a623]/75 text-white text-[12px] font-semibold transition-colors shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#f5a623]" />
                  <span>Entrar</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggleMenu('user')}
                    className={`flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-1 transition-colors shrink-0 ${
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
                    <span className="text-[12px] font-semibold text-white whitespace-nowrap max-w-[82px] truncate hidden sm:inline">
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
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden absolute top-[56px] inset-x-0 bg-[#161135] border-b border-[#4e36bd] shadow-2xl px-4 py-3 z-50 animate-reconstruct">
          {/* Mobile smart search */}
          <div className="flex items-center h-9 rounded-full px-3 mb-2.5 bg-[#0f0b27] border border-[#5239c4]">
            <Search className="w-3.5 h-3.5 text-[#f5a623] mr-2 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Pesquisar jogos, contas..."
              className="w-full bg-transparent text-[12.5px] text-white placeholder-[#8e85c4] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-[#9f96d4]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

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
                  {isActive && <span className="text-[11px]">Ativo</span>}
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
            <span className="text-[12px] text-[#9b93cc]">Idioma</span>
            <div className="flex items-center gap-1">
              {(['PT', 'EN', 'ES'] as const).map((lang) => (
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
