'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, CalendarDays, Check, CheckCircle2, ChevronDown, Clock3, Download, History, LogOut, Menu, MessageCircle, Pencil, Plus, RefreshCw, Search, Settings2, Stethoscope, Trash2, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Appointment, AppointmentStatus, Doctor, Room } from '@/lib/types';

const today = () => new Date().toLocaleDateString('en-CA');
const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const formatTime = (value: string) => new Date(`2000-01-01T${value}`).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
const statusClass: Record<AppointmentStatus, string> = { Pending: 'pending', Confirmed: 'confirmed', Completed: 'completed', Cancelled: 'cancelled' };

export default function Dashboard() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [activeView, setActiveView] = useState<'overview' | 'appointments' | 'history'>('overview');
  const [showSettings, setShowSettings] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ patient_name: '', gender: 'Female', phone: '', doctor_id: '', room_id: '', appointment_date: today(), start_time: '09:00', end_time: '09:30', notes: '' });

  const loadData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError('');
    const [a, d, r] = await Promise.all([
      supabase.from('appointments').select('*, doctors(name), rooms(name)').order('appointment_date', { ascending: true }).order('start_time', { ascending: true }),
      supabase.from('doctors').select('*').order('name'),
      supabase.from('rooms').select('*').order('name')
    ]);
    if (a.error || d.error || r.error) setError(a.error?.message || d.error?.message || r.error?.message || 'Unable to load clinic data.');
    setAppointments((a.data || []) as Appointment[]); setDoctors((d.data || []) as Doctor[]); setRooms((r.data || []) as Room[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) loadData(); }, [session, loadData]);

  const filtered = useMemo(() => appointments.filter(a => {
    const text = `${a.patient_name} ${a.phone} ${a.doctors?.name || ''} ${a.rooms?.name || ''}`.toLowerCase();
    return (filter === 'All' || a.status === filter) && text.includes(query.toLowerCase());
  }), [appointments, filter, query]);
  const todays = appointments.filter(a => a.appointment_date === today() && a.status !== 'Cancelled');
  const pending = appointments.filter(a => a.status === 'Pending');
  const completed = appointments.filter(a => a.status === 'Completed');
  const historyFiltered = completed.filter(a => `${a.patient_name} ${a.phone} ${a.doctors?.name || ''} ${a.rooms?.name || ''}`.toLowerCase().includes(query.toLowerCase()));

  function exportCompletedCsv() {
    const headers = ['Patient name','Gender','Phone number','Doctor','Room','Appointment date','Start time','End time','Status','Notes'];
    const rows = historyFiltered.map(a => [a.patient_name,a.gender,a.phone,a.doctors?.name || '',a.rooms?.name || '',a.appointment_date,a.start_time,a.end_time,a.status,a.notes || '']);
    const csvEscape = (value: string) => `"${String(value).replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map(row => row.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `dentist-kale-completed-patient-history-${today()}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) return;
    setSaving(true); setError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setSaving(false);
  }
  async function signOut() { await supabase?.auth.signOut(); setSession(null); }
  function openEditAppointment(a: Appointment) {
    setEditingAppointment(a);
    setForm({ patient_name: a.patient_name, gender: a.gender, phone: a.phone.replace(/^91/, ''), doctor_id: a.doctor_id, room_id: a.room_id, appointment_date: a.appointment_date, start_time: a.start_time.slice(0, 5), end_time: a.end_time.slice(0, 5), notes: a.notes || '' });
    setShowForm(true);
  }
  async function createAppointment(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) return;
    if (!/^\d{10}$/.test(form.phone)) { setError('Enter a valid 10-digit Indian mobile number.'); return; }
    if (form.end_time <= form.start_time) { setError('End time must be later than start time.'); return; }
    if (!form.doctor_id || !form.room_id) { setError('Add at least one active doctor and room in Settings first.'); return; }
    setSaving(true); setError('');
    const payload = { ...form, phone: `91${form.phone}`, notes: form.notes || null };
    const result = editingAppointment
      ? await supabase.from('appointments').update(payload).eq('id', editingAppointment.id)
      : await supabase.from('appointments').insert({ ...payload, status: 'Pending' });
    if (result.error) setError(result.error.message.includes('appointments_no_') ? 'This doctor or room already has an appointment during that time.' : result.error.message);
    else { setNotice(editingAppointment ? 'Appointment updated successfully.' : 'Appointment booked successfully.'); setShowForm(false); setEditingAppointment(null); setForm({ patient_name: '', gender: 'Female', phone: '', doctor_id: doctors[0]?.id || '', room_id: rooms[0]?.id || '', appointment_date: today(), start_time: '09:00', end_time: '09:30', notes: '' }); await loadData(); }
    setSaving(false);
  }
  async function updateStatus(id: string, status: AppointmentStatus) {
    if (!supabase) return;
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) setError(error.message); else { setNotice(`Appointment marked ${status.toLowerCase()}.`); await loadData(); }
  }
  async function deleteAppointment(id: string) {
    if (!supabase || !window.confirm('Permanently delete this appointment?')) return;
    const { error } = await supabase.from('appointments').delete().eq('id', id);
    if (error) setError(error.message); else { setNotice('Appointment deleted.'); await loadData(); }
  }
  function sendWhatsApp(a: Appointment) {
    const title = a.gender.toLowerCase() === 'male' ? 'Mr.' : a.gender.toLowerCase() === 'female' ? 'Ms.' : '';
    const msg = `Hello ${title} ${a.patient_name}, your appointment at Dentist Kale is scheduled for ${formatDate(a.appointment_date)} from ${formatTime(a.start_time)} to ${formatTime(a.end_time)} with ${a.doctors?.name || 'your dentist'}. Please arrive on time. Thank you, Dentist Kale.`;
    window.open(`https://wa.me/${a.phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }

  if (!isSupabaseConfigured) return <SetupScreen />;
  if (!session) return <main className="login-shell"><div className="login-card"><div className="brand-mark"><Stethoscope size={25}/></div><p className="eyebrow">DENTIST KALE</p><h1>Welcome back.</h1><p className="muted">Sign in to manage your clinic appointments.</p><form onSubmit={signIn} className="stack"><label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@clinic.com" /></label><label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /></label>{error && <p className="error-text">{error}</p>}<button className="primary full" disabled={saving}>{saving ? 'Signing in…' : 'Sign in'} <ChevronDown size={16}/></button></form><p className="login-foot">Secure clinic access · Powered by Supabase</p></div></main>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}><div className="brand"><div className="brand-mark"><Stethoscope size={22}/></div><div><strong>Dentist Kale</strong><span>CLINIC MANAGEMENT</span></div></div><div className="nav-label">WORKSPACE</div><button className={`nav-item ${activeView === 'overview' ? 'active' : ''}`} onClick={() => { setActiveView('overview'); setMobileNav(false); }}><Activity size={18}/> Overview</button><button className={`nav-item ${activeView === 'appointments' ? 'active' : ''}`} onClick={() => { setActiveView('appointments'); setMobileNav(false); }}><CalendarDays size={18}/> Appointments</button><button className={`nav-item ${activeView === 'history' ? 'active' : ''}`} onClick={() => { setActiveView('history'); setQuery(''); setMobileNav(false); }}><History size={18}/> Patient history</button><button className="nav-item" onClick={() => { setShowSettings(true); setMobileNav(false); }}><Settings2 size={18}/> Clinic settings</button><div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{(session.user.email || 'D')[0].toUpperCase()}</div><div className="user-meta"><strong>Clinic admin</strong><span>{session.user.email}</span></div><button title="Sign out" onClick={signOut} className="icon-button"><LogOut size={17}/></button></div></div></aside>
    <main className="main-area"><header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu size={20}/></button><div><p className="eyebrow">CLINIC WORKSPACE / {activeView === 'overview' ? 'OVERVIEW' : activeView === 'history' ? 'PATIENT HISTORY' : 'APPOINTMENTS'}</p><h1>{activeView === 'overview' ? 'Good morning.' : activeView === 'history' ? 'Patient history.' : 'Appointments.'}</h1></div><div className="top-actions"><span className="date-chip"><CalendarDays size={15}/>{new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><button className="primary" onClick={() => { setEditingAppointment(null); setForm({ patient_name: '', gender: 'Female', phone: '', doctor_id: doctors[0]?.id || '', room_id: rooms[0]?.id || '', appointment_date: today(), start_time: '09:00', end_time: '09:30', notes: '' }); setShowForm(true); }}><Plus size={17}/> New appointment</button></div></header>
      {error && <div className="alert error-alert"><X size={17}/>{error}<button onClick={() => setError('')}><X size={15}/></button></div>}{notice && <div className="alert success-alert"><Check size={17}/>{notice}<button onClick={() => setNotice('')}><X size={15}/></button></div>}
      {activeView === 'overview' && <><section className="welcome-row"><div><h2>Clinic overview</h2><p className="muted">Here’s what’s happening at your clinic today.</p></div><button className="secondary" onClick={loadData}><RefreshCw size={15}/> Refresh</button></section>
      <section className="stats-grid"><Stat icon={<CalendarDays/>} label="Today's appointments" value={todays.length} note="Scheduled for today"/><Stat icon={<Clock3/>} label="Awaiting action" value={pending.length} note="Pending appointments"/><Stat icon={<CheckCircle2/>} label="Completed" value={completed.length} note="All-time completed"/><Stat icon={<Stethoscope/>} label="Active doctors" value={doctors.filter(d => d.active).length} note={`${rooms.filter(r => r.active).length} active rooms`} /></section></>}
      {activeView === 'history' && <section className="panel"><div className="panel-heading"><div><h2>Completed patient records</h2><p className="muted">One row per completed appointment. Search and export the filtered records.</p></div><button className="primary compact" onClick={exportCompletedCsv} disabled={historyFiltered.length === 0}><Download size={16}/> Export CSV ({historyFiltered.length})</button></div><div className="table-tools"><div className="search-box"><Search size={17}/><input placeholder="Search patient, phone or doctor…" value={query} onChange={e => setQuery(e.target.value)}/></div><span className="muted small">Completed appointments only</span></div><div className="table-wrap"><table><thead><tr><th>PATIENT</th><th>GENDER / PHONE</th><th>DOCTOR / ROOM</th><th>DATE & TIME</th><th>NOTES</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="empty">Loading patient history…</td></tr> : historyFiltered.length === 0 ? <tr><td colSpan={5} className="empty">No completed appointments found.</td></tr> : historyFiltered.map(a => <tr key={a.id}><td><strong>{a.patient_name}</strong></td><td>{a.gender}<span className="subline">{a.phone}</span></td><td><strong>{a.doctors?.name || 'Unassigned'}</strong><span className="subline">{a.rooms?.name || 'No room'}</span></td><td><strong>{formatDate(a.appointment_date)}</strong><span className="subline">{formatTime(a.start_time)} – {formatTime(a.end_time)}</span></td><td>{a.notes || '—'}</td></tr>)}</tbody></table></div><div className="table-footer">Showing {historyFiltered.length} of {completed.length} completed appointments <span>CSV contains the same filtered rows.</span></div></section>}
      {activeView !== 'history' &&       <section className="panel"><div className="panel-heading"><div><h2>{activeView === 'overview' ? 'Appointments' : 'All appointments'}</h2><p className="muted">Manage bookings, patient details and appointment status.</p></div><button className="primary compact" onClick={() => { setEditingAppointment(null); setForm({ patient_name: '', gender: 'Female', phone: '', doctor_id: doctors[0]?.id || '', room_id: rooms[0]?.id || '', appointment_date: today(), start_time: '09:00', end_time: '09:30', notes: '' }); setShowForm(true); }}><Plus size={16}/> Add booking</button></div><div className="table-tools"><div className="search-box"><Search size={17}/><input placeholder="Search patient, phone or doctor…" value={query} onChange={e => setQuery(e.target.value)}/></div><select value={filter} onChange={e => setFilter(e.target.value)}><option>All</option><option>Pending</option><option>Confirmed</option><option>Completed</option><option>Cancelled</option></select></div>
        <div className="table-wrap"><table><thead><tr><th>PATIENT</th><th>DOCTOR / ROOM</th><th>DATE & TIME</th><th>STATUS</th><th className="right">ACTIONS</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="empty">Loading clinic data…</td></tr> : filtered.length === 0 ? <tr><td colSpan={5} className="empty">No appointments found. Create your first booking.</td></tr> : filtered.map(a => <tr key={a.id}><td><div className="patient-cell"><div className="patient-avatar">{a.patient_name.slice(0,1).toUpperCase()}</div><div><strong>{a.patient_name}</strong><span>{a.phone}</span></div></div></td><td><strong>{a.doctors?.name || 'Unassigned'}</strong><span className="subline">{a.rooms?.name || 'No room'}</span></td><td><strong>{formatDate(a.appointment_date)}</strong><span className="subline">{formatTime(a.start_time)} – {formatTime(a.end_time)}</span></td><td><span className={`status ${statusClass[a.status]}`}>{a.status}</span></td><td><div className="row-actions"><button title="Edit appointment" onClick={() => openEditAppointment(a)} className="action-icon"><Pencil size={16}/></button><button title="WhatsApp patient" onClick={() => sendWhatsApp(a)} className="action-icon whatsapp"><MessageCircle size={16}/></button>{a.status === 'Pending' && <button title="Confirm" onClick={() => updateStatus(a.id,'Confirmed')} className="action-icon"><Check size={16}/></button>}{(a.status === 'Pending' || a.status === 'Confirmed') && <button title="Complete" onClick={() => updateStatus(a.id,'Completed')} className="action-icon"><CheckCircle2 size={16}/></button>}{a.status !== 'Cancelled' && a.status !== 'Completed' && <button title="Cancel" onClick={() => updateStatus(a.id,'Cancelled')} className="action-icon"><X size={16}/></button>}<button title="Delete" onClick={() => deleteAppointment(a.id)} className="action-icon danger"><Trash2 size={16}/></button></div></td></tr>)}</tbody></table></div><div className="table-footer">Showing {filtered.length} of {appointments.length} appointments <span>Times shown in clinic local time</span></div></section>}
      <footer className="footer"><span>© {new Date().getFullYear()} Dentist Kale</span><span>Clinic operations, made clearer.</span></footer>
    </main>
    {showForm && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) { setShowForm(false); setEditingAppointment(null); } }}><section className="modal"><div className="modal-head"><div><p className="eyebrow">{editingAppointment ? 'EDIT BOOKING' : 'NEW BOOKING'}</p><h2>{editingAppointment ? 'Edit appointment' : 'Book an appointment'}</h2><p className="muted">Enter the patient and scheduling details.</p></div><button className="icon-button" onClick={() => { setShowForm(false); setEditingAppointment(null); }}><X/></button></div><form onSubmit={createAppointment} className="form-grid"><label className="span-2">Patient name<input required value={form.patient_name} onChange={e => setForm({...form,patient_name:e.target.value})} placeholder="Full name"/></label><label>Gender<select value={form.gender} onChange={e => setForm({...form,gender:e.target.value})}><option>Female</option><option>Male</option><option>Other</option></select></label><label>Mobile number<input required inputMode="numeric" maxLength={10} value={form.phone} onChange={e => setForm({...form,phone:e.target.value.replace(/\D/g,'')})} placeholder="10-digit number"/></label><label>Doctor<select required value={form.doctor_id} onChange={e => setForm({...form,doctor_id:e.target.value})}><option value="">Select doctor</option>{doctors.filter(d => d.active).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label>Room<select required value={form.room_id} onChange={e => setForm({...form,room_id:e.target.value})}><option value="">Select room</option>{rooms.filter(r => r.active).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label>Date<input required type="date" value={form.appointment_date} onChange={e => setForm({...form,appointment_date:e.target.value})}/></label><label>Start time<input required type="time" value={form.start_time} onChange={e => setForm({...form,start_time:e.target.value})}/></label><label>End time<input required type="time" value={form.end_time} onChange={e => setForm({...form,end_time:e.target.value})}/></label><label className="span-2">Notes <textarea rows={2} value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} placeholder="Optional appointment notes"/></label><div className="modal-actions span-2"><button type="button" className="secondary" onClick={() => { setShowForm(false); setEditingAppointment(null); }}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : editingAppointment ? 'Save changes' : 'Create appointment'}</button></div></form></section></div>}
    {showSettings && <SettingsModal doctors={doctors} rooms={rooms} refresh={loadData} close={() => setShowSettings(false)} setError={setError} />}
  </div>;
}

function Stat({icon,label,value,note}:{icon:React.ReactNode;label:string;value:number;note:string}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>; }
function SetupScreen() { return <main className="login-shell"><div className="login-card setup-card"><div className="brand-mark"><Stethoscope size={25}/></div><p className="eyebrow">DENTIST KALE</p><h1>One last setup step.</h1><p className="muted">Connect a Supabase project before using the clinic dashboard.</p><ol><li>Create a project at <a href="https://supabase.com" target="_blank" rel="noreferrer">supabase.com</a>.</li><li>Copy <b>Project URL</b> and the <b>anon/public key</b>.</li><li>Put them in a local <code>.env.local</code> file using <code>.env.example</code>.</li><li>Run the SQL in <code>supabase/schema.sql</code> in the Supabase SQL Editor.</li><li>Enable email/password sign-in and create your admin user in Supabase.</li></ol><p className="login-foot">Do not expose your Supabase service-role key in this app.</p></div></main>; }
function SettingsModal({doctors,rooms,refresh,close,setError}:{doctors:Doctor[];rooms:Room[];refresh:()=>Promise<void>;close:()=>void;setError:(s:string)=>void}) {
  const [doctorName,setDoctorName]=useState(''); const [roomName,setRoomName]=useState(''); const [saving,setSaving]=useState(false);
  async function add(table:'doctors'|'rooms',name:string) { if(!supabase || !name.trim()) return; setSaving(true); const {error}=await supabase.from(table).insert({name:name.trim(),active:true}); if(error)setError(error.message); else { if(table==='doctors')setDoctorName('');else setRoomName(''); await refresh(); } setSaving(false); }
  async function toggle(table:'doctors'|'rooms',id:string,active:boolean) { if(!supabase)return; const {error}=await supabase.from(table).update({active:!active}).eq('id',id); if(error)setError(error.message); else await refresh(); }
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}><section className="modal settings-modal"><div className="modal-head"><div><p className="eyebrow">CONFIGURATION</p><h2>Clinic settings</h2><p className="muted">Manage the doctors and rooms available for booking.</p></div><button className="icon-button" onClick={close}><X/></button></div><div className="settings-section"><h3>Doctors</h3><div className="add-inline"><input value={doctorName} onChange={e=>setDoctorName(e.target.value)} placeholder="Doctor name"/><button className="primary compact" disabled={saving} onClick={()=>add('doctors',doctorName)}><Plus size={15}/> Add</button></div>{doctors.map(d=><div className="setting-row" key={d.id}><span>{d.name} {!d.active && <small className="muted">(inactive)</small>}</span><button className="text-button" onClick={()=>toggle('doctors',d.id,d.active)}>{d.active ? 'Deactivate' : 'Reactivate'}</button></div>)}{doctors.length===0&&<p className="muted small">No active doctors yet.</p>}</div><div className="settings-section"><h3>Rooms</h3><div className="add-inline"><input value={roomName} onChange={e=>setRoomName(e.target.value)} placeholder="Room name"/><button className="primary compact" disabled={saving} onClick={()=>add('rooms',roomName)}><Plus size={15}/> Add</button></div>{rooms.map(r=><div className="setting-row" key={r.id}><span>{r.name} {!r.active && <small className="muted">(inactive)</small>}</span><button className="text-button" onClick={()=>toggle('rooms',r.id,r.active)}>{r.active ? 'Deactivate' : 'Reactivate'}</button></div>)}{rooms.length===0&&<p className="muted small">No active rooms yet.</p>}</div></section></div>;
}
