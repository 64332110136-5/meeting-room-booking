'use client';

import { useState, useEffect } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { ArrowLeft, UserCog, Save, CalendarCheck2 } from 'lucide-react';
import Link from 'next/link';

interface ProfileData {
  id: string;
  email: string;
  fullName: string;
  department: string;
  faculty: string;
  tel: string;
  role: 'USER' | 'ADMIN';
}

export default function MyProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  // ฟอร์มแก้ไขโปรไฟล์
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [faculty, setFaculty] = useState('');
  const [tel, setTel] = useState('');

  // Pop-up ยืนยันก่อนบันทึก
  const [confirmSaveProfileOpen, setConfirmSaveProfileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      const res = await fetch('/api/profile');
      if (!active) return;

      if (res.ok) {
        const p: ProfileData | null = await res.json();
        if (p) {
          setProfile(p);
          setFullName(p.fullName);
          setDepartment(p.department);
          setFaculty(p.faculty);
          setTel(p.tel);
        }
      }
      setLoading(false);
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setConfirmSaveProfileOpen(true);
  };

  const executeUpdateProfile = async () => {
    if (!profile) return;
    setSavingProfile(true);

    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: profile.id,
        email: profile.email,
        fullName,
        department,
        faculty,
        tel,
      }),
    });

    setSavingProfile(false);
    setConfirmSaveProfileOpen(false);

    if (!res.ok) {
      toast.error('อัปเดตข้อมูลโปรไฟล์ไม่สำเร็จ');
      return;
    }

    toast.success('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center rounded-full px-3.5 py-2 text-sm font-medium text-[#5C4E45] hover:bg-[#FDF3E7] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> กลับหน้าปฏิทินจองห้อง
        </Link>

        <Link
          href="/booking-status"
          className="inline-flex items-center rounded-full px-3.5 py-2 text-xs font-medium text-[#D96B3E] bg-[#FFF6EE] border border-[#F2DFC8] hover:bg-[#FDF3E7] transition-colors"
        >
          <CalendarCheck2 className="w-3.5 h-3.5 mr-1.5" /> ดูรายการจองของฉัน
        </Link>
      </div>

      <Card className="rounded-3xl border-[#F0E2D3] bg-white shadow-sm">
        <CardHeader className="pb-3 border-b border-[#F8F0E7]">
          <CardTitle className="text-base font-bold text-[#4A403A] flex items-center justify-between">
            <span className="flex items-center gap-2">
              <UserCog className="w-4 h-4 text-[#F08A5D]" /> ข้อมูลส่วนตัว (My Profile)
            </span>
            {profile && (
              <Badge className="rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8]">
                {profile.role}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-5">
          {loading ? (
            <p className="text-center py-8 text-sm text-[#8C7A6E]">กำลังโหลดข้อมูลส่วนตัว...</p>
          ) : (
            <form onSubmit={handleUpdateProfileSubmit} className="space-y-4">
              <div>
                <Label className="text-xs text-[#6D5D53]">อีเมลผู้ใช้งาน</Label>
                <Input
                  disabled
                  value={profile?.email || ''}
                  className="rounded-xl mt-1 bg-[#F7F3EE] text-[#8C7A6E]"
                />
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">ชื่อ-นามสกุล *</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="rounded-xl mt-1 bg-[#FFFDF9]"
                />
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">หน่วยงาน / สาขา *</Label>
                <Input
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="rounded-xl mt-1 bg-[#FFFDF9]"
                />
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">คณะ / สังกัด *</Label>
                <Input
                  required
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  className="rounded-xl mt-1 bg-[#FFFDF9]"
                />
              </div>

              <div>
                <Label className="text-xs text-[#6D5D53]">เบอร์โทรศัพท์ติดต่อ *</Label>
                <Input
                  required
                  value={tel}
                  onChange={(e) => setTel(e.target.value)}
                  className="rounded-xl mt-1 bg-[#FFFDF9]"
                />
              </div>

              <Button
                type="submit"
                disabled={savingProfile}
                className="w-full rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white h-10 font-medium mt-2"
              >
                <Save className="w-4 h-4 mr-1.5" /> บันทึกข้อมูลส่วนตัว
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Pop-up ยืนยันก่อนบันทึกข้อมูลส่วนตัว */}
      <ConfirmDialog
        open={confirmSaveProfileOpen}
        onOpenChange={setConfirmSaveProfileOpen}
        title="ยืนยันการบันทึกข้อมูลส่วนตัว"
        description={`ต้องการบันทึกการแก้ไขข้อมูลของ "${fullName}" ใช่หรือไม่?`}
        confirmLabel="ยืนยันการบันทึก"
        loading={savingProfile}
        onConfirm={executeUpdateProfile}
      />
    </div>
  );
}