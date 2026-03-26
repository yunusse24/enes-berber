"use client";
import { useState, useEffect } from "react";
import { supabase } from "./supabase"; 

// --- TİPLER ---
type SlotStatus = "dolu" | "admin-blok"; 
type ModalType = "success" | "error" | "confirm" | null;

interface Appointment {
  id: number;
  date_str: string;
  time_slot: string;
  customer_name: string;
  phone: string;
  status: SlotStatus;
}

interface DayInfo {
  name: string;
  dateFormatted: string;
  fullDate: string;
}

export default function BarberApp() {
  // --- STATE ---
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false); 
  const [modal, setModal] = useState<{type: ModalType, message: string, onConfirm?: () => void}>({ type: null, message: "" });
  
  // Veriler
  const [days, setDays] = useState<DayInfo[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  // Modal Kontrolleri
  const [targetSlot, setTargetSlot] = useState<{day: DayInfo, time: string} | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Formlar
  const [bookingForm, setBookingForm] = useState({ name: "", phone: "" });
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });

  // 45 Dakikalık Berber Saatleri (08:30 - 22:30 arası)
  const timeSlots = [
      "08:30", "09:15", "10:00", "10:45", 
      "11:30", "12:15", "13:00", "13:45", 
      "14:30", "15:15", "16:00", "16:45", 
      "17:30", "18:15", "19:00", "19:45", 
      "20:30", "21:15", "22:00", "22:45"
  ];

  // --- BAŞLANGIÇ (Takvim Oluşturma) ---
  // --- BAŞLANGIÇ (Takvim Oluşturma) ---
  useEffect(() => {
    const tempDays: DayInfo[] = [];
    const today = new Date();
    const dayFormatter = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' });
    const dateFormatter = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });

    let addedDays = 0;
    let offset = 0;

    // Ekranda her zaman 7 iş günü görünene kadar döngüyü çalıştır
    while (addedDays < 7) {
      const d = new Date(today);
      d.setDate(today.getDate() + offset);
      offset++;

      // PAZAR GÜNÜNÜ ATLA (JavaScript'te Pazar = 0'dır)
      if (d.getDay() === 0) continue; 

      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      
      tempDays.push({ 
          name: dayFormatter.format(d), 
          dateFormatted: dateFormatter.format(d), 
          fullDate: `${yyyy}-${mm}-${dd}` 
      });
      
      addedDays++; // Sadece geçerli günleri say
    }
    
    setDays(tempDays);
    
    // Admin kontrolü
    if (localStorage.getItem("enes_admin") === "true") setIsAdmin(true);
    
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    const { data, error } = await supabase.from('appointments').select('*');
    if (!error && data) setAppointments(data as any);
  };

  const isTimePast = (dateStr: string, timeStr: string) => {
    const now = new Date();
    const target = new Date(`${dateStr}T${timeStr}`);
    return target < now;
  };

  // --- MÜŞTERİ RANDEVU ALMA ---
  const handleBookingSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!targetSlot) return;

      const cleanPhone = bookingForm.phone.replace(/\D/g, '');
      if (cleanPhone.length < 10) {
          setModal({ type: "error", message: "Lütfen geçerli bir telefon numarası girin." });
          return;
      }

      setLoading(true);

      // KURAL: Aynı gün içinde aynı telefon numarasıyla sadece 1 randevu alınabilir
      const hasBookingToday = appointments.some(a => a.date_str === targetSlot.day.fullDate && a.phone === cleanPhone);
      
      if (hasBookingToday) {
          setLoading(false);
          setModal({ type: "error", message: "Günde sadece 1 kez randevu alabilirsiniz. Değişiklik için lütfen iletişime geçin." });
          setShowBookingModal(false);
          return;
      }

      const { error } = await supabase.from('appointments').insert([{
          date_str: targetSlot.day.fullDate,
          time_slot: targetSlot.time,
          customer_name: bookingForm.name,
          phone: cleanPhone,
          status: "dolu"
      }]);

      setLoading(false);
      setShowBookingModal(false);

      if (error) {
          setModal({ type: "error", message: "Bu saat az önce dolmuş olabilir, lütfen başka bir saat seçin." });
      } else {
          setModal({ type: "success", message: "Randevunuz başarıyla onaylandı! Sizi bekliyoruz." });
          setBookingForm({ name: "", phone: "" });
          fetchAppointments();
      }
      setTargetSlot(null);
  };

  // --- SLOT TIKLAMA YÖNETİMİ ---
  const handleSlotClick = (dayInfo: DayInfo, time: string) => {
      const app = appointments.find(a => a.date_str === dayInfo.fullDate && a.time_slot === time);
      const isPast = isTimePast(dayInfo.fullDate, time);

      setTargetSlot({ day: dayInfo, time });

      if (isAdmin) {
          setShowAdminModal(true);
          return;
      }

      if (isPast) { 
          setModal({ type: "error", message: "Geçmiş saate randevu alamazsınız." }); 
          return; 
      }
      
      if (app) return; // Doluysa tıklanamaz (Müşteri için)

      setShowBookingModal(true);
  };

// --- ADMİN İŞLEMLERİ ---
  const handleAdminLogin = (e: React.FormEvent) => {
      e.preventDefault();
      // Kullanıcı adı ve şifre güncellendi:
      if (loginForm.username === "enesadmin" && loginForm.password === "enescimbom") {
          setIsAdmin(true);
          localStorage.setItem("enes_admin", "true");
          setShowLoginModal(false);
      } else {
          alert("Hatalı giriş!");
      }
  };

  const handleAdminLogout = () => {
      setIsAdmin(false);
      localStorage.removeItem("enes_admin");
  };

  const handleAdminAction = async (action: "block" | "delete") => {
      if (!targetSlot) return;
      setLoading(true);

      const existingApp = appointments.find(a => a.date_str === targetSlot.day.fullDate && a.time_slot === targetSlot.time);

      if (action === "block") {
          await supabase.from('appointments').insert([{
              date_str: targetSlot.day.fullDate,
              time_slot: targetSlot.time,
              customer_name: "KAPALI",
              phone: "admin",
              status: "admin-blok"
          }]);
      } else if (action === "delete" && existingApp) {
          await supabase.from('appointments').delete().eq('id', existingApp.id);
      }

      await fetchAppointments();
      setLoading(false);
      setShowAdminModal(false);
      setTargetSlot(null);
  };

  // --- EKRAN GÖRÜNTÜSÜ OLUŞTURUCU ---
  const getSlotDisplay = (dayInfo: DayInfo, time: string) => {
      const app = appointments.find(a => a.date_str === dayInfo.fullDate && a.time_slot === time);
      
      if (isAdmin) {
          if (!app) return { style: "bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700", text: time };
          if (app.status === 'admin-blok') return { style: "bg-red-900/40 border-red-800/50 text-red-200 text-xs", text: "⛔️ BLOK" };
          return { style: "bg-blue-900/40 border-blue-800/50 text-blue-200 text-[10px]", text: `${app.customer_name}\n${app.phone}` };
      }

      // Müşteri Görünümü
      if (app) {
          if (app.status === 'admin-blok') return { style: "bg-neutral-950 border-neutral-900 text-neutral-800 cursor-not-allowed", text: "KAPALI" };
          return { style: "bg-neutral-950 border-neutral-900 text-neutral-800 cursor-not-allowed", text: "DOLU" };
      }
      return { style: "bg-neutral-800 border-neutral-700 text-neutral-300 hover:bg-neutral-700 hover:text-white active:scale-95", text: time };
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-white pb-20 font-sans selection:bg-white/20">
      {loading && <div className="fixed top-0 left-0 w-full h-1 bg-neutral-800 z-[110]"><div className="h-full bg-white animate-pulse w-1/3 mx-auto"></div></div>}
      
      {/* GENEL MESAJ MODALI */}
      {modal.type && <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"><div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center"><p className="text-neutral-300 mb-6 whitespace-pre-wrap">{modal.message}</p><div className="flex gap-3"><button onClick={() => setModal({type: null, message: ""})} className="w-full py-3 bg-white text-black rounded-xl font-bold">Tamam</button></div></div></div>}

      {/* MÜŞTERİ RANDEVU MODALI */}
      {showBookingModal && targetSlot && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
                  <div className="text-center mb-6">
                      <h3 className="text-xl font-bold text-white mb-1">Randevu Oluştur</h3>
                      <p className="text-neutral-400 text-sm">{targetSlot.day.name} • Saat: <span className="text-white font-bold">{targetSlot.time}</span></p>
                  </div>
                  <form onSubmit={handleBookingSubmit} className="flex flex-col gap-4">
                      <div>
                          <label className="text-xs text-neutral-500 uppercase tracking-widest font-bold ml-1">Adınız Soyadınız</label>
                          <input required type="text" className="w-full mt-1 bg-neutral-950 border border-neutral-800 rounded-xl p-4 text-white focus:border-white focus:outline-none transition-colors" placeholder="Örn: Ahmet Yılmaz" value={bookingForm.name} onChange={e=>setBookingForm({...bookingForm, name: e.target.value})} />
                      </div>
                      <div>
                          <label className="text-xs text-neutral-500 uppercase tracking-widest font-bold ml-1">Telefon Numarası</label>
                          <input required type="tel" className="w-full mt-1 bg-neutral-950 border border-neutral-800 rounded-xl p-4 text-white focus:border-white focus:outline-none transition-colors" placeholder="05XX XXX XX XX" value={bookingForm.phone} onChange={e=>setBookingForm({...bookingForm, phone: e.target.value})} />
                      </div>
                      <div className="flex gap-3 mt-4">
                          <button type="button" onClick={() => setShowBookingModal(false)} className="flex-1 py-4 bg-neutral-800 text-white rounded-xl font-bold">İptal</button>
                          <button type="submit" disabled={loading} className="flex-1 py-4 bg-white text-black rounded-xl font-bold hover:bg-neutral-200 transition-colors">Onayla</button>
                      </div>
                  </form>
              </div>
          </div>
      )}

      {/* ADMİN MODALI */}
      {showAdminModal && targetSlot && isAdmin && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
                  <h3 className="text-lg font-bold text-white mb-2">{targetSlot.day.name} - {targetSlot.time}</h3>
                  {(() => {
                      const app = appointments.find(a => a.date_str === targetSlot.day.fullDate && a.time_slot === targetSlot.time);
                      if (!app) {
                          return (
                              <>
                                  <p className="text-neutral-500 mb-6">Bu saat şu an boş.</p>
                                  <div className="flex gap-3">
                                      <button onClick={() => setShowAdminModal(false)} className="flex-1 py-3 bg-neutral-800 rounded-xl font-bold">Kapat</button>
                                      <button onClick={() => handleAdminAction("block")} className="flex-1 py-3 bg-red-900/30 text-red-500 border border-red-900/50 rounded-xl font-bold">Saati Kapat (Blok)</button>
                                  </div>
                              </>
                          );
                      }
                      return (
                          <>
                              <div className="bg-neutral-950 border border-neutral-800 p-4 rounded-xl mb-6">
                                  <p className="font-bold text-lg text-white">{app.customer_name}</p>
                                  <p className="text-neutral-500">{app.phone}</p>
                                  {app.status === 'admin-blok' && <p className="text-red-500 text-xs mt-2 font-bold uppercase tracking-widest">SİZ KAPATTINIZ</p>}
                              </div>
                              <div className="flex gap-3">
                                  <button onClick={() => setShowAdminModal(false)} className="flex-1 py-3 bg-neutral-800 rounded-xl font-bold">Kapat</button>
                                  <button onClick={() => { if(confirm("Emin misin?")) handleAdminAction("delete"); }} className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold">Sil / İptal Et</button>
                              </div>
                          </>
                      );
                  })()}
              </div>
          </div>
      )}

      {/* HEADER LOGO */}
      <div className="sticky top-0 z-40 bg-neutral-950/95 backdrop-blur-md border-b border-neutral-800 shadow-2xl">
          <div className="max-w-2xl mx-auto p-5 flex items-center justify-between">
              <div>
                  <h1 className="text-3xl font-black text-white tracking-tight">ENES</h1>
                  <p className="text-neutral-500 text-[10px] uppercase tracking-[0.3em] font-medium mt-0.5">MENS HAIRSTUDIO</p>
              </div>
              {isAdmin && <button onClick={handleAdminLogout} className="text-xs text-red-400 bg-red-900/10 px-3 py-1.5 rounded-full border border-red-900/30">Çıkış Yap</button>}
          </div>
      </div>

      {/* TAKVİM */}
      <div className="max-w-2xl mx-auto p-4 flex flex-col gap-3 mt-4">
          <div className="bg-neutral-900/50 border border-neutral-800 p-4 rounded-xl mb-2 text-center">
              <p className="text-sm text-neutral-300">Randevu almak istediğiniz günü ve saati seçin.</p>
          </div>

          {days.map((day) => {
             const isOpen = expandedDate === day.fullDate;
             const isToday = new Date().toISOString().split('T')[0] === day.fullDate;

             return (
                <div key={day.fullDate} className={`bg-neutral-900 border transition-all duration-300 rounded-xl overflow-hidden ${isOpen ? 'border-neutral-600 ring-1 ring-neutral-700' : 'border-neutral-800'}`}>
                    <button onClick={() => setExpandedDate(isOpen ? null : day.fullDate)} className={`w-full p-5 flex items-center justify-between transition-colors ${isOpen ? 'bg-neutral-800' : 'hover:bg-neutral-800/50'}`}>
                        <div className="flex flex-col items-start">
                            <span className={`font-bold text-lg tracking-wide ${isToday ? 'text-white' : 'text-neutral-300'}`}>{day.name} {isToday && <span className="text-[10px] bg-white text-black px-2 py-0.5 rounded-full ml-2 align-middle">BUGÜN</span>}</span>
                            <span className="text-xs text-neutral-500 mt-0.5">{day.dateFormatted}</span>
                        </div>
                        <div className={`text-neutral-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}>▼</div>
                    </button>
                    
                    {isOpen && (
                        <div className="p-4 bg-black/20 border-t border-neutral-800">
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                                {timeSlots.map((time) => {
                                    const { style, text } = getSlotDisplay(day, time);
                                    const disabled = !isAdmin && (appointments.some(a => a.date_str === day.fullDate && a.time_slot === time) || isTimePast(day.fullDate, time));

                                    return (
                                      <button 
                                        key={time} 
                                        disabled={disabled}
                                        onClick={() => handleSlotClick(day, time)} 
                                        className={`h-14 rounded-lg border text-sm font-medium transition-all duration-200 overflow-hidden whitespace-pre-wrap leading-tight px-1 flex items-center justify-center text-center ${style}`}
                                      >
                                        {text}
                                      </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
             );
          })}
      </div>

      {/* ADMİN GİZLİ GİRİŞ BUTONU & MODALI */}
      <div className="text-center mt-12 mb-8">
          <button onClick={() => setShowLoginModal(true)} className="text-[10px] text-neutral-800 hover:text-neutral-500 transition-colors uppercase tracking-widest">Yönetici Girişi</button>
      </div>

      {showLoginModal && !isAdmin && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm">
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
                  <h3 className="text-lg font-bold text-white mb-4">Enes Bey Girişi</h3>
                  <form onSubmit={handleAdminLogin} className="flex flex-col gap-3">
                      <input type="text" placeholder="Kullanıcı Adı" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-4 text-white focus:outline-none" value={loginForm.username} onChange={e=>setLoginForm({...loginForm, username: e.target.value})} />
                      <input type="password" placeholder="Şifre" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-4 text-white focus:outline-none" value={loginForm.password} onChange={e=>setLoginForm({...loginForm, password: e.target.value})} />
                      <div className="flex gap-3 mt-2">
                          <button type="button" onClick={() => setShowLoginModal(false)} className="flex-1 py-3 bg-neutral-800 rounded-xl font-bold">İptal</button>
                          <button type="submit" className="flex-1 py-3 bg-white text-black rounded-xl font-bold">Giriş Yap</button>
                      </div>
                  </form>
              </div>
          </div>
      )}
    </main>
  );
}