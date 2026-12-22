import type { Metadata } from 'next';
import { Anuphan } from 'next/font/google';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Toaster } from '@/components/ui/sonner';

const anuphan = Anuphan({
  subsets: ['thai', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'ระบบจองห้องประชุม | ฝ่ายวิจัยและนวัตกรรม คณะแพทยศาสตร์ มข.',
  description: 'Meeting Room Booking - Research and Innovation Affairs, MD KKU',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body className={`${anuphan.className} min-h-screen bg-[#FFFDF9] text-[#4A403A] antialiased`} suppressHydrationWarning>
        <Navbar />
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}