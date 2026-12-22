'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle2,
  AlertTriangle,
  Wrench,
  Users,
  Monitor,
  Building2,
  ImageOff,
} from 'lucide-react';

export interface RoomEquipmentItem {
  id: string;
  roomId: string;
  equipmentId: string;
  quantity: number;
  status: 'AVAILABLE' | 'DAMAGED' | 'MAINTENANCE';
  note?: string | null;
  equipment: {
    id: string;
    name: string;
    unit: string;
  };
}

export interface RoomType {
  id: string;
  roomNumber: string;
  roomName: string;
  roomDetail?: string | null;
  imageUrl?: string | null;
  buildingName: string;
  floor: string;
  capacity: number;
  isAvailable: boolean;
  unavailableMsg?: string | null;
  damagedEquipments?: string | null;
  equipments: string[];
  roomEquipments?: RoomEquipmentItem[];
  damagedList: string[];
  hasComputer?: boolean;
  hasProjector?: boolean;
  hasAmplifier?: boolean;
  hasConfMic?: boolean;
  hasVideoConf?: boolean;
  hasWriteBoard?: boolean;
  hasOutputMon?: boolean;
}

export function RoomStatusPopup({
  room,
  open,
  onClose,
}: {
  room: RoomType | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!room) return null;

  const equipments = room.equipments || [];
  const damagedItems = room.damagedList || [];
  const hasDamaged = damagedItems.length > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="flex flex-col gap-3.5 rounded-3xl border-[#F0E2D3] bg-[#FFFDF9] max-w-md shadow-xl max-h-[90vh] overflow-y-auto p-6">
        <DialogHeader className="shrink-0">
          <div className="flex items-center gap-3">
            {!room.isAvailable ? (
              <div className="p-2.5 rounded-2xl bg-[#E76F51]/15 text-[#E76F51]">
                <AlertTriangle className="w-6 h-6" />
              </div>
            ) : hasDamaged ? (
              <div className="p-2.5 rounded-2xl bg-[#F4A261]/20 text-[#D97706]">
                <Wrench className="w-6 h-6" />
              </div>
            ) : (
              <div className="p-2.5 rounded-2xl bg-[#84B59F]/20 text-[#4D8B70]">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            )}
            <div className="text-left">
              <DialogTitle className="text-lg font-bold text-[#4A403A]">
                {room.roomName}
              </DialogTitle>
              <DialogDescription className="text-[#8C7A6E] flex items-center gap-1 mt-0.5">
                <Building2 className="w-3.5 h-3.5" /> {room.buildingName} ชั้น {room.floor}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* กรอบรูปภาพแบบกำหนดความสูงคงที่ (ไม่ทับกล่องสถานะด้านล่าง) */}
        <div className="relative h-44 sm:h-48 w-full shrink-0 overflow-hidden rounded-2xl border border-[#F0E2D3] bg-[#FDF8F3]">
          {room.imageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={room.imageUrl}
                alt={room.roomName}
                className="h-full w-full object-cover"
              />
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-[#A8988C] gap-1.5">
              <ImageOff className="w-8 h-8 opacity-60" />
              <span className="text-xs">ยังไม่มีรูปภาพตัวอย่างของห้องประชุมนี้</span>
            </div>
          )}
          <div className="absolute bottom-2.5 left-2.5 flex gap-1.5">
            <Badge className="rounded-full bg-black/65 text-white backdrop-blur-sm border-0 text-xs">
              ห้อง {room.roomNumber}
            </Badge>
            <Badge className="rounded-full bg-white/90 text-[#4A403A] backdrop-blur-sm border-0 text-xs">
              {room.capacity} ที่นั่ง
            </Badge>
          </div>
        </div>

        {/* ส่วนข้อมูลสถานะและความจุ */}
        <div className="space-y-3 shrink-0">
          {!room.isAvailable ? (
            <div className="p-3.5 rounded-2xl bg-[#FFF0EC] border border-[#F8C8BC] text-[#B84327] text-sm leading-relaxed">
              <p className="font-bold mb-1">🚫 สถานะห้อง: ปิดให้บริการชั่วคราว</p>
              <p className="text-xs">{room.unavailableMsg || 'ห้องประชุมไม่พร้อมให้บริการ กรุณาเลือกจองห้องอื่นแทน'}</p>
            </div>
          ) : hasDamaged ? (
            <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm leading-relaxed">
              <p className="font-bold mb-1.5 flex items-center gap-1.5 text-xs sm:text-sm">
                ⚠️ ห้องพร้อมใช้งาน (พบอุปกรณ์ชำรุด {damagedItems.length} รายการ)
              </p>
              <ul className="bg-white/90 px-3.5 py-2 rounded-xl border border-[#FCD34D]/60 text-xs font-medium text-[#B45309] list-disc list-inside space-y-1">
                {damagedItems.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[#F3F9F6] border border-[#D4E8DF] text-[#3B6E57] text-sm">
              <p className="font-bold mb-0.5 text-xs sm:text-sm">✨ สถานะห้อง: พร้อมใช้งานสมบูรณ์</p>
              <p className="text-xs">อุปกรณ์ภายในห้องทั้งหมดทำงานปกติ ไม่มีรายการแจ้งซ่อม</p>
            </div>
          )}

          {/* ข้อมูลความจุ */}
          <div className="flex items-center gap-2 text-sm text-[#5C4E45] bg-[#FDF8F3] px-3.5 py-2 rounded-2xl border border-[#F3EAE0]">
            <Users className="w-4 h-4 text-[#F08A5D]" />
            <span>
              ความจุสูงสุด: <strong>{room.capacity} ที่นั่ง</strong>
            </span>
          </div>

          {/* รายการอุปกรณ์มาตรฐานประจำห้อง */}
          <div>
            <div className="flex items-center gap-2 text-sm text-[#5C4E45] mb-1.5 font-medium">
              <Monitor className="w-4 h-4 text-[#F08A5D]" />
              <span>อุปกรณ์ภายในห้องประชุม ({equipments.length} รายการ):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {equipments.length > 0 ? (
                equipments.map((item, idx) => (
                  <Badge
                    key={idx}
                    variant="secondary"
                    className="rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8] font-normal px-3 py-0.5 text-xs"
                  >
                    {item}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-[#9E8E82]">ไม่มีอุปกรณ์เสริมภายในห้อง</span>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="shrink-0 pt-1">
          <Button
            onClick={onClose}
            className="w-full rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white h-10 font-medium"
          >
            รับทราบสถานะห้องประชุม
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}