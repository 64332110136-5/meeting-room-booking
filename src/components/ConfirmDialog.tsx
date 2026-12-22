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
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  variant = 'default',
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#F0E2D3] bg-[#FFFDF9] max-w-sm shadow-xl z-50">
        <DialogHeader>
          <div className="flex items-center gap-3">
            {variant === 'danger' ? (
              <div className="p-2.5 rounded-2xl bg-[#E76F51]/15 text-[#E76F51] shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2.5 rounded-2xl bg-[#F08A5D]/15 text-[#F08A5D] shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            )}
            <div className="text-left">
              <DialogTitle className="text-base font-bold text-[#4A403A]">
                {title}
              </DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-sm text-[#6D5D53] pt-2 leading-relaxed text-left">
            {description}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex flex-row justify-end gap-2 pt-3">
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={() => onOpenChange(false)}
            className="rounded-full text-[#6D5D53] hover:bg-[#FDF3E7]"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`rounded-full text-white font-medium ${
              variant === 'danger'
                ? 'bg-[#E76F51] hover:bg-[#D55C3E]'
                : 'bg-[#F08A5D] hover:bg-[#E07648]'
            }`}
          >
            {loading ? 'กำลังดำเนินการ...' : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}