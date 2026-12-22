import React, { useEffect, useRef, useState } from 'react';
import { Award, Camera, Heart, Shield, ShoppingBag, X, Zap } from 'lucide-react';
import type { DemoUserProfile } from '../types/marketplace';

interface ProfileModalProps {
  isOpen: boolean;
  profile: DemoUserProfile;
  favoriteCount: number;
  onClose: () => void;
  onUpdateProfile: (next: Partial<DemoUserProfile>) => void;
  onOpenAdmin: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  profile,
  favoriteCount,
  onClose,
  onUpdateProfile,
  onOpenAdmin,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const [avatarUrlInput, setAvatarUrlInput] = useState(profile.avatarUrl || '');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNameInput(profile.name);
    setAvatarUrlInput(profile.avatarUrl || '');
  }, [profile, isOpen]);

  if (!isOpen) return null;

  const progressPct = Math.min(100, Math.round((profile.xpCurrent / profile.xpNext) * 100));
  const initials = nameInput
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrlInput(reader.result);
        onUpdateProfile({ avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    onUpdateProfile({
      name: cleaned || profile.name,
      avatarUrl: avatarUrlInput.trim() || null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-reconstruct relative w-full max-w-md rounded-[16px] bg-[#161233] border border-[#5a3fd1] shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        <div className="h-20 bg-gradient-to-r from-[#5a32e3] via-[#6d45f5] to-[#4124a8] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="px-5 pb-5">
          {/* Avatar overlapping header */}
          <div className="relative -mt-10 flex items-end justify-between gap-3">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-[#241a58] border-4 border-[#161233] ring-2 ring-[#f5a623] overflow-hidden flex items-center justify-center">
                {avatarUrlInput ? (
                  <img
                    src={avatarUrlInput}
                    alt={nameInput}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[22px] font-bold text-white">{initials || 'PO'}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload profile photo"
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#f5a623] hover:bg-[#ffba3c] text-[#140f30] flex items-center justify-center border-2 border-[#161233] transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>

            <div className="pb-1 flex items-center gap-1.5 text-[#f5a623]">
              <Award className="w-4 h-4" />
              <span className="text-[13.5px] font-bold tabular-nums">
                Level {profile.level}
              </span>
            </div>
          </div>

          {/* Level progress bar driven by purchases & top-ups */}
          <div className="mt-4 p-3 rounded-[10px] bg-[#1e1747] border border-[#3d2e87]">
            <div className="flex items-center justify-between text-[12px] mb-1.5">
              <span className="text-[#ded8ff] font-medium">Member Level Progress</span>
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
                <span className="tabular-nums truncate">{profile.purchases} Orders</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#cbc3f4]">
                <Zap className="w-3.5 h-3.5 text-[#f5a623] shrink-0" />
                <span className="tabular-nums truncate">{profile.topups} Top-ups</span>
              </div>
              <div className="flex items-center gap-1.5 text-[#cbc3f4]">
                <Heart className="w-3.5 h-3.5 text-[#9c7dff] shrink-0" />
                <span className="tabular-nums truncate">{favoriteCount} Saved</span>
              </div>
            </div>
          </div>

          {/* Editable display name */}
          <div className="mt-4">
            <label
              htmlFor="og-profile-name"
              className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
            >
              Display Name
            </label>
            <input
              id="og-profile-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={24}
              className="w-full h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[13px] text-white outline-none"
            />
          </div>

          {/* Avatar URL option */}
          <div className="mt-3">
            <label
              htmlFor="og-profile-avatar-url"
              className="block text-[12px] font-medium text-[#c5bdeb] mb-1"
            >
              Avatar URL (Optional)
            </label>
            <input
              id="og-profile-avatar-url"
              type="text"
              value={avatarUrlInput}
              onChange={(e) => setAvatarUrlInput(e.target.value)}
              placeholder="Paste image link or use camera icon"
              className="w-full h-9 px-3 rounded-[8px] bg-[#100c29] border border-[#42328f] focus:border-[#f5a623] text-[12px] text-white outline-none"
            />
          </div>

          {/* Quick ADM Panel entry */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="mt-4 w-full h-9 rounded-[8px] bg-[#f5a623]/15 hover:bg-[#f5a623]/25 border border-[#f5a623]/60 text-[#f5a623] text-[12.5px] font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Shield className="w-4 h-4" />
            <span>Open ADM Studio</span>
          </button>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[8px] bg-[#241b54] hover:bg-[#2f246b] text-[12.5px] font-semibold text-[#e2dcff] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-[8px] bg-gradient-to-r from-[#6c44f5] to-[#5630d6] hover:brightness-110 text-[12.5px] font-semibold text-white transition-all"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
