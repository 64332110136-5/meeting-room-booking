import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'ไม่พบไฟล์รูปภาพ' }, { status: 400 });
    }

    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'ขนาดไฟล์รูปภาพต้องไม่เกิน 2 MB' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const base64String = Buffer.from(bytes).toString('base64');
    const mimeType = file.type || 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64String}`;

    return NextResponse.json({ imageUrl: dataUrl });
  } catch {
    return NextResponse.json(
      { error: 'แปลงรูปภาพเป็น Base64 ไม่สำเร็จ' },
      { status: 500 }
    );
  }
}