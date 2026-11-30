import { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  fgColor: string;
  bgColor?: string;
}

export function QrCodeSvg({ value, size = 96, fgColor, bgColor = 'transparent' }: QrCodeSvgProps) {
  const qrData = useMemo(() => {
    const safeText = value?.trim() || 'https://example.com';
    try {
      const qr = QRCode.create(safeText, { errorCorrectionLevel: 'M' });
      const count = qr.modules.size;
      const data = qr.modules.data;
      let path = '';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (data[r * count + c]) {
            path += `M${c},${r}h1v1h-1z`;
          }
        }
      }
      return { count, path };
    } catch {
      return null;
    }
  }, [value]);

  if (!qrData) {
    return (
      <div
        style={{
          width: size,
          height: size,
          border: `1px solid ${fgColor}`,
          opacity: 0.35,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 10,
          color: fgColor,
        }}
      >
        QR
      </div>
    );
  }

  const quietZone = 2;
  const viewSize = qrData.count + quietZone * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`访问原站二维码：${value}`}
      style={{ display: 'block', flexShrink: 0 }}
    >
      {bgColor !== 'transparent' && (
        <rect width={viewSize} height={viewSize} fill={bgColor} />
      )}
      <path d={qrData.path} fill={fgColor} transform={`translate(${quietZone}, ${quietZone})`} />
    </svg>
  );
}
