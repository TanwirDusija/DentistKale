import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dentist Kale | Clinic Management',
  description: 'Appointment and clinic management dashboard for Dentist Kale.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
