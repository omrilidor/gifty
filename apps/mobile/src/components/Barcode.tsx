import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
// The "generic" build renders SVG with no native or PNG dependencies (the React Native
// build needs react-zlib-js for PNG output, which we don't use).
import { toSVG } from 'bwip-js/generic';
import type { BarcodeFormat } from '@gifty/core';

const BCID: Record<Exclude<BarcodeFormat, 'none'>, string> = {
  qrcode: 'qrcode',
  code128: 'code128',
  ean13: 'ean13',
};

/** Renders a barcode/QR on a white background (scanners need contrast, even in dark mode). */
export function Barcode({ format, value, width }: { format: BarcodeFormat; value: string; width: number }) {
  const svg = useMemo(() => {
    if (format === 'none' || !value) return null;
    try {
      return toSVG({
        bcid: BCID[format],
        text: value,
        scale: 3,
        // Only linear barcodes take a height; passing undefined makes QR rendering throw.
        ...(format === 'qrcode' ? {} : { height: 18 }),
        includetext: false,
        paddingwidth: 4,
        paddingheight: 4,
        backgroundcolor: 'FFFFFF',
      });
    } catch {
      return null; // e.g. EAN-13 with letters
    }
  }, [format, value]);

  if (format === 'none' || !value) return null;
  if (!svg) {
    return (
      <View style={{ padding: 12 }}>
        <Text style={{ color: '#C8372D' }}>⚠︎ {value}</Text>
      </View>
    );
  }
  const height = format === 'qrcode' ? width : Math.round(width * 0.35);
  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 8, alignItems: 'center' }}>
      <SvgXml xml={svg} width={width} height={height} />
    </View>
  );
}
