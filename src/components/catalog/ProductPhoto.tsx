import { useState } from 'react';
import { Cable, Headphones, ImageOff, Zap } from 'lucide-react';

// Varias filas iniciales comparten fotos de conectores o formatos distintos.
const compatible: Record<string, string[]> = {
  '/images/cable-usbc.jpg': ['cable-usb-c-usb-c'],
  '/images/audifonos-inalambricos.jpg': ['audifonos-inalambricos'],
  '/images/cargador-rapido.jpg': ['cargador-rapido-usb-c','cargador-rapido','cargador-pared'],
};

export function ProductPhoto({item, compact = false}: {
  item: {slug: string; name: string; imageUrl: string}; compact?: boolean;
}) {
  const [failed, setFailed] = useState('');
  const allowed = compatible[item.imageUrl];
  if (!item.imageUrl || failed === item.imageUrl || (allowed && !allowed.includes(item.slug))) {
    const Icon = item.slug.startsWith('cable-') ? Cable : item.slug.startsWith('audifonos-') ?
      Headphones : item.slug.startsWith('cargador-') ? Zap : ImageOff;
    return <span className="flex size-full flex-col items-center justify-center gap-2 bg-zinc-100 text-zinc-500">
      <Icon size={compact ? 26 : 42} strokeWidth={1.3} aria-hidden="true"/>
      {!compact && <span className="text-xs">Foto pendiente</span>}
    </span>;
  }
  return <img src={item.imageUrl} alt={item.name} loading="lazy" decoding="async"
    onError={() => setFailed(item.imageUrl)} className="size-full object-contain" />;
}
