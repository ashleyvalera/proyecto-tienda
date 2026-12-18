import { useRef, useState } from 'react';
import { Heart, MessageCircle, X } from 'lucide-react';
import type { Product } from '@domain/products/product.schema';
import { calculateUnitPrice, formatPricePEN } from '@domain/products/product.rules';
import { buildSingleProductMessage, buildWhatsappUrl } from '@domain/shared/whatsapp.service';
import { addToCart, openCartDrawer } from '@components/cart/cart.store';
import { ProductPhoto } from './ProductPhoto';

interface ProductCardProps {
  product: Product;
  viewMode: 'grid' | 'list';
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
}

export function ProductCard({ product, viewMode, isFavorite, onToggleFavorite }: ProductCardProps) {
  const [withMica, setMica] = useState(false);
  const detail = useRef<HTMLDialogElement>(null);
  const mica = withMica && product.supportsMicaAddon;
  const price = calculateUnitPrice(product, mica);
  const extra = mica ? product.micaAddonPrice : 0;
  const whatsapp = buildWhatsappUrl(buildSingleProductMessage(product, mica));
  const show = () => detail.current?.showModal();
  function add() {
    detail.current?.close();
    addToCart(product, mica);
    openCartDrawer();
  }
  const purchase = <>
    {product.supportsMicaAddon && <label className="flex min-h-10 cursor-pointer items-center gap-1.5 text-xs">
      <input type="checkbox" checked={mica} onChange={e => setMica(e.target.checked)}
        className="size-4 shrink-0 accent-orange-600"/>
      Mica + {formatPricePEN(product.micaAddonPrice)}
    </label>}
    <div className="flex flex-wrap items-baseline gap-x-2">
      <strong className="text-lg tracking-tight">{formatPricePEN(price)}</strong>
      {product.compareAtPrice !== null && price !== null && product.compareAtPrice + extra > price &&
        <del className="text-xs text-zinc-500">{formatPricePEN(product.compareAtPrice + extra)}</del>}
    </div>
    <div className="mt-2 flex gap-1.5">
      <button className="min-h-11 flex-1 cursor-pointer rounded-xl bg-zinc-900 px-1 text-sm font-semibold text-white hover:bg-zinc-700" onClick={add}>Agregar</button>
      <a href={whatsapp} aria-label={'Consultar ' + product.name + ' por WhatsApp'} target="_blank" rel="noopener noreferrer"
        className="grid size-11 place-items-center rounded-xl border border-zinc-200 text-emerald-700 hover:bg-emerald-50">
        <MessageCircle size={19}/>
      </a>
    </div>
  </>;
  return <article className={'shop-item ' + viewMode + '-item'}>
    <div className="photo-box">
      <button type="button" className="size-full cursor-zoom-in" onClick={show}
        aria-label={'Ver detalles de ' + product.name}><ProductPhoto item={product}/></button>
      <button onClick={() => onToggleFavorite(product.id)} aria-pressed={isFavorite}
        aria-label={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
        className="absolute right-1 top-1 grid size-10 cursor-pointer place-items-center rounded-full bg-white/95">
        <Heart size={18} className={isFavorite ? 'fill-orange-600 text-orange-600' : ''}/>
      </button>
    </div>
    <div className="flex min-w-0 flex-1 flex-col">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{product.brand}</p>
      <button onClick={show} className="mb-1 mt-1 cursor-pointer text-left text-sm font-semibold leading-snug hover:underline">{product.name}</button>
      <div className="mt-auto">{purchase}</div>
    </div>
    <dialog ref={detail} aria-label={product.name} className="product-dialog" onClick={e => {
      if (e.target === e.currentTarget) detail.current?.close();
    }}>
      <div className="relative p-5">
        <button onClick={() => detail.current?.close()} className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center rounded-full bg-white shadow-sm" aria-label="Cerrar detalles"><X size={20}/></button>
        <div className="h-[min(38dvh,340px)] overflow-hidden rounded-xl bg-zinc-100"><ProductPhoto item={product}/></div>
        <h2 className="mt-4 text-xl font-bold tracking-tight">{product.name}</h2>
        <p className="my-2 text-sm text-zinc-600">{[product.brand, product.deviceModel, product.subtype].filter(Boolean).join(' · ')}</p>
        <p className="mb-2 text-sm text-zinc-600">Confirma el modelo y el color por WhatsApp antes de comprar.</p>
        {purchase}
      </div>
    </dialog>
  </article>;
}
