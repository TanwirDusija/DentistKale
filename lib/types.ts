export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
export type Doctor = { id: string; name: string; specialty: string | null; active: boolean };
export type Room = { id: string; name: string; active: boolean };
export type Appointment = {
  id: string; patient_name: string; gender: string; phone: string; doctor_id: string;
  room_id: string; appointment_date: string; start_time: string; end_time: string;
  status: AppointmentStatus; notes: string | null; created_at: string;
  doctors?: { name: string } | null; rooms?: { name: string } | null;
};
