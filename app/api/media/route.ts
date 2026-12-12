import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// GET /api/media?id=media_xxx
// Serves the raw image binary so Meta and browsers can fetch it publicly
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return new NextResponse('Missing media id parameter', { status: 400 });
  }

  try {
    const { data, error } = await supabase
      .from('meta_credentials')
      .select('phone_details')
      .eq('id', id)
      .single();

    if (error || !data?.phone_details?.data) {
      // Dynamic Fallback 1: If requesting tmpl_media_XXX, fetch and cache from template in Supabase
      let isNonImageTemplate = false;
      if (id.startsWith('tmpl_media_')) {
        const tmplId = id.replace('tmpl_media_', '');
        const { data: tmplData } = await supabase
          .from('whatsapp_templates')
          .select('components')
          .eq('id', tmplId)
          .single();

        const headerComp = tmplData?.components?.find(
          (c: any) =>
            c.type === 'HEADER' &&
            (c.format === 'IMAGE' || c.format === 'VIDEO' || c.format === 'DOCUMENT')
        );
        if (headerComp && headerComp.format !== 'IMAGE') {
          isNonImageTemplate = true;
        }
        const mediaHandle = headerComp?.example?.header_handle?.[0];
        if (mediaHandle && /^https?:\/\//i.test(mediaHandle)) {
          try {
            // Check size first with HEAD so files >4MB redirect instead of hitting Vercel's 4.5MB serverless body limit
            const headRes = await fetch(mediaHandle, { method: 'HEAD' }).catch(() => null);
            const contentLength = Number(headRes?.headers.get('content-length') || 0);
            if (contentLength > 4 * 1024 * 1024) {
              return NextResponse.redirect(mediaHandle, 307);
            }

            const fetchRes = await fetch(mediaHandle);
            if (fetchRes.ok) {
              const streamLength = Number(fetchRes.headers.get('content-length') || 0);
              if (streamLength > 4 * 1024 * 1024) {
                return NextResponse.redirect(mediaHandle, 307);
              }
              const arrayBuf = await fetchRes.arrayBuffer();
              const buf = Buffer.from(arrayBuf);
              if (buf.length > 4 * 1024 * 1024) {
                return NextResponse.redirect(mediaHandle, 307);
              }
              const defaultMime =
                headerComp?.format === 'VIDEO'
                  ? 'video/mp4'
                  : headerComp?.format === 'DOCUMENT'
                  ? 'application/pdf'
                  : 'image/png';
              const mimeType = fetchRes.headers.get('content-type')?.split(';')[0] || defaultMime;

              const b64 = `data:${mimeType};base64,${buf.toString('base64')}`;
              await supabase.from('meta_credentials').upsert({
                id,
                status: 'active',
                phone_details: { data: b64, mimeType, createdAt: new Date().toISOString() },
                updated_at: new Date().toISOString(),
              });

              return new NextResponse(buf, {
                status: 200,
                headers: {
                  'Content-Type': mimeType,
                  'Cache-Control': 'public, max-age=31536000, immutable',
                  'Content-Length': buf.length.toString(),
                },
              });
            }
          } catch (fetchErr) {
            console.warn('[Media Fallback Fetch Error]', fetchErr);
          }
        }
      }

      // Dynamic Fallback 2: Serve default active A5 Automation poster ONLY for image templates (never for video/document)
      if (!isNonImageTemplate) {
        const { data: defMedia } = await supabase
          .from('meta_credentials')
          .select('phone_details')
          .eq('id', 'tmpl_media_1656740342749388')
          .single();

        if (defMedia?.phone_details?.data) {
          const cleanBase64 = defMedia.phone_details.data.replace(/^data:[^;]+;base64,/, '');
          const buffer = Buffer.from(cleanBase64, 'base64');
          return new NextResponse(buffer, {
            status: 200,
            headers: {
              'Content-Type': defMedia.phone_details.mimeType || 'image/png',
              'Cache-Control': 'public, max-age=31536000, immutable',
              'Content-Length': buffer.length.toString(),
            },
          });
        }
      }

      return new NextResponse('Media not found', { status: 404 });
    }

    const { data: base64Data, mimeType } = data.phone_details;
    const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': mimeType || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': buffer.length.toString(),
      },
    });
  } catch (err: any) {
    return new NextResponse(err.message || 'Error fetching media', { status: 500 });
  }
}

// POST /api/media
// Uploads a local file (base64) from user's computer and returns a public URL
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { data: base64Data, mimeType = 'image/jpeg', fileName = 'upload.jpg' } = body;

    if (!base64Data) {
      return NextResponse.json({ success: false, error: 'No image data provided' }, { status: 400 });
    }

    const mediaId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Store in Supabase
    const { error } = await supabase.from('meta_credentials').upsert({
      id: mediaId,
      phone_details: {
        data: base64Data,
        mimeType,
        fileName,
        createdAt: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const host = req.headers.get('host') || 'leads.a5automation.com';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const publicUrl = `${protocol}://${host}/api/media?id=${mediaId}`;

    return NextResponse.json({
      success: true,
      id: mediaId,
      url: publicUrl,
      fileName,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

