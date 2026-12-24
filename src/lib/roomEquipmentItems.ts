import { Prisma } from '@prisma/client';

export type EquipmentStatusType = 'AVAILABLE' | 'DAMAGED' | 'MAINTENANCE';

export interface RoomEquipmentJsonItem {
  name: string;
  quantity: number;
  status: EquipmentStatusType;
  note: string | null;
}

export function parseBigIntId(raw: string | null | undefined): bigint | null {
  if (!raw || !/^\d+$/.test(String(raw).trim())) return null;
  const n = BigInt(String(raw).trim());
  return n > BigInt(0) ? n : null;
}

export function parseEquipmentItems(raw: unknown): RoomEquipmentJsonItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      name: String(item.name ?? '').trim(),
      quantity: Math.max(1, Number(item.quantity) || 1),
      status:
        item.status === 'DAMAGED' || item.status === 'MAINTENANCE'
          ? item.status
          : 'AVAILABLE',
      note: typeof item.note === 'string' && item.note.trim() ? item.note.trim() : null,
    }))
    .filter((item) => item.name.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'th'));
}

export function toInputJsonItems(items: RoomEquipmentJsonItem[]): Prisma.InputJsonValue {
  return items as unknown as Prisma.InputJsonValue;
}
