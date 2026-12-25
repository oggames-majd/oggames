import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, X } from 'lucide-react';
import type { MarketplaceOrder, MarketplaceProduct } from '../types/marketplace';
import { sanitizeHttpUrl } from '../lib/safeUrl';

interface PostPurchaseModalProps {
  isOpen: boolean;
  order: MarketplaceOrder | null;
  product: MarketplaceProduct | null;
  fallbackWhatsappUrl?: string;
  fallbackTelegramUrl?: string;
  onClose: () => void;
}

const WhatsAppLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.07c-.24.68-1.42 1.3-1.97 1.38-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.6-.37.8-.37.2 0 .4 0 .57.01.19.01.44-.07.68.52.25.6.85 2.08.92 2.23.08.15.13.33.03.53-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.18.3.78 1.28 1.67 2.08 1.15 1.02 2.11 1.34 2.41 1.49.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.28.1 1.76.83 2.06.98.3.15.5.22.58.35.07.12.07.72-.17 1.4z" />
  </svg>
);

const TelegramLogo: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

export const PostPurchaseModal: React.FC<PostPurchaseModalProps> = ({
  isOpen,
  order,
  product,
  fallbackWhatsappUrl,
  fallbackTelegramUrl,
  onClose,
}) => {
  const [copiedOrder, setCopiedOrder] = useState(false);

  if (!isOpen || !order) return null;

  const whatsappUrl = sanitizeHttpUrl(product?.whatsappUrl || fallbackWhatsappUrl);
  const telegramUrl = sanitizeHttpUrl(product?.telegramUrl || fallbackTelegramUrl);
  const productTitle = product?.title || order.items[0]?.titleSnapshot || 'Seu pedido OGGAMES';

  const copyOrderCode = async () => {
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-reconstruct relative w-full max-w-md rounded-[18px] bg-[#161233] border-[1.5px] border-[#28c79c]/70 shadow-[0_24px_64px_rgba(0,0,0,0.88)] overflow-hidden"
      >
        <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-[#134e44] via-[#1b6355] to-[#2c1f6e] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de entrega"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-7 h-7 text-[#59f0c7] shrink-0" />
            <div>
              <h2 className="text-[19px] font-extrabold text-white leading-tight">
                Pagamento confirmado!
              </h2>
              <p className="text-[12.5px] text-white/85 mt-0.5">
                Escolha como deseja receber o seu pedido agora.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Order summary */}
          <div className="rounded-[12px] bg-[#100c29] border border-[#3d2e87] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] uppercase tracking-wider text-[#9d94d1] font-semibold">
                Pedido
              </span>
              <button
                type="button"
                onClick={() => void copyOrderCode()}
                className="flex items-center gap-1 text-[12px] font-bold text-[#f5a623] hover:text-[#ffc557]"
              >
                <span>{order.orderNumber}</span>
                {copiedOrder ? (
                  <Check className="w-3.5 h-3.5 text-[#28c79c]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p className="text-[13px] font-semibold text-white mt-1 line-clamp-2">{productTitle}</p>
            <p className="text-[12px] text-[#28c79c] font-bold mt-1 tabular-nums">
              Total pago: ${order.totalAmount.toFixed(2)} USD
            </p>
          </div>

          {/* WhatsApp & Telegram buttons */}
          <div className="space-y-2.5">
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 px-4 rounded-[12px] bg-[#1faf57] hover:bg-[#25c463] text-white font-bold text-[14.5px] flex items-center justify-center gap-3 shadow-[0_8px_20px_rgba(31,175,87,0.3)] transition-all"
              >
                <WhatsAppLogo className="w-5 h-5" />
                <span>Receber pelo WhatsApp</span>
              </a>
            ) : (
              <div className="w-full h-11 px-4 rounded-[12px] bg-[#1d2825] border border-[#325144] text-[#9eb5a8] text-[12.5px] flex items-center justify-center gap-2">
                <WhatsAppLogo className="w-4 h-4 opacity-60" />
                <span>Link de WhatsApp não configurado para este produto</span>
              </div>
            )}

            {telegramUrl ? (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-12 px-4 rounded-[12px] bg-[#229ED9] hover:bg-[#2baee9] text-white font-bold text-[14.5px] flex items-center justify-center gap-3 shadow-[0_8px_20px_rgba(34,158,217,0.3)] transition-all"
              >
                <TelegramLogo className="w-5 h-5" />
                <span>Receber pelo Telegram</span>
              </a>
            ) : (
              <div className="w-full h-11 px-4 rounded-[12px] bg-[#1a2236] border border-[#324366] text-[#9ab0cf] text-[12.5px] flex items-center justify-center gap-2">
                <TelegramLogo className="w-4 h-4 opacity-60" />
                <span>Link de Telegram não configurado para este produto</span>
              </div>
            )}
          </div>

          <p className="text-[11.5px] text-[#9f96d4] text-center leading-relaxed">
            Envie o número do pedido (<strong className="text-white">{order.orderNumber}</strong>) na
            conversa para entrega imediata. Pode também abrir estes links depois em{' '}
            <strong>Meu Perfil e Pedidos</strong>.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-9 rounded-[9px] bg-[#241b54] hover:bg-[#322670] text-[12.5px] font-semibold text-[#e6e0ff] transition-colors"
          >
            Fechar e voltar à loja
          </button>
        </div>
      </div>
    </div>
  );
};
