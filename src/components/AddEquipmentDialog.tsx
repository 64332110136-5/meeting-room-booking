'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { PackagePlus } from 'lucide-react';
import { RoomType } from '@/components/RoomStatusPopup';

export function AddEquipmentDialog({
  open,
  onClose,
  rooms,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  rooms: RoomType[];
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [targetRoomId, setTargetRoomId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setName('');
    setUnit('');
    setTargetRoomId('');
    setQuantity(1);
  };

  const handleClose = () => {
    if (saving) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUnit = unit.trim() || 'ชิ้น';

    if (!trimmedName) {
      toast.error('กรุณากรอกชื่ออุปกรณ์');
      return;
    }

    setSaving(true);
    try {
      // 1. บันทึกอุปกรณ์ใหม่ลงตารางกลาง Equipment เพื่อสร้าง ID
      const eqRes = await fetch('/api/equipments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName, unit: trimmedUnit }),
      });
      const eqData = await eqRes.json();

      if (!eqRes.ok) {
        toast.error(eqData.error || 'เพิ่มอุปกรณ์ลงรายการอุปกรณ์กลางไม่สำเร็จ');
        return;
      }

      // 2. หากเลือกห้องประชุมไว้ ให้ดึง equipmentId ที่เพิ่งสร้างไปผูกกับห้องนั้นทันที
      if (targetRoomId) {
        const assignRes = await fetch(`/api/rooms/${targetRoomId}/equipments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            equipmentId: eqData.id,
            quantity: Math.max(1, quantity),
          }),
        });
        const assignData = await assignRes.json();

        if (!assignRes.ok) {
          toast.warning(
            `บันทึก "${eqData.name}" (#${eqData.id}) ลงรายการอุปกรณ์กลางแล้ว แต่ดึงเข้าห้องไม่สำเร็จ: ${assignData.error || ''}`
          );
          onCreated();
          resetForm();
          onClose();
          return;
        }

        const roomName = rooms.find((r) => r.id === targetRoomId)?.roomName || '';
        toast.success(
          `เพิ่ม "${eqData.name}" (#${eqData.id}) และดึงเข้า ${roomName} (${Math.max(1, quantity)} ${eqData.unit}) เรียบร้อยแล้ว`
        );
      } else {
        toast.success(
          `เพิ่ม "${eqData.name}" (#${eqData.id}) ลงรายการอุปกรณ์กลางเรียบร้อยแล้ว`
        );
      }

      onCreated();
      resetForm();
      onClose();
    } catch {
      toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-md"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#4A403A]">
            <PackagePlus className="w-5 h-5 text-[#F08A5D]" />
            เพิ่มอุปกรณ์ใหม่เข้ารายการอุปกรณ์กลาง
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
          <div>
            <Label className="text-xs text-[#6D5D53]">ชื่ออุปกรณ์ *</Label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น Smart TV 75 นิ้ว"
              className="rounded-xl mt-1 bg-white"
            />
          </div>

          <div>
            <Label className="text-xs text-[#6D5D53]">หน่วยนับ *</Label>
            <Input
              required
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="เช่น ชิ้น, เครื่อง, ตัว, ชุด"
              className="rounded-xl mt-1 bg-white"
            />
          </div>

          <div className="p-3 rounded-2xl bg-[#FDF8F3] border border-[#F0E2D3] space-y-2.5">
            <div>
              <Label className="text-xs text-[#6D5D53]">
                ดึงเข้าห้องประชุมทันที (ไม่บังคับ)
              </Label>
              <select
                value={targetRoomId}
                onChange={(e) => setTargetRoomId(e.target.value)}
                className="w-full h-9 px-3 mt-1 rounded-xl border border-[#EBDCCB] bg-white text-xs text-[#4A403A]"
              >
                <option value="">เก็บไว้ในรายการอุปกรณ์กลางก่อน</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.roomName} ({room.roomNumber})
                  </option>
                ))}
              </select>
            </div>

            {targetRoomId && (
              <div>
                <Label className="text-xs text-[#6D5D53]">
                  จำนวนในห้องนี้{unit.trim() ? ` (${unit.trim()})` : ''} *
                </Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="rounded-xl mt-1 bg-white w-28 text-center"
                />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={saving}
              className="rounded-full"
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
            >
              {saving
                ? 'กำลังบันทึก...'
                : targetRoomId
                ? 'บันทึกและเพิ่มเข้าห้อง'
                : 'บันทึกอุปกรณ์ใหม่'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
