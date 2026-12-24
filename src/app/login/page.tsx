'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { CalendarHeart } from 'lucide-react';

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [tel, setTel] = useState('');
  const [loading, setLoading] = useState(false);
  const [registerEditable, setRegisterEditable] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleToggleMode = () => {
    setIsRegister((prev) => !prev);
    setEmail('');
    setPassword('');
    setFullName('');
    setDepartment('');
    setTel('');
    setRegisterEditable(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isRegister) {
        const cleanTel = tel.replace(/\D/g, '');
        if (!/^\d{10}$/.test(cleanTel)) {
          toast.error('กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 10 หลักเท่านั้น');
          setLoading(false);
          return;
        }

        if (!email.trim() || !password) {
          toast.error('กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน');
          setLoading(false);
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) {
          toast.error(`ลงทะเบียนไม่สำเร็จ: ${error.message}`);
          setLoading(false);
          return;
        }

        if (data.user) {
          const res = await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: data.user.id,
              email: email.trim(),
              fullName: fullName.trim(),
              department: department.trim(),
              faculty: 'คณะแพทยศาสตร์',
              tel: cleanTel,
            }),
          });

          const profileData = await res.json();
          if (!res.ok) {
            toast.error(profileData.error || 'บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ');
            setLoading(false);
            return;
          }
        }

        // กรณี Supabase ยังเปิด Confirm email ไว้ (session จะยังไม่ถูกสร้าง)
        if (!data.session) {
          toast.info(
            'สร้างบัญชีเรียบร้อยแล้ว! กรุณายืนยันอีเมลในกล่องข้อความ หรือปิด Confirm email ใน Supabase ก่อนเข้าสู่ระบบ',
            { duration: 7000 }
          );
          setIsRegister(false);
          setLoading(false);
          return;
        }

        toast.success('ลงทะเบียนสำเร็จ! กำลังเข้าสู่ระบบ...');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          toast.error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
          setLoading(false);
          return;
        }
        toast.success('ยินดีต้อนรับเข้าสู่ระบบจองห้องประชุม');
      }

      router.push('/');
      router.refresh();
    } catch {
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-[#FFFDF9] via-[#FDF2E9] to-[#F6EAE0]">
      <Card className="w-full max-w-md rounded-3xl border-[#F0E2D3] shadow-lg bg-white/95 backdrop-blur">
        <CardHeader className="text-center space-y-2 pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F08A5D]/15 flex items-center justify-center text-[#F08A5D]">
            <CalendarHeart className="w-8 h-8" />
          </div>
          <CardTitle className="text-2xl font-bold text-[#4A403A]">
            {isRegister ? 'ลงทะเบียนผู้ใช้งานใหม่' : 'ระบบจองห้องประชุม'}
          </CardTitle>
          <CardDescription className="text-[#8C7A6E]">
            ฝ่ายวิจัยและนวัตกรรม คณะแพทยศาสตร์ มหาวิทยาลัยขอนแก่น
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4">
          <form
            key={isRegister ? 'register' : 'login'}
            onSubmit={handleSubmit}
            autoComplete="off"
            className="space-y-4"
          >
            {isRegister && (
              <>
                <div>
                  <Label className="text-[#5C4E45]">ชื่อ-นามสกุล *</Label>
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="rounded-xl mt-1 bg-[#FFFDF9]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-[#5C4E45]">หน่วยงาน/สาขา *</Label>
                    <Input
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="เช่น ฝ่ายวิจัย"
                      className="rounded-xl mt-1 bg-[#FFFDF9]"
                    />
                  </div>
                  <div>
                    <Label className="text-[#5C4E45]">เบอร์โทรศัพท์ * (10 หลัก)</Label>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      required
                      minLength={10}
                      maxLength={10}
                      pattern="[0-9]{10}"
                      title="กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 10 หลักเท่านั้น"
                      value={tel}
                      onChange={(e) => setTel(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="0812345678"
                      autoComplete="off"
                      className="rounded-xl mt-1 bg-[#FFFDF9]"
                    />
                    {tel.length > 0 && tel.length < 10 && (
                      <p className="text-[11px] text-[#B84327] mt-1">
                        กรุณากรอกให้ครบ 10 หลัก ({tel.length}/10)
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}

            <div>
              <Label className="text-[#5C4E45]">อีเมล (@kku.ac.th หรือ @gmail.com)</Label>
              <Input
                id={isRegister ? 'register-email' : 'login-email'}
                name={isRegister ? 'register-email' : 'email'}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete={isRegister ? 'off' : 'email'}
                readOnly={isRegister && !registerEditable}
                onFocus={() => {
                  if (isRegister) setRegisterEditable(true);
                }}
                placeholder="name@kku.ac.th หรือ name@gmail.com"
                className="rounded-xl mt-1 bg-[#FFFDF9]"
              />
            </div>

            <div>
              <Label className="text-[#5C4E45]">รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)</Label>
              <Input
                id={isRegister ? 'register-password' : 'login-password'}
                name={isRegister ? 'register-password' : 'password'}
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                readOnly={isRegister && !registerEditable}
                onFocus={() => {
                  if (isRegister) setRegisterEditable(true);
                }}
                placeholder="••••••••"
                className="rounded-xl mt-1 bg-[#FFFDF9]"
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white h-11 text-base font-medium shadow-sm"
            >
              {loading ? 'กำลังดำเนินการ...' : isRegister ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
            </Button>
          </form>

          <div className="mt-5 text-center space-y-2.5">
            <button
              type="button"
              onClick={handleToggleMode}
              className="text-sm text-[#8C7A6E] hover:text-[#F08A5D] underline transition-colors block mx-auto"
            >
              {isRegister ? 'มีบัญชีอยู่แล้ว? กลับไปเข้าสู่ระบบ' : 'ยังไม่มีบัญชี? ลงทะเบียนผู้ใช้งานใหม่'}
            </button>
            <a
              href="/public"
              className="text-xs text-[#9E8E82] hover:text-[#4A403A] inline-block pt-1"
            >
              ← ดูตารางห้องประชุมว่างและอุปกรณ์ (ไม่ต้องเข้าสู่ระบบ)
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}