import React, { useState } from 'react';
import { ProductPhoto } from '@components/catalog/ProductPhoto';
import { Check, Heart, Plus } from 'lucide-react';
import type { Product } from '@domain/products/product.schema';
import { formatPricePEN } from '@domain/products/product.rules';
import { addToCart, openCartDrawer } from '@components/cart/cart.store';
import { useFavorites } from '@components/shared/favorites.store';

import { useLiveProducts } from '@components/shared/useLiveProducts';

export const FeaturedProducts: React.FC = () => {
  const { products, notice } = useLiveProducts(true);
  const [selectedSwatches, setSelectedSwatches] = useState<Record<string, number>>({});
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const { favorites, toggleFavorite } = useFavorites();

  function handleQuickAdd(product: Product) {
    addToCart(product, false);
    setJustAdded(product.id);
    setTimeout(() => setJustAdded(null), 1200);
    openCartDrawer();
  }

  if (!products.length) return notice;

  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-8 py-6">
      {notice}
      <div className="flex items-end justify-between gap-4 mb-6">
        <h2 className="inline-block border-b-2 border-orange-500 pb-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900">
          Productos destacados
        </h2>
        <a
          href="/catalogo"
          className="shrink-0 text-xs font-semibold text-zinc-600 hover:text-orange-500 transition-colors"
        >
          Ver todo &rarr;
        </a>
      </div>

      <p className="mb-4 text-xs text-zinc-600">Fotos y colores referenciales. Confirma tu modelo y color antes de pedir.</p>
      <div className="home-items grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {products.map((product) => {
          const isAdded = justAdded === product.id;
          const isFav = favorites.includes(product.id);

          return (
            <article key={product.id} className="group flex flex-col">
              <div className="relative rounded-xl bg-[#f5f5f7] flex flex-col items-center justify-between aspect-square overflow-hidden border border-transparent hover:border-zinc-200 transition-all">
                <a
                  href={`/catalogo?categoria=${product.category}&q=${encodeURIComponent(product.name)}`}
                  className="block size-full"
                >
                  <ProductPhoto item={product}/>
                </a>
                {/* Acciones rápidas: Favorito + Agregar */}
                <div className="absolute right-1 top-1 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(product.id)}
                    title={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                    className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-sm transition-all cursor-pointer ${
                      isFav
                        ? 'text-orange-500 opacity-100'
                        : 'text-zinc-500 opacity-100 hover:text-orange-500'
                    }`}
                    aria-label={isFav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    title="Agregar al carrito"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-zinc-700 shadow-sm opacity-100 hover:bg-orange-500 hover:text-white transition-all cursor-pointer"
                    aria-label={`Agregar ${product.name} al carrito`}
                  >
                    {isAdded ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div className="mt-2.5 space-y-0.5">
                <a
                  href={`/catalogo?categoria=${product.category}&q=${encodeURIComponent(product.name)}`}
                  className="block text-sm font-semibold text-zinc-900 leading-snug line-clamp-2 hover:text-orange-600 transition-colors"
                >
                  {product.name}
                </a>
                <p className="text-base font-bold text-zinc-900">
                  {product.price !== null
                    ? `${formatPricePEN(product.price)}`
                    : 'Consultar precio'}
                </p>
                {product.swatches.length > 0 && (
                  <button type="button" className="inline-flex min-h-10 flex-wrap items-center gap-1.5 text-xs text-zinc-600"
                    aria-expanded={!!selectedSwatches[product.id]}
                    onClick={() => setSelectedSwatches(previous => ({
                      ...previous, [product.id]: previous[product.id] ? 0 : product.swatches.length,
                    }))}>
                    {selectedSwatches[product.id] ? 'Ocultar' : 'Ver colores'}
                    {product.swatches.slice(0, selectedSwatches[product.id] || 1).map((hex,i) =>
                      <span key={i} className="size-4 rounded-full border border-zinc-300" style={{backgroundColor:hex}}/>
                    )}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
