import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Camera,
  Heart,
  Loader2,
  LogOut,
  MessageCircle,
  Package,
  Shield,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import type { DemoUserProfile, MarketplaceOrder, OrderStatus } from '../types/marketplace';

interface ProfileModalProps {
  isOpen: boolean;
  profile: DemoUserProfile;
  userEmail: string | null;
  isAdmin: boolean;
  orders: MarketplaceOrder[];
  favoriteCount: number;
  onClose: () => void;
  onUpdateProfile: (next: { displayName?: string; avatarUrl?: string | null }) => Promise<{ error: string | null }>;
  onUploadAvatar: (file: File) => Promise<{ url: string | null; error: string | null }>;
  onOpenAdmin: () => void;
  onOpenDeliveryLinks?: (order: MarketplaceOrder) => void;
  onSignOut: () => void;
}

const ORDER_STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pendente',
    className: 'bg-[#f5a623]/20 text-[#f8c156] border-[#f5a623]/40',
  },
  processing: {
    label: 'Em processamento',
    className: 'bg-[#6c44f5]/20 text-[#c4b5fd] border-[#6c44f5]/45',
  },
  paid: {
    label: 'Pago',
    className: 'bg-[#28c79c]/20 text-[#66e6c3] border-[#28c79c]/45',
  },
  delivered: {
    label: 'Entregue',
    className: 'bg-[#28c79c]/25 text-[#90f2d6] border-[#28c79c]/60',
  },
  cancelled: {
    label: 'Cancelado',
    className: 'bg-red-500/20 text-red-200 border-red-400/45',
  },
  refunded: {
    label: 'Reembolsado',
    className: 'bg-slate-500/20 text-slate-200 border-slate-400/45',
  },
};

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  profile,
  userEmail,
  isAdmin,
  orders,
  favoriteCount,
  onClose,
  onUpdateProfile,
  onUploadAvatar,
  onOpenAdmin,
  onOpenDeliveryLinks,
  onSignOut,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [avatarUrlInput, setAvatarUrlInput] = useState(profile.avatarUrl || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(profile.name);
    setAvatarUrlInput(profile.avatarUrl || '');
    setFeedbackError(null);
  }, [profile, isOpen]);

  if (!isOpen) return null;

  const progressPct = Math.min(100, Math.round((profile.xpCurrent / Math.max(1, profile.xpNext)) * 100));
  const initials = nameInput
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setFeedbackError(null);
    try {
      const { url, error } = await onUploadAvatar(file);
      if (error || !url) {
        setFeedbackError(error || 'Não foi possível carregar o avatar.');
        return;
      }
      setAvatarUrlInput(url);
      const saveRes = await onUpdateProfile({ avatarUrl: url });
      if (saveRes.error) {
        setFeedbackError(saveRes.error);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedbackError(null);
    try {
      const cleaned = nameInput.trim();
      const res = await onUpdateProfile({
        displayName: cleaned || profile.name,
        avatarUrl: avatarUrlInput.trim() || null,
      });
      if (res.error) {
        setFeedbackError(res.error);
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-reconstruct relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[16px] bg-[#161233] border border-[#5a3fd1] shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
      >
        <div className="h-20 bg-gradient-to-r from-[#5a32e3] via-[#6d45f5] to-[#4124a8] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar perfil"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="px-5 pb-5">
          {/* Avatar overlapping header */}
          <div className="relative -mt-10 flex items-end justify-between gap-3">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-[#241a58] border-4 border-[#161233] ring-2 ring-[#f5a623] overflow-hidden flex items-center justify-center">
                {avatarUrlInput ? (
                  <img
                    src={avatarUrlInput}
                    alt={nameInput}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[22px] font-bold text-white">{initials || 'U'}</span>
                )}
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Carregar foto de perfil"
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#f5a623] hover:bg-[#ffba3c] disabled:opacity-60 text-[#140f30] flex items-center justify-center border-2 border-[#161233] transition-colors"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleAvatarUpload(e)}
              />
            </div>

            <div className="pb-1 text-right">
              <div className="flex items-center justify-end gap-1.5 text-[#f5a623]">
                <Award className="w-4 h-4" />
                <span className="text-[13.5px] font-bold tabular-nums">
                  Nível {profile.level}
                </span>
              </div>
              {userEmail && (
                <p className="text-[11px] text-[#9b93cc] truncate max-w-[190px]">{userEmail}</p>
              )}
            </div>
          </div>

          {feedbackError && (
            <div className="mt-3 flex items-start gap-2 p-2.5 rounded-[9px] bg-red-500/12 border border-red-400/50 text-[12px] text-red-100">
              <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <p>{feedbackError}</p>
            </div>
          )}

          {/* Level progress bar (read-only — updated by backend on completed orders) */}
          <div className="mt-4 p-3 rounded-[10px] bg-[#1e1747] border border-[#3d2e87]">
            <div className="flex items-center justify-between text-[12px] mb-1.5">
              <span className="text-[#ded8ff] font-medium">Progresso de Membro</span>
              <span className="text-[#f5a623] font-bold tabular-nums">
                {profile.xpCurrent} / {profile.xpNext} XP
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#110c2b] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#623be6] via-[#8b5cf6] to-[#f5a623] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-[11.5px]">
              <div className="flex items-center gap-1.5 text-[#cbc3f4]">
                <ShoppingBag className="w-3.5 h-3.5 text-[#28c79c] shrink-0" />
                <span className="tabular-nums truncate">{profile.purchases} Compras</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#cbc3f4]">
                <Zap className="w-3.5 h-3.5 text-[#f5a623] shrink-0" />
                <span className="tabular-nums truncate">{profile.topups} Recargas</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#cbc3f4]">
                <Heart className="w-3.5 h-3.5 text-[#9c7dff] shrink-0" />
                <span className="tabular-nums truncate">{favoriteCount} Guardados</span>
              </div>
            </div>
          </div>

          {/* Editable display name */}
          <div className="mt-4">
            <label
              htmlFor="og-profile-name"
              className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
            >
              Nome de exibição
            </label>
            <input
              id="og-profile-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={40}
              className="w-full h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[13px] text-white outline-none"
            />
          </div>

          {/* Avatar URL option */}
          <div className="mt-3">
            <label
              htmlFor="og-profile-avatar-url"
              className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
            >
              URL do Avatar (opcional)
            </label>
            <input
              id="og-profile-avatar-url"
              type="text"
              value={avatarUrlInput}
              onChange={(e) => setAvatarUrlInput(e.target.value)}
              placeholder="Cole um link ou use o ícone da câmara"
              className="w-full h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[12px] text-white outline-none"
            />
          </div>

          {/* My Orders list */}
          <div className="mt-4 pt-3 border-t border-[#2f2563]">
            <h3 className="text-[12.5px] font-bold text-white flex items-center gap-1.5 mb-2">
              <Package className="w-4 h-4 text-[#f5a623]" />
              <span>Meus Pedidos ({orders.length})</span>
            </h3>
            {orders.length === 0 ? (
              <p className="text-[12px] text-[#9b93cc] bg-[#100c29] border border-[#2f2563] rounded-[9px] px-3 py-2.5">
                Ainda não tem pedidos registados.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {orders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
                  const canContact =
                    Boolean(onOpenDeliveryLinks) &&
                    (order.status === 'paid' || order.status === 'delivered');
                  return (
                    <div
                      key={order.id}
                      className="p-2.5 rounded-[9px] bg-[#100c29] border border-[#32266b] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-white truncate">
                            {order.orderNumber}
                          </p>
                          <p className="text-[11px] text-[#9b93cc] tabular-nums">
                            {new Date(order.createdAt).toLocaleDateString('pt-PT')} ·{' '}
                            {order.items.length} {order.items.length === 1 ? 'item' : 'itens'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11.5px] font-bold text-white tabular-nums">
                            {order.totalAmount} {order.currency}
                          </span>
                        </div>
                      </div>
                      {canContact && onOpenDeliveryLinks && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenDeliveryLinks(order);
                          }}
                          className="w-full h-7 rounded-[7px] bg-[#1faf57]/20 hover:bg-[#1faf57]/35 border border-[#28c79c]/45 text-[#7ef7d2] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Receber por WhatsApp / Telegram</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick ADM Panel entry — ONLY visible for authorized admins */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="mt-4 w-full h-9 rounded-[8px] bg-[#f5a623]/15 hover:bg-[#f5a623]/25 border border-[#f5a623]/60 text-[#f5a623] text-[12.5px] font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Shield className="w-4 h-4" />
              <span>Abrir ADM Studio</span>
            </button>
          )}

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignOut();
              }}
              className="px-3 py-2 rounded-[8px] bg-red-500/12 hover:bg-red-500/20 border border-red-400/40 text-[12px] font-semibold text-red-200 flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-[8px] bg-[#241b54] hover:bg-[#2f246b] text-[12.5px] font-semibold text-[#e2dcff] transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-[8px] bg-gradient-to-r from-[#6c44f5] to-[#5630d6] hover:brightness-110 disabled:opacity-60 text-[12.5px] font-semibold text-white transition-all flex items-center gap-1.5"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

