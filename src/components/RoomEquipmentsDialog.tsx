'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Package, Plus, Minus, Trash2 } from 'lucide-react';
import { RoomEquipmentItem, RoomType } from '@/components/RoomStatusPopup';

interface MasterEquipment {
  id: string;
  name: string;
  unit: string;
  roomCount: number;
}

export function RoomEquipmentsDialog({
  room,
  open,
  onClose,
  onUpdated,
}: {
  room: RoomType | null;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [masterList, setMasterList] = useState<MasterEquipment[]>([]);
  const [roomItems, setRoomItems] = useState<RoomEquipmentItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedEqId, setSelectedEqId] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);

  const fetchAll = async (roomId: string) => {
    const [mRes, rRes] = await Promise.all([
      fetch('/api/equipments'),
      fetch(`/api/rooms/${roomId}/equipments`),
    ]);

    if (mRes.ok) {
      setMasterList(await mRes.json());
    }
    if (rRes.ok) {
      setRoomItems(await rRes.json());
    }
  };

  useEffect(() => {
    if (!open || !room) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      const [mRes, rRes] = await Promise.all([
        fetch('/api/equipments'),
        fetch(`/api/rooms/${room.id}/equipments`),
      ]);
      if (!active) return;

      if (mRes.ok) setMasterList(await mRes.json());
      if (rRes.ok) setRoomItems(await rRes.json());
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, [open, room]);

  if (!room) return null;

  const attachedIds = new Set(roomItems.map((i) => i.equipmentId));
  const availableMaster = masterList.filter((m) => !attachedIds.has(m.id));
  const selectedMaster = availableMaster.find((m) => m.id === selectedEqId);

  const handleAddExisting = async () => {
    if (!selectedEqId) {
      toast.error('กรุณาเลือกอุปกรณ์จากรายการก่อน');
      return;
    }
    const res = await fetch(`/api/rooms/${room.id}/equipments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentId: selectedEqId, quantity: selectedQty }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || 'เพิ่มอุปกรณ์ไม่สำเร็จ');
      return;
    }

    toast.success(
      `เพิ่ม "${data.equipment.name}" (${data.quantity} ${data.equipment.unit}) เข้าห้องนี้แล้ว`
    );
    setSelectedEqId('');
    setSelectedQty(1);
    await fetchAll(room.id);
    onUpdated();
  };

  const handleChangeQty = async (item: RoomEquipmentItem, nextQty: number) => {
    if (nextQty < 1) return;
    const res = await fetch(`/api/rooms/${room.id}/equipments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentId: item.equipmentId, quantity: nextQty }),
    });
    if (!res.ok) {
      toast.error('ปรับจำนวนในห้องไม่สำเร็จ');
      return;
    }
    await fetchAll(room.id);
    onUpdated();
  };

  const handleRemoveFromRoom = async (item: RoomEquipmentItem) => {
    const res = await fetch(
      `/api/rooms/${room.id}/equipments?equipmentId=${item.equipmentId}`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      toast.error('นำอุปกรณ์ออกจากห้องไม่สำเร็จ');
      return;
    }
    toast.success(
      `นำ "${item.equipment.name}" ออกจากห้องแล้ว (ยังเก็บชื่อไว้ในรายการอุปกรณ์กลาง)`
    );
    await fetchAll(room.id);
    onUpdated();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="rounded-3xl bg-[#FFFDF9] border-[#F0E2D3] max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#4A403A]">
            <Package className="w-5 h-5 text-[#4D8B70]" />
            จัดการอุปกรณ์ห้อง ({room.roomName})
          </DialogTitle>
          <DialogDescription className="text-xs text-[#8C7A6E]">
            เพิ่มชนิดอุปกรณ์ใหม่ได้ที่ปุ่ม &quot;เพิ่มอุปกรณ์ใหม่&quot; ด้านนอก
            — ช่องจำนวนด้านล่างระบุตามที่มีจริงในห้องนี้ (ไม่ได้หักสต็อกกลาง)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* เลือกจากรายการอุปกรณ์กลาง */}
          <div className="p-3.5 rounded-2xl bg-white border border-[#F0E2D3] space-y-2.5">
            <Label className="text-xs font-semibold text-[#5C4E45]">
              เลือกจากรายการอุปกรณ์กลาง
            </Label>
            {availableMaster.length === 0 ? (
              <p className="text-xs text-[#9E8E82]">
                {masterList.length === 0
                  ? 'ยังไม่มีรายการอุปกรณ์กลาง — กดปุ่ม "เพิ่มอุปกรณ์ใหม่" ข้างปุ่มเพิ่มห้องประชุมใหม่'
                  : 'อุปกรณ์ทั้งหมดในรายการกลางถูกเพิ่มเข้าห้องนี้แล้ว'}
              </p>
            ) : (
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[180px] space-y-1">
                  <Label className="text-[11px] text-[#8C7A6E]">ชื่ออุปกรณ์</Label>
                  <select
                    value={selectedEqId}
                    onChange={(e) => setSelectedEqId(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-[#EBDCCB] bg-[#FFFDF9] text-xs text-[#4A403A]"
                  >
                    <option value="">-- เลือกอุปกรณ์ --</option>
                    {availableMaster.map((m) => (
                      <option key={m.id} value={m.id}>
                        #{m.id} {m.name} ({m.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="w-28 space-y-1">
                  <Label className="text-[11px] text-[#8C7A6E]">
                    จำนวนในห้องนี้{selectedMaster ? ` (${selectedMaster.unit})` : ''}
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    value={selectedQty}
                    onChange={(e) =>
                      setSelectedQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full h-9 rounded-xl bg-[#FFFDF9] text-xs text-center"
                  />
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddExisting}
                  className="h-9 rounded-full bg-[#84B59F] hover:bg-[#6E9F89] text-white text-xs shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> เพิ่มเข้าห้อง
                </Button>
              </div>
            )}
          </div>

          {/* รายการอุปกรณ์ปัจจุบันในห้องนี้ */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-[#5C4E45]">
              อุปกรณ์ที่มีในห้องนี้ ({roomItems.length} รายการ)
            </Label>
            {loading ? (
              <p className="text-xs text-[#9E8E82] py-4 text-center">กำลังโหลด...</p>
            ) : roomItems.length === 0 ? (
              <p className="text-xs text-center py-5 text-[#9E8E82] bg-white rounded-2xl border border-dashed border-[#EBDCCB]">
                ยังไม่มีอุปกรณ์ในห้องประชุมนี้
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
                {roomItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#F0E2D3]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-[#FDF3E7] text-[#8C5E3C] border border-[#F2DFC8] text-[10px] shrink-0"
                      >
                        #{item.equipmentId}
                      </Badge>
                      <span className="text-xs font-medium text-[#4A403A] truncate">
                        {item.equipment.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleChangeQty(item, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="h-6 w-6 p-0 rounded-full"
                      >
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="text-xs font-semibold text-[#4A403A] min-w-[44px] text-center">
                        {item.quantity} {item.equipment.unit}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleChangeQty(item, item.quantity + 1)}
                        className="h-6 w-6 p-0 rounded-full"
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleRemoveFromRoom(item)}
                        className="h-7 w-7 p-0 rounded-full text-[#8C7A6E] hover:text-red-500 ml-1"
                        title="นำออกจากห้องนี้"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#F08A5D] hover:bg-[#E07648] text-white"
          >
            เสร็จสิ้น
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}