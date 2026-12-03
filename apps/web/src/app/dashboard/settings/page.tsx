"use client";

import { Save, User, Key, Settings as SettingsIcon, CheckCircle2, Loader2, LogOut, Camera, Lock, Type, ShieldCheck, AlertCircle, Sparkles, ArrowRight } from "lucide-react";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { getStoredUser, AuthUser, clearAuthSession, setAuthSession } from "@/lib/auth";

function Message({ type, text }: { type: 'success' | 'error'; text: string }) {
  const success = type === 'success';
  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-semibold ${
        success
          ? 'border-[#6EE7B7]/25 bg-[#6EE7B7]/10 text-[#6EE7B7]'
          : 'border-[#F87171]/25 bg-[#F87171]/10 text-[#FCA5A5]'
      }`}
    >
      {success ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
}

function FieldLabel({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-[#9A96A8]">
      {children}
      {hint && <span className="ml-1 font-medium normal-case tracking-normal text-[#6E6D7A]">({hint})</span>}
    </label>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'profile' | 'caption' | 'ai' | 'billing'>('profile');
  const [captionForm, setCaptionForm] = useState<any>({ fontName: 'Impact', fontSize: 48, textColor: '#FFFFFF', activeWordColor: '#FFFF00', strokeColor: '#000000', position: 'bottom', marginBottom: 150 });
  const [captionSaved, setCaptionSaved] = useState(false);
  const [captionLoading, setCaptionLoading] = useState(false);

  useEffect(() => {
    apiFetch('/api/settings/caption')
      .then((res: any) => res.json())
      .then((data: any) => { if (data?.preset) setCaptionForm((f: any) => ({ ...f, ...data.preset })); })
      .catch(() => {});
  }, []);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [provider, setProvider] = useState("b-ai");
  const [model, setModel] = useState("mimo-v2.5");
  const [systemMessage, setSystemMessage] = useState("");
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Profile editable states
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editBirthDate, setEditBirthDate] = useState(""); // YYYY-MM-DD
  const [editBio, setEditBio] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success'|'error', text: string } | null>(null);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success'|'error', text: string } | null>(null);
  const [hasPassword, setHasPassword] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const currentUser = getStoredUser();
    setUser(currentUser);
    if (currentUser?.name) setEditName(currentUser.name);
    // fetch full profile from backend to get birthDate/phone/bio/image/hasPassword
    apiFetch('/api/auth/me')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.user) {
          const u = data.user;
          setUser(u);
          setAuthSession('', u);
          setEditName(u.name || "");
          setEditPhone(u.phone || "");
          setEditBio(u.bio || "");
          if (u.birthDate) {
            try { setEditBirthDate(new Date(u.birthDate).toISOString().slice(0,10)); } catch {}
          }
          if (u.image) setPreviewImage(u.image);
          setHasPassword(!!u.hasPassword || !!u.password);
        }
      }).catch(()=>{});
    apiFetch('/api/settings/ai')
      .then(res => res.json())
      .then(data => {
        if (data.provider !== undefined) setProvider(data.provider);
        setModel(data.model || 'mimo-v2.5');
        if (data.systemMessage !== undefined) setSystemMessage(data.systemMessage);
      })
      .catch(console.error);
  }, []);

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setProvider(e.target.value);
  };

  const handleLoadModels = async () => {
    setIsLoadingModels(true);
    try {
      const res = await apiFetch('/api/settings/ai/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider })
      });
      const data = await res.json();
      if (data.models) {
        setAvailableModels(data.models);
        if (data.models.length > 0 && (!model || !data.models.includes(model))) {
          setModel(data.models[0]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleSaveAi = async () => {
    setIsSaving(true);
    try {
      await apiFetch('/api/settings/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, model, systemMessage })
      });
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setProfileMsg({ type: 'error', text: 'Foto maksimal 2MB' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setPreviewImage(result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setProfileMsg(null);
    try {
      const body: Record<string, unknown> = {
        name: editName.trim(),
        phone: editPhone.trim() || null,
        bio: editBio.trim() || null,
        birthDate: editBirthDate || null,
        image: previewImage,
      };
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(()=>({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan profil');
      setAuthSession('', data.user);
      setUser(data.user);
      setProfileMsg({ type: 'success', text: 'Profil berhasil disimpan' });
      setTimeout(()=> setProfileMsg(null), 3000);
    } catch (e: unknown) {
      setProfileMsg({ type: 'error', text: e instanceof Error ? e.message : 'Gagal menyimpan' });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async () => {
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: 'Password baru minimal 8 karakter' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Konfirmasi password tidak cocok' });
      return;
    }
    setIsSavingPassword(true);
    try {
      const res = await apiFetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      const data = await res.json().catch(()=>({}));
      if (!res.ok) throw new Error(data.error || 'Gagal ganti password');
      setPasswordMsg({ type: 'success', text: 'Password berhasil diubah' });
      setOldPassword(""); setNewPassword(""); setConfirmPassword("");
      setHasPassword(true);
      setTimeout(()=> setPasswordMsg(null), 3000);
    } catch (e: unknown) {
      setPasswordMsg({ type: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const tabs = [
    { key: 'profile' as const, label: 'Profil', hint: 'Data akun', Icon: User, show: true },
    { key: 'caption' as const, label: 'Caption Brand', hint: 'Gaya subtitle', Icon: Type, show: true },
    { key: 'ai' as const, label: 'Admin AI', hint: 'Provider model', Icon: SettingsIcon, show: user?.role === 'ADMIN' },
    { key: 'billing' as const, label: 'Penagihan', hint: 'Kredit & paket', Icon: Key, show: true },
  ];
  const visibleTabs = tabs.filter(tab => tab.show);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#26242F] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#EA4C89]">Akun / Pengaturan</p>
          <h1
            className="mt-2 text-3xl font-extrabold tracking-tight text-[#F5F3EF]"
            style={{ fontFamily: 'var(--font-space-grotesk), system-ui, sans-serif' }}
          >
            Pengaturan
          </h1>
          <p className="mt-1.5 text-sm text-[#9A96A8]">Kelola profil, keamanan akun, dan gaya caption brand kamu.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#26242F] bg-[#14131D] px-3 py-1.5 text-[11px] font-semibold text-[#9A96A8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#6EE7B7]" />
          Akun terlindungi
        </span>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[210px_minmax(0,1fr)]">
        {/* Navigasi section */}
        <nav aria-label="Bagian pengaturan" className="grid grid-cols-2 gap-1 rounded-2xl border border-[#26242F] bg-[#12111A] p-2 md:sticky md:top-6 md:grid-cols-1">
          {visibleTabs.map(({ key, label, hint, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                aria-current={active ? 'true' : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  active ? 'bg-[#EA4C89]/12 text-[#F5F3EF]' : 'text-[#9A96A8] hover:bg-white/5 hover:text-[#F5F3EF]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#EA4C89]' : ''}`} />
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold">{label}</span>
                  <span className="block truncate text-[10px] text-[#6E6D7A]">{hint}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 space-y-5">
          {activeTab === 'profile' && (
            <>
              {/* Profil */}
              <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
                <div className="flex items-start justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
                  <div>
                    <h2 className="text-base font-bold text-[#F5F3EF]">Profil</h2>
                    <p className="mt-0.5 text-xs text-[#9A96A8]">Foto dan data diri yang tampil di dashboard.</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#26242F] bg-[#14131D] px-2.5 py-1 text-[10px] font-semibold text-[#9A96A8]">
                    {user?.email?.includes('google') || user?.image ? 'Google' : 'Email'}
                  </span>
                </div>

                <div className="space-y-5 p-4 sm:p-5">
                  <div className="flex items-center gap-4">
                    <div className="relative shrink-0">
                      {previewImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={previewImage} alt={user?.name || 'User'} className="h-20 w-20 rounded-2xl border border-[#26242F] object-cover" />
                      ) : (
                        <div className="cf-display flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#EA4C89] to-[#7C3AED] text-xl font-extrabold text-white">
                          {(editName || user?.name || 'DU').substring(0,2).toUpperCase()}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={()=> fileRef.current?.click()}
                        aria-label="Ganti foto profil"
                        className="absolute -bottom-2 -right-2 rounded-xl border border-[#07060B] bg-[#EA4C89] p-2 text-white transition-colors hover:bg-[#C32361]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#F5F3EF]">{editName || user?.name || 'Demo User'}</p>
                      <p className="truncate text-xs text-[#9A96A8]">{user?.email || 'demo@forgeai.web.id'}</p>
                      <button type="button" onClick={()=> fileRef.current?.click()} className="mt-1 text-[11px] font-semibold text-[#EA4C89] underline underline-offset-2 hover:text-[#F472B6]">
                        Ganti foto profil
                      </button>
                      <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={handleImagePick} />
                      <p className="mt-1 text-[10px] text-[#6E6D7A]">JPG/PNG maks. 2MB.</p>
                    </div>
                  </div>

                  {profileMsg && <Message type={profileMsg.type} text={profileMsg.text} />}

                  <div className="space-y-4">
                    <div>
                      <FieldLabel htmlFor="profile-name">Nama Lengkap *</FieldLabel>
                      <input id="profile-name" type="text" value={editName} onChange={e=> setEditName(e.target.value)} placeholder="Nama kamu" className="cf-field" />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-email">Alamat Email</FieldLabel>
                      <input id="profile-email" type="email" value={user?.email || ""} disabled className="cf-field cursor-not-allowed" />
                      <p className="mt-1.5 text-[11px] text-[#6E6D7A]">Email tidak bisa diubah. Login via Google terhubung ke email ini.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor="profile-birth">Tanggal Lahir</FieldLabel>
                        <input id="profile-birth" type="date" value={editBirthDate} onChange={e=> setEditBirthDate(e.target.value)} className="cf-field [color-scheme:dark]" />
                      </div>
                      <div>
                        <FieldLabel htmlFor="profile-phone">No. HP / WhatsApp</FieldLabel>
                        <input id="profile-phone" type="tel" value={editPhone} onChange={e=> setEditPhone(e.target.value)} placeholder="08xxxxxxxxxx" className="cf-field" />
                      </div>
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-bio" hint="opsional">Bio</FieldLabel>
                      <textarea id="profile-bio" rows={3} value={editBio} onChange={e=> setEditBio(e.target.value)} placeholder="Ceritain kamu kreator di niche apa..." className="cf-field resize-none" maxLength={500} />
                      <p className="mt-1.5 text-right text-[10px] text-[#6E6D7A]">{editBio.length}/500</p>
                    </div>
                  </div>

                  <div className="flex justify-end border-t border-[#26242F] pt-4">
                    <button onClick={handleSaveProfile} disabled={isSavingProfile} className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                      {isSavingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan Profil
                    </button>
                  </div>
                </div>
              </section>

              {/* Keamanan */}
              <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
                <div className="flex items-start justify-between gap-3 border-b border-[#26242F] px-4 py-4 sm:px-5">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#EA4C89]" />
                    <div>
                      <h2 className="text-base font-bold text-[#F5F3EF]">Keamanan</h2>
                      <p className="mt-0.5 text-xs text-[#9A96A8]">Password untuk login email + password.</p>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${hasPassword ? 'border-[#6EE7B7]/25 bg-[#6EE7B7]/10 text-[#6EE7B7]' : 'border-[#26242F] bg-[#14131D] text-[#9A96A8]'}`}>
                    {hasPassword ? 'Aktif' : 'Google only'}
                  </span>
                </div>

                <div className="space-y-4 p-4 sm:p-5">
                  {passwordMsg && <Message type={passwordMsg.type} text={passwordMsg.text} />}

                  {hasPassword && (
                    <div>
                      <FieldLabel htmlFor="old-password">Password Lama</FieldLabel>
                      <input id="old-password" type="password" value={oldPassword} onChange={e=> setOldPassword(e.target.value)} placeholder="••••••••" className="cf-field" />
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="new-password">{hasPassword ? 'Password Baru' : 'Buat Password'}</FieldLabel>
                      <input id="new-password" type="password" value={newPassword} onChange={e=> setNewPassword(e.target.value)} placeholder="min 8 karakter" className="cf-field" />
                    </div>
                    <div>
                      <FieldLabel htmlFor="confirm-password">Konfirmasi Password</FieldLabel>
                      <input id="confirm-password" type="password" value={confirmPassword} onChange={e=> setConfirmPassword(e.target.value)} placeholder="ulang password baru" className="cf-field" />
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#6E6D7A]">
                    Password dipakai kalau mau login pakai email+password. Akun Google tetap bisa login tanpa password.
                  </p>

                  <div className="flex justify-end border-t border-[#26242F] pt-4">
                    <button onClick={handleSavePassword} disabled={isSavingPassword} className="inline-flex items-center gap-2 rounded-full border border-[#26242F] bg-[#14131D] px-5 py-2.5 text-xs font-bold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] disabled:cursor-not-allowed disabled:opacity-50">
                      {isSavingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />} {hasPassword ? 'Ganti Password' : 'Simpan Password'}
                    </button>
                  </div>
                </div>
              </section>

              {/* Logout */}
              <section className="rounded-2xl border border-[#26242F] bg-[#12111A] p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#F5F3EF]">Keluar dari akun</p>
                    <p className="mt-0.5 text-xs text-[#9A96A8]">Kamu perlu login kembali untuk mengakses dashboard.</p>
                  </div>
                  <button
                    onClick={() => { clearAuthSession(); router.push('/login'); }}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#F87171]/30 bg-[#F87171]/10 px-4 py-2.5 text-xs font-bold text-[#F87171] transition-colors hover:bg-[#F87171]/20"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'caption' && (
            <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
              <div className="border-b border-[#26242F] px-4 py-4 sm:px-5">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#F5F3EF]">
                  <Sparkles className="h-4 w-4 text-[#EA4C89]" />
                  Gaya Caption Brand
                </h2>
                <p className="mt-0.5 text-xs text-[#9A96A8]">Gaya default untuk semua klip baru. Bisa ditimpa per-klip di halaman edit.</p>
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                {/* Preview */}
                <div className="relative flex min-h-[140px] items-center justify-center overflow-hidden rounded-xl border border-[#26242F] bg-[radial-gradient(circle_at_30%_20%,rgba(234,76,137,0.18),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(124,58,237,0.22),transparent_55%)] px-4 py-6">
                  <p
                    className="max-w-full break-words text-center font-black leading-tight"
                    style={{
                      fontFamily: captionForm.fontName || 'Impact',
                      fontSize: `${Math.min(Number(captionForm.fontSize) || 48, 44)}px`,
                      color: captionForm.textColor || '#FFFFFF',
                      WebkitTextStroke: `1px ${captionForm.strokeColor || '#000000'}`,
                      textShadow: '0 2px 12px rgba(0,0,0,0.55)',
                    }}
                  >
                    Contoh <span style={{ color: captionForm.activeWordColor || '#FFFF00' }}>caption</span> brand
                  </p>
                  <span className="absolute left-2 top-2 rounded-full border border-[#26242F] bg-[#07060B]/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#9A96A8]">
                    Preview
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="caption-font">Font</FieldLabel>
                    <input id="caption-font" value={captionForm.fontName || ''} onChange={(e) => setCaptionForm({ ...captionForm, fontName: e.target.value })} className="cf-field" />
                  </div>
                  <div>
                    <FieldLabel htmlFor="caption-size">Ukuran Font</FieldLabel>
                    <input id="caption-size" type="number" min={12} max={120} value={captionForm.fontSize ?? 48} onChange={(e) => setCaptionForm({ ...captionForm, fontSize: Number(e.target.value) })} className="cf-field" />
                  </div>
                  <div>
                    <FieldLabel htmlFor="caption-text-color">Warna Teks</FieldLabel>
                    <input id="caption-text-color" type="color" value={captionForm.textColor || '#FFFFFF'} onChange={(e) => setCaptionForm({ ...captionForm, textColor: e.target.value })} className="h-11 w-full cursor-pointer rounded-xl border border-[#26242F] bg-[#0F0E16] p-1" />
                  </div>
                  <div>
                    <FieldLabel htmlFor="caption-active-color">Warna Sorotan (karaoke)</FieldLabel>
                    <input id="caption-active-color" type="color" value={captionForm.activeWordColor || '#FFFF00'} onChange={(e) => setCaptionForm({ ...captionForm, activeWordColor: e.target.value })} className="h-11 w-full cursor-pointer rounded-xl border border-[#26242F] bg-[#0F0E16] p-1" />
                  </div>
                  <div>
                    <FieldLabel htmlFor="caption-position">Posisi</FieldLabel>
                    <select id="caption-position" value={captionForm.position || 'bottom'} onChange={(e) => setCaptionForm({ ...captionForm, position: e.target.value })} className="cf-field cursor-pointer">
                      <option value="bottom">Bawah</option>
                      <option value="center">Tengah</option>
                      <option value="top">Atas</option>
                    </select>
                  </div>
                  <div>
                    <FieldLabel htmlFor="caption-margin">Margin Bawah (px)</FieldLabel>
                    <input id="caption-margin" type="number" min={0} max={600} value={captionForm.marginBottom ?? 150} onChange={(e) => setCaptionForm({ ...captionForm, marginBottom: Number(e.target.value) })} className="cf-field" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[#26242F] pt-4">
                  <button
                    onClick={async () => {
                      setCaptionLoading(true); setCaptionSaved(false);
                      try {
                        const res = await apiFetch('/api/settings/caption', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(captionForm) });
                        if (res.ok) setCaptionSaved(true);
                      } finally { setCaptionLoading(false); }
                    }}
                    disabled={captionLoading}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {captionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {captionLoading ? 'Menyimpan...' : 'Simpan Preset'}
                  </button>
                  {captionSaved && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-3 py-1.5 text-[11px] font-bold text-[#6EE7B7]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan!
                    </span>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'ai' && (
            <section className="overflow-hidden rounded-2xl border border-[#26242F] bg-[#12111A]">
              <div className="flex items-start gap-2.5 border-b border-[#26242F] px-4 py-4 sm:px-5">
                <SettingsIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#EA4C89]" />
                <div>
                  <h2 className="text-base font-bold text-[#F5F3EF]">Admin AI</h2>
                  <p className="mt-0.5 text-xs text-[#9A96A8]">Provider dan model default untuk analisis proyek.</p>
                </div>
                <span className="ml-auto shrink-0 rounded-full border border-[#EA4C89]/25 bg-[#EA4C89]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#F9A8D4]">
                  Admin
                </span>
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                <div>
                  <FieldLabel htmlFor="ai-provider">Provider</FieldLabel>
                  <select
                    id="ai-provider"
                    value={provider}
                    onChange={handleProviderChange}
                    className="cf-field cursor-pointer"
                  >
                    <option value="google-gemini">Google Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="groq">Groq</option>
                    <option value="b-ai">B.ai (single key)</option>
                    <option value="custom">Custom / Local</option>
                  </select>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-[#26242F] bg-[#14131D] px-3.5 py-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6EE7B7]" />
                  <p className="text-xs leading-relaxed text-[#9A96A8]">
                    API key & base URL dikelola server lewat env <span className="font-mono text-[#F5F3EF]">B_AI_*</span> — tidak perlu diisi.
                  </p>
                </div>

                <div>
                  <FieldLabel htmlFor="ai-model">Model</FieldLabel>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {availableModels.length > 0 ? (
                      <select
                        id="ai-model"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        className="cf-field flex-1 cursor-pointer"
                      >
                        {availableModels.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="ai-model"
                        type="text"
                        placeholder="gpt-4o-mini"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        className="cf-field flex-1"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleLoadModels}
                      disabled={isLoadingModels}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#26242F] bg-[#14131D] px-5 py-2.5 text-xs font-bold text-[#F5F3EF] transition-colors hover:border-[#EA4C89]/50 hover:text-[#EA4C89] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isLoadingModels ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Load Model'}
                    </button>
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="ai-system" hint="opsional">System Message</FieldLabel>
                  <textarea
                    id="ai-system"
                    rows={3}
                    placeholder="Instruksi kustom untuk mendeteksi highlight..."
                    value={systemMessage}
                    onChange={(e) => setSystemMessage(e.target.value)}
                    className="cf-field resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#26242F] pt-4">
                  {isSaved && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6EE7B7]/25 bg-[#6EE7B7]/10 px-3 py-1.5 text-[11px] font-bold text-[#6EE7B7]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Tersimpan!
                    </span>
                  )}
                  <button
                    onClick={handleSaveAi}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Simpan Pengaturan
                  </button>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'billing' && (
            <section className="rounded-2xl border border-[#26242F] bg-[#12111A] p-6 text-center sm:p-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#26242F] bg-[#14131D] text-[#EA4C89]">
                <Key className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-[#F5F3EF]">Penagihan & Paket</h2>
              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#9A96A8]">
                Kelola kredit, lihat riwayat transaksi, dan beli paket di halaman penagihan.
              </p>
              <Link
                href="/dashboard/billing"
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#EA4C89] to-[#7C3AED] px-5 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                Buka Halaman Penagihan <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
